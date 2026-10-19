import { useFrame } from '@react-three/fiber';
import { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { CINE } from './anchors';
import { pathAt, angDamp, type Row } from './hpRefTime';

/* ================= Hogwarts cinema: the other characters, built from simple shapes (fan-made, drawn in code) ================= */
export type NpcKind = 'hagrid' | 'ollivander' | 'mcgonagall' | 'dumbledore' | 'snape' | 'harry' | 'ron' | 'hermione' | 'myrtle' | 'student' | 'commentator';
type Hair = 'none' | 'short' | 'messy' | 'bushy' | 'long' | 'wild' | 'bun' | 'pigtails';
interface Spec { h: number; w: number; robe: string; trim?: string; skin: string; hair: string; hairKind: Hair; beard?: string; beardLen?: number; hat?: string; glasses?: 'round' | 'half' | 'square'; scarf?: string; scar?: boolean; ghost?: boolean; eyeBig?: boolean }
const SPEC: Record<NpcKind, Spec> = {
  hagrid: { h: 1.55, w: 1.55, robe: '#4a3322', trim: '#2a1c12', skin: '#d9a47e', hair: '#2a1a12', hairKind: 'bushy', beard: '#2a1a12', beardLen: 0.5 },
  ollivander: { h: 0.98, w: 0.95, robe: '#5a5048', trim: '#8a7a60', skin: '#e8d4c0', hair: '#e8e8ee', hairKind: 'wild', eyeBig: true },
  mcgonagall: { h: 1.0, w: 0.95, robe: '#1c4a34', trim: '#0e2a1c', skin: '#f0d0b4', hair: '#1a1a1a', hairKind: 'bun', hat: '#1c4a34', glasses: 'square' },
  dumbledore: { h: 1.04, w: 1.05, robe: '#4a2a7a', trim: '#e8c050', skin: '#f0d4bc', hair: '#f0f0f4', hairKind: 'long', beard: '#f0f0f4', beardLen: 0.85, glasses: 'half' },
  snape: { h: 1.04, w: 1.0, robe: '#14141a', trim: '#2a2a34', skin: '#e4d2c0', hair: '#0c0c10', hairKind: 'long' },
  harry: { h: 0.9, w: 0.9, robe: '#16161e', trim: '#a81c1c', skin: '#efcdb0', hair: '#14100e', hairKind: 'messy', glasses: 'round', scarf: '#a81c1c', scar: true },
  ron: { h: 0.98, w: 0.92, robe: '#16161e', trim: '#a81c1c', skin: '#f2d2b8', hair: '#c4501c', hairKind: 'short', scarf: '#a81c1c' },
  hermione: { h: 0.9, w: 0.88, robe: '#16161e', trim: '#a81c1c', skin: '#d8a888', hair: '#6a4426', hairKind: 'bushy', scarf: '#a81c1c' },
  myrtle: { h: 0.86, w: 0.85, robe: '#c8d8f0', skin: '#d8e4f8', hair: '#8a9ab8', hairKind: 'pigtails', glasses: 'round', ghost: true },
  student: { h: 0.9, w: 0.9, robe: '#16161e', trim: '#a81c1c', skin: '#e8c4a0', hair: '#3a2a1c', hairKind: 'short' },
  commentator: { h: 0.95, w: 1, robe: '#6a2a2a', trim: '#e8c050', skin: '#e8c4a0', hair: '#5a4a3a', hairKind: 'short' },
};
const M = (c: string, ghost = false, e = 0) => ghost ? <meshBasicMaterial color={c} transparent opacity={0.5} depthWrite={false} /> : <meshStandardMaterial color={c} roughness={0.9} emissive={c} emissiveIntensity={e} />;

export interface NpcProps { robe?: string; hairC?: string; skinC?: string; id: string; kind: NpcKind; pos?: [number, number, number]; yaw?: number; path?: Row[]; y?: number; scale?: number; seed?: number; hover?: boolean; waveAt?: [number, number] }
export function Npc({ id, kind, pos = [0, 0, 0], yaw = 0, path, y = 0, scale = 1, seed = 0, hover = false, waveAt, robe, hairC, skinC }: NpcProps) {
  const sp = useMemo<Spec>(() => ({ ...SPEC[kind], ...(robe ? { robe } : {}), ...(hairC ? { hair: hairC } : {}), ...(skinC ? { skin: skinC } : {}) }), [kind, robe, hairC, skinC]), g = useRef<THREE.Group>(null!), head = useRef<THREE.Group>(null!), mouth = useRef<THREE.Mesh>(null!), aL = useRef<THREE.Group>(null!), aR = useRef<THREE.Group>(null!), fL = useRef<THREE.Mesh>(null!), fR = useRef<THREE.Mesh>(null!);
  const st = useRef({ yaw, ph: seed * 3.1 }), S = sp.h * scale, W = sp.w;
  const hairBits = useMemo(() => Array.from({ length: 9 }, (_, k) => ({ a: (k / 9) * Math.PI * 2, r: 0.14 + (k % 3) * 0.02, y: 0.06 + (k % 4) * 0.04 })), []);
  useFrame(({ clock }, dt) => {
    if (!g.current) return; dt = Math.min(dt, 0.05); const T = clock.elapsedTime + seed * 7, k = st.current;
    let moving = false;
    if (path) { const p = pathAt(path, CINE.t); g.current.position.set(p.x, y, p.z); k.yaw = angDamp(k.yaw, p.yaw, 8, dt); moving = p.moving; } else g.current.position.set(pos[0], y, pos[2]);
    if (hover) g.current.position.y = y + Math.sin(T * 0.8) * 0.12;
    g.current.rotation.y = k.yaw; if (moving) k.ph += dt * 5.5;
    const talking = CINE.speaker === id, wave = waveAt ? CINE.t > waveAt[0] && CINE.t < waveAt[1] : false;
    const idle = Math.sin(T * 1.5) * 0.03;
    g.current.position.y += moving ? Math.abs(Math.sin(k.ph)) * 0.04 : idle * 0.3;
    if (aL.current && aR.current) {
      const sw = moving ? Math.sin(k.ph) * 0.55 : 0;
      aL.current.rotation.x = sw + (talking ? -0.5 + Math.sin(T * 5) * 0.35 : 0); aR.current.rotation.x = -sw + (talking ? -0.4 + Math.sin(T * 4.3 + 1) * 0.3 : 0);
      aR.current.rotation.z = wave ? -2.5 + Math.sin(T * 9) * 0.35 : -0.12; aL.current.rotation.z = 0.12;
      if (wave) aR.current.rotation.x = 0;
    }
    if (fL.current && fR.current) { fL.current.position.z = moving ? Math.sin(k.ph) * 0.14 : 0.0; fR.current.position.z = moving ? -Math.sin(k.ph) * 0.14 : 0.0; }
    if (head.current) { head.current.rotation.x = talking ? Math.sin(T * 8) * 0.06 : idle * 0.5; head.current.rotation.y = talking ? 0 : Math.sin(T * 0.4 + seed) * 0.25; }
    if (mouth.current) mouth.current.scale.y = talking ? 0.4 + Math.abs(Math.sin(T * 11)) * 1.1 : 0.25;
  });
  const gh = !!sp.ghost;
  return (
    <group ref={g} scale={[W * scale, S, W * scale]} position={pos}>
      {/* the figure is built ~1.75 tall; the group scale above stretches it (Hagrid is giant) */}
      <group>
        <mesh position={[0, 0.58, 0]}><cylinderGeometry args={[0.2, 0.4, 1.1, 14]} />{M(sp.robe, gh, gh ? 0 : 0.05)}</mesh>
        <mesh position={[0, 1.13, 0]} scale={[1.3, 0.55, 0.85]}><sphereGeometry args={[0.2, 14, 10]} />{M(sp.robe, gh)}</mesh>
        {sp.trim && !gh && <mesh position={[0, 1.02, 0.17]}><boxGeometry args={[0.06, 0.55, 0.03]} />{M(sp.trim)}</mesh>}
        {sp.scarf && <mesh position={[0, 1.2, 0]} rotation={[Math.PI / 2, 0, 0]}><torusGeometry args={[0.15, 0.05, 6, 14]} />{M(sp.scarf)}</mesh>}
        {sp.scarf && <mesh position={[0.08, 0.98, 0.17]}><boxGeometry args={[0.09, 0.4, 0.03]} />{M('#e8b820')}</mesh>}
        {[fL, fR].map((r, i) => <mesh key={i} ref={r} position={[i ? 0.1 : -0.1, 0.04, 0]} scale={[1, 0.6, 1.4]}><boxGeometry args={[0.12, 0.08, 0.18]} />{M('#0c0c10', gh)}</mesh>)}
        {[aL, aR].map((r, i) => <group key={i} ref={r} position={[i ? 0.27 : -0.27, 1.12, 0]}>
          <mesh position={[0, -0.25, 0]}><capsuleGeometry args={[0.065, 0.42, 4, 8]} />{M(sp.robe, gh)}</mesh>
          <mesh position={[0, -0.55, 0]}><sphereGeometry args={[0.065, 8, 6]} />{M(sp.skin, gh)}</mesh></group>)}
        <group ref={head} position={[0, 1.34, 0]}>
          <mesh position={[0, 0.12, 0]}><sphereGeometry args={[0.17, 16, 12]} />{M(sp.skin, gh, 0.05)}</mesh>
          {[-1, 1].map(s => <mesh key={s} position={[s * 0.065, 0.14, 0.145]} scale={sp.eyeBig ? 1.5 : 1}><sphereGeometry args={[0.024, 8, 6]} /><meshBasicMaterial color={sp.eyeBig ? '#f4f4ff' : '#14100e'} /></mesh>)}
          {sp.eyeBig && [-1, 1].map(s => <mesh key={`p${s}`} position={[s * 0.065, 0.14, 0.17]}><sphereGeometry args={[0.012, 6, 5]} /><meshBasicMaterial color="#303848" /></mesh>)}
          <mesh position={[0, 0.095, 0.165]} rotation={[Math.PI / 2, 0, 0]}><coneGeometry args={[0.025, 0.06, 6]} />{M(sp.skin, gh)}</mesh>
          <mesh ref={mouth} position={[0, 0.03, 0.15]} scale={[1, 0.25, 1]}><sphereGeometry args={[0.03, 8, 6]} /><meshBasicMaterial color="#5a1c1c" /></mesh>
          {sp.scar && <mesh position={[0.03, 0.2, 0.165]} rotation={[0, 0, 0.6]}><boxGeometry args={[0.035, 0.008, 0.005]} /><meshBasicMaterial color="#c42a2a" /></mesh>}
          {sp.glasses && [-1, 1].map(s => <mesh key={`g${s}`} position={[s * 0.065, 0.14, 0.158]}><torusGeometry args={[0.04, 0.007, 5, 14]} /><meshBasicMaterial color={sp.glasses === 'half' ? '#e8c050' : '#1a1a20'} /></mesh>)}
          {/* hair */}
          {sp.hairKind !== 'none' && <mesh position={[0, 0.19, -0.02]} scale={[1.05, 0.85, 1.05]}><sphereGeometry args={[0.175, 14, 10, 0, Math.PI * 2, 0, 1.7]} />{M(sp.hair, gh)}</mesh>}
          {(sp.hairKind === 'messy' || sp.hairKind === 'short') && [-0.08, 0, 0.08].map((x, k) => <mesh key={k} position={[x, 0.33, 0.02]} rotation={[0.2, 0, -x * 4]}><coneGeometry args={[0.04, 0.1, 5]} />{M(sp.hair)}</mesh>)}
          {(sp.hairKind === 'bushy' || sp.hairKind === 'wild') && hairBits.map((b, k) => <mesh key={k} position={[Math.sin(b.a) * (b.r + 0.07), 0.13 + b.y, Math.cos(b.a) * (b.r + 0.03) - 0.04]}><sphereGeometry args={[sp.hairKind === 'wild' ? 0.1 : 0.085, 8, 6]} />{M(sp.hair)}</mesh>)}
          {sp.hairKind === 'long' && <mesh position={[0, -0.18, -0.1]}><boxGeometry args={[0.34, 0.62, 0.1]} />{M(sp.hair)}</mesh>}
          {sp.hairKind === 'bun' && <mesh position={[0, 0.27, -0.14]}><sphereGeometry args={[0.07, 8, 6]} />{M(sp.hair)}</mesh>}
          {sp.hairKind === 'pigtails' && [-1, 1].map(s => <group key={s}><mesh position={[s * 0.17, 0.12, -0.02]}><sphereGeometry args={[0.06, 8, 6]} />{M(sp.hair, gh)}</mesh><mesh position={[s * 0.19, 0.0, -0.02]}><cylinderGeometry args={[0.03, 0.05, 0.2, 6]} />{M(sp.hair, gh)}</mesh></group>)}
          {sp.beard && <group>{sp.beardLen && sp.beardLen > 0.6
            ? <mesh position={[0, -0.28, 0.1]} rotation={[Math.PI, 0, 0]}><coneGeometry args={[0.15, sp.beardLen, 10]} />{M(sp.beard)}</mesh>
            : [[0, 0.0, 0.1, 0.13], [-0.1, 0.03, 0.08, 0.1], [0.1, 0.03, 0.08, 0.1], [0, -0.1, 0.1, 0.11]].map(([x, yy, z, r], k) => <mesh key={k} position={[x, yy, z]}><sphereGeometry args={[r, 8, 6]} />{M(sp.beard!)}</mesh>)}</group>}
          {sp.hat && <group position={[0, 0.3, 0]}><mesh position={[0, 0, 0]}><cylinderGeometry args={[0.3, 0.3, 0.02, 14]} />{M(sp.hat)}</mesh><mesh position={[0, 0.2, 0]} rotation={[0, 0, 0.1]}><coneGeometry args={[0.15, 0.42, 12]} />{M(sp.hat)}</mesh></group>}
        </group>
      </group>
      {gh && <mesh position={[0, 0.7, 0]} scale={[1, 1, 1]}><sphereGeometry args={[0.9, 10, 8]} /><meshBasicMaterial color="#aac4ff" transparent opacity={0.07} depthWrite={false} blending={THREE.AdditiveBlending} /></mesh>}
    </group>
  );
}
