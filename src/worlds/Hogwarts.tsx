import { useFrame, useThree } from '@react-three/fiber';
import { useEffect, useMemo, useRef, type MutableRefObject } from 'react';
import * as THREE from 'three';
import { get, set, useGame } from '../state/store';
import { nextLetter } from '../story/hpLetters';
import { sfx } from '../audio/audio';
import { Sky } from './Proposal';
import { rnd, pickOf, house, radialTex, stoneTex, brickTex, woodTex, grassTex, signTex } from './hpUtil';
import { GreatHall, CommonRoom, Chamber } from './HogwartsInside';
import { CINE } from './anchors';
import { Npcs, Trolley, Wand, SparkBurst, BroomProp } from './hpNpc';
import { KingsSet, CarriageSet, ShopSet } from './hpSets';
import { OutdoorScene } from './hpRefScenes';
import { CinemaDriver } from './hpFilm';
import { hpOwl, hpSparkle } from '../audio/hpAudio';

/* ================= HOGWARTS (fan-made, drawn entirely in code) =================
 * Six areas she can switch between with the bar at the bottom: grounds, great hall, platform, quidditch pitch, common room, chamber.
 * Characters stand at z ≈ 0.9. Hedwig flies in and perches next to her whenever the area changes. */

/** look values the Scene reads each frame (like the wish fountain) */
export const hp = { bg: new THREE.Color('#3a2a5e'), hemi: new THREE.Color('#c8b0e8'), light: 1.9, near: 60, far: 260 };
type Look = { bg: string; hemi: string; light: number; near: number; far: number };
const LOOK: Record<string, Look> = {
  grounds: { bg: '#3a2a5e', hemi: '#c8b0e8', light: 1.9, near: 60, far: 260 },
  hall: { bg: '#0c0a18', hemi: '#ffd8a0', light: 2.0, near: 70, far: 220 },
  platform: { bg: '#9aa6b8', hemi: '#fff0e0', light: 2.3, near: 30, far: 150 },
  pitch: { bg: '#7ab4f0', hemi: '#fff6e0', light: 2.4, near: 100, far: 340 },
  common: { bg: '#140a08', hemi: '#ffb878', light: 1.8, near: 40, far: 130 },
  chamber: { bg: '#03100a', hemi: '#60ffa0', light: 1.7, near: 25, far: 110 },
  sky: { bg: '#3a2a5e', hemi: '#c8b0e8', light: 1.9, near: 60, far: 260 },
  kings: { bg: '#7c8696', hemi: '#f4efe6', light: 2.1, near: 50, far: 160 },
  carriage: { bg: '#e8a060', hemi: '#ffd8a0', light: 1.5, near: 80, far: 300 },
  journey: { bg: '#cfe2f0', hemi: '#fff0e0', light: 2.0, near: 90, far: 1000 },
  shop: { bg: '#1a120a', hemi: '#ffcf90', light: 1.5, near: 30, far: 90 },
};
const WINTER: Record<string, string> = { grounds: '#4a5a8e', platform: '#b8c4d8', pitch: '#a8c4e8' };
const LIGHTS: Record<string, [string, [number, number, number], number][]> = {
  grounds: [['#ffb878', [0, 5, -3], 45], ['#9ab0ff', [0, 4, 4], 14]],
  hall: [['#ffc880', [0, 7, -8], 90], ['#ffe0b0', [0, 3, 3], 16]],
  platform: [['#fff0d0', [0, 8, -4], 100], ['#ffe8c8', [0, 3, 3], 16]],
  pitch: [['#fff4d8', [0, 12, -6], 160], ['#ffffff', [0, 3, 3], 18]],
  common: [['#ff8a40', [0, 1.8, -6], 80], ['#ffcf90', [0, 3, 3], 14]],
  chamber: [['#50ff90', [0, 3, -9], 90], ['#3ad8a0', [0, 3, 3], 14]],
  sky: [['#ffb878', [0, 5, -3], 45], ['#9ab0ff', [0, 4, 4], 14]],
  kings: [['#fff0d0', [0, 8, 2], 70], ['#ffe8c8', [0, 3, 6], 14]],
  carriage: [['#ffc880', [0, 3, 0], 10], ['#ffd8a0', [0, 3, 3], 6]],
  journey: [['#ffd8a0', [0, 20, 0], 10], ['#ffd8a0', [0, 10, 10], 6]],
  shop: [['#ffb870', [0, 3, 0], 10], ['#ffd8a0', [0, 3, 3], 6]],
};
/** per-area camera: [x, y, z, lookX, lookY, lookZ, fov] */
export const HP_CAM: Record<string, [number, number, number, number, number, number, number]> = {
  grounds: [0, 1.7, 7.4, 0, 3.4, -16, 46], hall: [0, 1.5, 7.4, 0, 2.6, -14, 50], platform: [0, 1.7, 7.4, 1, 2.4, -8, 46],
  pitch: [0, 1.7, 7.4, 0, 3.6, -16, 46], common: [0, 1.7, 6.4, 0, 2.0, -4, 52], chamber: [0, 1.6, 7.0, 0, 2.2, -12, 48],
};

/* ---------------- environment: look + lights + Hedwig + hooks ---------------- */
function HpEnv() {
  const lA = useRef<THREE.PointLight>(null!), lB = useRef<THREE.PointLight>(null!), tmp = useMemo(() => new THREE.Color(), []);
  useFrame((_, dt) => {
    const g = get(), a = g.hpArea, w = g.hpWinter, L = LOOK[a], k = 1 - Math.exp(-2.4 * dt);
    if (CINE.look) { const c = CINE.look, kc = 1 - Math.exp(-3.2 * dt); hp.bg.lerp(c.bg, kc); hp.hemi.lerp(c.hemi, kc); hp.light += (c.light - hp.light) * kc; hp.near += (c.near - hp.near) * kc; hp.far += (c.far - hp.far) * kc; }   // the film grades the picture itself
    else { hp.bg.lerp(tmp.set(w && WINTER[a] ? WINTER[a] : L.bg), k); hp.hemi.lerp(tmp.set(L.hemi), k); hp.light += (L.light - hp.light) * k; hp.near += (L.near - hp.near) * k; hp.far += (L.far - hp.far) * k; }
    const lt = CINE.lights ?? LIGHTS[a];
    for (const [ref, i] of [[lA, 0], [lB, 1]] as [MutableRefObject<THREE.PointLight>, number][]) {
      const l = ref.current, [c, p, inten] = lt[i]; if (!l) continue;
      l.color.lerp(tmp.set(c), k); l.position.x += (p[0] - l.position.x) * k; l.position.y += (p[1] - l.position.y) * k; l.position.z += (p[2] - l.position.z) * k; l.intensity += (inten - l.intensity) * k;
    }
  });
  return (<>
    <pointLight ref={lA} position={[0, 5, -3]} intensity={40} distance={90} decay={2} color="#ffb878" />
    <pointLight ref={lB} position={[0, 4, 4]} intensity={14} distance={40} decay={2} color="#9ab0ff" />
  </>);
}

