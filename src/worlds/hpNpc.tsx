import { useFrame } from '@react-three/fiber';
import { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { CINE, type NpcPose } from './anchors';
import { radialTex } from './hpUtil';

/* ================= the people of the magic-school world (fan-made, drawn entirely in code) =================
 * The film director (HogwartsCinema) writes where each of them stands / walks / waves into CINE.npc every frame;
 * these little figures simply obey. An id that is not placed this frame is hidden. */
type Spec = {
  robe: string; skin: string; trim?: string; hair?: string; style?: 'short' | 'long' | 'bushy' | 'wild' | 'bun' | 'bald'; beard?: string; beardLen?: number;
  hat?: string; glasses?: boolean; scar?: boolean; scale: number; prop?: 'lantern' | 'wand'; coat?: boolean; ghost?: boolean; pants?: string;
};
export const SPECS: Record<string, Spec> = {
  hagrid: { robe: '#4a3424', skin: '#d9a07a', hair: '#2a1a10', style: 'bushy', beard: '#2a1a10', beardLen: 0.5, scale: 1.62, prop: 'lantern', coat: true, pants: '#2a2018' },
  ollivander: { robe: '#5a5a66', skin: '#e8c8a8', hair: '#dcdce2', style: 'wild', scale: 1.0, pants: '#2a2a30' },
  dumbledore: { robe: '#4a2a7a', trim: '#e8c050', skin: '#e8c8a8', hair: '#ececf2', style: 'long', beard: '#ececf2', beardLen: 0.85, hat: '#4a2a7a', glasses: true, scale: 1.06, prop: 'wand', pants: '#2a1a4a' },
  mcgonagall: { robe: '#1a5a38', skin: '#e8c8a8', hair: '#1a1a1a', style: 'bun', hat: '#1a5a38', glasses: true, scale: 1.0, pants: '#10301e' },
  snape: { robe: '#101014', skin: '#d8c0a8', hair: '#0c0c0e', style: 'long', scale: 1.06, pants: '#101014' },
  harry: { robe: '#16161e', trim: '#a81c1c', skin: '#edc3a0', hair: '#1a1210', style: 'short', glasses: true, scar: true, scale: 0.94, prop: 'wand', pants: '#1a1a22' },
  ron: { robe: '#16161e', trim: '#a81c1c', skin: '#f0c8a8', hair: '#c8501a', style: 'short', scale: 1.02, pants: '#1a1a22' },
  hermione: { robe: '#16161e', trim: '#a81c1c', skin: '#c8946c', hair: '#5a3a22', style: 'bushy', scale: 0.96, pants: '#1a1a22' },
  nick: { robe: '#dfe8f4', skin: '#e8eef8', hair: '#cfd8e8', style: 'long', hat: '#dfe8f4', scale: 1.0, ghost: true, pants: '#dfe8f4' },
  kid1: { robe: '#16161e', trim: '#e8c020', skin: '#e8c0a0', hair: '#7a4a2a', style: 'short', scale: 0.9, pants: '#1a1a22' },
  kid2: { robe: '#16161e', trim: '#1a4aa0', skin: '#d8a888', hair: '#1a1210', style: 'long', scale: 0.92, pants: '#1a1a22' },
  kid3: { robe: '#16161e', trim: '#1a6a3a', skin: '#f0d0b8', hair: '#d8b070', style: 'short', scale: 0.88, pants: '#1a1a22' },
  kid4: { robe: '#16161e', trim: '#a81c1c', skin: '#b8805c', hair: '#0e0a08', style: 'bushy', scale: 0.9, pants: '#1a1a22' },
};
const blank = (): NpcPose => ({ x: 0, y: 0, z: 0, yaw: 0, walk: false, vis: false, act: '', sit: false, sc: 1 });

function Figure({ id, spec }: { id: string; spec: Spec }) {
  const root = useRef<THREE.Group>(null!), body = useRef<THREE.Group>(null!), head = useRef<THREE.Group>(null!);
  const legL = useRef<THREE.Group>(null!), legR = useRef<THREE.Group>(null!), armL = useRef<THREE.Group>(null!), armR = useRef<THREE.Group>(null!);
  const ph = useRef(Math.random() * 6), lamp = useRef<THREE.Mesh>(null!);
  const seed = useMemo(() => Math.random() * 6.3, []);
  useFrame(({ clock }, dt) => {
    const g = root.current; if (!g) return;
    const p = CINE.npc[id];
    if (!p || !p.vis) { g.visible = false; return; }
    g.visible = true; dt = Math.min(dt, 0.05); const T = clock.elapsedTime;
    g.position.set(p.x, p.y, p.z); g.rotation.y = p.yaw; g.scale.setScalar(spec.scale * (p.sc || 1));
    const talk = CINE.speaker === id;
    ph.current += p.walk ? dt * 6.2 : 0;
    const sw = p.walk ? Math.sin(ph.current) * 0.55 : 0;
    const sit = p.sit;
    legL.current.rotation.x = sit ? -1.5 : sw; legR.current.rotation.x = sit ? -1.5 : -sw;
    body.current.position.y = (sit ? -0.42 : 0) + (p.walk ? Math.abs(Math.sin(ph.current)) * 0.035 : 0) + Math.sin(T * 1.5 + seed) * 0.006;
    let ar = -sw * 0.8, al = sw * 0.8, arz = -0.07, alz = 0.07;
    if (talk) { ar = -0.9 + Math.sin(T * 3.1 + seed) * 0.35; al = -0.3 + Math.sin(T * 2.3) * 0.2; }
    if (p.act === 'wave') { arz = -2.7 + Math.sin(T * 7) * 0.3; ar = 0; }
    if (p.act === 'cheer') { arz = -2.7 + Math.sin(T * 6 + seed) * 0.2; alz = 2.7 - Math.sin(T * 6 + seed) * 0.2; ar = 0; al = 0; }
    if (p.act === 'point') { ar = -1.5; }
    armR.current.rotation.set(ar, 0, arz); armL.current.rotation.set(al, 0, alz);
    head.current.rotation.y = Math.sin(T * 0.6 + seed) * (talk ? 0.12 : 0.3); head.current.rotation.x = talk ? Math.sin(T * 9 + seed) * 0.06 : Math.sin(T * 0.4 + seed) * 0.04;
    if (lamp.current) (lamp.current.material as THREE.MeshBasicMaterial).color.setHSL(0.1, 1, 0.62 + 0.08 * Math.sin(T * 6 + seed));
  });
  const m = (c: string, r = 0.9) => <meshStandardMaterial color={c} roughness={r} transparent={!!spec.ghost} opacity={spec.ghost ? 0.55 : 1} emissive={spec.ghost ? '#8fb0ff' : '#000000'} emissiveIntensity={spec.ghost ? 0.5 : 0} />;
  const wide = spec.coat ? 1.35 : 1;
  const hairC = spec.hair ?? '#2a1a10';
  return (
    <group ref={root} visible={false}>
      <group ref={body}>
        {[-1, 1].map(s => <group key={s} ref={s < 0 ? legL : legR} position={[s * 0.09, 0.9, 0]}>
          <mesh position={[0, -0.4, 0]}><capsuleGeometry args={[0.075, 0.6, 4, 8]} />{m(spec.pants ?? '#222')}</mesh>
          <mesh position={[0, -0.84, 0.05]} scale={[1, 0.6, 1.6]}><sphereGeometry args={[0.09, 8, 6]} /><meshStandardMaterial color="#14100c" roughness={0.7} transparent={!!spec.ghost} opacity={spec.ghost ? 0.5 : 1} /></mesh>
        </group>)}
        <mesh position={[0, 0.74, 0]} scale={[wide, 1, wide]}><cylinderGeometry args={[0.17, 0.36, 1.04, 18]} />{m(spec.robe)}</mesh>
        <mesh position={[0, 1.36, 0]} scale={[wide, 1, wide]}><cylinderGeometry args={[0.2, 0.17, 0.46, 16]} />{m(spec.robe)}</mesh>
        {spec.trim && <mesh position={[0, 1.58, 0]} rotation={[Math.PI / 2, 0, 0]}><torusGeometry args={[0.15, 0.045, 6, 18]} />{m(spec.trim, 0.8)}</mesh>}
        {spec.trim && <mesh position={[0.05, 1.2, 0.185 * wide]} scale={[1, 1, 1]}><boxGeometry args={[0.05, 0.9, 0.02]} />{m(spec.trim, 0.8)}</mesh>}
        {[-1, 1].map(s => <group key={s} ref={s < 0 ? armL : armR} position={[s * 0.26 * wide, 1.52, 0]}>
          <mesh position={[0, -0.28, 0]}><capsuleGeometry args={[0.058, 0.46, 4, 8]} />{m(spec.robe)}</mesh>
          <mesh position={[0, -0.62, 0]}><sphereGeometry args={[0.06, 10, 8]} />{m(spec.skin, 0.7)}</mesh>
          {s > 0 && spec.prop === 'wand' && <mesh position={[0, -0.7, 0.14]} rotation={[Math.PI / 2.4, 0, 0]}><cylinderGeometry args={[0.008, 0.014, 0.34, 6]} /><meshStandardMaterial color="#6a4a2c" /></mesh>}
          {s > 0 && spec.prop === 'lantern' && <group position={[0, -0.8, 0.08]}>
            <mesh><cylinderGeometry args={[0.07, 0.07, 0.16, 8]} /><meshStandardMaterial color="#2a2018" metalness={0.5} roughness={0.5} /></mesh>
            <mesh ref={lamp} position={[0, 0, 0]}><sphereGeometry args={[0.06, 8, 8]} /><meshBasicMaterial color="#ffc860" /></mesh>
            <mesh position={[0, 0, 0]}><sphereGeometry args={[0.34, 10, 8]} /><meshBasicMaterial color="#ffb040" transparent opacity={0.2} depthWrite={false} blending={THREE.AdditiveBlending} /></mesh>
            <pointLight color="#ffb860" intensity={6} distance={9} decay={2} />
          </group>}
        </group>)}
        <group ref={head} position={[0, 1.74, 0]}>
          <mesh><sphereGeometry args={[0.135, 16, 14]} />{m(spec.skin, 0.7)}</mesh>
          {[-1, 1].map(s => <mesh key={s} position={[s * 0.048, 0.02, 0.118]}><sphereGeometry args={[0.014, 6, 6]} /><meshBasicMaterial color="#111" /></mesh>)}
          <mesh position={[0, -0.01, 0.135]}><sphereGeometry args={[0.02, 6, 6]} />{m(spec.skin, 0.7)}</mesh>
          {spec.style !== 'bald' && <mesh position={[0, 0.02, -0.01]}><sphereGeometry args={[0.145, 14, 12, 0, Math.PI * 2, 0, spec.style === 'bushy' || spec.style === 'wild' ? Math.PI * 0.66 : Math.PI * 0.52]} />{m(hairC)}</mesh>}
          {(spec.style === 'bushy' || spec.style === 'wild') && <mesh position={[0, 0.02, -0.05]} scale={[1.25, 1.1, 1.25]}><sphereGeometry args={[0.15, 12, 10]} />{m(hairC)}</mesh>}
          {spec.style === 'long' && <mesh position={[0, -0.12, -0.08]} scale={[1.05, 1, 0.5]}><capsuleGeometry args={[0.13, 0.32, 4, 8]} />{m(hairC)}</mesh>}
          {spec.style === 'bun' && <mesh position={[0, 0.1, -0.13]}><sphereGeometry args={[0.06, 8, 8]} />{m(hairC)}</mesh>}
          {spec.beard && <mesh position={[0, -0.12 - (spec.beardLen ?? 0.3) * 0.4, 0.07]} rotation={[Math.PI, 0, 0]}><coneGeometry args={[0.1, spec.beardLen ?? 0.3, 10]} />{m(spec.beard)}</mesh>}
          {spec.glasses && [-1, 1].map(s => <mesh key={s} position={[s * 0.05, 0.025, 0.128]}><torusGeometry args={[0.032, 0.006, 6, 12]} /><meshStandardMaterial color="#c8b890" metalness={0.6} roughness={0.3} /></mesh>)}
          {spec.scar && <mesh position={[0.012, 0.075, 0.13]} rotation={[0, 0, -0.6]}><boxGeometry args={[0.03, 0.006, 0.004]} /><meshBasicMaterial color="#c0302a" /></mesh>}
          {spec.hat && <group position={[0, 0.1, 0]}><mesh position={[0, 0.02, 0]}><cylinderGeometry args={[0.3, 0.3, 0.018, 18]} />{m(spec.hat)}</mesh><mesh position={[0, 0.28, 0]} rotation={[0, 0, 0.08]}><coneGeometry args={[0.16, 0.56, 14]} />{m(spec.hat)}</mesh></group>}
        </group>
      </group>
    </group>
  );
}
export function Npcs() {
  const ids = useMemo(() => Object.keys(SPECS), []);
  return <>{ids.map(id => <Figure key={id} id={id} spec={SPECS[id]} />)}</>;
}
/** helper for the choreography: place (or hide) an npc */
export function setNpc(id: string, o: Partial<NpcPose> & { vis?: boolean }) { CINE.npc[id] = { ...blank(), vis: true, ...o }; }
export function hideAllNpcs() { for (const k in CINE.npc) CINE.npc[k].vis = false; }

/** a luggage trolley with a trunk and an owl cage (King's Cross) — placed with setNpc('trolley', …) */
export function Trolley() {
  const g = useRef<THREE.Group>(null!), owl = useRef<THREE.Mesh>(null!);
  useFrame(({ clock }) => {
    const p = CINE.npc.trolley; if (!g.current) return;
    if (!p || !p.vis) { g.current.visible = false; return; }
    g.current.visible = true; g.current.position.set(p.x, p.y, p.z); g.current.rotation.y = p.yaw;
    if (owl.current) owl.current.rotation.y = Math.sin(clock.elapsedTime * 0.8) * 0.5;
  });
  return (
    <group ref={g} visible={false}>
      <mesh position={[0, 0.45, 0]}><boxGeometry args={[1.1, 0.06, 0.7]} /><meshStandardMaterial color="#3a3a44" metalness={0.4} /></mesh>
      {[-0.5, 0.5].map(x => [-0.3, 0.3].map(z => <mesh key={`${x}${z}`} position={[x, 0.16, z]} rotation={[Math.PI / 2, 0, 0]}><cylinderGeometry args={[0.15, 0.15, 0.05, 10]} /><meshStandardMaterial color="#1a1a1e" /></mesh>))}
      <mesh position={[-0.55, 0.38, -0.3]}><boxGeometry args={[0.04, 0.9, 0.04]} /><meshStandardMaterial color="#3a3a44" metalness={0.4} /></mesh>
      <mesh position={[-0.55, 0.38, 0.3]}><boxGeometry args={[0.04, 0.9, 0.04]} /><meshStandardMaterial color="#3a3a44" metalness={0.4} /></mesh>
      <mesh position={[-0.55, 0.84, 0]}><boxGeometry args={[0.05, 0.05, 0.7]} /><meshStandardMaterial color="#3a3a44" metalness={0.4} /></mesh>
      <mesh position={[-0.1, 0.78, 0]}><boxGeometry args={[0.7, 0.6, 0.55]} /><meshStandardMaterial color="#5a3a24" roughness={0.8} /></mesh>
      <mesh position={[-0.1, 0.78, 0.28]}><boxGeometry args={[0.72, 0.06, 0.02]} /><meshStandardMaterial color="#c8a050" metalness={0.6} /></mesh>
      <mesh position={[0.34, 0.72, 0.05]}><boxGeometry args={[0.4, 0.4, 0.42]} /><meshStandardMaterial color="#3a4a2a" roughness={0.9} /></mesh>
      <group position={[0.2, 1.2, 0]}>
        <mesh><cylinderGeometry args={[0.2, 0.2, 0.4, 12, 1, true]} /><meshStandardMaterial color="#d8c070" metalness={0.5} wireframe /></mesh>
        <mesh position={[0, 0.2, 0]}><sphereGeometry args={[0.2, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2]} /><meshStandardMaterial color="#d8c070" metalness={0.5} wireframe /></mesh>
        <mesh ref={owl} position={[0, -0.04, 0]} scale={[0.8, 1, 0.8]}><sphereGeometry args={[0.12, 10, 8]} /><meshStandardMaterial color="#f6f6f8" emissive="#ffffff" emissiveIntensity={0.15} /></mesh>
      </group>
    </group>
  );
}

/** a wand: placed with setNpc('wand0' | 'wand1', { x, y, z, yaw }) ; sc = glow strength */
export function Wand({ id }: { id: string }) {
  const g = useRef<THREE.Group>(null!), tip = useRef<THREE.Mesh>(null!), glow = useRef<THREE.Mesh>(null!);
  useFrame(() => {
    const p = CINE.npc[id]; if (!g.current) return;
    if (!p || !p.vis) { g.current.visible = false; return; }
    g.current.visible = true; g.current.position.set(p.x, p.y, p.z); g.current.rotation.set(-0.9, p.yaw, 0);
    const s = p.sc; glow.current.scale.setScalar(0.05 + s * 0.7); (glow.current.material as THREE.MeshBasicMaterial).opacity = Math.min(0.9, 0.15 + s * 0.7);
    (tip.current.material as THREE.MeshBasicMaterial).color.setHSL(0.12, 1, 0.55 + s * 0.4);
  });
  return (
    <group ref={g} visible={false}>
      <mesh position={[0, 0, 0.16]} rotation={[Math.PI / 2, 0, 0]}><cylinderGeometry args={[0.006, 0.012, 0.36, 6]} /><meshStandardMaterial color="#5a3a22" roughness={0.6} /></mesh>
      <mesh ref={tip} position={[0, 0, 0.35]}><sphereGeometry args={[0.012, 6, 6]} /><meshBasicMaterial color="#ffe9a0" /></mesh>
      <mesh ref={glow} position={[0, 0, 0.36]}><sphereGeometry args={[1, 10, 8]} /><meshBasicMaterial map={radialTex('rgba(255,230,150,1)')} transparent opacity={0.3} depthWrite={false} blending={THREE.AdditiveBlending} /></mesh>
    </group>
  );
}

/** a burst of golden sparks around CINE.fx (wx, wy, wz) — started by setting CINE.fx.spark = 0 ; the director advances it */
export function SparkBurst() {
  const ref = useRef<THREE.InstancedMesh>(null!), light = useRef<THREE.PointLight>(null!), dummy = useMemo(() => new THREE.Object3D(), []);
  const P = useMemo(() => Array.from({ length: 90 }, () => { const a = Math.random() * 6.283, e = (Math.random() - 0.3) * 1.6, v = 1.2 + Math.random() * 3; return { vx: Math.cos(a) * Math.cos(e) * v, vy: Math.sin(e) * v + 1, vz: Math.sin(a) * Math.cos(e) * v, s: 0.02 + Math.random() * 0.04 }; }), []);
  useFrame(() => {
    const t = CINE.fx.spark; if (!ref.current) return;
    const o = CINE.fx;
    P.forEach((p, i) => {
      if (t < 0 || t > 2.6) { dummy.scale.setScalar(0.00001); } else { dummy.position.set((o.wx || 0) + p.vx * t * 0.5, (o.wy || 0) + p.vy * t * 0.5 - 1.6 * t * t * 0.5, (o.wz || 0) + p.vz * t * 0.5); dummy.scale.setScalar(p.s * Math.max(0, 1 - t / 2.6)); }
      dummy.updateMatrix(); ref.current.setMatrixAt(i, dummy.matrix);
    });
    ref.current.instanceMatrix.needsUpdate = true;
    if (light.current) { light.current.position.set(o.wx || 0, (o.wy || 0) + 0.2, o.wz || 0); light.current.intensity = t < 0 ? 0 : Math.max(0, 30 * (1 - t / 1.4)); }
  });
  return (<>
    <instancedMesh ref={ref} args={[undefined, undefined, 90]} frustumCulled={false}><sphereGeometry args={[1, 6, 5]} /><meshBasicMaterial color="#ffe9a0" blending={THREE.AdditiveBlending} transparent /></instancedMesh>
    <pointLight ref={light} color="#ffd890" intensity={0} distance={10} decay={2} />
  </>);
}

/** a flying broom: placed with setNpc('broom0' | 'broom1', { x, y, z, yaw }) ; sc = pitch, y rotation = yaw, act holds nothing */
export function BroomProp({ id }: { id: string }) {
  const g = useRef<THREE.Group>(null!), trail = useRef<THREE.Mesh>(null!);
  useFrame(({ clock }) => {
    const p = CINE.npc[id]; if (!g.current) return;
    if (!p || !p.vis) { g.current.visible = false; return; }
    g.current.visible = true; g.current.position.set(p.x, p.y, p.z); g.current.rotation.order = 'YXZ'; g.current.rotation.set(p.sc, p.yaw, CINE.fx.wand * 0);
    if (trail.current) trail.current.scale.set(1, 1, 1 + 0.15 * Math.sin(clock.elapsedTime * 14 + id.length));
  });
  return (
    <group ref={g} visible={false}>
      <mesh rotation={[Math.PI / 2, 0, 0]}><cylinderGeometry args={[0.028, 0.03, 1.7, 8]} /><meshStandardMaterial color="#6a4a2c" roughness={0.7} /></mesh>
      <mesh position={[0, 0, -1.05]} rotation={[-Math.PI / 2, 0, 0]}><coneGeometry args={[0.15, 0.55, 10]} /><meshStandardMaterial color="#8a6a3a" roughness={1} /></mesh>
      <mesh position={[0, 0, 0.7]} rotation={[Math.PI / 2, 0, 0]}><cylinderGeometry args={[0.036, 0.036, 0.1, 8]} /><meshStandardMaterial color="#c8a050" metalness={0.6} roughness={0.3} /></mesh>
      <mesh ref={trail} position={[0, 0, -1.6]}><sphereGeometry args={[0.28, 8, 6]} /><meshBasicMaterial map={radialTex('rgba(255,220,140,1)')} transparent opacity={0.5} depthWrite={false} blending={THREE.AdditiveBlending} /></mesh>
    </group>
  );
}
