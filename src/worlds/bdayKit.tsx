import { useFrame } from '@react-three/fiber';
import { useEffect, useMemo, useRef, type MutableRefObject } from 'react';
import * as THREE from 'three';
import { CINE, BDFX } from './anchors';
import { rnd, pickOf, radialTex } from './hpUtil';
import { fireworkSfx } from '../audio/proposalAudio';

/* ================= birthday journey: shared building blocks ================= */
export const PI = Math.PI;
export const cl = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const sst = (u: number) => { const k = cl(u); return k * k * (3 - 2 * k); };
export const mix = (a: number, b: number, u: number) => a + (b - a) * u;
export const ramp = (t: number, a: number, b: number) => sst((t - a) / (b - a));

/** the two scene lights follow what the director writes in CINE.lights */
export function BdEnv() {
  const lA = useRef<THREE.PointLight>(null!), lB = useRef<THREE.PointLight>(null!), tmp = useMemo(() => new THREE.Color(), []);
  useFrame((_, dt) => {
    const lt = CINE.lights; if (!lt) return; const k = 1 - Math.exp(-4 * Math.min(dt, 0.05));
    for (const [ref, i] of [[lA, 0], [lB, 1]] as [MutableRefObject<THREE.PointLight>, number][]) {
      const l = ref.current, e = lt[i]; if (!l || !e) continue; const [c, p, inten] = e;
      l.color.lerp(tmp.set(c), k); l.position.x += (p[0] - l.position.x) * k; l.position.y += (p[1] - l.position.y) * k; l.position.z += (p[2] - l.position.z) * k; l.intensity += (inten - l.intensity) * k;
    }
  });
  return (<>
    <pointLight ref={lA} position={[0, 5, 0]} intensity={0} distance={160} decay={2} color="#ffd9a0" />
    <pointLight ref={lB} position={[0, 4, 4]} intensity={0} distance={60} decay={2} color="#ffffff" />
  </>);
}

/* ---------------- stars + moon ---------------- */
export function StarDome({ moon = true, r = 1200, moonPos = [-260, 330, -900] as [number, number, number] }) {
  const stars = useMemo(() => { const a = new Float32Array(800 * 3); for (let k = 0; k < 800; k++) { const th = Math.random() * PI * 2, u = rnd(0.08, 1), s = Math.sqrt(1 - u * u); a[k * 3] = Math.cos(th) * s * r; a[k * 3 + 1] = u * r; a[k * 3 + 2] = Math.sin(th) * s * r; } return a; }, [r]);
  return (<>
    <points frustumCulled={false}><bufferGeometry><bufferAttribute attach="attributes-position" count={800} array={stars} itemSize={3} /></bufferGeometry><pointsMaterial size={2.2} sizeAttenuation={false} color="#ffffff" transparent opacity={0.9} depthWrite={false} fog={false} /></points>
    {moon && <group position={moonPos}><mesh><sphereGeometry args={[42, 24, 18]} /><meshBasicMaterial color="#f7f3e2" fog={false} /></mesh><mesh><sphereGeometry args={[95, 24, 18]} /><meshBasicMaterial color="#9fb2ff" transparent opacity={0.13} depthWrite={false} fog={false} blending={THREE.AdditiveBlending} /></mesh></group>}
  </>);
}
/** a big gradient sky dome (follows nothing: radius is huge) */
export function SkyDome({ top, mid, bot, r = 1300 }: { top: string; mid: string; bot: string; r?: number }) {
  const tex = useMemo(() => { const cv = document.createElement('canvas'); cv.width = 8; cv.height = 256; const x = cv.getContext('2d')!, g = x.createLinearGradient(0, 0, 0, 256); g.addColorStop(0, top); g.addColorStop(0.55, mid); g.addColorStop(1, bot); x.fillStyle = g; x.fillRect(0, 0, 8, 256); const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; return t; }, [top, mid, bot]);
  return <mesh><sphereGeometry args={[r, 24, 16]} /><meshBasicMaterial map={tex} side={THREE.BackSide} fog={false} depthWrite={false} /></mesh>;
}