/* ---------------- Hedwig: flies in from far away and lands on a perch beside her ---------------- */
const PERCH = new THREE.Vector3(1.75, 0.95, 1.25);
function Owl() {
  const at = useGame(s => s.hedwigAt);
  const g = useRef<THREE.Group>(null!), wl = useRef<THREE.Group>(null!), wr = useRef<THREE.Group>(null!), head = useRef<THREE.Group>(null!), eyes = useRef<THREE.Group>(null!), letter = useRef<THREE.Mesh>(null!), glow = useRef<THREE.Mesh>(null!);
  const t0 = useRef(-1), seen = useRef(at), landed = useRef(false), letterY = useRef(0);
  const S = useMemo(() => new THREE.Vector3(18, 10, -26), []), C1 = useMemo(() => new THREE.Vector3(11, 13, -9), []), C2 = useMemo(() => new THREE.Vector3(3, 6, 6), []);
  const p = useMemo(() => new THREE.Vector3(), []), q = useMemo(() => new THREE.Vector3(), []);
  const bez = (u: number, out: THREE.Vector3) => { const v = 1 - u; return out.set(v * v * v * S.x + 3 * v * v * u * C1.x + 3 * v * u * u * C2.x + u * u * u * PERCH.x, v * v * v * S.y + 3 * v * v * u * C1.y + 3 * v * u * u * C2.y + u * u * u * PERCH.y + 0.18, v * v * v * S.z + 3 * v * v * u * C1.z + 3 * v * u * u * C2.z + u * u * u * PERCH.z); };
  useEffect(() => { if (at !== seen.current) { seen.current = at; t0.current = -1; landed.current = false; } }, [at]);
  useFrame(({ clock }, dt) => {
    if (!g.current) return;
    const T = clock.elapsedTime, DUR = 8;
    if (t0.current < 0 && seen.current === at && !landed.current) { t0.current = T; hpOwl('screech'); }
    const u = t0.current < 0 ? 1 : Math.min(1, (T - t0.current) / DUR);
    const e = u * u * (3 - 2 * u) * 0.35 + u * 0.65;   // a gentle ease
    if (u < 1) {
      bez(e, p); bez(Math.min(1, e + 0.01), q); g.current.position.copy(p);
      const d = q.sub(p); const yaw = Math.atan2(d.x, d.z), pitch = -Math.atan2(d.y, Math.hypot(d.x, d.z));
      g.current.rotation.set(pitch * 0.7 + (u > 0.88 ? -(u - 0.88) * 5 : 0), yaw, Math.sin(T * 0.9) * 0.18);
      const f = Math.sin(T * (u > 0.9 ? 9 : 7)) * (u > 0.93 ? 0.9 : 0.75);
      wl.current.rotation.z = f; wr.current.rotation.z = -f;
      if (letter.current) { letter.current.visible = true; letter.current.position.set(0, 0.06, 0.22); letter.current.rotation.set(0.3, 0, 0.2); }
      landed.current = false; letterY.current = 0;
    } else {
      // perched: little head turns, blinks, wing ruffles
      if (!landed.current) { landed.current = true; letterY.current = 0.001; hpOwl('hoot'); }
      g.current.position.set(PERCH.x, PERCH.y + 0.18 + Math.sin(T * 1.6) * 0.004, PERCH.z);
      g.current.rotation.set(0, -0.9 + Math.sin(T * 0.25) * 0.2, 0);
      const ruffle = Math.max(0, Math.sin(T * 0.37)) ** 14;
      wl.current.rotation.z = -0.85 + ruffle * 0.5; wr.current.rotation.z = 0.85 - ruffle * 0.5;
      head.current.rotation.y = Math.sin(T * 0.6) * 0.9 + Math.sin(T * 0.23) * 0.5; head.current.rotation.z = Math.sin(T * 0.4) * 0.12;
      eyes.current.scale.y = (Math.sin(T * 1.1 + 2) > 0.985 || Math.sin(T * 0.7) > 0.992) ? 0.1 : 1;
      if (glow.current) (glow.current.material as THREE.MeshBasicMaterial).opacity = letterY.current >= 0.95 ? 0.3 + 0.25 * Math.sin(T * 3) : 0;
      // the letter drops from her beak and flutters to the ground
      if (letter.current) { letterY.current = Math.min(1, letterY.current + dt * 0.7); const l = letterY.current; letter.current.visible = true; letter.current.position.set(0.05 * l, 0.06 - l * 1.05, 0.22 + l * 0.25 + Math.sin(T * 3) * 0.02 * (1 - l)); letter.current.rotation.set(0.3 + l * 1.2, 0, 0.2 + Math.sin(T * 2.4) * 0.3 * (1 - l)); }
    }
  });
  const white = '#f6f6f8', spot = '#2a2a32';
  return (<>
    <mesh position={[PERCH.x, PERCH.y / 2 - 0.02, PERCH.z]}><cylinderGeometry args={[0.07, 0.09, PERCH.y, 8]} /><meshStandardMaterial color="#5a3a24" roughness={1} /></mesh>
    <mesh position={[PERCH.x, PERCH.y + 0.02, PERCH.z]} rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[0.03, 0.03, 0.5, 8]} /><meshStandardMaterial color="#6a4a2c" roughness={1} /></mesh>
    <group ref={g} position={[18, 10, -26]}>
      <mesh scale={[0.16, 0.24, 0.15]} rotation={[0.35, 0, 0]}><sphereGeometry args={[1, 14, 12]} /><meshStandardMaterial color={white} roughness={0.9} emissive="#ffffff" emissiveIntensity={0.12} /></mesh>
      {[[-0.05, 0.06, 0.12], [0.06, -0.02, 0.13], [-0.02, -0.08, 0.12], [0.07, 0.1, 0.11]].map(([x, y, z], i) => <mesh key={i} position={[x, y, z]} scale={[0.02, 0.012, 0.01]}><sphereGeometry args={[1, 6, 5]} /><meshBasicMaterial color={spot} /></mesh>)}
      <group ref={head} position={[0, 0.27, 0.08]}>
        <mesh scale={[0.135, 0.125, 0.12]}><sphereGeometry args={[1, 14, 12]} /><meshStandardMaterial color={white} roughness={0.9} emissive="#ffffff" emissiveIntensity={0.12} /></mesh>
        <group ref={eyes}>{[-1, 1].map(s => <group key={s} position={[s * 0.055, 0.015, 0.1]}><mesh><sphereGeometry args={[0.034, 10, 8]} /><meshStandardMaterial color="#ffc820" emissive="#c89000" emissiveIntensity={0.6} /></mesh><mesh position={[0, 0, 0.027]}><sphereGeometry args={[0.016, 8, 6]} /><meshBasicMaterial color="#0a0a0a" /></mesh></group>)}</group>
        <mesh position={[0, -0.03, 0.12]} rotation={[Math.PI / 2, 0, 0]}><coneGeometry args={[0.02, 0.05, 6]} /><meshStandardMaterial color="#3a3a3a" /></mesh>
      </group>
      <group ref={wl} position={[0.12, 0.05, 0]}><mesh position={[0.2, 0, -0.03]} scale={[0.3, 0.025, 0.14]}><sphereGeometry args={[1, 10, 6]} /><meshStandardMaterial color={white} roughness={0.9} /></mesh></group>
      <group ref={wr} position={[-0.12, 0.05, 0]}><mesh position={[-0.2, 0, -0.03]} scale={[0.3, 0.025, 0.14]}><sphereGeometry args={[1, 10, 6]} /><meshStandardMaterial color={white} roughness={0.9} /></mesh></group>
      <mesh position={[0, -0.12, -0.22]} rotation={[0.5, 0, 0]} scale={[0.1, 0.02, 0.2]}><boxGeometry args={[1, 1, 1]} /><meshStandardMaterial color="#e8e8ee" /></mesh>
      {[-1, 1].map(s => <mesh key={s} position={[s * 0.05, -0.27, 0.01]}><cylinderGeometry args={[0.01, 0.01, 0.1, 5]} /><meshStandardMaterial color="#c8a050" /></mesh>)}
      <mesh ref={letter} position={[0, 0.06, 0.22]} visible={false}><boxGeometry args={[0.13, 0.015, 0.09]} /><meshStandardMaterial color="#f4ecd4" emissive="#ffeab0" emissiveIntensity={0.25} />
        {/* a soft glow so it can be found, and a generous tap target: tap the letter → a little message */}
        <mesh ref={glow} position={[0, 0.05, 0]} rotation={[-Math.PI / 2, 0, 0]}><planeGeometry args={[0.7, 0.7]} /><meshBasicMaterial map={radialTex('rgba(255,236,170,1)')} transparent opacity={0.5} depthWrite={false} blending={THREE.AdditiveBlending} /></mesh>
        <mesh onClick={e => { e.stopPropagation(); const g = get(); if (g.world !== 'hogwarts' || g.cine || letterY.current < 0.95) return; try { sfx('chime'); } catch { /* */ } hpSparkle(6); set({ letterMsg: nextLetter(), letterKey: g.letterKey + 1 }); }}><sphereGeometry args={[0.75, 8, 6]} /><meshBasicMaterial transparent opacity={0} depthWrite={false} /></mesh>
      </mesh>
    </group>
  </>);
}

