import { useFrame } from '@react-three/fiber';
import { RoundedBox } from '@react-three/drei';
import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';

/* =====================================================================================================
 *  THE ROMANTIC BEDROOM · everything in the room except the window, the owl, the glowing rose, the clock, the bedside lamp and
 *  the blanket (those stay in Bedroom.tsx). Blush + rose-velvet + gold, a canopy bed with a heart headboard,
 *  a glowing heart sign, fairy lights, candles, a chandelier, rose petals on the floor and a few little hearts drifting up behind the couple.
 *  The bed, the rug area and the window keep their old positions (the couple sits / lies / the owl drops its letter there).
 * ===================================================================================================== */
type V3 = [number, number, number];
const GOLD = '#d9ad5f', GOLD2 = '#f0cf8a', ROSE = '#c2406e', BLUSH = '#fbe9ef';
const rnd = (a: number, b: number) => a + Math.random() * (b - a);

const hp = <T extends THREE.Path>(t: T, k = 1): T => { t.moveTo(0, -0.34 * k); t.bezierCurveTo(-0.5 * k, -0.02 * k, -0.46 * k, 0.34 * k, -0.2 * k, 0.34 * k); t.bezierCurveTo(-0.08 * k, 0.34 * k, 0, 0.26 * k, 0, 0.18 * k); t.bezierCurveTo(0, 0.26 * k, 0.08 * k, 0.34 * k, 0.2 * k, 0.34 * k); t.bezierCurveTo(0.46 * k, 0.34 * k, 0.5 * k, -0.02 * k, 0, -0.34 * k); return t; };
const heartGeo = (depth: number, bevel = 0.03) => new THREE.ExtrudeGeometry(hp(new THREE.Shape()), { depth, bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 4, curveSegments: 20 });
const heartRingGeo = () => { const s = hp(new THREE.Shape(), 1); s.holes.push(hp(new THREE.Path(), 0.8)); return new THREE.ExtrudeGeometry(s, { depth: 0.05, bevelEnabled: true, bevelThickness: 0.015, bevelSize: 0.012, bevelSegments: 2, curveSegments: 22 }); };

const wallTex = (() => { let t: THREE.CanvasTexture | null = null; return () => { if (t) return t; const cv = document.createElement('canvas'); cv.width = cv.height = 256; const x = cv.getContext('2d')!;
  const g = x.createLinearGradient(0, 0, 0, 256); g.addColorStop(0, '#8a2a5c'); g.addColorStop(1, '#6e1f4a'); x.fillStyle = g; x.fillRect(0, 0, 256, 256);
  x.strokeStyle = 'rgba(255,205,225,.14)'; x.lineWidth = 2; for (let i = -2; i < 5; i++) { x.beginPath(); x.moveTo(i * 128, 0); x.lineTo(i * 128 + 256, 256); x.stroke(); x.beginPath(); x.moveTo(i * 128 + 256, 0); x.lineTo(i * 128, 256); x.stroke(); }
  const heart = (cx: number, cy: number, s: number, a: number) => { x.fillStyle = `rgba(255,190,215,${a})`; x.beginPath(); x.moveTo(cx, cy + s * 0.9); x.bezierCurveTo(cx - s * 1.5, cy - s * 0.1, cx - s * 0.9, cy - s * 1.1, cx, cy - s * 0.4); x.bezierCurveTo(cx + s * 0.9, cy - s * 1.1, cx + s * 1.5, cy - s * 0.1, cx, cy + s * 0.9); x.fill(); };
  for (const [cx, cy] of [[0, 0], [128, 128], [256, 0], [0, 256], [256, 256]]) heart(cx, cy, 14, 0.2);
  for (const [cx, cy] of [[128, 0], [0, 128], [256, 128], [128, 256]]) heart(cx, cy, 7, 0.16);
  t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 16; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; return t; }; })();