/* ---------------- petals / confetti falling around the camera ---------------- */
export function PetalFall({ n = 260, palette, size = 0.16, box = [16, 12, 16] as [number, number, number], speed = 1.3, fx = 'petals' as 'petals' | 'confetti' | 'sakura' }: { n?: number; palette: string[]; size?: number; box?: [number, number, number]; speed?: number; fx?: 'petals' | 'confetti' | 'sakura' }) {
  const ref = useRef<THREE.InstancedMesh>(null!), dummy = useMemo(() => new THREE.Object3D(), []), c = useMemo(() => new THREE.Vector3(), []);
  const P = useMemo(() => Array.from({ length: n }, () => ({ x: rnd(-1, 1), y: Math.random(), z: rnd(-1, 1), r: rnd(0, 6.3), s: rnd(0.6, 1.4), sp: rnd(0.7, 1.3), ph: rnd(0, 6.3) })), [n]);
  useEffect(() => { const m = ref.current; if (!m) return; const col = new THREE.Color(); P.forEach((_, i) => m.setColorAt(i, col.set(pickOf(palette)))); if (m.instanceColor) m.instanceColor.needsUpdate = true; }, [P, palette]);
  useFrame(({ clock }, dt) => {
    const m = ref.current; if (!m) return; dt = Math.min(dt, 0.05); const T = clock.elapsedTime, k = fx === 'sakura' ? BDFX.sakura : BDFX[fx];
    const cam = CINE.cam; c.set(cam.look.x - cam.pos.x, 0, cam.look.z - cam.pos.z); const L = Math.max(0.001, c.length()); c.multiplyScalar(Math.min(7, L * 0.5) / L).add(cam.pos);
    for (let i = 0; i < n; i++) {
      const p = P[i];
      if (i / n >= k || k < 0.01) { dummy.scale.setScalar(0.0001); dummy.position.set(0, -999, 0); }
      else {
        p.y -= dt * speed * p.sp / box[1]; if (p.y < 0) p.y += 1;
        dummy.position.set(c.x + p.x * box[0] + Math.sin(T * p.sp + p.ph) * 0.7, c.y - 2 + p.y * box[1], c.z + p.z * box[2] + Math.cos(T * 0.8 * p.sp + p.ph) * 0.7);
        dummy.rotation.set(T * p.sp * 1.4 + p.r, p.r + T * 0.6, T * 0.9 * p.sp); dummy.scale.set(size * p.s, size * p.s * 1.4, size * p.s);
      }
      dummy.updateMatrix(); m.setMatrixAt(i, dummy.matrix);
    }
    m.instanceMatrix.needsUpdate = true;
  });
  return <instancedMesh ref={ref} args={[undefined, undefined, n]} frustumCulled={false}><planeGeometry args={[1, 1]} /><meshBasicMaterial side={THREE.DoubleSide} transparent opacity={0.95} depthWrite={false} /></instancedMesh>;
}

/* ---------------- floating glowing dust / fireflies ---------------- */
export function Sparkles({ n = 90, center = [0, 3, 0] as [number, number, number], box = [30, 8, 30] as [number, number, number], color = '#fff2b0', size = 0.5, rise = 0.15 }) {
  const ref = useRef<THREE.Points>(null!);
  const tex = useMemo(() => radialTex('rgba(255,255,255,1)', 'rgba(255,255,255,0)'), []);
  const S = useMemo(() => ({ pos: new Float32Array(n * 3), ph: Array.from({ length: n }, () => ({ x: rnd(-1, 1), y: Math.random(), z: rnd(-1, 1), a: rnd(0, 6.3), v: rnd(0.5, 1.5) })) }), [n]);
  useFrame(({ clock }) => {
    const T = clock.elapsedTime, p = ref.current; if (!p) return;
    S.ph.forEach((q, i) => { const y = ((q.y + T * rise * q.v / box[1] * 4) % 1 + 1) % 1; S.pos[i * 3] = center[0] + q.x * box[0] + Math.sin(T * 0.6 * q.v + q.a) * 0.8; S.pos[i * 3 + 1] = center[1] - box[1] / 2 + y * box[1]; S.pos[i * 3 + 2] = center[2] + q.z * box[2] + Math.cos(T * 0.5 * q.v + q.a) * 0.8; });
    (p.geometry.attributes.position as THREE.BufferAttribute).needsUpdate = true;
  });
  return <points ref={ref} frustumCulled={false}><bufferGeometry><bufferAttribute attach="attributes-position" count={n} array={S.pos} itemSize={3} /></bufferGeometry><pointsMaterial map={tex} size={size} color={color} transparent depthWrite={false} blending={THREE.AdditiveBlending} sizeAttenuation /></points>;
}