/* ---------------- the castle: a Hogwarts-style silhouette on a cliff ---------------- */
export function Castle3D({ z = -88, s = 1.5, winter = false }: { z?: number; s?: number; winter?: boolean }) {
  const win = useRef<THREE.InstancedMesh>(null!), wm = useRef<THREE.MeshBasicMaterial>(null!), flags = useRef<THREE.Mesh[]>([]);
  const towers = useMemo(() => ([[0, 0, 5, 26, 10], [-10, 2, 3.2, 20, 8], [10, 2, 3.2, 22, 9], [-20, -2, 3.6, 16, 7], [20, -3, 3.6, 17, 7.5], [-30, 0, 2.6, 13, 6], [30, 0, 2.6, 12, 6], [0, -8, 4, 34, 13], [-14, -10, 3, 28, 11], [15, -9, 3, 30, 12], [-40, 2, 2.2, 10, 5], [41, 1, 2.4, 11, 5.5]] as number[][]), []);
  const winPts = useMemo(() => { const out: [number, number, number][] = []; towers.forEach(([x, tz, r, h]) => { for (let k = 0; k < 8; k++) out.push([x + Math.sin(-1 + k * 0.28) * r * 1.01, 18 + h * (0.25 + (k % 4) * 0.18), tz + Math.cos(-1 + k * 0.28) * r * 1.01]); }); return out.slice(0, 130); }, [towers]);
  const cliff = useMemo(() => Array.from({ length: 6 }, (_, i) => ({ x: -46 + i * 18 + rnd(-4, 4), r: rnd(16, 26), h: rnd(22, 30) })), []);
  useEffect(() => { const d = new THREE.Object3D(); winPts.forEach((p, i) => { d.position.set(...p); d.scale.set(0.5, 0.9, 0.3); d.rotation.set(0, 0, 0); d.updateMatrix(); win.current.setMatrixAt(i, d.matrix); }); for (let i = winPts.length; i < 130; i++) { d.position.set(0, -80, 0); d.updateMatrix(); win.current.setMatrixAt(i, d.matrix); } win.current.instanceMatrix.needsUpdate = true; }, [winPts]);
  useFrame(({ clock }) => { const T = clock.elapsedTime; if (wm.current) wm.current.color.setHSL(0.1, 0.9, 0.62 + 0.05 * Math.sin(T * 3)); flags.current.forEach((f, i) => { if (f) f.rotation.y = Math.sin(T * 2.4 + i) * 0.4; }); });
  return (
    <group position={[0, 0, z]} scale={s}>
      {cliff.map((c, i) => <mesh key={i} position={[c.x, c.h / 2 - 3, rnd(-2, 4)]}><coneGeometry args={[c.r, c.h, 7]} /><meshStandardMaterial color={winter ? '#8a92a6' : '#2c2c38'} flatShading roughness={1} /></mesh>)}
      <mesh position={[0, 21, 3]}><boxGeometry args={[78, 7, 6]} /><meshStandardMaterial color="#8a8478" roughness={0.95} emissive="#201c18" emissiveIntensity={0.3} /></mesh>
      <mesh position={[-22, 23, 6]}><boxGeometry args={[18, 9, 6]} /><meshStandardMaterial color="#948e82" roughness={0.95} emissive="#201c18" emissiveIntensity={0.3} /></mesh>
      <mesh position={[-22, 29, 6]} rotation={[0, 0, Math.PI / 4]} scale={[1, 1, 1]}><boxGeometry args={[7, 7, 6.2]} /><meshStandardMaterial color="#3a4a6a" roughness={0.8} /></mesh>
      {towers.map(([x, tz, r, h, rh], i) => <group key={i} position={[x, 18, tz]}>
        <mesh position={[0, h / 2, 0]}><cylinderGeometry args={[r * 0.9, r * 1.08, h, 12]} /><meshStandardMaterial color="#8e887c" roughness={0.95} emissive="#201c18" emissiveIntensity={0.3} /></mesh>
        <mesh position={[0, h + rh / 2, 0]}><coneGeometry args={[r * 1.3, rh, 12]} /><meshStandardMaterial color="#3a4a6a" roughness={0.7} emissive="#101828" emissiveIntensity={0.3} /></mesh>
        {winter && <mesh position={[0, h + rh * 0.62, 0]}><coneGeometry args={[r * 0.8, rh * 0.5, 12]} /><meshStandardMaterial color="#f4f8ff" roughness={1} /></mesh>}
        <mesh ref={m => { if (m) flags.current[i] = m; }} position={[0.4, h + rh + 0.9, 0]}><planeGeometry args={[1.6, 0.9]} /><meshBasicMaterial color={i % 2 ? house.red : house.green} side={THREE.DoubleSide} /></mesh>
      </group>)}
      <mesh position={[41, 13, 0]} rotation={[0, 0, 0]}><boxGeometry args={[26, 0.6, 2.2]} /><meshStandardMaterial color="#5a3a24" roughness={1} /></mesh>
      <mesh position={[41, 15.2, 0]}><boxGeometry args={[26, 4, 2.4]} /><meshStandardMaterial color="#4a3020" roughness={1} transparent opacity={0.9} /></mesh>
      <instancedMesh ref={win} args={[undefined, undefined, 130]} frustumCulled={false}><boxGeometry args={[1, 1, 1]} /><meshBasicMaterial ref={wm} color="#ffcf80" /></instancedMesh>
    </group>
  );
}

