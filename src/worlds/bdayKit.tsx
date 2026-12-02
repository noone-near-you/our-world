import { useFrame } from '@react-three/fiber';
import { useEffect, useMemo, useRef, type MutableRefObject } from 'react';
import * as THREE from 'three';
import { CINE, BDFX } from './anchors';
import { rnd, pickOf, radialTex } from './hpUtil';
import { fireworkSfx } from '../audio/proposalAudio';
import { endSfx } from '../audio/audio';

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

/** a real feather: curved quill, soft feathered vane with fine barbs and a notched tip (white, so the palette tints it) */
let _feather: THREE.CanvasTexture | null = null;
function featherTex() {
  if (_feather) return _feather; const cv = document.createElement('canvas'); cv.width = 96; cv.height = 256; const x = cv.getContext('2d')!;
  const sh = (t: number) => ({ x: 48 + Math.sin(t * 2.2) * 7 * t, y: 6 + t * 244 });   // the curved shaft, t = 0 (tip) .. 1 (quill end)
  const hw = (t: number) => t < 0.08 ? 6 + t * 150 : t < 0.55 ? 18 + 20 * Math.sin((t - 0.08) / 0.47 * 1.5) : 38 * (1 - (t - 0.55) / 0.5) ** 0.9 + 2;   // half-width of the vane
  const L: [number, number][] = [], R: [number, number][] = [];
  for (let i = 0; i <= 40; i++) { const t = i / 40 * 0.82, c = sh(t), w = hw(t) * (1 + 0.06 * Math.sin(i * 2.3)); L.push([c.x - w, c.y]); R.push([c.x + w * 0.92, c.y]); }
  const g = x.createLinearGradient(0, 0, 96, 0); g.addColorStop(0, 'rgba(255,255,255,.92)'); g.addColorStop(0.5, 'rgba(255,255,255,1)'); g.addColorStop(1, 'rgba(240,236,255,.88)');
  x.fillStyle = g; x.beginPath(); x.moveTo(sh(0).x, 4); L.forEach(([a, b]) => x.lineTo(a, b)); for (let i = R.length - 1; i >= 0; i--) x.lineTo(R[i][0], R[i][1]); x.closePath(); x.fill();
  x.strokeStyle = 'rgba(190,180,225,.55)'; x.lineWidth = 1;   // barbs
  for (let i = 3; i < 40; i++) { const t = i / 40 * 0.82, c = sh(t), w = hw(t); x.beginPath(); x.moveTo(c.x, c.y); x.lineTo(c.x - w * 0.95, c.y - 16); x.moveTo(c.x, c.y); x.lineTo(c.x + w * 0.9, c.y - 16); x.stroke(); }
  x.strokeStyle = 'rgba(255,255,255,1)'; x.lineWidth = 2.4; x.lineCap = 'round'; x.beginPath(); for (let i = 0; i <= 40; i++) { const c = sh(i / 40); i ? x.lineTo(c.x, c.y) : x.moveTo(c.x, c.y); } x.stroke();   // shaft + quill
  x.strokeStyle = 'rgba(170,160,210,.8)'; x.lineWidth = 1; x.beginPath(); for (let i = 0; i <= 40; i++) { const c = sh(i / 40); i ? x.lineTo(c.x, c.y) : x.moveTo(c.x, c.y); } x.stroke();
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; return (_feather = t);
}