/* ---------------- butterflies of many colours (flapping, instanced) ---------------- */
export function Butterflies3D({ n = 36, center = [0, 2.5, -8] as [number, number, number], spread = [14, 2, 10] as [number, number, number], palette = ['#ff6fa5', '#ffd23f', '#5ec8ff', '#b07cff', '#ff9a3c', '#7dffb0', '#ffffff', '#ff5a5a'], size = 1, glow = false }) {
  const L = useRef<THREE.InstancedMesh>(null!), R = useRef<THREE.InstancedMesh>(null!);
  const B = useMemo(() => Array.from({ length: n }, () => ({ ph: rnd(0, 6.3), a: rnd(0.15, 0.4), b: rnd(0.2, 0.5), f: rnd(9, 15), s: rnd(0.7, 1.3), ox: rnd(-1, 1), oy: rnd(0, 1), oz: rnd(-1, 1) })), [n]);
  const tM = useMemo(() => new THREE.Matrix4(), []), tW = useMemo(() => new THREE.Matrix4(), []), q1 = useMemo(() => new THREE.Quaternion(), []), q2 = useMemo(() => new THREE.Quaternion(), []), v1 = useMemo(() => new THREE.Vector3(), []), v2 = useMemo(() => new THREE.Vector3(), []), one = useMemo(() => new THREE.Vector3(1, 1, 1), []), up = useMemo(() => new THREE.Vector3(0, 1, 0), []), fw = useMemo(() => new THREE.Vector3(0, 0, 1), []);
  useEffect(() => { const col = new THREE.Color(); B.forEach((_, i) => { col.set(pickOf(palette)); L.current.setColorAt(i, col); R.current.setColorAt(i, col); }); if (L.current.instanceColor) L.current.instanceColor.needsUpdate = true; if (R.current.instanceColor) R.current.instanceColor.needsUpdate = true; }, [B, palette]);
  const pos = (b: typeof B[number], T: number, out: THREE.Vector3) => out.set(center[0] + b.ox * spread[0] * 0.5 + Math.sin(T * b.a + b.ph) * spread[0] * 0.5, center[1] + b.oy * spread[1] + Math.sin(T * b.b * 1.7 + b.ph) * spread[1] * 0.3, center[2] + b.oz * spread[2] * 0.5 + Math.cos(T * b.b + b.ph) * spread[2] * 0.5);
  useFrame(({ clock }) => {
    if (!L.current || !R.current) return; const T = clock.elapsedTime;
    B.forEach((b, i) => {
      pos(b, T, v1); pos(b, T + 0.1, v2); v2.sub(v1); const yaw = Math.atan2(v2.x, v2.z);
      q1.setFromAxisAngle(up, yaw); tM.compose(v1, q1, one.set(size * b.s, size * b.s, size * b.s));
      const fl = 0.25 + Math.abs(Math.sin(T * b.f + b.ph)) * 0.9;
      for (const [m, sd] of [[L.current, 1], [R.current, -1]] as [THREE.InstancedMesh, number][]) { q2.setFromAxisAngle(fw, sd * fl); tW.compose(v2.set(sd * 0.2, 0, 0), q2, one.set(1, 1, 1)); m.setMatrixAt(i, tM.clone().multiply(tW)); }
    });
    L.current.instanceMatrix.needsUpdate = true; R.current.instanceMatrix.needsUpdate = true;
  });
  const geo = useMemo(() => { const g = new THREE.PlaneGeometry(0.42, 0.34); g.rotateX(-PI / 2); g.translate(0.21, 0, 0); return g; }, []), geoR = useMemo(() => { const g = new THREE.PlaneGeometry(0.42, 0.34); g.rotateX(-PI / 2); g.translate(-0.21, 0, 0); return g; }, []);
  return (<>
    <instancedMesh ref={L} args={[geo, undefined, n]} frustumCulled={false}><meshBasicMaterial side={THREE.DoubleSide} toneMapped={false} blending={glow ? THREE.AdditiveBlending : THREE.NormalBlending} transparent={glow} depthWrite={!glow} /></instancedMesh>
    <instancedMesh ref={R} args={[geoR, undefined, n]} frustumCulled={false}><meshBasicMaterial side={THREE.DoubleSide} toneMapped={false} blending={glow ? THREE.AdditiveBlending : THREE.NormalBlending} transparent={glow} depthWrite={!glow} /></instancedMesh>
  </>);
}