/* ---------------- brooms ---------------- */
export function Rider({ c1, c2, scarf = false }: { c1: string; c2: string; scarf?: boolean }) {
  return (<>
    <mesh rotation={[Math.PI / 2, 0, 0]} position={[0, 0, 0]}><cylinderGeometry args={[0.03, 0.03, 1.5, 6]} /><meshStandardMaterial color="#6a4a2c" roughness={1} /></mesh>
    <mesh position={[0, 0, -0.9]} rotation={[-Math.PI / 2, 0, 0]}><coneGeometry args={[0.13, 0.5, 8]} /><meshStandardMaterial color="#8a6a3a" roughness={1} /></mesh>
    <mesh position={[0, 0.34, -0.06]} rotation={[0.35, 0, 0]}><capsuleGeometry args={[0.15, 0.32, 4, 8]} /><meshStandardMaterial color="#1a1a24" roughness={0.9} /></mesh>
    <mesh position={[0, 0.66, 0.02]}><sphereGeometry args={[0.1, 10, 8]} /><meshStandardMaterial color="#e8c4a0" /></mesh>
    <mesh position={[0, 0.7, -0.02]} scale={[1, 0.8, 1]}><sphereGeometry args={[0.105, 10, 8, 0, Math.PI * 2, 0, 1.7]} /><meshStandardMaterial color="#2a1c14" /></mesh>
    <mesh position={[0, 0.1, 0.14]} rotation={[1.0, 0, 0.1]}><capsuleGeometry args={[0.035, 0.34, 3, 6]} /><meshStandardMaterial color="#1a1a24" /></mesh>
    <mesh position={[0.1, 0.4, 0.2]} rotation={[1.2, 0, -0.3]}><capsuleGeometry args={[0.035, 0.3, 3, 6]} /><meshStandardMaterial color="#1a1a24" /></mesh>
    <mesh position={[-0.1, 0.4, 0.2]} rotation={[1.2, 0, 0.3]}><capsuleGeometry args={[0.035, 0.3, 3, 6]} /><meshStandardMaterial color="#1a1a24" /></mesh>
    <mesh position={[0, 0.54, 0.04]} rotation={[Math.PI / 2, 0, 0]}><torusGeometry args={[0.1, 0.035, 6, 12]} /><meshStandardMaterial color={c1} /></mesh>
    <mesh position={[0, 0.5, -0.12]} rotation={[0.3, 0, 0]} scale={[1, 1, 1]}><boxGeometry args={[0.08, 0.42, 0.02]} /><meshStandardMaterial color={c2} /></mesh>
    {scarf && <mesh position={[0, 0.54, -0.3]} rotation={[0.2, 0, 0]}><boxGeometry args={[0.09, 0.03, 0.5]} /><meshStandardMaterial color={c1} /></mesh>}
  </>);
}
/** students on brooms circling the castle (grounds) */
function BroomFlyers({ n = 7, winter = false }: { n?: number; winter?: boolean }) {
  const grp = useRef<THREE.Group[]>([]), P = useMemo(() => Array.from({ length: n }, (_, i) => ({ sp: rnd(0.12, 0.26) * (i % 2 ? 1 : -1), ph: rnd(0, 6.3), cx: rnd(-6, 6), rx: rnd(26, 46), rz: rnd(10, 22), cy: rnd(9, 16), ay: rnd(1.5, 4), c1: pickOf([house.red, house.green, house.blue, house.yellow]), c2: pickOf([house.gold, house.silver, house.bronze, house.black]) })), [n]);
  const a = useMemo(() => new THREE.Vector3(), []), b = useMemo(() => new THREE.Vector3(), []);
  const pos = (p: typeof P[number], t: number, out: THREE.Vector3) => { const an = t * p.sp + p.ph; return out.set(p.cx + Math.cos(an) * p.rx, p.cy + Math.sin(an * 2) * p.ay, -42 + Math.sin(an) * p.rz); };
  useFrame(({ clock }) => { const T = clock.elapsedTime; grp.current.forEach((g, i) => { if (!g) return; pos(P[i], T, a); pos(P[i], T + 0.4, b); g.position.copy(a); g.lookAt(b); g.rotation.z = Math.sin(T * 0.7 + P[i].ph) * 0.25; }); });
  return <>{P.map((p, i) => <group key={i} ref={g => { if (g) grp.current[i] = g; }} scale={1.6}><Rider c1={p.c1} c2={p.c2} scarf={winter} /></group>)}</>;
}

/* ---------------- falling snow (winter) ---------------- */
export function Snowfall({ n = 480, box = [-16, 16, -22, 8, 10] as number[] }) {
  const ref = useRef<THREE.InstancedMesh>(null!), dummy = useMemo(() => new THREE.Object3D(), []);
  const F = useMemo(() => Array.from({ length: n }, () => ({ x: rnd(box[0], box[1]), y: rnd(0, box[4]), z: rnd(box[2], box[3]), v: rnd(0.5, 1.1), ph: rnd(0, 6.3) })), [n, box]);
  useFrame(({ clock }, dt) => { dt = Math.min(dt, 0.05); const T = clock.elapsedTime; F.forEach((f, i) => { f.y -= f.v * dt; if (f.y < 0) { f.y = box[4]; f.x = rnd(box[0], box[1]); f.z = rnd(box[2], box[3]); } dummy.position.set(f.x + Math.sin(T * 0.8 + f.ph) * 0.35, f.y, f.z); dummy.scale.setScalar(0.03 + (i % 3) * 0.008); dummy.updateMatrix(); ref.current.setMatrixAt(i, dummy.matrix); }); ref.current.instanceMatrix.needsUpdate = true; });
  return <instancedMesh ref={ref} args={[undefined, undefined, n]} frustumCulled={false}><sphereGeometry args={[1, 5, 4]} /><meshBasicMaterial color="#ffffff" /></instancedMesh>;
}