const glowTex = (() => { const m: Record<string, THREE.CanvasTexture> = {}; return (c: string) => { if (m[c]) return m[c]; const cv = document.createElement('canvas'); cv.width = cv.height = 128; const x = cv.getContext('2d')!, g = x.createRadialGradient(64, 64, 0, 64, 64, 64); g.addColorStop(0, c); g.addColorStop(0.35, c.replace(/[\d.]+\)$/, '.35)')); g.addColorStop(1, c.replace(/[\d.]+\)$/, '0)')); x.fillStyle = g; x.fillRect(0, 0, 128, 128); const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; return (m[c] = t); }; })();
const heartTex = (() => { let t: THREE.CanvasTexture | null = null; return () => { if (t) return t; const cv = document.createElement('canvas'); cv.width = cv.height = 128; const x = cv.getContext('2d')!, g = x.createRadialGradient(64, 64, 6, 64, 64, 64); g.addColorStop(0, 'rgba(255,200,225,.5)'); g.addColorStop(1, 'rgba(255,200,225,0)'); x.fillStyle = g; x.fillRect(0, 0, 128, 128); x.fillStyle = '#fff'; x.beginPath(); x.moveTo(64, 98); x.bezierCurveTo(14, 64, 24, 24, 50, 30); x.bezierCurveTo(58, 32, 62, 38, 64, 44); x.bezierCurveTo(66, 38, 70, 32, 78, 30); x.bezierCurveTo(104, 24, 114, 64, 64, 98); x.fill(); t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; return t; }; })();

const Bx = ({ p, s, c, r, rough = 0.7, metal = 0 }: { p: V3; s: V3; c: string; r?: V3; rough?: number; metal?: number }) =>
  <mesh position={p} rotation={r} castShadow receiveShadow><boxGeometry args={s} /><meshStandardMaterial color={c} roughness={rough} metalness={metal} /></mesh>;
const Gold = ({ p, s, r }: { p: V3; s: V3; r?: V3 }) => <Bx p={p} s={s} c={GOLD} r={r} rough={0.3} metal={0.7} />;
const HeartPillow = ({ p, r, s = 0.55, c }: { p: V3; r?: V3; s?: number; c: string }) => { const g = useMemo(() => heartGeo(0.16, 0.07), []); return <mesh geometry={g} position={p} rotation={r} scale={s} castShadow><meshStandardMaterial color={c} roughness={0.5} emissive={c} emissiveIntensity={0.08} /></mesh>; };