/* ---------------- petals / confetti falling around the camera ---------------- */
export function PetalFall({ n = 260, palette, size = 0.16, box = [16, 12, 16] as [number, number, number], speed = 1.3, fx = 'petals', feather = false }: { n?: number; palette: string[]; size?: number; box?: [number, number, number]; speed?: number; fx?: string; feather?: boolean }) {
  const ref = useRef<THREE.InstancedMesh>(null!), dummy = useMemo(() => new THREE.Object3D(), []), c = useMemo(() => new THREE.Vector3(), []);
  const P = useMemo(() => Array.from({ length: n }, () => ({ x: rnd(-1, 1), y: Math.random(), z: rnd(-1, 1), r: rnd(0, 6.3), s: rnd(0.6, 1.4), sp: rnd(0.7, 1.3), ph: rnd(0, 6.3) })), [n]);
  useEffect(() => { const m = ref.current; if (!m) return; const col = new THREE.Color(); P.forEach((_, i) => m.setColorAt(i, col.set(pickOf(palette)))); if (m.instanceColor) m.instanceColor.needsUpdate = true; }, [P, palette]);
  useFrame(({ clock }, dt) => {
    const m = ref.current; if (!m) return; dt = Math.min(dt, 0.05); const T = clock.elapsedTime, k = BDFX[fx] ?? 0;
    const cam = CINE.cam; c.set(cam.look.x - cam.pos.x, 0, cam.look.z - cam.pos.z); const L = Math.max(0.001, c.length()); c.multiplyScalar(Math.min(7, L * 0.5) / L).add(cam.pos);
    for (let i = 0; i < n; i++) {
      const p = P[i];
      if (i / n >= k || k < 0.01) { dummy.scale.setScalar(0.0001); dummy.position.set(0, -999, 0); }
      else {
        p.y -= dt * speed * p.sp / box[1]; if (p.y < 0) p.y += 1;
        dummy.position.set(c.x + p.x * box[0] + Math.sin(T * p.sp + p.ph) * 0.7, c.y - 2 + p.y * box[1], c.z + p.z * box[2] + Math.cos(T * 0.8 * p.sp + p.ph) * 0.7);
        if (feather) { dummy.rotation.set(0.5 + Math.sin(T * 1.1 * p.sp + p.ph) * 0.45, p.r + T * 0.5, Math.sin(T * 0.9 * p.sp + p.ph) * 0.6 + p.r * 0.3); dummy.scale.set(size * p.s * 0.42, size * p.s * 1.6, 1); }
        else { dummy.rotation.set(T * p.sp * 1.4 + p.r, p.r + T * 0.6, T * 0.9 * p.sp); dummy.scale.set(size * p.s, size * p.s * 1.4, size * p.s); }
      }
      dummy.updateMatrix(); m.setMatrixAt(i, dummy.matrix);
    }
    m.instanceMatrix.needsUpdate = true;
  });
  return <instancedMesh ref={ref} args={[undefined, undefined, n]} frustumCulled={false}><planeGeometry args={[1, 1]} /><meshBasicMaterial map={feather ? featherTex() : null} side={THREE.DoubleSide} transparent opacity={0.95} depthWrite={false} /></instancedMesh>;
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
export function Butterflies3D({ n = 36, center = [0, 2.5, -8] as [number, number, number], spread = [14, 2, 10] as [number, number, number], palette = ['#ff6fa5', '#ffd23f', '#5ec8ff', '#b07cff', '#ff9a3c', '#7dffb0', '#ffffff', '#ff5a5a'], size = 1, glow = false, ambient = 0.15, fx = 'birds' }: { n?: number; center?: [number, number, number]; spread?: [number, number, number]; palette?: string[]; size?: number; glow?: boolean; ambient?: number; fx?: string }) {
  const L = useRef<THREE.InstancedMesh>(null!), R = useRef<THREE.InstancedMesh>(null!);
  const B = useMemo(() => Array.from({ length: n }, () => ({ ph: rnd(0, 6.3), a: rnd(0.15, 0.4), b: rnd(0.2, 0.5), f: rnd(9, 15), s: rnd(0.7, 1.3), ox: rnd(-1, 1), oy: rnd(0, 1), oz: rnd(-1, 1) })), [n]);
  const tM = useMemo(() => new THREE.Matrix4(), []), tW = useMemo(() => new THREE.Matrix4(), []), q1 = useMemo(() => new THREE.Quaternion(), []), q2 = useMemo(() => new THREE.Quaternion(), []), v1 = useMemo(() => new THREE.Vector3(), []), v2 = useMemo(() => new THREE.Vector3(), []), one = useMemo(() => new THREE.Vector3(1, 1, 1), []), up = useMemo(() => new THREE.Vector3(0, 1, 0), []), fw = useMemo(() => new THREE.Vector3(0, 0, 1), []);
  useEffect(() => { const col = new THREE.Color(); B.forEach((_, i) => { col.set(pickOf(palette)); L.current.setColorAt(i, col); R.current.setColorAt(i, col); }); if (L.current.instanceColor) L.current.instanceColor.needsUpdate = true; if (R.current.instanceColor) R.current.instanceColor.needsUpdate = true; }, [B, palette]);
  const pos = (b: typeof B[number], T: number, out: THREE.Vector3) => out.set(center[0] + b.ox * spread[0] * 0.5 + Math.sin(T * b.a + b.ph) * spread[0] * 0.5, center[1] + b.oy * spread[1] + Math.sin(T * b.b * 1.7 + b.ph) * spread[1] * 0.3, center[2] + b.oz * spread[2] * 0.5 + Math.cos(T * b.b + b.ph) * spread[2] * 0.5);
  useFrame(({ clock }) => {
    if (!L.current || !R.current) return; const T = clock.elapsedTime, kk = Math.max(ambient, BDFX[fx] ?? 0);   // only a few flutter about all the time; the button brings the whole swarm for a few seconds
    B.forEach((b, i) => {
      if (i / n >= kk) { tM.makeScale(0.0001, 0.0001, 0.0001); L.current.setMatrixAt(i, tM); R.current.setMatrixAt(i, tM); return; }
      pos(b, T, v1); pos(b, T + 0.1, v2); v2.sub(v1); const yaw = Math.atan2(v2.x, v2.z);
      q1.setFromAxisAngle(up, yaw); tM.compose(v1, q1, one.set(size * b.s, size * b.s, size * b.s));
      const fl = 0.25 + Math.abs(Math.sin(T * b.f + b.ph)) * 0.9;
      for (const [m, sd] of [[L.current, 1], [R.current, -1]] as [THREE.InstancedMesh, number][]) { q2.setFromAxisAngle(fw, sd * fl); tW.compose(v2.set(sd * 0.2, 0, 0), q2, one.set(1, 1, 1)); m.setMatrixAt(i, tM.clone().multiply(tW)); }
    });
    L.current.instanceMatrix.needsUpdate = true; R.current.instanceMatrix.needsUpdate = true;
  });
  const wing = useMemo(() => wingTexture(), []);
  const geo = useMemo(() => { const g = new THREE.PlaneGeometry(0.5, 0.42); g.rotateX(-PI / 2); g.translate(0.25, 0, 0); return g; }, []), geoR = useMemo(() => { const g = new THREE.PlaneGeometry(0.5, 0.42); g.scale(-1, 1, 1); g.rotateX(-PI / 2); g.translate(-0.25, 0, 0); return g; }, []);
  const mat = <meshBasicMaterial map={wing} alphaTest={0.4} side={THREE.DoubleSide} toneMapped={false} blending={glow ? THREE.AdditiveBlending : THREE.NormalBlending} transparent={glow} depthWrite={!glow} />;
  return (<>
    <instancedMesh ref={L} args={[geo, undefined, n]} frustumCulled={false}>{mat}</instancedMesh>
    <instancedMesh ref={R} args={[geoR, undefined, n]} frustumCulled={false}>{mat}</instancedMesh>
  </>);
}

/* ---------------- fireworks: BDFX.fw  0 off · 1 mixed (peony / ring / willow / heart) · 2 hearts only ---------------- */
const MAXP = 2600;
const PAL: [string, string][] = [['#ffd36b', '#fff2c0'], ['#ff7fb5', '#ffd0e4'], ['#ffffff', '#cfe8ff'], ['#7fc8ff', '#d8f0ff'], ['#b48cff', '#ecdcff'], ['#ff6a6a', '#ffd0c0'], ['#7dffb0', '#e0ffe8']];
export function Bursts({ at = [0, 40, -60] as [number, number, number], spread = 70, hy = [10, 45] as [number, number], depth = [-25, 10] as [number, number], scale = 1, around = null as null | [number, number] }) {
  const pts = useRef<THREE.Points>(null!), tex = useMemo(() => radialTex('rgba(255,255,255,1)', 'rgba(255,255,255,0)'), []);
  const S = useMemo(() => ({ pos: new Float32Array(MAXP * 3).fill(-9999), col: new Float32Array(MAXP * 3), vel: new Float32Array(MAXP * 3), life: new Float32Array(MAXP), max: new Float32Array(MAXP), base: new Float32Array(MAXP * 3), drag: new Float32Array(MAXP), grav: new Float32Array(MAXP), next: 0, tNext: 0, wasOn: false }), []);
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
    if (S.wasOn && mode <= 0) endSfx(500);   // the fireworks just stopped: whatever of their sound is still ringing fades out with the picture
    S.wasOn = mode > 0;
    if (mode > 0 && T > S.tNext) { const n = mode >= 3 ? 3 + Math.floor(Math.random() * 3) : mode === 2 ? 1 : Math.random() < 0.4 ? 2 : 1; for (let i = 0; i < n; i++) {
      const hearts = mode === 2 || (mode >= 3 && Math.random() < 0.3);
      if (around) {   // a ring around the couple: mostly in front of the camera (always in view while it circles), some to the sides and behind
        const c = CINE.cam, head = Math.atan2(c.look.x - c.pos.x, c.look.z - c.pos.z), a = head + (Math.random() < 0.72 ? rnd(-0.85, 0.85) : rnd(-PI, PI)), r = rnd(around[0], around[1]);
        burst(at[0] + Math.sin(a) * r, at[1] + rnd(hy[0], hy[1]), at[2] + Math.cos(a) * r, hearts);
      } else burst(at[0] + rnd(-spread, spread), at[1] + rnd(hy[0], hy[1]), at[2] + rnd(depth[0], depth[1]), hearts);
    } S.tNext = T + (mode >= 3 ? rnd(0.12, 0.3) : mode === 2 ? rnd(0.7, 1.3) : rnd(0.45, 1.0)); }
    for (let k = 0; k < MAXP; k++) {
      if (S.life[k] <= 0) { S.pos[k * 3 + 1] = -9999; S.col[k * 3] = S.col[k * 3 + 1] = S.col[k * 3 + 2] = 0; continue; }
      S.life[k] -= dt; const d = Math.exp(-S.drag[k] * dt); S.vel[k * 3] *= d; S.vel[k * 3 + 1] = S.vel[k * 3 + 1] * d - S.grav[k] * dt; S.vel[k * 3 + 2] *= d;
      S.pos[k * 3] += S.vel[k * 3] * dt; S.pos[k * 3 + 1] += S.vel[k * 3 + 1] * dt; S.pos[k * 3 + 2] += S.vel[k * 3 + 2] * dt;
      const f = Math.max(0, S.life[k] / S.max[k]), tw = 0.75 + 0.25 * Math.sin(T * 30 + k); S.col[k * 3] = S.base[k * 3] * f * tw * 1.4; S.col[k * 3 + 1] = S.base[k * 3 + 1] * f * tw * 1.4; S.col[k * 3 + 2] = S.base[k * 3 + 2] * f * tw * 1.4;
    }
    const g = pts.current.geometry; if (!g.attributes.position || !g.attributes.color) return; (g.attributes.position as THREE.BufferAttribute).needsUpdate = true; (g.attributes.color as THREE.BufferAttribute).needsUpdate = true;
  });
  return <points ref={pts} frustumCulled={false}><bufferGeometry /><pointsMaterial map={tex} size={2.6} vertexColors transparent depthWrite={false} blending={THREE.AdditiveBlending} sizeAttenuation fog={false} /></points>;
}