/* ---------------- AREA 1: the grounds, Black Lake and Hagrid's hut ---------------- */
export function Grounds({ winter }: { winter: boolean }) {
  const boats = useRef<THREE.Group[]>([]), smoke = useRef<THREE.InstancedMesh>(null!), willow = useRef<THREE.Group[]>([]), eyes = useRef<THREE.InstancedMesh>(null!), motes = useRef<THREE.InstancedMesh>(null!), refl = useRef<THREE.InstancedMesh>(null!);
  const dummy = useMemo(() => new THREE.Object3D(), []);
  const B = useMemo(() => Array.from({ length: 7 }, (_, i) => ({ x: -30 + i * 9, z: rnd(-34, -22), sp: rnd(0.35, 0.6), ph: rnd(0, 6.3) })), []);
  const SM = useMemo(() => Array.from({ length: 28 }, () => ({ y: rnd(0, 3), ph: rnd(0, 3), v: rnd(0.35, 0.6) })), []);
  const M = useMemo(() => Array.from({ length: 90 }, () => ({ x: rnd(-16, 16), y: rnd(0.3, 4), z: rnd(-22, 4), ph: rnd(0, 6.3), sp: rnd(0.3, 0.9) })), []);
  const trees = useMemo(() => Array.from({ length: 44 }, (_, i) => { const sd = i % 2 ? 1 : -1; return { x: sd * rnd(22, 52), z: rnd(-46, -8), h: rnd(8, 16) }; }), []);
  const E = useMemo(() => Array.from({ length: 9 }, () => ({ x: (Math.random() < 0.5 ? -1 : 1) * rnd(20, 30), y: rnd(0.8, 2), z: rnd(-30, -12), ph: rnd(0, 6.3) })), []);
  const rf = useMemo(() => Array.from({ length: 60 }, () => ({ x: rnd(-50, 50), z: rnd(-78, -62) })), []);
  useFrame(({ clock }, dt) => {
    dt = Math.min(dt, 0.05); const T = clock.elapsedTime;
    boats.current.forEach((g, i) => { if (!g) return; const b = B[i]; b.x += b.sp * dt; if (b.x > 40) b.x = -40; g.position.set(b.x, 0.05 + Math.sin(T * 1.2 + b.ph) * 0.04, b.z); g.rotation.z = Math.sin(T * 0.9 + b.ph) * 0.04; });
    SM.forEach((s, i) => { s.y += s.v * dt; if (s.y > 4.5) s.y = 0; const u = s.y / 4.5; dummy.position.set(-7.6 + Math.sin(T * 0.6 + s.ph) * 0.3 + u * 1.4, 4.2 + s.y, -7 + u * -0.6); dummy.scale.setScalar(0.12 + u * 0.5); dummy.updateMatrix(); smoke.current.setMatrixAt(i, dummy.matrix); }); smoke.current.instanceMatrix.needsUpdate = true;
    willow.current.forEach((g, i) => { if (!g) return; const whip = Math.max(0, Math.sin(T * 0.45 + i)) ** 12; g.rotation.z = Math.sin(T * 0.8 + i * 1.3) * 0.18 + (i % 2 ? 1 : -1) * whip * 0.9; g.rotation.x = Math.cos(T * 0.6 + i) * 0.12; });
    E.forEach((e, i) => { const on = Math.sin(T * 0.5 + e.ph) > 0.8; dummy.position.set(e.x, e.y, e.z); dummy.scale.setScalar(on ? 0.09 : 0.0001); dummy.updateMatrix(); eyes.current.setMatrixAt(i * 2, dummy.matrix); dummy.position.x += 0.35; dummy.updateMatrix(); eyes.current.setMatrixAt(i * 2 + 1, dummy.matrix); }); eyes.current.instanceMatrix.needsUpdate = true;
    M.forEach((m, i) => { dummy.position.set(m.x + Math.sin(T * m.sp + m.ph) * 0.6, m.y + Math.sin(T * 0.7 + m.ph) * 0.3, m.z); dummy.scale.setScalar(0.035 * (0.6 + 0.4 * Math.sin(T * 3 + m.ph))); dummy.updateMatrix(); motes.current.setMatrixAt(i, dummy.matrix); }); motes.current.instanceMatrix.needsUpdate = true;
    rf.forEach((r, i) => { dummy.position.set(r.x, 0.06, r.z); dummy.rotation.set(-Math.PI / 2, 0, 0); dummy.scale.set(0.5 + 0.12 * Math.sin(T * 2 + i), 3 + Math.sin(T * 1.6 + i * 1.7), 1); dummy.updateMatrix(); refl.current.setMatrixAt(i, dummy.matrix); }); refl.current.instanceMatrix.needsUpdate = true;
  });
  return (<>
    <Sky />
    <mesh position={[0, 8, -140]}><planeGeometry args={[320, 80]} /><meshBasicMaterial map={radialTex('rgba(255,150,90,.65)')} transparent depthWrite={false} blending={THREE.AdditiveBlending} fog={false} /></mesh>
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, -10]} receiveShadow><planeGeometry args={[240, 150]} /><meshStandardMaterial map={grassTex()} color={winter ? '#e8f0ff' : '#ffffff'} roughness={1} /></mesh>
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.03, -48]} scale={[70, 32, 1]}><circleGeometry args={[1, 56]} /><meshStandardMaterial color={winter ? '#bcd4e8' : '#0a2a3a'} emissive={winter ? '#4a6a8a' : '#0a3a50'} emissiveIntensity={0.5} roughness={winter ? 0.3 : 0.08} metalness={0.3} /></mesh>
    <instancedMesh ref={refl} args={[undefined, undefined, 60]} frustumCulled={false}><planeGeometry args={[1, 1]} /><meshBasicMaterial color="#ffc070" transparent opacity={0.4} depthWrite={false} blending={THREE.AdditiveBlending} /></instancedMesh>
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.02, 3.5]}><planeGeometry args={[6, 30]} /><meshStandardMaterial map={stoneTex('#6a6256', '#5a5246', [2, 10])} roughness={1} /></mesh>
    <Castle3D winter={winter} />
    {/* boats with lanterns */}
    {B.map((b, i) => <group key={i} ref={g => { if (g) boats.current[i] = g; }} position={[b.x, 0.05, b.z]}>
      <mesh scale={[1, 0.35, 0.45]}><sphereGeometry args={[0.8, 12, 8]} /><meshStandardMaterial color="#4a2e1c" roughness={1} /></mesh>
      <mesh position={[0, 0.5, 0]}><cylinderGeometry args={[0.012, 0.012, 0.6, 5]} /><meshStandardMaterial color="#3a2a1a" /></mesh>
      <mesh position={[0, 0.82, 0]}><sphereGeometry args={[0.1, 10, 8]} /><meshBasicMaterial color="#ffd070" /></mesh>
      <mesh position={[0, 0.82, 0]}><sphereGeometry args={[0.42, 10, 8]} /><meshBasicMaterial color="#ffb040" transparent opacity={0.22} depthWrite={false} blending={THREE.AdditiveBlending} /></mesh>
    </group>)}
    {/* a round stone hut with a thatched roof and a pumpkin patch */}
    <group position={[-9, 0, -7]}>
      <mesh position={[0, 1.2, 0]} castShadow><cylinderGeometry args={[1.8, 2, 2.4, 14]} /><meshStandardMaterial map={stoneTex('#8a8478', '#7a7468', [4, 2])} roughness={1} /></mesh>
      <mesh position={[0, 3.2, 0]}><coneGeometry args={[2.6, 2.4, 14]} /><meshStandardMaterial color="#7a5a2c" flatShading roughness={1} /></mesh>
      {winter && <mesh position={[0, 3.6, 0]}><coneGeometry args={[2.2, 1.7, 14]} /><meshStandardMaterial color="#f4f8ff" roughness={1} /></mesh>}
      <mesh position={[0.9, 3.7, 0.2]}><boxGeometry args={[0.5, 1.4, 0.5]} /><meshStandardMaterial color="#6a6256" roughness={1} /></mesh>
      <mesh position={[0, 0.9, 1.95]}><boxGeometry args={[0.85, 1.5, 0.1]} /><meshStandardMaterial color="#4a2e1c" /></mesh>
      <mesh position={[1.1, 1.5, 1.35]} rotation={[0, 0.6, 0]}><planeGeometry args={[0.5, 0.5]} /><meshBasicMaterial color="#ffb040" /></mesh>
      {Array.from({ length: 9 }, (_, i) => <mesh key={i} position={[-3 + (i % 3) * 0.7, 0.2, 2.6 + Math.floor(i / 3) * 0.7]} scale={[0.32, 0.26, 0.32]}><sphereGeometry args={[1, 10, 8]} /><meshStandardMaterial color="#e8761a" roughness={0.8} /></mesh>)}
    </group>
    <instancedMesh ref={smoke} args={[undefined, undefined, 28]} frustumCulled={false}><sphereGeometry args={[1, 8, 6]} /><meshBasicMaterial color="#9a9aa6" transparent opacity={0.3} depthWrite={false} /></instancedMesh>
    {/* the swinging, whipping willow */}
    <group position={[10.5, 0, -9]}>
      <mesh position={[0, 2.4, 0]} castShadow><cylinderGeometry args={[0.8, 1.2, 4.8, 9]} /><meshStandardMaterial color="#3a2a1c" roughness={1} flatShading /></mesh>
      {Array.from({ length: 8 }, (_, i) => <group key={i} ref={g => { if (g) willow.current[i] = g; }} position={[0, 4.4, 0]} rotation={[0, (i / 8) * Math.PI * 2, 0.6]}>
        <mesh position={[0, 1.7, 0]}><cylinderGeometry args={[0.1, 0.2, 3.4, 6]} /><meshStandardMaterial color="#3a2a1c" flatShading roughness={1} /></mesh>
        <mesh position={[0, 3.5, 0]} scale={[1, 1.2, 1]}><icosahedronGeometry args={[0.7, 0]} /><meshStandardMaterial color={winter ? '#e8f0ff' : '#2a5a2a'} flatShading roughness={1} /></mesh>
      </group>)}
    </group>
    {/* the dark forest edge */}
    {trees.map((t, i) => <group key={i} position={[t.x, 0, t.z]}><mesh position={[0, t.h * 0.2, 0]}><cylinderGeometry args={[0.3, 0.45, t.h * 0.4, 6]} /><meshStandardMaterial color="#1a120c" /></mesh>{[0, 1, 2].map(j => <mesh key={j} position={[0, t.h * (0.35 + j * 0.22), 0]}><coneGeometry args={[2.2 - j * 0.6, t.h * 0.42, 7]} /><meshStandardMaterial color={winter ? '#c8d8e8' : '#0e2a1c'} flatShading roughness={1} /></mesh>)}</group>)}
    <instancedMesh ref={eyes} args={[undefined, undefined, 18]} frustumCulled={false}><sphereGeometry args={[1, 6, 5]} /><meshBasicMaterial color="#ffe060" /></instancedMesh>
    <instancedMesh ref={motes} args={[undefined, undefined, 90]} frustumCulled={false}><sphereGeometry args={[1, 6, 5]} /><meshBasicMaterial color="#ffe9a0" blending={THREE.AdditiveBlending} transparent /></instancedMesh>
    {[-1, 1].map(sd => [0, 1, 2].map(k => <group key={`${sd}${k}`} position={[sd * 3.3, 0, 2 - k * 4.5]}><mesh position={[0, 1.2, 0]}><cylinderGeometry args={[0.04, 0.05, 2.4, 6]} /><meshStandardMaterial color="#1a1a22" /></mesh><mesh position={[0, 2.5, 0]}><sphereGeometry args={[0.14, 10, 8]} /><meshBasicMaterial color="#ffe0a0" /></mesh><mesh position={[0, 2.5, 0]}><sphereGeometry args={[0.5, 10, 8]} /><meshBasicMaterial color="#ffc070" transparent opacity={0.2} depthWrite={false} blending={THREE.AdditiveBlending} /></mesh></group>))}
    <BroomFlyers n={7} winter={winter} />
    {winter && <><mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.04, -10]}><planeGeometry args={[240, 150]} /><meshStandardMaterial color="#f4f8ff" roughness={1} transparent opacity={0.92} depthWrite={false} /></mesh><Snowfall /></>}
  </>);
}