/* ---------------- fireworks: BDFX.fw  0 off · 1 mixed (peony / ring / willow / heart) · 2 hearts only ---------------- */
const MAXP = 2600;
const PAL: [string, string][] = [['#ffd36b', '#fff2c0'], ['#ff7fb5', '#ffd0e4'], ['#ffffff', '#cfe8ff'], ['#7fc8ff', '#d8f0ff'], ['#b48cff', '#ecdcff'], ['#ff6a6a', '#ffd0c0'], ['#7dffb0', '#e0ffe8']];
export function Bursts({ at = [0, 40, -60] as [number, number, number], spread = 70, hy = [10, 45] as [number, number], depth = [-25, 10] as [number, number], scale = 1 }) {
  const pts = useRef<THREE.Points>(null!), tex = useMemo(() => radialTex('rgba(255,255,255,1)', 'rgba(255,255,255,0)'), []);
  const S = useMemo(() => ({ pos: new Float32Array(MAXP * 3).fill(-9999), col: new Float32Array(MAXP * 3), vel: new Float32Array(MAXP * 3), life: new Float32Array(MAXP), max: new Float32Array(MAXP), base: new Float32Array(MAXP * 3), drag: new Float32Array(MAXP), grav: new Float32Array(MAXP), next: 0, tNext: 0 }), []);
  const ca = useMemo(() => new THREE.Color(), []), cb = useMemo(() => new THREE.Color(), []), rv = useMemo(() => new THREE.Vector3(), []), uv = useMemo(() => new THREE.Vector3(0, 1, 0), []);
  const spawn = (x: number, y: number, z: number, vx: number, vy: number, vz: number, c: THREE.Color, life: number, drag: number, grav: number) => { const k = S.next++ % MAXP; S.pos[k * 3] = x; S.pos[k * 3 + 1] = y; S.pos[k * 3 + 2] = z; S.vel[k * 3] = vx; S.vel[k * 3 + 1] = vy; S.vel[k * 3 + 2] = vz; S.base[k * 3] = c.r; S.base[k * 3 + 1] = c.g; S.base[k * 3 + 2] = c.b; S.life[k] = life; S.max[k] = life; S.drag[k] = drag; S.grav[k] = grav; };
  const burst = (x: number, y: number, z: number, hearts: boolean) => {
    const [c1, c2] = pickOf(PAL); ca.set(c1); cb.set(c2); fireworkSfx(0.05 + Math.random() * 0.2, 0.5 + Math.random() * 0.4);
    const cam = CINE.cam; rv.set(cam.look.x - cam.pos.x, 0, cam.look.z - cam.pos.z); rv.set(-rv.z, 0, rv.x).normalize();   // sideways, as seen by the camera
    const r = Math.random(), sc = scale;
    if (hearts || r < 0.2) { const n = 130; if (hearts) ca.set(pickOf(['#ff4f8a', '#ff7aa8', '#ff3d6e', '#ffd0e0', '#ffb347'])); for (let i = 0; i < n; i++) { const t = (i / n) * PI * 2, hx = 16 * Math.pow(Math.sin(t), 3), hy2 = 13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t); const k = 0.5 * sc; spawn(x, y, z, rv.x * hx * k, hy2 * k + 0.5, rv.z * hx * k, ca, rnd(2.4, 3.2), 1.5, 0.7); } }
    else if (r < 0.38) { const n = 90, tilt = rnd(-0.6, 0.6); for (let i = 0; i < n; i++) { const t = (i / n) * PI * 2; spawn(x, y, z, rv.x * Math.cos(t) * 8 * sc, Math.sin(t) * 8 * sc * Math.cos(tilt), rv.z * Math.cos(t) * 8 * sc, ca, rnd(2, 2.6), 1.5, 1); } }
    else if (r < 0.62) { const n = 120; for (let i = 0; i < n; i++) { const v = new THREE.Vector3(rnd(-1, 1), rnd(-1, 1), rnd(-1, 1)).normalize().multiplyScalar(rnd(3, 7) * sc); spawn(x, y, z, v.x, v.y, v.z, ca.set('#ffd36b').lerp(cb.set('#fff2c0'), Math.random()), rnd(2.6, 3.6), 1.1, 2.2); } }
    else { const n = 160; for (let i = 0; i < n; i++) { const v = new THREE.Vector3(rnd(-1, 1), rnd(-1, 1), rnd(-1, 1)).normalize().multiplyScalar((i < 40 ? rnd(2, 4) : rnd(6, 9.5)) * sc); spawn(x, y, z, v.x, v.y, v.z, i < 40 ? cb : ca, rnd(1.8, 2.8), 1.5, 1.5); } }
    void uv;
  };
  useEffect(() => { const g = pts.current.geometry; g.setAttribute('position', new THREE.BufferAttribute(S.pos, 3).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('color', new THREE.BufferAttribute(S.col, 3).setUsage(THREE.DynamicDrawUsage)); }, [S]);
  useFrame(({ clock }, dt) => {
    if (!pts.current) return; dt = Math.min(dt, 0.05); const T = clock.elapsedTime, mode = BDFX.fw;
    if (mode > 0 && T > S.tNext) { const n = mode === 2 ? 1 : Math.random() < 0.4 ? 2 : 1; for (let i = 0; i < n; i++) burst(at[0] + rnd(-spread, spread), at[1] + rnd(hy[0], hy[1]), at[2] + rnd(depth[0], depth[1]), mode === 2); S.tNext = T + (mode === 2 ? rnd(0.7, 1.3) : rnd(0.45, 1.0)); }
    for (let k = 0; k < MAXP; k++) {
      if (S.life[k] <= 0) { S.pos[k * 3 + 1] = -9999; S.col[k * 3] = S.col[k * 3 + 1] = S.col[k * 3 + 2] = 0; continue; }
      S.life[k] -= dt; const d = Math.exp(-S.drag[k] * dt); S.vel[k * 3] *= d; S.vel[k * 3 + 1] = S.vel[k * 3 + 1] * d - S.grav[k] * dt; S.vel[k * 3 + 2] *= d;
      S.pos[k * 3] += S.vel[k * 3] * dt; S.pos[k * 3 + 1] += S.vel[k * 3 + 1] * dt; S.pos[k * 3 + 2] += S.vel[k * 3 + 2] * dt;
      const f = Math.max(0, S.life[k] / S.max[k]), tw = 0.75 + 0.25 * Math.sin(T * 30 + k); S.col[k * 3] = S.base[k * 3] * f * tw * 1.4; S.col[k * 3 + 1] = S.base[k * 3 + 1] * f * tw * 1.4; S.col[k * 3 + 2] = S.base[k * 3 + 2] * f * tw * 1.4;
    }
    const g = pts.current.geometry; (g.attributes.position as THREE.BufferAttribute).needsUpdate = true; (g.attributes.color as THREE.BufferAttribute).needsUpdate = true;
  });
  return <points ref={pts} frustumCulled={false}><bufferGeometry /><pointsMaterial map={tex} size={2.6} vertexColors transparent depthWrite={false} blending={THREE.AdditiveBlending} sizeAttenuation fog={false} /></points>;
}

/** a soft cloud puff cluster (flattened spheres) */
export function Cloud({ p, s = 1, color = '#ffffff', opacity = 0.9 }: { p: [number, number, number]; s?: number; color?: string; opacity?: number }) {
  return (<group position={p} scale={s}>{[[0, 0, 0, 1.6], [1.5, -0.1, 0.2, 1.2], [-1.5, -0.15, -0.1, 1.25], [0.6, 0.5, 0.2, 1.1], [-0.7, 0.4, -0.2, 1.0]].map(([x, y, z, r], i) => <mesh key={i} position={[x, y, z]} scale={[r, r * 0.55, r * 0.9]}><sphereGeometry args={[1, 12, 8]} /><meshBasicMaterial color={color} transparent opacity={opacity} depthWrite={false} fog={false} /></mesh>)}</group>);
}
