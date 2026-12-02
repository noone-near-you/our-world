import { useFrame } from '@react-three/fiber';
import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { radialTex } from './hpUtil';
import { PI, Sparkles } from './bdayKit';
import { Glints, Drift } from './bdayScenic';

/* ================= THE CLOUD KINGDOM: sculpted floating islands, a marble pavilion, a blossom tree with a swing, waterfalls and a fairytale castle ================= */
const ADD = THREE.AdditiveBlending;
const srand = (seed: number) => { let s = (seed * 9301 + 49297) % 233280; return () => { s = (s * 9301 + 49297) % 233280; return s / 233280; }; };
const PINK = ['#ffb3cf', '#ffc6dc', '#ff9cc0', '#ffe0ec', '#f7a8d8'];

/** a real floating island: a gently domed grassy top, a soil rim and a ragged rocky underside that tapers to a point (smooth, vertex-coloured) */
function islandGeo(R: number, depth: number, seed: number, top: [string, string]) {
  const rr = srand(seed), SEG = 64;
  const prof: [number, number, number][] = [];
  for (let k = 0; k <= 9; k++) prof.push([k / 9, 0, 0]);
  prof.push([1.0, -0.14, 1], [0.97, -0.42, 1]);
  [[0.92, 0.1], [0.82, 0.24], [0.68, 0.42], [0.52, 0.6], [0.34, 0.78], [0.16, 0.92], [0, 1]].forEach(([f, d]) => prof.push([f, -0.42 - d * depth, 2]));
  const nP = prof.length, h = Array.from({ length: 5 }, () => ({ a: rr() * 6.28, k: 2 + Math.floor(rr() * 4), m: 0.04 + rr() * 0.09 }));
  const pos = new Float32Array(nP * (SEG + 1) * 3), col = new Float32Array(nP * (SEG + 1) * 3), idx: number[] = [], c = new THREE.Color(), c2 = new THREE.Color();
  for (let j = 0; j < nP; j++) for (let i = 0; i <= SEG; i++) {
    const a = (i % SEG) / SEG * PI * 2; let wob = 1; h.forEach(q => { wob += Math.sin(a * q.k + q.a) * q.m; });
    const [f, y0, kind] = prof[j]; let r = R * f * wob, y = y0;
    if (kind === 0) y += (Math.sin(a * 3 + f * 5 + seed) * 0.12 + Math.sin(a * 7 - f * 9) * 0.07) * Math.min(1, f * 3) + (1 - f * f) * 0.3;
    if (kind === 2) { r *= 1 + Math.sin(a * 9 + j * 1.7 + seed) * 0.08; y += Math.sin(a * 6 + j * 2.3) * depth * 0.035; }
    const o = (j * (SEG + 1) + i) * 3; pos[o] = Math.cos(a) * r; pos[o + 1] = y; pos[o + 2] = Math.sin(a) * r;
    if (kind === 0) { c.set(top[0]).lerp(c2.set(top[1]), f); c.offsetHSL(0, 0, Math.sin(a * 11 + f * 6) * 0.02); }
    else if (kind === 1) c.set('#8a6444');
    else { const t = Math.min(1, Math.max(0, (-y0 - 0.42) / depth)); c.set('#a8929a').lerp(c2.set('#5c4a8c'), t); c.offsetHSL(0, 0, Math.sin(a * 13 + j) * 0.04); }
    col[o] = c.r; col[o + 1] = c.g; col[o + 2] = c.b;
  }
  for (let j = 0; j < nP - 1; j++) for (let i = 0; i < SEG; i++) { const a = j * (SEG + 1) + i, b = a + 1, d = a + SEG + 1, e = d + 1; idx.push(a, d, b, b, d, e); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
const topY = (x: number, z: number, R: number) => { const f = Math.min(1, Math.hypot(x, z) / R); return (1 - f * f) * 0.3 + 0.06; };

const streakTex = (() => { let t: THREE.CanvasTexture | null = null; return () => { if (t) return t; const cv = document.createElement('canvas'); cv.width = 64; cv.height = 256; const x = cv.getContext('2d')!;
  for (let i = 0; i < 30; i++) { const px = Math.random() * 64, w = 1 + Math.random() * 4; const g = x.createLinearGradient(0, 0, 0, 256); g.addColorStop(0, 'rgba(255,255,255,.95)'); g.addColorStop(1, 'rgba(255,255,255,.35)'); x.fillStyle = g; x.fillRect(px, 0, w, 256); }
  x.globalCompositeOperation = 'destination-in'; const h = x.createLinearGradient(0, 0, 64, 0); h.addColorStop(0, 'rgba(0,0,0,0)'); h.addColorStop(0.2, 'rgba(0,0,0,1)'); h.addColorStop(0.8, 'rgba(0,0,0,1)'); h.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = h; x.fillRect(0, 0, 64, 256);
  t = new THREE.CanvasTexture(cv); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; return t; }; })();
function Waterfall({ R, len, a, w }: { R: number; len: number; a: number; w: number }) {
  const tex = useMemo(() => { const t = streakTex().clone(); t.needsUpdate = true; t.repeat.set(1, len / 5); return t; }, [len]);
  useFrame((_, dt) => { tex.offset.y -= dt * 0.9; });
  const x = Math.cos(a) * R * 0.94, z = Math.sin(a) * R * 0.94;
  return (<group position={[x, 0, z]} rotation={[0, -a + PI / 2, 0]}>
    <mesh position={[0, -len / 2 + 0.1, 0.35]}><planeGeometry args={[w, len]} /><meshBasicMaterial map={tex} transparent opacity={0.8} depthWrite={false} side={THREE.DoubleSide} blending={ADD} fog={false} /></mesh>
    <mesh position={[0, -len - 0.2, 0.5]}><planeGeometry args={[w * 4.5, w * 4.5]} /><meshBasicMaterial map={radialTex('rgba(220,245,255,.8)')} transparent opacity={0.55} depthWrite={false} blending={ADD} fog={false} /></mesh>
  </group>);
}
function BlossomTree({ p, s = 1, seed = 1 }: { p: [number, number, number]; s?: number; seed?: number }) {
  const r = srand(seed * 7 + 3), C = useMemo(() => Array.from({ length: 4 }, () => ({ x: (r() - 0.5) * 1.5, y: r() * 0.7, z: (r() - 0.5) * 1.5, s: 0.8 + r() * 0.5, c: PINK[Math.floor(r() * PINK.length)] })), [seed]);
  return (<group position={p} scale={s}>
    <mesh position={[0, 0.8, 0]}><cylinderGeometry args={[0.1, 0.18, 1.6, 7]} /><meshStandardMaterial color="#7a5646" roughness={1} /></mesh>
    {C.map((q, i) => <mesh key={i} position={[q.x, 1.8 + q.y, q.z]} scale={q.s}><icosahedronGeometry args={[0.8, 1]} /><meshStandardMaterial color={q.c} roughness={1} flatShading emissive="#ff7fb0" emissiveIntensity={0.18} /></mesh>)}
  </group>);
}
function Cottage({ p, ry = 0, s = 1 }: { p: [number, number, number]; ry?: number; s?: number }) {
  return (<group position={p} rotation={[0, ry, 0]} scale={s}>
    <mesh position={[0, 0.45, 0]}><boxGeometry args={[1.5, 0.9, 1.2]} /><meshStandardMaterial color="#fff2e4" roughness={0.9} /></mesh>
    <mesh position={[0, 1.2, 0]} rotation={[0, PI / 4, 0]} scale={[1, 1, 0.82]}><coneGeometry args={[1.25, 0.8, 4]} /><meshStandardMaterial color="#ff8fb3" roughness={0.8} flatShading /></mesh>
    <mesh position={[0, 0.34, 0.61]}><planeGeometry args={[0.36, 0.6]} /><meshStandardMaterial color="#8a5a44" /></mesh>
    {[-0.46, 0.46].map(x => <mesh key={x} position={[x, 0.55, 0.61]}><planeGeometry args={[0.26, 0.26]} /><meshBasicMaterial color="#ffd98a" toneMapped={false} /></mesh>)}
    <mesh position={[0.45, 1.35, -0.2]}><boxGeometry args={[0.18, 0.5, 0.18]} /><meshStandardMaterial color="#b88a7a" /></mesh>
  </group>);
}
function Crystals({ R, depth, seed, n }: { R: number; depth: number; seed: number; n: number }) {
  const r = srand(seed + 40), K = useMemo(() => Array.from({ length: n }, () => { const a = r() * 6.28, f = 0.25 + r() * 0.5; return { x: Math.cos(a) * R * f, z: Math.sin(a) * R * f, y: -0.5 - depth * (0.45 + 0.5 * (1 - f)) * 0.85, h: 0.7 + r() * 1.5, c: ['#7ae8ff', '#ff9ae0', '#b69aff'][Math.floor(r() * 3)] }; }), [seed, n]);
  const pts = useMemo(() => K.map(k => new THREE.Vector3(k.x, k.y - k.h * 0.5, k.z)), [K]);
  return (<>{K.map((k, i) => <mesh key={i} position={[k.x, k.y - k.h * 0.4, k.z]} rotation={[PI, 0, 0]}><coneGeometry args={[0.2, k.h, 5]} /><meshBasicMaterial color={k.c} toneMapped={false} /></mesh>)}
    <Glints pts={pts} size={2.2} color="#9ae8ff" pulse={0.2} /></>);
}
type Isl = { x: number; y: number; z: number; R: number; seed: number; fall?: boolean; house?: boolean; castle?: boolean };
function Island({ it, i, refs }: { it: Isl; i: number; refs: React.MutableRefObject<THREE.Group[]> }) {
  const depth = it.R * 1.15, top: [string, string] = i % 2 ? ['#9ae070', '#6cc455'] : ['#8fe08a', '#5fbf5f'];
  const geo = useMemo(() => islandGeo(it.R, depth, it.seed, top), [it]);
  const r = srand(it.seed), T = useMemo(() => Array.from({ length: Math.max(2, Math.round(it.R * 0.9)) }, () => { const a = r() * 6.28, f = 0.25 + r() * 0.55; return { x: Math.cos(a) * it.R * f, z: Math.sin(a) * it.R * f, s: 0.8 + r() * 0.7 }; }), [it]);
  return (<group ref={g => { if (g) refs.current[i] = g; }} position={[it.x, it.y, it.z]}>
    <mesh geometry={geo}><meshStandardMaterial vertexColors roughness={0.95} side={THREE.DoubleSide} /></mesh>
    {!it.castle && T.map((q, k) => <BlossomTree key={k} p={[q.x, topY(q.x, q.z, it.R), q.z]} s={q.s} seed={it.seed + k} />)}
    {it.house && <Cottage p={[-it.R * 0.15, topY(0, 0, it.R), it.R * 0.1]} ry={0.5} s={Math.max(1, it.R * 0.2)} />}
    {it.castle && <Castle R={it.R} />}
    {it.fall && <Waterfall R={it.R} len={depth * 1.1} a={r() * 6.28} w={Math.max(1.1, it.R * 0.2)} />}
    <Crystals R={it.R} depth={depth} seed={it.seed} n={Math.max(3, Math.round(it.R * 0.8))} />
  </group>);
}
function Castle({ R }: { R: number }) {
  const y0 = 0.3, wall = '#fff0ec', roof = '#ff7fa8', gold = '#ffd27a';
  const tower = (x: number, z: number, h: number, rad: number, k: number) => (<group key={k} position={[x, y0, z]}>
    <mesh position={[0, h / 2, 0]}><cylinderGeometry args={[rad, rad * 1.1, h, 12]} /><meshStandardMaterial color={wall} roughness={0.9} /></mesh>
    <mesh position={[0, h + rad * 1.5, 0]}><coneGeometry args={[rad * 1.35, rad * 3, 12]} /><meshStandardMaterial color={roof} roughness={0.7} flatShading /></mesh>
    <mesh position={[0, h + rad * 3.1, 0]}><sphereGeometry args={[rad * 0.2, 8, 8]} /><meshStandardMaterial color={gold} metalness={0.7} roughness={0.3} /></mesh>
    {[0.35, 0.65].map(u => <mesh key={u} position={[0, h * u, rad * 1.02]}><planeGeometry args={[rad * 0.35, rad * 0.6]} /><meshBasicMaterial color="#ffe08a" toneMapped={false} /></mesh>)}
  </group>);
  return (<group scale={R / 9}>
    <mesh position={[0, y0 + 2.2, 0]}><boxGeometry args={[5, 4.4, 3.6]} /><meshStandardMaterial color={wall} roughness={0.9} /></mesh>
    {tower(0, -0.2, 6.5, 1.2, 0)}{tower(-2.9, 1.8, 4.2, 0.62, 1)}{tower(2.9, 1.8, 4.2, 0.62, 2)}{tower(-2.9, -2.2, 4.8, 0.7, 3)}{tower(2.9, -2.2, 4.8, 0.7, 4)}
    <mesh position={[0, y0 + 0.9, 1.82]}><planeGeometry args={[1.2, 1.8]} /><meshStandardMaterial color="#7a4a40" /></mesh>
    <mesh position={[0, y0 + 0.1, 1.9]}><boxGeometry args={[2.4, 0.2, 0.6]} /><meshStandardMaterial color="#e8d8d0" /></mesh>
    {[-1.6, 1.6].map(x => <mesh key={x} position={[x, y0 + 2.6, 1.82]}><planeGeometry args={[0.5, 0.8]} /><meshBasicMaterial color="#ffe08a" toneMapped={false} /></mesh>)}
    {Array.from({ length: 7 }, (_, k) => <mesh key={k} position={[-2.1 + k * 0.7, y0 + 4.55, 1.8]}><boxGeometry args={[0.4, 0.3, 0.3]} /><meshStandardMaterial color={wall} /></mesh>)}
    <mesh position={[0.45, y0 + 6.5 + 4.4, -0.2]}><planeGeometry args={[0.9, 0.5]} /><meshBasicMaterial color="#ff5a8a" side={THREE.DoubleSide} /></mesh>
    <pointLight position={[0, 4, 3]} color="#ffd0a0" intensity={30} distance={22} />
  </group>);
}

/** the pavilion: white marble steps, six columns with gold caps, a pink-and-gold dome, hanging lanterns and a rose garland */
function Pavilion({ p }: { p: [number, number, number] }) {
  const lan = useMemo(() => [new THREE.Vector3(p[0] + 0.9, p[1] + 3.0, p[2] + 0.3), new THREE.Vector3(p[0] - 0.8, p[1] + 3.0, p[2] - 0.6), new THREE.Vector3(p[0], p[1] + 3.0, p[2] + 1.0)], [p]);
  return (<group position={p}>
    <mesh position={[0, 0.1, 0]}><cylinderGeometry args={[3.7, 3.9, 0.2, 24]} /><meshStandardMaterial color="#f4ecf2" roughness={0.5} /></mesh>
    <mesh position={[0, 0.28, 0]}><cylinderGeometry args={[3.2, 3.4, 0.16, 24]} /><meshStandardMaterial color="#fff8fb" roughness={0.4} /></mesh>
    {Array.from({ length: 6 }, (_, k) => { const a = k / 6 * PI * 2; return <group key={k} position={[Math.cos(a) * 2.8, 0, Math.sin(a) * 2.8]}>
      <mesh position={[0, 1.75, 0]}><cylinderGeometry args={[0.15, 0.18, 3.1, 12]} /><meshStandardMaterial color="#fffafc" roughness={0.35} /></mesh>
      <mesh position={[0, 3.3, 0]}><cylinderGeometry args={[0.26, 0.2, 0.18, 12]} /><meshStandardMaterial color="#ffd27a" metalness={0.75} roughness={0.25} /></mesh>
      <mesh position={[0, 0.34, 0]}><cylinderGeometry args={[0.24, 0.26, 0.14, 12]} /><meshStandardMaterial color="#ffd27a" metalness={0.75} roughness={0.25} /></mesh>
    </group>; })}
    <mesh position={[0, 3.5, 0]}><cylinderGeometry args={[3.15, 3.15, 0.2, 24]} /><meshStandardMaterial color="#ffd27a" metalness={0.7} roughness={0.3} /></mesh>
    <mesh position={[0, 3.6, 0]} scale={[1, 0.62, 1]}><sphereGeometry args={[3.1, 24, 12, 0, PI * 2, 0, PI / 2]} /><meshStandardMaterial color="#ffb3cf" roughness={0.45} metalness={0.15} emissive="#ff6fa8" emissiveIntensity={0.12} /></mesh>
    <mesh position={[0, 5.62, 0]}><sphereGeometry args={[0.17, 10, 10]} /><meshStandardMaterial color="#ffd27a" metalness={0.8} roughness={0.2} /></mesh>
    <mesh position={[0, 5.45, 0]}><cylinderGeometry args={[0.04, 0.04, 0.35, 6]} /><meshStandardMaterial color="#ffd27a" metalness={0.8} /></mesh>
    <mesh position={[0, 3.35, 0]} rotation={[PI / 2, 0, 0]}><torusGeometry args={[3.0, 0.08, 8, 48]} /><meshStandardMaterial color="#ff5f8f" roughness={0.6} emissive="#ff3f7a" emissiveIntensity={0.2} /></mesh>
    {lan.map((v, i) => <group key={i}><mesh position={[v.x - p[0], v.y - p[1], v.z - p[2]]}><sphereGeometry args={[0.2, 10, 8]} /><meshBasicMaterial color="#ffd99a" toneMapped={false} /></mesh><mesh position={[v.x - p[0], v.y - p[1] + 0.35, v.z - p[2]]}><cylinderGeometry args={[0.012, 0.012, 0.6, 3]} /><meshBasicMaterial color="#c8a070" /></mesh></group>)}
    <Glints pts={lan} size={2.0} color="#ffc98a" pulse={0.1} />
  </group>);
}
/** a giant blossom tree with a rope swing, lamp posts, a glowing pond and flowers: the heart of the home island */
function HomeGarden() {
  const fl = useRef<THREE.InstancedMesh>(null!), sw = useRef<THREE.Group>(null!), N = 260, fol = useMemo(() => new THREE.Vector3(5.5, 2.5, -6), []);
  const lamps = useMemo(() => [[-2.6, -1.8], [2.6, -1.8], [-4.2, -4.2], [4.4, -4.6], [0, 2.4], [-5.5, 1.6], [5.4, 1.4]].map(([x, z]) => new THREE.Vector3(x, 1.7, z + -3)), []);
  useEffect(() => { const d = new THREE.Object3D(), c = new THREE.Color(); for (let i = 0; i < N; i++) { const a = Math.random() * 6.28, f = 0.18 + Math.sqrt(Math.random()) * 0.78; const x = Math.cos(a) * 9.4 * f, z = -3 + Math.sin(a) * 9.4 * f; d.position.set(x, topY(x, z + 3, 10) + 0.09, z); d.scale.setScalar(0.035 + Math.random() * 0.045); d.rotation.set(Math.random() * 3, Math.random() * 6, 0); d.updateMatrix(); fl.current.setMatrixAt(i, d.matrix); fl.current.setColorAt(i, c.set(['#ff7aa8', '#ffffff', '#ffe27a', '#c9a0ff', '#ffb3d0', '#9ad8ff'][i % 6])); } fl.current.instanceMatrix.needsUpdate = true; if (fl.current.instanceColor) fl.current.instanceColor.needsUpdate = true; }, []);
  useFrame(({ clock }) => { if (sw.current) sw.current.rotation.x = Math.sin(clock.elapsedTime * 0.9) * 0.22; });
  return (<>
    <instancedMesh ref={fl} args={[undefined, undefined, N]} frustumCulled={false}><octahedronGeometry args={[1, 0]} /><meshBasicMaterial /></instancedMesh>
    {/* the great blossom tree + swing (right) */}
    <group position={[5.6, 0.3, -6.4]}>
      <mesh position={[0, 1.7, 0]}><cylinderGeometry args={[0.28, 0.5, 3.4, 9]} /><meshStandardMaterial color="#7a5646" roughness={1} /></mesh>
      <mesh position={[-0.9, 3.6, 0]} rotation={[0, 0, 0.9]}><cylinderGeometry args={[0.1, 0.18, 1.8, 7]} /><meshStandardMaterial color="#7a5646" roughness={1} /></mesh>
      <mesh position={[1.0, 3.5, 0.2]} rotation={[0, 0, -0.8]}><cylinderGeometry args={[0.1, 0.18, 1.8, 7]} /><meshStandardMaterial color="#7a5646" roughness={1} /></mesh>
      {[[0, 5.2, 0, 2.6], [-1.9, 4.6, 0.6, 1.9], [1.9, 4.7, -0.4, 2.0], [0.4, 6.3, 0.2, 1.7], [-1.2, 5.8, -1.2, 1.6], [1.4, 5.8, 1.1, 1.6], [0, 4.3, 1.7, 1.5]].map(([x, y, z, s], k) => <mesh key={k} position={[x, y, z]} scale={s}><icosahedronGeometry args={[1, 1]} /><meshStandardMaterial color={PINK[k % PINK.length]} roughness={1} flatShading emissive="#ff7fb0" emissiveIntensity={0.2} /></mesh>)}
      <group position={[-0.1, 3.3, 1.2]} ref={sw}>
        {[-0.4, 0.4].map(x => <mesh key={x} position={[x, -1.2, 0]}><cylinderGeometry args={[0.012, 0.012, 2.4, 4]} /><meshStandardMaterial color="#e8c9a0" /></mesh>)}
        <mesh position={[0, -2.4, 0]}><boxGeometry args={[1.0, 0.07, 0.34]} /><meshStandardMaterial color="#c88a60" roughness={0.8} /></mesh>
        <mesh position={[0, -2.33, 0.18]}><sphereGeometry args={[0.07, 6, 6]} /><meshStandardMaterial color="#ff6f9f" /></mesh>
      </group>
    </group>
    <Drift n={90} follow={fol} box={[16, 10, 16]} color="#ffb6d2" size={0.34} fall={0.7} sway={0.9} op={0.95} />
    {/* pond */}
    <mesh rotation={[-PI / 2, 0, 0]} position={[-4.2, 0.3, -2.6]}><circleGeometry args={[1.9, 30]} /><meshStandardMaterial color="#8fe8ff" emissive="#4fc8f0" emissiveIntensity={0.55} roughness={0.15} /></mesh>
    <mesh rotation={[-PI / 2, 0, 0]} position={[-4.2, 0.28, -2.6]}><ringGeometry args={[1.88, 2.15, 30]} /><meshStandardMaterial color="#e8dce4" roughness={0.9} /></mesh>
    {[[-4.7, -2.3], [-3.7, -3.0], [-4.3, -3.2]].map(([x, z], k) => <mesh key={k} rotation={[-PI / 2, 0, 0]} position={[x, 0.32, z]}><circleGeometry args={[0.28, 10]} /><meshStandardMaterial color="#5fc47a" /></mesh>)}
    <mesh position={[-4.0, 0.42, -2.4]}><sphereGeometry args={[0.13, 8, 6]} /><meshBasicMaterial color="#ff9ac4" toneMapped={false} /></mesh>
    {/* lamp posts */}
    {lamps.map((v, i) => <mesh key={i} position={[v.x, 0.9, v.z]}><cylinderGeometry args={[0.035, 0.05, 1.6, 6]} /><meshStandardMaterial color="#6a5260" /></mesh>)}
    <Glints pts={lamps} size={1.5} color="#ffd59a" pulse={0.12} /><Glints pts={lamps} size={0.5} color="#fff6dc" />
    {/* a heart of petals on the ground where they stand */}
    <mesh rotation={[-PI / 2, 0, 0]} position={[0, 0.34, 0.2]}><circleGeometry args={[1.9, 32]} /><meshBasicMaterial map={radialTex('rgba(255,150,190,.8)')} transparent opacity={0.5} depthWrite={false} blending={ADD} /></mesh>
  </>);
}

const FAR: Isl[] = [
  { x: 0, y: 14, z: -150, R: 15, seed: 11, castle: true, fall: true },
  { x: -40, y: 9, z: -62, R: 7, seed: 21, fall: true, house: true },
  { x: 44, y: 13, z: -76, R: 8, seed: 31, house: true },
  { x: -72, y: 24, z: -112, R: 10, seed: 41, fall: true },
  { x: 70, y: 29, z: -122, R: 9, seed: 51, fall: true },
  { x: -21, y: -3, z: -44, R: 4.6, seed: 61 },
  { x: 25, y: -1, z: -40, R: 4.2, seed: 71, house: true },
  { x: -98, y: 6, z: -72, R: 6.5, seed: 81 },
  { x: 98, y: 11, z: -88, R: 7.5, seed: 91, fall: true },
  { x: 12, y: 36, z: -100, R: 5.5, seed: 101 },
  { x: -52, y: 38, z: -145, R: 8, seed: 111, house: true },
  { x: 58, y: -5, z: -105, R: 7, seed: 121 },
];
export function KingdomLand() {
  const refs = useRef<THREE.Group[]>([]), home = useRef<THREE.Group>(null!);
  const main = useMemo(() => islandGeo(10.2, 12, 5, ['#9ae878', '#6cc85a']), []);
  useFrame(({ clock }) => { const T = clock.elapsedTime; refs.current.forEach((g, i) => { if (g) { g.position.y = FAR[i].y + Math.sin(T * 0.33 + i * 1.7) * 0.9; g.rotation.y = Math.sin(T * 0.07 + i) * 0.12; } }); if (home.current) home.current.position.y = Math.sin(T * 0.4) * 0.05; });
  return (<>
    <group ref={home} position={[0, 0, 0]}>
      <group position={[0, 0, -3]}><mesh geometry={main}><meshStandardMaterial vertexColors roughness={0.95} side={THREE.DoubleSide} /></mesh>
        <Waterfall R={10.2} len={14} a={PI * 1.5 + 0.25} w={2.2} /><Waterfall R={10.2} len={13} a={PI * 1.5 - 0.5} w={1.4} />
        <Crystals R={10.2} depth={12} seed={5} n={9} /></group>
      <Pavilion p={[-5.4, 0.3, -7.6]} />
      <HomeGarden />
    </group>
    {FAR.map((it, i) => <Island key={i} it={it} i={i} refs={refs} />)}
    <Sparkles n={40} center={[0, 6, -20]} box={[40, 12, 36]} size={0.5} color="#ffd9ec" rise={0.15} />
    <Sparkles n={22} center={[0, 12, -40]} box={[110, 26, 90]} size={1.0} color="#ffc98a" rise={0.4} />
  </>);
}