/* ---------------- AREA 3: the platform with the scarlet steam train ---------------- */
export function Platform({ winter }: { winter: boolean }) {
  const steam = useRef<THREE.InstancedMesh>(null!), rods = useRef<THREE.Group[]>([]), lampM = useRef<THREE.MeshBasicMaterial>(null!), cwin = useRef<THREE.InstancedMesh>(null!);
  const dummy = useMemo(() => new THREE.Object3D(), []);
  const ST = useMemo(() => Array.from({ length: 36 }, () => ({ y: rnd(0, 6), ph: rnd(0, 6), v: rnd(0.8, 1.5) })), []);
  const CW = useMemo(() => { const out: [number, number][] = []; for (let c = 0; c < 3; c++) for (let w = 0; w < 7; w++) out.push([-4 - c * 7.6 + 2 + (w - 3) * 0.95, 1.9]); return out; }, []);
  useEffect(() => { CW.forEach(([x, y], i) => { dummy.position.set(x - 4, y - 0.9, -8.25); dummy.scale.set(0.6, 0.8, 0.05); dummy.updateMatrix(); cwin.current.setMatrixAt(i, dummy.matrix); }); cwin.current.instanceMatrix.needsUpdate = true; }, [CW, dummy]);
  useFrame(({ clock }, dt) => {
    dt = Math.min(dt, 0.05); const T = clock.elapsedTime;
    ST.forEach((s, i) => { s.y += s.v * dt; if (s.y > 7) s.y = 0; const u = s.y / 7; dummy.position.set(8.6 + u * -2 + Math.sin(T + s.ph) * 0.4, -0.9 + 4.2 + s.y, -9.5); dummy.scale.setScalar(0.25 + u * 1.6); dummy.updateMatrix(); steam.current.setMatrixAt(i, dummy.matrix); }); steam.current.instanceMatrix.needsUpdate = true;
    rods.current.forEach((g, i) => { if (g) g.position.x = Math.sin(T * 1.2 + i) * 0.12; });
    if (lampM.current) lampM.current.color.setHSL(0.1, 0.9, 0.66 + 0.04 * Math.sin(T * 5));
  });
  return (<>
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.9, -9.5]}><planeGeometry args={[120, 6]} /><meshStandardMaterial color="#2a2622" roughness={1} /></mesh>
    {[-0.7, 0.7].map(z => <mesh key={z} position={[0, -0.85, -9.5 + z]}><boxGeometry args={[120, 0.08, 0.1]} /><meshStandardMaterial color="#6a6a74" metalness={0.4} roughness={0.5} /></mesh>)}
    <mesh position={[0, -0.2, 0]} receiveShadow><boxGeometry args={[80, 0.4, 18]} /><meshStandardMaterial map={woodTex([16, 4])} roughness={0.9} /></mesh>
    <mesh position={[0, -0.5, -6.4]}><boxGeometry args={[80, 0.8, 0.4]} /><meshStandardMaterial color="#3a3a42" roughness={1} /></mesh>
    {/* the locomotive and carriages */}
    <group position={[4, -0.9, -9.5]}>
      <mesh position={[3.8, 2.3, 0]} rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[1.1, 1.1, 6, 20]} /><meshStandardMaterial color="#a81c1c" roughness={0.4} metalness={0.2} emissive="#3a0808" emissiveIntensity={0.3} /></mesh>
      <mesh position={[7.2, 2.3, 0]} rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[1.12, 1.12, 0.8, 20]} /><meshStandardMaterial color="#1a1a1e" roughness={0.6} /></mesh>
      <mesh position={[6.4, 3.9, 0]}><cylinderGeometry args={[0.38, 0.38, 1.3, 10]} /><meshStandardMaterial color="#1a1a1e" /></mesh><mesh position={[6.4, 4.7, 0]}><cylinderGeometry args={[0.55, 0.38, 0.4, 10]} /><meshStandardMaterial color="#1a1a1e" /></mesh>
      <mesh position={[4.4, 3.6, 0]}><sphereGeometry args={[0.4, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2]} /><meshStandardMaterial color="#d8b050" metalness={0.5} roughness={0.3} /></mesh>
      <mesh position={[0.5, 2.6, 0]}><boxGeometry args={[2.6, 3.0, 2.4]} /><meshStandardMaterial color="#8a1414" roughness={0.6} /></mesh>
      <mesh position={[0.5, 4.25, 0]}><boxGeometry args={[3, 0.3, 2.8]} /><meshStandardMaterial color="#1a1a1e" /></mesh>
      <mesh position={[0.4, 2.9, 1.22]}><planeGeometry args={[1.1, 0.9]} /><meshBasicMaterial color="#ffcf80" /></mesh>
      {[1.2, 3.0, 4.8].map((x, i) => <group key={x}><mesh position={[x + 1, 0.9, 1.2]} rotation={[Math.PI / 2, 0, 0]}><cylinderGeometry args={[0.9, 0.9, 0.18, 18]} /><meshStandardMaterial color="#1a1a1e" roughness={0.5} /></mesh><group ref={g => { if (g) rods.current[i] = g; }}><mesh position={[x + 1, 0.9, 1.34]}><boxGeometry args={[0.1, 0.1, 0.06]} /><meshStandardMaterial color="#d8d8e0" metalness={0.6} /></mesh></group></group>)}
      <mesh position={[-3, 1.5, 0]}><boxGeometry args={[3.2, 1.8, 2.3]} /><meshStandardMaterial color="#14141a" /></mesh>
      {[0, 1, 2].map(c => <group key={c} position={[-7.6 * (c + 1) - 1.4, 0, 0]}>
        <mesh position={[0, 1.9, 0]}><boxGeometry args={[7.2, 2.8, 2.4]} /><meshStandardMaterial color="#7a1420" roughness={0.6} /></mesh>
        <mesh position={[0, 3.45, 0]}><boxGeometry args={[7.3, 0.5, 2.5]} /><meshStandardMaterial color="#e8dcc0" /></mesh>
        <mesh position={[0, 1.3, 1.21]}><boxGeometry args={[7.2, 0.08, 0.03]} /><meshBasicMaterial color="#d8b050" /></mesh>
      </group>)}
    </group>
    <instancedMesh ref={cwin} args={[undefined, undefined, 21]} frustumCulled={false}><boxGeometry args={[1, 1, 1]} /><meshBasicMaterial color="#ffd890" /></instancedMesh>
    <instancedMesh ref={steam} args={[undefined, undefined, 36]} frustumCulled={false}><sphereGeometry args={[1, 8, 6]} /><meshBasicMaterial color="#f0f0f4" transparent opacity={0.45} depthWrite={false} /></instancedMesh>
    {/* the brick gateway with its sign, and a trolley with trunks + an owl cage */}
    {[-1, 1].map(s => <mesh key={s} position={[-9 + s * 1.9, 3.4, -3.6]}><boxGeometry args={[1.2, 6.8, 1.2]} /><meshStandardMaterial map={brickTex([1, 4])} roughness={1} /></mesh>)}
    <mesh position={[-9, 7.1, -3.6]}><boxGeometry args={[5, 0.9, 1.3]} /><meshStandardMaterial map={brickTex([4, 1])} roughness={1} /></mesh>
    <mesh position={[-9, 5.6, -3.0]}><planeGeometry args={[2.6, 1.3]} /><meshBasicMaterial map={signTex('9¾')} /></mesh>
    <mesh position={[-9, 2.6, -3.9]}><planeGeometry args={[2.6, 5.2]} /><meshBasicMaterial map={radialTex('rgba(255,230,170,.55)')} transparent depthWrite={false} blending={THREE.AdditiveBlending} /></mesh>
    <group position={[-5.6, 0, -1.4]}>
      <mesh position={[0, 0.5, 0]}><boxGeometry args={[1.4, 0.08, 0.8]} /><meshStandardMaterial color="#3a3a44" /></mesh>
      {[-0.55, 0.55].map(x => [0, 1].map(zz => <mesh key={`${x}${zz}`} position={[x, 0.22, -0.3 + zz * 0.6]} rotation={[Math.PI / 2, 0, 0]}><cylinderGeometry args={[0.2, 0.2, 0.06, 10]} /><meshStandardMaterial color="#1a1a1e" /></mesh>))}
      <mesh position={[-0.3, 0.9, 0]}><boxGeometry args={[0.7, 0.6, 0.6]} /><meshStandardMaterial color="#5a3a24" /></mesh><mesh position={[0.35, 0.8, 0.05]}><boxGeometry args={[0.5, 0.4, 0.5]} /><meshStandardMaterial color="#3a4a2a" /></mesh>
      <mesh position={[0.1, 1.35, 0]}><cylinderGeometry args={[0.25, 0.25, 0.5, 10, 1, true]} /><meshStandardMaterial color="#d8c070" metalness={0.4} side={THREE.DoubleSide} wireframe /></mesh>
    </group>
    {/* station roof, lamps */}
    {Array.from({ length: 7 }, (_, i) => <mesh key={i} position={[-18 + i * 6, 8.2, -4]} rotation={[0, 0, 0]}><torusGeometry args={[7.5, 0.12, 6, 28, Math.PI]} /><meshStandardMaterial color="#1a1a22" roughness={0.6} /></mesh>)}
    {Array.from({ length: 6 }, (_, i) => <group key={i} position={[-15 + i * 6, 0, -5.4]}><mesh position={[0, 2, 0]}><cylinderGeometry args={[0.05, 0.07, 4, 8]} /><meshStandardMaterial color="#14141c" /></mesh><mesh position={[0, 4.1, 0]}><sphereGeometry args={[0.22, 10, 8]} /><meshBasicMaterial ref={i === 0 ? lampM : undefined} color="#ffe0a0" /></mesh><mesh position={[0, 4.1, 0]}><sphereGeometry args={[0.9, 10, 8]} /><meshBasicMaterial color="#ffd080" transparent opacity={0.16} depthWrite={false} blending={THREE.AdditiveBlending} /></mesh></group>)}
    <mesh position={[0, 6, -22]}><planeGeometry args={[160, 40]} /><meshBasicMaterial map={radialTex('rgba(255,255,255,.55)')} transparent depthWrite={false} /></mesh>
    {winter && <><mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.03, 0]}><planeGeometry args={[80, 18]} /><meshStandardMaterial color="#f4f8ff" transparent opacity={0.55} depthWrite={false} roughness={1} /></mesh><Snowfall box={[-20, 20, -18, 8, 10]} /></>}
  </>);
}