/** rows of little warm bulbs (fairy lights) that twinkle; each has a soft glow */
function Garland({ pts, size = 0.045, colors = ['#fff1c8', '#ffd9a0', '#ffe6f0'] }: { pts: V3[]; size?: number; colors?: string[] }) {
  const b = useRef<THREE.InstancedMesh>(null!), h = useRef<THREE.InstancedMesh>(null!), d = useMemo(() => new THREE.Object3D(), []), ph = useMemo(() => pts.map(() => Math.random() * 6.3), [pts]), tex = useMemo(() => glowTex('rgba(255,225,170,.9)'), []);
  useEffect(() => { const c = new THREE.Color(); pts.forEach((_, i) => { c.set(colors[i % colors.length]); b.current.setColorAt(i, c); h.current.setColorAt(i, c); }); [b, h].forEach(r => { if (r.current.instanceColor) r.current.instanceColor.needsUpdate = true; }); }, [pts, colors]);
  useFrame(({ clock, camera }) => { const T = clock.elapsedTime; pts.forEach((p, i) => { const tw = 0.82 + 0.18 * Math.sin(T * 1.3 + ph[i] * 3); d.position.set(...p); d.quaternion.identity(); d.scale.setScalar(size * tw); d.updateMatrix(); b.current.setMatrixAt(i, d.matrix); d.quaternion.copy(camera.quaternion); d.scale.setScalar(size * 6 * tw); d.updateMatrix(); h.current.setMatrixAt(i, d.matrix); }); b.current.instanceMatrix.needsUpdate = true; h.current.instanceMatrix.needsUpdate = true; });
  return (<>
    <instancedMesh ref={b} args={[undefined, undefined, pts.length]} frustumCulled={false}><sphereGeometry args={[1, 8, 6]} /><meshBasicMaterial toneMapped={false} /></instancedMesh>
    <instancedMesh ref={h} args={[undefined, undefined, pts.length]} frustumCulled={false}><planeGeometry args={[1, 1]} /><meshBasicMaterial map={tex} transparent depthWrite={false} blending={THREE.AdditiveBlending} opacity={0.8} toneMapped={false} /></instancedMesh>
  </>);
}
/** pillar candles with a flickering flame + halo: [x, y, z, height] */
function Candles({ spots }: { spots: [number, number, number, number][] }) {
  const fl = useRef<THREE.Mesh[]>([]), ha = useRef<THREE.Sprite[]>([]), tex = useMemo(() => glowTex('rgba(255,200,120,.95)'), []);
  useFrame(({ clock }) => { const T = clock.elapsedTime; spots.forEach((_, i) => { const f = 0.94 + 0.05 * Math.sin(T * 3.1 + i * 3.1) + 0.025 * Math.sin(T * 5.3 + i); if (fl.current[i]) fl.current[i].scale.set(0.028 * f, 0.055 * f, 0.028 * f); if (ha.current[i]) ha.current[i].scale.setScalar(0.75 * (0.9 + 0.1 * f)); }); });
  return (<>{spots.map(([x, y, z, h], i) => <group key={i} position={[x, y, z]}>
    <mesh position={[0, h / 2, 0]} castShadow><cylinderGeometry args={[0.04, 0.045, h, 12]} /><meshStandardMaterial color="#fff3e0" emissive="#ffcf90" emissiveIntensity={0.35} roughness={0.5} /></mesh>
    <mesh ref={m => { if (m) fl.current[i] = m; }} position={[0, h + 0.05, 0]}><sphereGeometry args={[1, 8, 8]} /><meshBasicMaterial color="#ffd27a" toneMapped={false} /></mesh>
    <sprite ref={s => { if (s) ha.current[i] = s; }} position={[0, h + 0.07, 0]}><spriteMaterial map={tex} transparent depthWrite={false} blending={THREE.AdditiveBlending} opacity={0.75} toneMapped={false} /></sprite>
  </group>)}</>);
}
/** a FEW soft hearts floating up, kept to the back of the room and the two sides so they never pass in front of the couple */
function HeartMotes({ n = 5 }: { n?: number }) {
  const ref = useRef<THREE.InstancedMesh>(null!), d = useMemo(() => new THREE.Object3D(), []), tex = useMemo(() => heartTex(), []);
  const S = useMemo(() => Array.from({ length: n }, (_, i) => ({ x: (i % 2 ? 1 : -1) * rnd(1.9, 3.3), z: rnd(-2.5, -1.7), ph: i / n + rnd(0, 0.08), sp: rnd(0.55, 0.9), s: rnd(0.22, 0.34), w: rnd(0, 6.3) })), [n]);
  useEffect(() => { const c = new THREE.Color(); S.forEach((_, i) => ref.current.setColorAt(i, c.set(['#ff7fa8', '#ffb3cf', '#ff9ec4'][i % 3]))); if (ref.current.instanceColor) ref.current.instanceColor.needsUpdate = true; }, [S]);
  useFrame(({ clock, camera }) => { const T = clock.elapsedTime; S.forEach((s, i) => { const u = (((T * 0.03 * s.sp + s.ph) % 1) + 1) % 1, f = Math.min(1, u / 0.12, (1 - u) / 0.25); d.position.set(s.x + Math.sin(T * 0.5 + s.w) * 0.25, 0.9 + u * 2.7, s.z); d.quaternion.copy(camera.quaternion); d.scale.setScalar(s.s * f); d.updateMatrix(); ref.current.setMatrixAt(i, d.matrix); }); ref.current.instanceMatrix.needsUpdate = true; });
  return <instancedMesh ref={ref} args={[undefined, undefined, n]} frustumCulled={false}><planeGeometry args={[1, 1]} /><meshBasicMaterial map={tex} transparent depthWrite={false} blending={THREE.AdditiveBlending} opacity={0.85} toneMapped={false} /></instancedMesh>;
}
/** rose petals lying on the floor and the bed (nothing drifts through the air any more) */
function Petals() {
  const fl = useRef<THREE.InstancedMesh>(null!), d = useMemo(() => new THREE.Object3D(), []);
  const NF = 130, PC = ['#c4132b', '#e03a5c', '#ff6f91', '#ff9ab5', '#a30d24', '#ffc2d2'];
  useEffect(() => { const c = new THREE.Color();
    for (let i = 0; i < NF; i++) { const onBed = i < 30; let x: number, y: number, z: number;
      if (onBed) { x = rnd(-1.55, 0.7); z = rnd(-2.45, -0.62); y = 0.745; } else { const a = rnd(0, 6.3), r = Math.sqrt(Math.random()); x = 0.2 + Math.cos(a) * r * 3.5; z = 0.5 + Math.sin(a) * r * 2.3; y = 0.045; if (z < -0.4 && x < 1) { x += 2; } }
      d.position.set(x, y, z); d.rotation.set(rnd(-0.15, 0.15), rnd(0, 6.3), rnd(-0.15, 0.15)); d.scale.set(rnd(0.05, 0.08), 0.012, rnd(0.04, 0.065)); d.updateMatrix(); fl.current.setMatrixAt(i, d.matrix); fl.current.setColorAt(i, c.set(PC[i % PC.length])); }
    fl.current.instanceMatrix.needsUpdate = true; if (fl.current.instanceColor) fl.current.instanceColor.needsUpdate = true; }, [d]);
  return <instancedMesh ref={fl} args={[undefined, undefined, NF]} receiveShadow><sphereGeometry args={[1, 8, 6]} /><meshStandardMaterial roughness={0.6} /></instancedMesh>;
}
/** the glowing heart sign above the bed */
function NeonHeart() {
  const g = useMemo(() => heartRingGeo(), []), halo = useRef<THREE.MeshBasicMaterial>(null!), tex = useMemo(() => glowTex('rgba(255,90,160,.95)'), []);
  useFrame(({ clock }) => { if (halo.current) halo.current.opacity = 0.5 + 0.18 * Math.sin(clock.elapsedTime * 2.4); });
  return (<group position={[-1.0, 3.2, -2.94]}>
    <mesh geometry={g} scale={1.35}><meshBasicMaterial color="#ff6fae" toneMapped={false} /></mesh>
    <mesh position={[0, 0, -0.02]}><planeGeometry args={[4.2, 3.6]} /><meshBasicMaterial ref={halo} map={tex} transparent depthWrite={false} blending={THREE.AdditiveBlending} opacity={0.6} toneMapped={false} /></mesh>
    <pointLight color="#ff6fa8" intensity={2.4} distance={6} position={[0, -0.2, 0.7]} />
  </group>);
}
function Chandelier() {
  const tex = useMemo(() => glowTex('rgba(255,215,150,.9)'), []), fl = useRef<THREE.Mesh[]>([]);
  useFrame(({ clock }) => { fl.current.forEach((m, i) => { if (m) { const f = 0.85 + 0.15 * Math.sin(clock.elapsedTime * 10 + i * 2); m.scale.set(0.025 * f, 0.05 * f, 0.025 * f); } }); });
  return (<group position={[2.1, 3.35, 0.3]}>
    <mesh position={[0, 0.5, 0]}><cylinderGeometry args={[0.012, 0.012, 1, 6]} /><meshStandardMaterial color={GOLD} metalness={0.7} roughness={0.3} /></mesh>
    <mesh rotation={[Math.PI / 2, 0, 0]}><torusGeometry args={[0.5, 0.025, 8, 36]} /><meshStandardMaterial color={GOLD} metalness={0.75} roughness={0.25} /></mesh>
    <mesh rotation={[Math.PI / 2, 0, 0]} position={[0, -0.08, 0]}><torusGeometry args={[0.28, 0.018, 8, 30]} /><meshStandardMaterial color={GOLD} metalness={0.75} roughness={0.25} /></mesh>
    {Array.from({ length: 8 }, (_, k) => { const a = k / 8 * 6.283, x = Math.cos(a) * 0.5, z = Math.sin(a) * 0.5; return <group key={k} position={[x, 0, z]}>
      <mesh position={[0, 0.07, 0]}><cylinderGeometry args={[0.025, 0.025, 0.14, 8]} /><meshStandardMaterial color="#fff3e0" emissive="#ffd9a0" emissiveIntensity={0.5} /></mesh>
      <mesh ref={m => { if (m) fl.current[k] = m; }} position={[0, 0.17, 0]}><sphereGeometry args={[1, 8, 8]} /><meshBasicMaterial color="#ffe08a" toneMapped={false} /></mesh>
      {[0, 1].map(j => <mesh key={j} position={[0, -0.12 - j * 0.09, 0]} scale={[0.03, 0.06, 0.03]}><octahedronGeometry args={[1, 0]} /><meshStandardMaterial color="#e8f4ff" emissive="#a8d4ff" emissiveIntensity={0.55} roughness={0.1} metalness={0.2} /></mesh>)}</group>; })}
    <mesh position={[0, 0.1, 0]}><planeGeometry args={[2.6, 2.6]} /><meshBasicMaterial map={tex} transparent depthWrite={false} blending={THREE.AdditiveBlending} opacity={0.5} toneMapped={false} /></mesh>
    <pointLight color="#ffdca8" intensity={1.8} distance={7} position={[0, -0.3, 0]} />
  </group>);
}