/** a soft cloud puff cluster (flattened spheres) */
export function Cloud({ p, s = 1, color = '#ffffff', opacity = 0.9 }: { p: [number, number, number]; s?: number; color?: string; opacity?: number }) {
  return (<group position={p} scale={s}>{[[0, 0, 0, 1.6], [1.5, -0.1, 0.2, 1.2], [-1.5, -0.15, -0.1, 1.25], [0.6, 0.5, 0.2, 1.1], [-0.7, 0.4, -0.2, 1.0]].map(([x, y, z, r], i) => <mesh key={i} position={[x, y, z]} scale={[r, r * 0.55, r * 0.9]}><sphereGeometry args={[1, 12, 8]} /><meshBasicMaterial color={color} transparent opacity={opacity} depthWrite={false} fog={false} /></mesh>)}</group>);
}

/** a real butterfly wing (forewing + hindwing, dark border, veins, white spots) — white base so each butterfly's colour tints it */
let _wing: THREE.CanvasTexture | null = null;
function wingTexture() {
  if (_wing) return _wing; const cv = document.createElement('canvas'); cv.width = 256; cv.height = 212; const x = cv.getContext('2d')!;
  x.scale(2, 2); const path = () => { x.beginPath(); x.moveTo(4, 56); x.bezierCurveTo(8, 18, 56, -2, 122, 6); x.bezierCurveTo(128, 30, 104, 52, 66, 60); x.bezierCurveTo(100, 66, 118, 78, 104, 96); x.bezierCurveTo(92, 112, 52, 108, 26, 94); x.bezierCurveTo(10, 84, 4, 70, 4, 56); x.closePath(); };
  path(); const g = x.createLinearGradient(0, 0, 120, 100); g.addColorStop(0, '#ffffff'); g.addColorStop(0.55, '#f2f2f2'); g.addColorStop(1, '#cfcfcf'); x.fillStyle = g; x.fill();
  x.save(); path(); x.clip(); x.strokeStyle = 'rgba(40,24,20,.55)'; x.lineWidth = 1.4; for (let i = 0; i < 9; i++) { x.beginPath(); x.moveTo(6, 58); x.quadraticCurveTo(40 + i * 8, 48 - i * 2, 70 + i * 7, 8 + i * 11); x.stroke(); }
  x.lineWidth = 9; x.strokeStyle = 'rgba(30,18,14,.92)'; path(); x.stroke(); x.fillStyle = 'rgba(255,255,255,.95)'; for (let i = 0; i < 9; i++) { x.beginPath(); x.arc(112 - i * 11, 10 + (i > 4 ? (i - 4) * 9 : i * 1.2), 2.2, 0, 6.3); x.fill(); } for (let i = 0; i < 5; i++) { x.beginPath(); x.arc(98 - i * 12, 90 - Math.abs(i - 2) * 3, 2, 0, 6.3); x.fill(); } x.restore();
  _wing = new THREE.CanvasTexture(cv); _wing.colorSpace = THREE.SRGBColorSpace; return _wing;
}