/* ---------------- AREA 4: the pitch, with players and a darting golden snitch ---------------- */
function Pitch({ winter }: { winter: boolean }) {
  const players = useRef<THREE.Group[]>([]), snitch = useRef<THREE.Group>(null!), wings = useRef<THREE.Mesh[]>([]), trail = useRef<THREE.InstancedMesh>(null!), crowd = useRef<THREE.InstancedMesh>(null!), bl = useRef<THREE.Mesh[]>([]);
  const dummy = useMemo(() => new THREE.Object3D(), []), tmp = useMemo(() => new THREE.Color(), []);
  const sn = useRef({ p: new THREE.Vector3(0, 9, -26), tgt: new THREE.Vector3(0, 9, -26), t: 0, hist: Array.from({ length: 14 }, () => new THREE.Vector3(0, -50, 0)) });
  const P = useMemo(() => Array.from({ length: 14 }, (_, i) => ({ team: i % 2, sp: rnd(0.35, 0.8), ph: rnd(0, 6.3), ax: rnd(8, 22), az: rnd(6, 14), cy: rnd(6, 13), ay: rnd(2, 4) })), []);
  const CR = useMemo(() => Array.from({ length: 220 }, (_, i) => { const sd = i % 2 ? 1 : -1, k = Math.floor(i / 2); return { x: sd * (27 + (k % 4) * 1.3), y: 3 + (k % 4) * 1.5 + Math.floor(k / 28) * 0.1, z: -10 - (k % 28) * 1.4, ph: rnd(0, 6.3), c: pickOf([house.red, house.gold, house.green, house.silver, house.blue, '#f4f4f4']) }; }), []);
  useEffect(() => { CR.forEach((c, i) => crowd.current.setColorAt(i, tmp.set(c.c))); if (crowd.current.instanceColor) crowd.current.instanceColor.needsUpdate = true; }, [CR, tmp]);
  const a = useMemo(() => new THREE.Vector3(), []), b = useMemo(() => new THREE.Vector3(), []);
  useFrame(({ clock }, dt) => {
    dt = Math.min(dt, 0.05); const T = clock.elapsedTime, s = sn.current;
    P.forEach((p, i) => { const g = players.current[i]; if (!g) return; const an = T * p.sp + p.ph; a.set(Math.cos(an) * p.ax, p.cy + Math.sin(an * 1.7) * p.ay, -26 + Math.sin(an * 1.3) * p.az); const an2 = an + 0.3; b.set(Math.cos(an2) * p.ax, p.cy + Math.sin(an2 * 1.7) * p.ay, -26 + Math.sin(an2 * 1.3) * p.az); g.position.copy(a); g.lookAt(b); g.rotation.z = Math.sin(T + p.ph) * 0.3; });
    s.t -= dt; if (s.t <= 0) { s.t = rnd(0.9, 1.8); s.tgt.set(rnd(-20, 20), rnd(4, 15), rnd(-44, -14)); }
    s.p.lerp(s.tgt, 1 - Math.exp(-2.2 * dt)); if (snitch.current) { snitch.current.position.copy(s.p); wings.current.forEach((w, i) => { if (w) w.rotation.y = (i ? 1 : -1) * (0.5 + Math.sin(T * 40) * 0.5); }); }
    s.hist.unshift(s.hist.pop()!); s.hist[0].copy(s.p);
    s.hist.forEach((h, i) => { dummy.position.copy(h); dummy.scale.setScalar(0.12 * (1 - i / 14)); dummy.updateMatrix(); trail.current.setMatrixAt(i, dummy.matrix); }); trail.current.instanceMatrix.needsUpdate = true;
    bl.current.forEach((m, i) => { if (m) m.position.set(Math.cos(T * 0.9 + i * 3) * 18, 7 + Math.sin(T * 1.5 + i) * 4, -26 + Math.sin(T * 0.7 + i * 2) * 10); });
    CR.forEach((c, i) => { dummy.position.set(c.x, c.y + Math.max(0, Math.sin(T * 4 + c.ph)) * 0.18, c.z); dummy.scale.setScalar(0.34); dummy.rotation.set(0, 0, 0); dummy.updateMatrix(); crowd.current.setMatrixAt(i, dummy.matrix); }); crowd.current.instanceMatrix.needsUpdate = true;
  });
  const hoops = [[-5, 8], [0, 11], [5, 8]];
  return (<>
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, -10]} receiveShadow><planeGeometry args={[260, 200]} /><meshStandardMaterial map={grassTex([40, 40])} color={winter ? '#e8f0ff' : '#ffffff'} roughness={1} /></mesh>
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.02, -26]} scale={[24, 24, 1]}><ringGeometry args={[0.98, 1, 64]} /><meshBasicMaterial color="#f4f4f4" transparent opacity={0.7} /></mesh>
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.02, -26]}><ringGeometry args={[3, 3.2, 40]} /><meshBasicMaterial color="#f4f4f4" transparent opacity={0.7} /></mesh>
    {[-48, -4].map(z => <group key={z} position={[0, 0, z]}>{hoops.map(([x, h], i) => <group key={i} position={[x, 0, 0]}><mesh position={[0, h / 2, 0]}><cylinderGeometry args={[0.1, 0.12, h, 8]} /><meshStandardMaterial color="#d8b050" metalness={0.5} roughness={0.35} /></mesh><mesh position={[0, h + 1, 0]}><torusGeometry args={[1.2, 0.09, 8, 28]} /><meshStandardMaterial color="#e8c050" metalness={0.5} roughness={0.3} emissive="#7a5a10" emissiveIntensity={0.3} /></mesh></group>)}</group>)}
    {[-1, 1].map(sd => <group key={sd}>
      <mesh position={[sd * 30, 2.2, -26]}><boxGeometry args={[7, 4.4, 56]} /><meshStandardMaterial color="#7a5a3a" roughness={1} /></mesh>
      {Array.from({ length: 5 }, (_, i) => <group key={i} position={[sd * 33.5, 0, -6 - i * 10.5]}><mesh position={[0, 7, 0]}><cylinderGeometry args={[0.7, 0.8, 14, 8]} /><meshStandardMaterial color="#8a6a44" roughness={1} /></mesh><mesh position={[0, 15.2, 0]}><coneGeometry args={[2, 3.5, 8]} /><meshStandardMaterial color={i % 2 ? house.red : house.green} roughness={0.8} /></mesh><mesh position={[-sd * 1.8, 11, 0]}><planeGeometry args={[1.6, 5]} /><meshBasicMaterial color={i % 2 ? house.red : house.green} side={THREE.DoubleSide} /></mesh></group>)}
    </group>)}
    <instancedMesh ref={crowd} args={[undefined, undefined, 220]} frustumCulled={false}><sphereGeometry args={[1, 6, 5]} /><meshBasicMaterial /></instancedMesh>
    {P.map((p, i) => <group key={i} ref={g => { if (g) players.current[i] = g; }} scale={1.8}><Rider c1={p.team ? house.green : house.red} c2={p.team ? house.silver : house.gold} /></group>)}
    <group ref={snitch}><mesh><sphereGeometry args={[0.18, 12, 10]} /><meshStandardMaterial color="#f2c230" emissive="#c8901a" emissiveIntensity={1} /></mesh>{[0, 1].map(i => <mesh key={i} ref={m => { if (m) wings.current[i] = m; }} position={[i ? 0.2 : -0.2, 0, 0]}><planeGeometry args={[0.36, 0.1]} /><meshBasicMaterial color="#fff0b8" transparent opacity={0.85} side={THREE.DoubleSide} /></mesh>)}<mesh><sphereGeometry args={[0.6, 8, 6]} /><meshBasicMaterial color="#ffd870" transparent opacity={0.22} depthWrite={false} blending={THREE.AdditiveBlending} /></mesh></group>
    <instancedMesh ref={trail} args={[undefined, undefined, 14]} frustumCulled={false}><sphereGeometry args={[1, 6, 5]} /><meshBasicMaterial color="#ffd870" blending={THREE.AdditiveBlending} transparent /></instancedMesh>
    {[0, 1].map(i => <mesh key={i} ref={m => { if (m) bl.current[i] = m; }}><sphereGeometry args={[0.35, 10, 8]} /><meshStandardMaterial color="#1a1a1e" roughness={0.5} /></mesh>)}
    <Castle3D z={-120} s={2} winter={winter} />
    {winter && <><mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.04, -10]}><planeGeometry args={[260, 200]} /><meshStandardMaterial color="#f4f8ff" roughness={1} transparent opacity={0.8} depthWrite={false} /></mesh><Snowfall box={[-24, 24, -40, 8, 14]} n={420} /></>}
  </>);
}