export function RomanticRoom() {
  const wall = useMemo(() => { const t = wallTex().clone(); t.needsUpdate = true; t.repeat.set(9, 3.2); return t; }, []), wallL = useMemo(() => { const t = wallTex().clone(); t.needsUpdate = true; t.repeat.set(6.2, 3.2); return t; }, []);
  const rugG = useMemo(() => heartGeo(0.03, 0.0), []), rugG2 = useMemo(() => heartGeo(0.03, 0.0), []);
  const swag = useMemo(() => { const a: V3[] = []; for (let s = 0; s < 3; s++) for (let k = 0; k <= 12; k++) { const u = k / 12, x = -4.3 + (s + u) * 2.87; a.push([x, 3.78 - Math.sin(u * Math.PI) * 0.34, -2.93]); } return a; }, []);
  const canopyLights = useMemo(() => { const a: V3[] = [], y = 2.68; for (let k = 0; k < 20; k++) { const u = k / 19; a.push([-2.8 + u * 3.6, y, -0.52]); a.push([-2.8 + u * 3.6, y, -2.58]); } for (let k = 1; k < 9; k++) { const u = k / 9; a.push([0.78, y, -0.52 - u * 2.06]); a.push([-2.78, y, -0.52 - u * 2.06]); } return a; }, []);
  const stringLeft = useMemo(() => { const a: V3[] = []; for (let k = 0; k < 16; k++) { const u = k / 15; a.push([-4.42, 3.7 - Math.sin(u * Math.PI * 2) * 0.12 - u * 0.2, -2.7 + u * 5.4]); } return a; }, []);
  return (<>
    {/* ---- walls: rose damask above, blush panelling below, gold mouldings ---- */}
    <Bx p={[0, 2, -3.07]} s={[9, 4, 0.1]} c="#5a1a3e" /><Bx p={[-4.52, 2, 0]} s={[0.1, 4, 6.2]} c="#5a1a3e" />
    <mesh position={[0, 2.55, -2.99]}><planeGeometry args={[9, 2.9]} /><meshStandardMaterial map={wall} roughness={0.85} /></mesh>
    <mesh position={[-4.455, 2.55, 0]} rotation={[0, Math.PI / 2, 0]}><planeGeometry args={[6.2, 2.9]} /><meshStandardMaterial map={wallL} roughness={0.85} /></mesh>
    <Bx p={[0, 0.55, -2.97]} s={[9, 1.1, 0.06]} c={BLUSH} /><Bx p={[-4.44, 0.55, 0]} s={[0.06, 1.1, 6.2]} c={BLUSH} />
    {[-3.9, -2.6, -1.3, 0, 1.3, 2.6, 3.9].map(x => <Bx key={x} p={[x, 0.55, -2.935]} s={[1.0, 0.74, 0.02]} c="#fff4f7" />)}
    {[-2.3, -0.8, 0.7, 2.2].map(z => <Bx key={z} p={[-4.41, 0.55, z]} s={[0.02, 0.74, 1.0]} c="#fff4f7" />)}
    <Gold p={[0, 1.12, -2.95]} s={[9, 0.06, 0.08]} /><Gold p={[-4.42, 1.12, 0]} s={[0.08, 0.06, 6.2]} />
    <Gold p={[0, 0.08, -2.95]} s={[9, 0.16, 0.08]} /><Gold p={[-4.42, 0.08, 0]} s={[0.08, 0.16, 6.2]} />
    <Gold p={[0, 3.95, -2.95]} s={[9, 0.12, 0.1]} /><Gold p={[-4.42, 3.95, 0]} s={[0.1, 0.12, 6.2]} />
    {/* ---- floor: dark polished wood, a big plush heart rug ---- */}
    {Array.from({ length: 14 }, (_, k) => <mesh key={k} position={[0, -0.02, 3 - k * 0.46]} receiveShadow><boxGeometry args={[9, 0.04, 0.45]} /><meshStandardMaterial color={k % 2 ? '#4a2430' : '#42202b'} roughness={0.38} metalness={0.08} /></mesh>)}
    <mesh geometry={rugG} position={[0.2, 0.002, 0.95]} rotation={[-Math.PI / 2, 0, 0]} scale={[7.2, 6.4, 1]} receiveShadow><meshStandardMaterial color="#e2658f" roughness={1} /></mesh>
    <mesh geometry={rugG2} position={[0.2, 0.012, 0.9]} rotation={[-Math.PI / 2, 0, 0]} scale={[6.5, 5.7, 1]} receiveShadow><meshStandardMaterial color="#ff9fbd" roughness={1} /></mesh>
    {/* ---- the bed (same footprint as before): rose velvet tufted headboard, satin, gold canopy ---- */}
    <group position={[-1.0, 0, -1.55]}>
      <Bx p={[0, 0.3, 0]} s={[3.6, 0.3, 2.1]} c="#4a1a2e" rough={0.5} /><Gold p={[0, 0.17, 1.06]} s={[3.62, 0.05, 0.05]} /><Gold p={[0, 0.44, 1.06]} s={[3.62, 0.04, 0.04]} />
      <RoundedBox args={[3.4, 0.22, 1.95]} radius={0.09} smoothness={3} position={[0, 0.55, 0]} castShadow receiveShadow><meshStandardMaterial color="#fff1f5" roughness={0.6} /></RoundedBox>
      <RoundedBox args={[2.4, 0.08, 2.0]} radius={0.035} smoothness={3} position={[0.55, 0.69, 0]} castShadow receiveShadow><meshStandardMaterial color="#f88fb4" roughness={0.35} metalness={0.05} /></RoundedBox>
      <Bx p={[1.4, 0.58, 0.97]} s={[0.9, 0.2, 0.1]} c="#ffd0e0" /><Bx p={[-0.2, 0.75, 0]} s={[0.12, 0.02, 1.98]} c="#fff3f7" />
      <RoundedBox args={[0.2, 1.75, 2.3]} radius={0.08} smoothness={3} position={[-1.85, 1.05, 0]} castShadow><meshStandardMaterial color={ROSE} roughness={0.55} /></RoundedBox>
      {Array.from({ length: 20 }, (_, k) => { const r = Math.floor(k / 5), c = k % 5; return <mesh key={k} position={[-1.73, 0.55 + r * 0.38, -0.82 + c * 0.41]}><sphereGeometry args={[0.035, 8, 6]} /><meshStandardMaterial color={GOLD2} metalness={0.8} roughness={0.25} /></mesh>; })}
      <Gold p={[-1.85, 1.93, 0]} s={[0.26, 0.07, 2.4]} />
      <mesh position={[-1.74, 2.26, 0]} rotation={[0, Math.PI / 2, 0]} scale={0.85}><primitive object={heartGeo(0.07, 0.025)} attach="geometry" /><meshStandardMaterial color={GOLD} metalness={0.8} roughness={0.25} /></mesh>
      <Bx p={[-1.35, 0.8, -0.55]} s={[0.55, 0.28, 0.85]} c="#fff6f9" r={[0, 0, -0.2]} /><Bx p={[-1.35, 0.8, 0.55]} s={[0.55, 0.28, 0.85]} c="#ffe3ec" r={[0, 0, -0.2]} />
      <HeartPillow p={[-1.0, 0.8, 0.0]} r={[-0.2, Math.PI / 2, 0.2]} s={0.95} c="#e8344e" /><HeartPillow p={[-0.7, 0.78, 0.52]} r={[-1.2, 0.4, 0.3]} s={0.55} c="#ff8fb4" />
      {[[-1.8, -1.0], [-1.8, 1.0], [1.85, -1.0], [1.85, 1.0]].map(([x, z], k) => <group key={k}>
        <mesh position={[x, 1.38, z]} castShadow><cylinderGeometry args={[0.045, 0.055, 2.76, 10]} /><meshStandardMaterial color={GOLD} metalness={0.75} roughness={0.28} /></mesh>
        <mesh position={[x, 2.8, z]}><sphereGeometry args={[0.075, 10, 8]} /><meshStandardMaterial color={GOLD2} metalness={0.8} roughness={0.2} /></mesh>
        <mesh position={[x * 0.97, 1.4, z * 0.98]}><cylinderGeometry args={[0.05, 0.3, 2.6, 14, 1, true]} /><meshStandardMaterial color="#ffd3e2" transparent opacity={0.34} side={THREE.DoubleSide} depthWrite={false} roughness={0.8} /></mesh></group>)}
      <mesh position={[0, 2.72, 0]} rotation={[-Math.PI / 2, 0, 0]}><planeGeometry args={[3.7, 2.1]} /><meshStandardMaterial color="#ffe2ec" transparent opacity={0.3} side={THREE.DoubleSide} depthWrite={false} roughness={0.9} /></mesh>
      <Gold p={[0, 2.74, -1.0]} s={[3.7, 0.05, 0.05]} /><Gold p={[0, 2.74, 1.0]} s={[3.7, 0.05, 0.05]} /><Gold p={[-1.8, 2.74, 0]} s={[0.05, 0.05, 2.0]} /><Gold p={[1.85, 2.74, 0]} s={[0.05, 0.05, 2.0]} />
    </group>
    <Garland pts={canopyLights} size={0.04} />
    <NeonHeart />
    <Garland pts={swag} size={0.05} colors={['#fff1c8', '#ffc2da', '#ffe6a8', '#ffd1e8']} /><Garland pts={stringLeft} size={0.045} colors={['#fff1c8', '#ffc2da', '#ffe6a8']} />
    <Chandelier />
    {/* ---- window seat under the window (the owl still perches on the sill) ---- */}
    <Bx p={[2.9, 0.4, -2.62]} s={[1.9, 0.62, 0.7]} c="#6a2442" rough={0.5} />
    <RoundedBox args={[1.8, 0.16, 0.66]} radius={0.07} smoothness={3} position={[2.9, 0.78, -2.62]} castShadow><meshStandardMaterial color="#f5b3cb" roughness={0.6} /></RoundedBox>
    <HeartPillow p={[2.35, 0.97, -2.62]} r={[-0.15, 0.25, 0.1]} s={0.5} c="#e8344e" /><HeartPillow p={[3.4, 0.97, -2.62]} r={[-0.15, -0.3, -0.1]} s={0.42} c="#fff0f5" />
    {/* ---- dressing table + gold mirror on the left wall ---- */}
    <group position={[-4.12, 0, 0.9]}>
      <Bx p={[0, 0.78, 0]} s={[0.55, 0.06, 1.35]} c="#fff1f5" rough={0.4} />{[[-0.2, -0.6], [-0.2, 0.6], [0.2, -0.6], [0.2, 0.6]].map(([x, z], k) => <mesh key={k} position={[x, 0.38, z]}><cylinderGeometry args={[0.03, 0.025, 0.76, 8]} /><meshStandardMaterial color={GOLD} metalness={0.7} roughness={0.3} /></mesh>)}
      <Bx p={[0, 0.4, 0]} s={[0.5, 0.32, 1.2]} c="#f6c9d8" /><mesh position={[0.28, 0.4, 0]}><sphereGeometry args={[0.03, 8, 6]} /><meshStandardMaterial color={GOLD} metalness={0.8} roughness={0.25} /></mesh>
      {[[0.1, 0.35], [0.05, -0.1], [-0.05, 0.1]].map(([x, z], k) => <mesh key={k} position={[x, 0.9, z]}><cylinderGeometry args={[0.035, 0.045, 0.2 - k * 0.03, 10]} /><meshStandardMaterial color={['#ffc2da', '#e8c8ff', '#fff3c0'][k]} transparent opacity={0.8} roughness={0.1} /></mesh>)}
      <mesh position={[-0.02, 1.05, 0]} rotation={[0, Math.PI / 2, 0]}><torusGeometry args={[0.52, 0.05, 10, 40]} /><meshStandardMaterial color={GOLD} metalness={0.8} roughness={0.25} /></mesh>
      <mesh position={[-0.02, 1.05, 0]} rotation={[0, Math.PI / 2, 0]}><circleGeometry args={[0.5, 40]} /><meshStandardMaterial color="#e6eefb" metalness={0.95} roughness={0.06} emissive="#8fa8d8" emissiveIntensity={0.18} /></mesh>
    </group>
    <mesh position={[-3.5, 0.22, 0.9]} castShadow><cylinderGeometry args={[0.24, 0.2, 0.44, 20]} /><meshStandardMaterial color="#e87aa0" roughness={0.6} /></mesh>
    {/* ---- a round side table with roses (right side) ---- */}
    <group position={[3.7, 0, 0.5]}>
      <mesh position={[0, 0.72, 0]} castShadow><cylinderGeometry args={[0.4, 0.4, 0.05, 28]} /><meshStandardMaterial color="#fff1f5" roughness={0.35} /></mesh>
      <mesh position={[0, 0.36, 0]}><cylinderGeometry args={[0.04, 0.07, 0.72, 10]} /><meshStandardMaterial color={GOLD} metalness={0.7} roughness={0.3} /></mesh>
      <mesh position={[0, 0.03, 0]}><cylinderGeometry args={[0.26, 0.3, 0.06, 20]} /><meshStandardMaterial color={GOLD} metalness={0.7} roughness={0.3} /></mesh>
      <mesh position={[-0.08, 0.9, 0]}><cylinderGeometry args={[0.1, 0.07, 0.3, 14]} /><meshStandardMaterial color="#f4e8ff" transparent opacity={0.6} roughness={0.1} /></mesh>
      {Array.from({ length: 7 }, (_, k) => { const a = k * 0.9; return <group key={k} position={[-0.08 + Math.cos(a) * 0.05, 1.1 + (k % 3) * 0.04, Math.sin(a) * 0.05]}><mesh><sphereGeometry args={[0.055, 10, 8]} /><meshStandardMaterial color={['#d81b3c', '#ff5f8a', '#c4132b'][k % 3]} roughness={0.55} emissive="#ff3a6a" emissiveIntensity={0.12} /></mesh><mesh position={[0, -0.12, 0]}><cylinderGeometry args={[0.006, 0.006, 0.22, 5]} /><meshStandardMaterial color="#3f8a45" /></mesh></group>; })}
      {[0.18, 0.3].map((x, k) => <mesh key={k} position={[x, 0.82 + 0.03, 0.08 * (k ? -1 : 1)]}><cylinderGeometry args={[0.03, 0.02, 0.11, 10]} /><meshStandardMaterial color="#fff" transparent opacity={0.55} roughness={0.1} /></mesh>)}
    </group>
    <Candles spots={[[-3.3, 0, 2.0, 0.45], [-3.0, 0, 2.18, 0.3], [-3.58, 0, 1.85, 0.3], [3.95, 0, 1.9, 0.5], [3.6, 0, 2.12, 0.3], [4.15, 0, 2.2, 0.3], [-3.1, 0, -0.35, 0.35], [1.55, 0, -0.85, 0.4], [-4.12, 0.81, 1.25, 0.16], [-4.1, 0.81, 0.55, 0.12], [3.62, 0.745, 0.7, 0.16]]} />
    <Petals /><HeartMotes />
    <pointLight color="#ffd0a0" intensity={1.4} distance={8} position={[2.4, 2.2, 1.2]} />
  </>);
}