/* ---------------- fireworks that WRITE: the sparks fly up from the horizon and settle into the words, facing the camera ---------------- */
const FWQ: string[] = [];
/** ask the sky to write something (e.g. fireText('I love you Ishu')) — it appears beyond the couple, facing wherever the camera is */
export const fireText = (text: string) => { FWQ.push(text); };
const _tp: Record<string, [number, number][]> = {};
function textPoints(text: string): [number, number][] {   // normalised: x from -0.5 to 0.5 (width 1), y up (about ±0.09)
  if (_tp[text]) return _tp[text];
  const W = 1200, H = 210, cv = document.createElement('canvas'); cv.width = W; cv.height = H; const x = cv.getContext('2d')!;
  x.fillStyle = '#fff'; x.textBaseline = 'middle'; x.font = 'italic 700 118px Georgia, "Times New Roman", serif';
  const tw = x.measureText(text).width, x0 = (W - (tw + 110)) / 2; x.fillText(text, x0, H / 2 + 6);
  // a little heart after the words
  const hx = x0 + tw + 70, hy = H / 2 + 2; x.beginPath();
  for (let i = 0; i <= 60; i++) { const t = (i / 60) * PI * 2, px = hx + 3.1 * 16 * Math.pow(Math.sin(t), 3), py = hy - 3.1 * (13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)); i ? x.lineTo(px, py) : x.moveTo(px, py); } x.closePath(); x.fill();
  const d = x.getImageData(0, 0, W, H).data, out: [number, number][] = [], st = 8;
  for (let yy = 0; yy < H; yy += st) for (let xx = 0; xx < W; xx += st) if (d[(yy * W + xx) * 4 + 3] > 140) out.push([(xx - W / 2) / W, -(yy - H / 2) / W]);
  return (_tp[text] = out);
}
const TPAL = ['#ffffff', '#ffd0e4', '#ff9ac8', '#ffe08a', '#ffffff', '#ff7ab0'];
export function FireText({ center = [0, 0, 0] as [number, number, number], dist = 46, height = 24, width = 46 }) {
  const pts = useRef<THREE.Points>(null!), tex = useMemo(() => radialTex('rgba(255,255,255,1)', 'rgba(255,255,255,0)'), []), N = 3600;
  const S = useMemo(() => ({ pos: new Float32Array(N * 3).fill(-9999), col: new Float32Array(N * 3), vel: new Float32Array(N * 3), life: new Float32Array(N), max: new Float32Array(N), base: new Float32Array(N * 3), next: 0 }), []);
  const cc = useMemo(() => new THREE.Color(), []);
  useEffect(() => { const g = pts.current.geometry; g.setAttribute('position', new THREE.BufferAttribute(S.pos, 3).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('color', new THREE.BufferAttribute(S.col, 3).setUsage(THREE.DynamicDrawUsage)); }, [S]);
  useFrame(({ clock }, dt) => {
    if (!pts.current) return; dt = Math.min(dt, 0.05); const T = clock.elapsedTime, DRAG = 2.2;
    while (FWQ.length) {
      const text = FWQ.shift()!, P = textPoints(text), c = CINE.cam; let fx = c.look.x - c.pos.x, fz = c.look.z - c.pos.z; const fl = Math.max(0.001, Math.hypot(fx, fz)); fx /= fl; fz /= fl;
      const rx = -fz, rz = fx, tx = center[0] + fx * dist, tz = center[2] + fz * dist, lx = center[0] + fx * dist * 0.95, lz = center[2] + fz * dist * 0.95;   // target centre / the point on the horizon the sparks rise from
      try { fireworkSfx(0.05, 0.9); } catch { /* */ }
      for (const [px, py] of P) {
        const k = S.next++ % N, X = tx + rx * px * width, Y = center[1] + height + py * width, Z = tz + rz * px * width;
        S.pos[k * 3] = lx; S.pos[k * 3 + 1] = center[1] + 1; S.pos[k * 3 + 2] = lz;
        S.vel[k * 3] = (X - lx) * DRAG + rnd(-0.5, 0.5); S.vel[k * 3 + 1] = (Y - center[1] - 1) * DRAG + rnd(-0.5, 0.5); S.vel[k * 3 + 2] = (Z - lz) * DRAG + rnd(-0.5, 0.5);
        cc.set(TPAL[Math.floor(Math.random() * TPAL.length)]); S.base[k * 3] = cc.r; S.base[k * 3 + 1] = cc.g; S.base[k * 3 + 2] = cc.b; S.life[k] = S.max[k] = 5.6 + rnd(0, 0.5);
      }
    }
    for (let k = 0; k < N; k++) {
      if (S.life[k] <= 0) { S.pos[k * 3 + 1] = -9999; S.col[k * 3] = S.col[k * 3 + 1] = S.col[k * 3 + 2] = 0; continue; }
      S.life[k] -= dt; const d = Math.exp(-DRAG * dt); S.vel[k * 3] *= d; S.vel[k * 3 + 1] = S.vel[k * 3 + 1] * d - 0.16 * dt; S.vel[k * 3 + 2] *= d;
      S.pos[k * 3] += S.vel[k * 3] * dt; S.pos[k * 3 + 1] += S.vel[k * 3 + 1] * dt; S.pos[k * 3 + 2] += S.vel[k * 3 + 2] * dt;
      const f = Math.min(1, Math.max(0, S.life[k] / S.max[k]) / 0.5), tw = 0.8 + 0.2 * Math.sin(T * 26 + k);   // full brightness for the first half of its life, then it fades
      S.col[k * 3] = S.base[k * 3] * f * tw * 2.3; S.col[k * 3 + 1] = S.base[k * 3 + 1] * f * tw * 2.3; S.col[k * 3 + 2] = S.base[k * 3 + 2] * f * tw * 2.3;
    }
    const g = pts.current.geometry; if (!g.attributes.position || !g.attributes.color) return; (g.attributes.position as THREE.BufferAttribute).needsUpdate = true; (g.attributes.color as THREE.BufferAttribute).needsUpdate = true;
  });
  return <points ref={pts} frustumCulled={false}><bufferGeometry /><pointsMaterial map={tex} size={0.9} vertexColors transparent depthWrite={false} blending={THREE.AdditiveBlending} sizeAttenuation fog={false} /></points>;
}