/** PERF: when a new area appears, compile its shaders in the background (parallel, non-blocking) instead of stalling the first frames */
function WarmUp({ area }: { area: string }) {
  const { gl, scene, camera } = useThree();
  useEffect(() => { const id = window.setTimeout(() => { try { void (gl as any).compileAsync?.(scene, camera); } catch { /* */ } }, 30); return () => clearTimeout(id); }, [area, gl, scene, camera]);
  return null;
}

export function HogwartsSet() {
  const area = useGame(s => s.hpArea), winter = useGame(s => s.hpWinter), cine = useGame(s => s.cine), ch = useGame(s => s.cineCh);
  const explore = area === 'grounds' || area === 'hall' || area === 'platform' || area === 'pitch' || area === 'common' || area === 'chamber';
  return (<>
    <HpEnv />
    <WarmUp area={area} />
    {area === 'kings' && <KingsSet />}
    {area === 'carriage' && <CarriageSet />}
    {area === 'journey' && <OutdoorScene scene={ch} />}
    {area === 'shop' && <ShopSet />}
    {(area === 'grounds' || area === 'sky') && <Grounds winter={winter} />}
    {area === 'hall' && <GreatHall winter={winter} />}
    {area === 'platform' && <Platform winter={winter} />}
    {area === 'pitch' && <Pitch winter={winter} />}
    {area === 'common' && <CommonRoom winter={winter} />}
    {area === 'chamber' && <Chamber />}
    {explore && (!cine || ch === 'grounds') && <Owl />}
    <Npcs /><Trolley /><Wand id="wand0" /><Wand id="wand1" /><BroomProp id="broom0" /><BroomProp id="broom1" /><SparkBurst />
    <CinemaDriver />
  </>);
}
