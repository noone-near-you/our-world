import { useFrame } from '@react-three/fiber';
import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { CINE, BDFX } from './anchors';
import { rnd, pickOf, radialTex } from './hpUtil';
import { PI, cl } from './bdayKit';

/* ================= "world magic": the buttons on the left of the screen start these (each fades in, plays, fades out) ================= */
export const FXD: Record<string, number> = { rain: 13, rainbow: 24, birds: 5, snow: 20, lanterns: 18, candles: 18, spell: 13, jelly: 16, feathers: 15, balloons: 18, fairies: 18, fireflies: 22, kites: 18, stars: 11, leap: 13, wave: 9, glow: 11, party: 8 };
const FT: Record<string, number> = {};
/** Balloon Sunrise · the balloon ride: t = seconds since take-off (-1 = not riding); alt / bx / bz = where the basket is (the film code in bdayFilm.tsx drives these) */
export const RIDE = { t: -1, alt: 0, bx: 0, bz: 0 };
export const RIDE_LEN = 63;
export function rideReset() { RIDE.t = -1; RIDE.alt = 0; RIDE.bx = 0; RIDE.bz = 0; }
export function fxStart(k: string) { FT[k] = 0; if (k === 'rain') FT.rainbow = -7; }
export function fxStopAll() { for (const k of Object.keys(FT)) { delete FT[k]; BDFX[k] = 0; } }
export function fxActive(k: string) { return FT[k] !== undefined; }
/** called by the director every frame */
export function tickFx(dt: number) {
  for (const k of Object.keys(FT)) {
    FT[k] += dt; if (FT[k] >= FXD[k]) { BDFX[k] = 0; delete FT[k]; continue; }
    if (FT[k] < 0) { BDFX[k] = 0; continue; }
    const u = FT[k] / FXD[k]; BDFX[k] = Math.max(0, Math.min(1, u / 0.15, (1 - u) / 0.3));
  }
}
export interface Magic { key: string; emoji: string; label: string; sfx?: 'rain' | 'birds' | 'chime' | 'splash' | 'cheer' | 'wind' | 'spell' | 'sky' }
/** two different things to play with in each of the ten worlds */
export const MAGIC: Magic[][] = [
  [{ key: 'lanterns', emoji: '🏮', label: 'Lanterns', sfx: 'chime' }, { key: 'glow', emoji: '🪷', label: 'Lotus glow', sfx: 'chime' }],
  [{ key: 'rain', emoji: '☔', label: 'Rain', sfx: 'rain' }, { key: 'birds', emoji: '🐦', label: 'Little birds', sfx: 'birds' }],
  [{ key: 'candles', emoji: '🕯️', label: 'Candles', sfx: 'chime' }, { key: 'spell', emoji: '🪄', label: 'Spell', sfx: 'spell' }],
  [{ key: 'feathers', emoji: '🪶', label: 'Feathers', sfx: 'chime' }, { key: 'glow', emoji: '😇', label: 'Heavenly light', sfx: 'chime' }],
  [{ key: 'birds', emoji: '🐦', label: 'Little birds', sfx: 'birds' }, { key: 'sky', emoji: '🌤️', label: 'Sky', sfx: 'sky' }],
  [{ key: 'jelly', emoji: '🪼', label: 'Jellyfish', sfx: 'chime' }, { key: 'wave', emoji: '🌊', label: 'Glow wave', sfx: 'splash' }],
  [{ key: 'snow', emoji: '❄️', label: 'Snowfall', sfx: 'wind' }, { key: 'stars', emoji: '🌠', label: 'Shooting stars', sfx: 'chime' }],
  [{ key: 'balloons', emoji: '🎈', label: 'Balloons', sfx: 'cheer' }, { key: 'ride', emoji: '🌄', label: 'Balloon ride', sfx: 'wind' }],
  [{ key: 'fairies', emoji: '🧚', label: 'Fairy', sfx: 'chime' }, { key: 'fireflies', emoji: '✨', label: 'Fireflies', sfx: 'chime' }],
  [{ key: 'sky', emoji: '🌅', label: 'Sky', sfx: 'sky' }, { key: 'rainbow', emoji: '🌈', label: 'Rainbow', sfx: 'chime' }],
];

const focus = (out: THREE.Vector3) => { const c = CINE.cam; out.set(c.look.x - c.pos.x, 0, c.look.z - c.pos.z); const L = Math.max(0.001, out.length()); out.multiplyScalar(Math.min(6, L * 0.6) / L).add(c.pos); return out; };

/* ---------- rain ---------- */
export function Rain({ n = 520 }: { n?: number }) {
  const ref = useRef<THREE.InstancedMesh>(null!), d = useMemo(() => new THREE.Object3D(), []), c = useMemo(() => new THREE.Vector3(), []);
  const P = useMemo(() => Array.from({ length: n }, () => ({ x: rnd(-1, 1), z: rnd(-1, 1), y: Math.random(), v: rnd(0.8, 1.2) })), [n]);
  useFrame((_, dt) => {
    const m = ref.current; if (!m) return; dt = Math.min(dt, 0.05); const k = BDFX.rain; focus(c);
    for (let i = 0; i < n; i++) { const p = P[i];
      if (k < 0.02 || i / n >= k) { d.scale.setScalar(0.0001); d.position.set(0, -999, 0); } else { p.y -= dt * 2.1 * p.v; if (p.y < 0) p.y += 1; d.position.set(c.x + p.x * 12 + (1 - p.y) * 1.2, c.y - 3 + p.y * 12, c.z + p.z * 12); d.rotation.set(0, 0, 0.12); d.scale.set(1, 1, 1); }
      d.updateMatrix(); m.setMatrixAt(i, d.matrix); }
    m.instanceMatrix.needsUpdate = true;
  });
  return <instancedMesh ref={ref} args={[undefined, undefined, n]} frustumCulled={false}><boxGeometry args={[0.012, 0.55, 0.012]} /><meshBasicMaterial color="#bcd8ff" transparent opacity={0.6} depthWrite={false} /></instancedMesh>;
}

/* ---------- a sudden swarm of very little birds around the couple ---------- */
const BCOL = ['#f5c542', '#4a86d8', '#d8583a', '#8a5a3a', '#f4f4f4', '#3a3a3a', '#7ac85a'];
export function BirdFlock({ n = 54, ambient = 0, center = [0, 1.9, 0] as [number, number, number] }: { n?: number; ambient?: number; center?: [number, number, number] }) {
  const B = useRef<THREE.InstancedMesh>(null!), L = useRef<THREE.InstancedMesh>(null!), R = useRef<THREE.InstancedMesh>(null!);
  const AR = useMemo(() => ({ t: 0 }), []);
  const S = useMemo(() => Array.from({ length: n }, () => ({ a: rnd(0, 6.3), r: rnd(0.9, 4.6), h: rnd(-0.9, 2.2), sp: rnd(0.7, 1.6) * (Math.random() < 0.5 ? 1 : -1), ph: rnd(0, 6.3), f: rnd(16, 26) })), [n]);
  const m4 = useMemo(() => new THREE.Matrix4(), []), w4 = useMemo(() => new THREE.Matrix4(), []), q = useMemo(() => new THREE.Quaternion(), []), q2 = useMemo(() => new THREE.Quaternion(), []), p = useMemo(() => new THREE.Vector3(), []), one = useMemo(() => new THREE.Vector3(1, 1, 1), []), up = useMemo(() => new THREE.Vector3(0, 1, 0), []), fw = useMemo(() => new THREE.Vector3(0, 0, 1), []), off = useMemo(() => new THREE.Vector3(), []);
  useEffect(() => { const c = new THREE.Color(); S.forEach((_, i) => { c.set(pickOf(BCOL)); B.current.setColorAt(i, c); L.current.setColorAt(i, c); R.current.setColorAt(i, c); }); [B, L, R].forEach(r => { if (r.current.instanceColor) r.current.instanceColor.needsUpdate = true; }); }, [S]);
  useFrame(({ clock }, dt) => {
    if (!B.current) return; const T = clock.elapsedTime, k = ambient > 0 ? ambient : BDFX.birds;
    if (BDFX.birds > 0.02) AR.t = Math.min(2, AR.t + Math.min(dt, 0.05)); else AR.t = 0;   // seconds since the button was pressed
    S.forEach((s, i) => {
      const live = i / n < k && k > 0.02;
      if (!live) { m4.makeScale(0.0001, 0.0001, 0.0001); B.current.setMatrixAt(i, m4); L.current.setMatrixAt(i, m4); R.current.setMatrixAt(i, m4); return; }
      // the button flock flies in from far away (~4 s) and then circles the couple; the always-on flock never does
      const lag = (s.ph / 6.3) * 0.35, ap = Math.min(1, Math.max(0, AR.t / 1.3 - lag)), arrive = ambient > 0 ? 0 : 1 - ap * ap * (3 - 2 * ap);
      const r = s.r + arrive * 34 * (0.6 + s.ph / 16), a = s.a + T * s.sp * (0.6 + 0.4 * s.r / 4.6) + arrive * 2.2;
      p.set(center[0] + Math.cos(a) * r, center[1] + s.h + Math.sin(T * 3 + s.ph) * 0.15 + arrive * 6, center[2] + Math.sin(a) * r * 0.8);
      const yaw = Math.atan2(-Math.sin(a) * Math.sign(s.sp), Math.cos(a) * 0.8 * Math.sign(s.sp));
      q.setFromAxisAngle(up, yaw); m4.compose(p, q, one); B.current.setMatrixAt(i, m4);
      const fl = Math.sin(T * s.f + s.ph) * 0.9;
      for (const [mesh, sd] of [[L.current, 1], [R.current, -1]] as [THREE.InstancedMesh, number][]) { q2.setFromAxisAngle(fw, sd * fl); off.set(sd * 0.05, 0.02, 0); w4.compose(off, q2, one); mesh.setMatrixAt(i, m4.clone().multiply(w4)); }
    });
    [B, L, R].forEach(r => { r.current.instanceMatrix.needsUpdate = true; });
  });
  const gw = useMemo(() => { const g = new THREE.PlaneGeometry(0.2, 0.09); g.translate(0.1, 0, 0); g.rotateX(-PI / 2); return g; }, []), gwr = useMemo(() => { const g = new THREE.PlaneGeometry(0.2, 0.09); g.translate(-0.1, 0, 0); g.rotateX(-PI / 2); return g; }, []);
  return (<>
    <instancedMesh ref={B} args={[undefined, undefined, n]} frustumCulled={false}><sphereGeometry args={[0.065, 8, 6]} /><meshStandardMaterial roughness={0.7} /></instancedMesh>
    <instancedMesh ref={L} args={[gw, undefined, n]} frustumCulled={false}><meshStandardMaterial side={THREE.DoubleSide} roughness={0.8} /></instancedMesh>
    <instancedMesh ref={R} args={[gwr, undefined, n]} frustumCulled={false}><meshStandardMaterial side={THREE.DoubleSide} roughness={0.8} /></instancedMesh>
  </>);
}

/* ---------- things that rise or fly past: lanterns / balloons / candles / kites / shooting stars ---------- */
type RiseShape = 'lantern' | 'balloon' | 'candle' | 'kite' | 'star' | 'fairy' | 'heart';
let _heart: THREE.ExtrudeGeometry | null = null;
/** a plump little 3D heart (balloon-like, softly bevelled) */
const heartGeo = () => { if (_heart) return _heart; const sh = new THREE.Shape(); sh.moveTo(0, -0.34); sh.bezierCurveTo(-0.5, -0.02, -0.46, 0.34, -0.2, 0.34); sh.bezierCurveTo(-0.08, 0.34, 0, 0.26, 0, 0.18); sh.bezierCurveTo(0, 0.26, 0.08, 0.34, 0.2, 0.34); sh.bezierCurveTo(0.46, 0.34, 0.5, -0.02, 0, -0.34); const g = new THREE.ExtrudeGeometry(sh, { depth: 0.16, bevelEnabled: true, bevelThickness: 0.09, bevelSize: 0.07, bevelSegments: 4, curveSegments: 14 }); g.translate(0, 0, -0.08); g.computeVertexNormals(); return (_heart = g); };
export function Rise({ fx, shape, n = 40, colors, box = [30, 14, 18] as [number, number, number], origin = [0, 0, -6] as [number, number, number], speed = 1 }: { fx: string; shape: RiseShape; n?: number; colors: string[]; box?: [number, number, number]; origin?: [number, number, number]; speed?: number }) {
  const body = useRef<THREE.InstancedMesh>(null!), glow = useRef<THREE.InstancedMesh>(null!), d = useMemo(() => new THREE.Object3D(), []);
  const S = useMemo(() => Array.from({ length: n }, () => ({ x: rnd(-1, 1), z: rnd(-0.6, 1), ph: Math.random(), sp: rnd(0.7, 1.3), s: rnd(0.7, 1.3), w: rnd(0, 6.3) })), [n]);
  useEffect(() => { const c = new THREE.Color(); S.forEach((_, i) => body.current.setColorAt(i, c.set(pickOf(colors)))); if (body.current.instanceColor) body.current.instanceColor.needsUpdate = true; }, [S, colors]);
  useFrame(({ clock }) => {
    if (!body.current) return; const T = clock.elapsedTime, k = BDFX[fx];
    S.forEach((s, i) => {
      if (k < 0.02 || i / n >= k) { d.scale.setScalar(0.0001); d.position.set(0, -999, 0); d.updateMatrix(); body.current.setMatrixAt(i, d.matrix); glow.current.setMatrixAt(i, d.matrix); return; }
      const u = (((T * 0.06 * speed * s.sp + s.ph) % 1) + 1) % 1, fade = Math.min(1, u / 0.08, (1 - u) / 0.08);
      d.rotation.set(0, 0, 0);
      if (shape === 'kite' || shape === 'star') {
        const fast = shape === 'star' ? 4.5 : 1, uu = (((T * 0.05 * speed * fast * s.sp + s.ph) % 1) + 1) % 1;
        d.position.set(origin[0] + mix2(box[0], -box[0], uu), origin[1] + (shape === 'star' ? mix2(box[1] * 1.4, 2, uu) : box[1] * 0.45 + Math.sin(T * 0.8 + s.w) * 1.2 + s.x * 2.5), origin[2] + s.z * box[2] * 0.5);
        d.rotation.set(0, 0, shape === 'star' ? 0.55 : Math.sin(T * 1.3 + s.w) * 0.35); d.scale.set((shape === 'star' ? 2.2 : 1) * s.s * Math.min(1, fade * 2), s.s * Math.min(1, fade * 2) * (shape === 'star' ? 0.12 : 1), s.s);
      } else {
        const swirl = shape === 'fairy';
        d.position.set(origin[0] + s.x * box[0] * 0.5 + Math.sin(T * 0.5 + s.w) * (swirl ? 2.2 : 0.7), origin[1] + u * box[1], origin[2] + s.z * box[2] * 0.5 + (swirl ? Math.cos(T * 0.6 + s.w) * 2 : 0));
        d.scale.setScalar(s.s * fade * (shape === 'fairy' ? 0.5 : shape === 'heart' ? 0.62 : 1)); d.rotation.set(0, T * 0.3 + s.w, Math.sin(T + s.w) * 0.08 + (shape === 'heart' ? Math.sin(T * 0.9 + s.w * 2) * 0.12 : 0));
      }
      d.updateMatrix(); body.current.setMatrixAt(i, d.matrix);
      d.position.y += shape === 'lantern' ? 0.1 : shape === 'candle' ? 0.34 : shape === 'balloon' ? 0.0 : 0; d.scale.multiplyScalar(0.55); d.updateMatrix(); glow.current.setMatrixAt(i, d.matrix);
    });
    body.current.instanceMatrix.needsUpdate = true; glow.current.instanceMatrix.needsUpdate = true;
  });
  const tex = useMemo(() => radialTex('rgba(255,220,150,.9)'), []);
  const geo = shape === 'lantern' ? <boxGeometry args={[0.38, 0.5, 0.38]} /> : shape === 'balloon' ? <sphereGeometry args={[0.46, 12, 10]} /> : shape === 'candle' ? <cylinderGeometry args={[0.06, 0.06, 0.42, 8]} /> : shape === 'kite' ? <planeGeometry args={[0.8, 0.8]} /> : shape === 'star' ? <sphereGeometry args={[0.1, 6, 5]} /> : shape === 'heart' ? <primitive object={heartGeo()} attach="geometry" /> : <sphereGeometry args={[0.07, 8, 6]} />;
  const emissive = shape === 'lantern' || shape === 'fairy' || shape === 'star';
  return (<>
    <instancedMesh ref={body} args={[undefined, undefined, n]} frustumCulled={false}>{geo}{emissive ? <meshBasicMaterial toneMapped={false} side={THREE.DoubleSide} /> : <meshStandardMaterial roughness={shape === 'heart' ? 0.22 : 0.5} metalness={shape === 'heart' ? 0.15 : 0} emissive={shape === 'heart' ? '#ff3a7a' : '#000000'} emissiveIntensity={shape === 'heart' ? 0.18 : 0} side={THREE.DoubleSide} />}</instancedMesh>
    <instancedMesh ref={glow} args={[undefined, undefined, n]} frustumCulled={false}><planeGeometry args={[shape === 'fairy' ? 1.6 : 1.2, shape === 'fairy' ? 1.6 : 1.2]} /><meshBasicMaterial map={tex} transparent depthWrite={false} blending={THREE.AdditiveBlending} opacity={shape === 'balloon' || shape === 'kite' || shape === 'heart' ? 0 : 0.9} /></instancedMesh>
  </>);
}
const mix2 = (a: number, b: number, u: number) => a + (b - a) * u;

/* ---------- beautiful sky lanterns: a swarm of glowing paper lanterns that float up past the couple ---------- */
export function SkyLanterns({ fx = 'lanterns', n = 60, colors = ['#ffb14a', '#ff9a3a', '#ffd27a', '#ff7a5a', '#ffc2d0'], box = [34, 22, 26] as [number, number, number], origin = [0, -0.5, -12] as [number, number, number] }: { fx?: string; n?: number; colors?: string[]; box?: [number, number, number]; origin?: [number, number, number] }) {
  const body = useRef<THREE.InstancedMesh>(null!), flame = useRef<THREE.InstancedMesh>(null!), halo = useRef<THREE.InstancedMesh>(null!), d = useMemo(() => new THREE.Object3D(), []), hq = useMemo(() => new THREE.Quaternion(), []);
  const S = useMemo(() => Array.from({ length: n }, () => ({ x: rnd(-1, 1), z: rnd(-0.85, 0.45), ph: Math.random(), sp: rnd(0.8, 1.3), s: rnd(1.0, 1.7), w: rnd(0, 6.3), sw: rnd(0.4, 1.1) })), [n]);
  const geo = useMemo(() => {   // a rounded paper lantern: open at the bottom, closed at the top, glowing brighter near the flame
    const pts = [[0.16, -0.3], [0.22, -0.22], [0.29, -0.05], [0.31, 0.12], [0.27, 0.27], [0.15, 0.36], [0.0, 0.39]].map(([r, y]) => new THREE.Vector2(r, y));
    const g = new THREE.LatheGeometry(pts, 16), pos = g.attributes.position, col = new Float32Array(pos.count * 3);
    for (let i = 0; i < pos.count; i++) { const y = pos.getY(i), t = (y + 0.3) / 0.69, rib = Math.abs(Math.sin(Math.atan2(pos.getZ(i), pos.getX(i)) * 8)), edge = (y < -0.25 || y > 0.33) ? 0.45 : 1; const v = (1.05 - t * 0.38) * (0.9 + 0.1 * rib) * edge; col[i * 3] = v; col[i * 3 + 1] = v * (0.92 + 0.08 * (1 - t)); col[i * 3 + 2] = v * (0.8 + 0.12 * (1 - t)); }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3)); return g;
  }, []);
  useEffect(() => { const c = new THREE.Color(); S.forEach((_, i) => body.current.setColorAt(i, c.set(pickOf(colors)))); if (body.current.instanceColor) body.current.instanceColor.needsUpdate = true; }, [S, colors]);
  const tex = useMemo(() => radialTex('rgba(255,200,120,.95)'), []);
  useFrame(({ clock, camera }) => {
    if (!body.current) return; const T = clock.elapsedTime, k = BDFX[fx]; hq.copy(camera.quaternion);
    S.forEach((s, i) => {
      if (k < 0.02 || i / n >= k * 1.15) { d.scale.setScalar(0.0001); d.position.set(0, -999, 0); d.updateMatrix(); body.current.setMatrixAt(i, d.matrix); flame.current.setMatrixAt(i, d.matrix); halo.current.setMatrixAt(i, d.matrix); return; }
      const u = (((T * 0.05 * s.sp + s.ph) % 1) + 1) % 1, fade = Math.min(1, u / 0.1, (1 - u) / 0.12), sc = s.s * fade;
      const x = origin[0] + s.x * box[0] * 0.5 + Math.sin(T * 0.45 * s.sw + s.w) * 0.9, y = origin[1] + 0.6 + u * box[1], z = origin[2] + s.z * box[2] * 0.5;
      d.position.set(x, y, z); d.rotation.set(Math.sin(T * 0.7 + s.w) * 0.05, T * 0.25 + s.w, Math.cos(T * 0.6 + s.w) * 0.06); d.scale.setScalar(sc); d.updateMatrix(); body.current.setMatrixAt(i, d.matrix);
      d.position.set(x, y - 0.2 * sc, z); d.rotation.set(0, 0, 0); d.scale.setScalar(sc * (0.9 + 0.2 * Math.sin(T * 9 + s.w * 3))); d.updateMatrix(); flame.current.setMatrixAt(i, d.matrix);
      d.position.set(x, y, z); d.quaternion.copy(hq); d.scale.setScalar(sc * 3.4 * (0.92 + 0.08 * Math.sin(T * 2 + s.w))); d.updateMatrix(); halo.current.setMatrixAt(i, d.matrix);
    });
    [body, flame, halo].forEach(r => { r.current.instanceMatrix.needsUpdate = true; });
  });
  return (<>
    <instancedMesh ref={body} args={[geo, undefined, n]} frustumCulled={false}><meshBasicMaterial vertexColors toneMapped={false} side={THREE.DoubleSide} /></instancedMesh>
    <instancedMesh ref={flame} args={[undefined, undefined, n]} frustumCulled={false}><sphereGeometry args={[0.07, 8, 6]} /><meshBasicMaterial color="#fff2c0" toneMapped={false} /></instancedMesh>
    <instancedMesh ref={halo} args={[undefined, undefined, n]} frustumCulled={false}><planeGeometry args={[1, 1]} /><meshBasicMaterial map={tex} transparent depthWrite={false} blending={THREE.AdditiveBlending} opacity={0.75} fog={false} /></instancedMesh>
  </>);
}

/* =====================================================================================================
 *  SUNNY LAKE · the "Sky" button: every press moves to the next time of day / weather
 *  Sunny → Cloudy → Rain → Sunrise → Sunset → Sunny …   (all colours, light, clouds, rain, sun fade smoothly)
 *  To change how a mood looks, edit SKY_PRESETS below.
 * ===================================================================================================== */
type LightDef = [string, [number, number, number], number];
export interface SkyPreset { name: string; emoji: string; top: string; mid: string; bot: string; bg: string; hemi: string; light: number; near: number; far: number; la: LightDef; lb: LightDef; sun: [number, number, number]; sunCol: string; sunVis: number; sunGlow: number; sunScale: number; cloud: number; cloudCol: string; rain: number; lake: string; lakeEm: string; lakeEmI: number; spark: number; sparkCol: string }
export const SKY_PRESETS: SkyPreset[] = [
  { name: 'Sunny', emoji: '☀️', top: '#3a8ae8', mid: '#9ad0ff', bot: '#eaf6ff', bg: '#a8d8ff', hemi: '#ffffff', light: 2.5, near: 200, far: 1500, la: ['#fff4d0', [-20, 40, 20], 520], lb: ['#ffffff', [0, 6, 8], 70], sun: [-60, 120, -520], sunCol: '#fffbe0', sunVis: 1, sunGlow: 0.9, sunScale: 1, cloud: 0.32, cloudCol: '#ffffff', rain: 0, lake: '#22a8c8', lakeEm: '#1a7aa8', lakeEmI: 0.25, spark: 1, sparkCol: '#ffffff' },
  { name: 'Cloudy', emoji: '☁️', top: '#74818f', mid: '#a3adb8', bot: '#d0d6dc', bg: '#b2bcc6', hemi: '#e8eef4', light: 1.9, near: 150, far: 1000, la: ['#dfe6ee', [-20, 40, 20], 300], lb: ['#e8eef4', [0, 6, 8], 60], sun: [-60, 120, -520], sunCol: '#fff2d0', sunVis: 0.12, sunGlow: 0.15, sunScale: 1, cloud: 0.95, cloudCol: '#c6ced6', rain: 0, lake: '#4a8ba2', lakeEm: '#3a6b82', lakeEmI: 0.12, spark: 0.25, sparkCol: '#e0eef4' },
  { name: 'Rain', emoji: '🌧️', top: '#454f5c', mid: '#69757f', bot: '#8a949e', bg: '#76828d', hemi: '#c0ccd8', light: 1.45, near: 40, far: 420, la: ['#a8b8cc', [-20, 40, 20], 180], lb: ['#b8c4d4', [0, 6, 8], 50], sun: [-60, 120, -520], sunCol: '#fff2d0', sunVis: 0, sunGlow: 0, sunScale: 1, cloud: 1, cloudCol: '#6c7680', rain: 1, lake: '#34606f', lakeEm: '#284858', lakeEmI: 0.08, spark: 0, sparkCol: '#cfe0ea' },
  { name: 'Sunrise', emoji: '🌅', top: '#3c5fb0', mid: '#ff9c7e', bot: '#ffd9a2', bg: '#ffc9a6', hemi: '#ffdcc4', light: 2.1, near: 200, far: 1500, la: ['#ffb070', [-28, 9, 14], 330], lb: ['#ffd8c0', [0, 6, 8], 60], sun: [-130, 46, -520], sunCol: '#ffe2a8', sunVis: 1, sunGlow: 1.3, sunScale: 1.3, cloud: 0.4, cloudCol: '#ffc3ae', rain: 0, lake: '#d48f98', lakeEm: '#b06070', lakeEmI: 0.32, spark: 0.9, sparkCol: '#ffe2c0' },
  { name: 'Sunset', emoji: '🌇', top: '#2a2d7a', mid: '#ea5a7c', bot: '#ffb15e', bg: '#ec9372', hemi: '#ffb596', light: 1.9, near: 200, far: 1500, la: ['#ff7a4a', [30, 9, 14], 330], lb: ['#ffb0a0', [0, 6, 8], 55], sun: [140, 40, -520], sunCol: '#ffb070', sunVis: 1, sunGlow: 1.4, sunScale: 1.45, cloud: 0.45, cloudCol: '#ff9a8c', rain: 0, lake: '#c0707c', lakeEm: '#a04a64', lakeEmI: 0.34, spark: 0.85, sparkCol: '#ffc9a0' },
];
const C3 = (h: string) => new THREE.Color(h);
const mkCur = (p: SkyPreset) => ({ top: C3(p.top), mid: C3(p.mid), bot: C3(p.bot), bg: C3(p.bg), hemi: C3(p.hemi), light: p.light, near: p.near, far: p.far, laC: C3(p.la[0]), laP: new THREE.Vector3(...p.la[1]), laI: p.la[2], lbC: C3(p.lb[0]), lbP: new THREE.Vector3(...p.lb[1]), lbI: p.lb[2], sun: new THREE.Vector3(...p.sun), sunCol: C3(p.sunCol), sunVis: p.sunVis, sunGlow: p.sunGlow, sunScale: p.sunScale, cloud: p.cloud, cloudCol: C3(p.cloudCol), rain: p.rain, lake: C3(p.lake), lakeEm: C3(p.lakeEm), lakeEmI: p.lakeEmI, spark: p.spark, sparkCol: C3(p.sparkCol) });
export const SKYS = { mode: 0, cur: mkCur(SKY_PRESETS[0]) };
const skyL = new Set<() => void>();
export const subscribeSky = (f: () => void) => { skyL.add(f); return () => { skyL.delete(f); }; };
export const getSkyMode = () => SKYS.mode;
export function setSkyMode(n: number) { const prev = SKYS.mode; SKYS.mode = n; if (prev === 2 && n !== 2) fxStart('rainbow'); skyL.forEach(f => f()); }   // after the rain a rainbow appears
export function cycleSky() { setSkyMode((SKYS.mode + 1) % SKY_PRESETS.length); return SKYS.mode; }
export function resetSky() { SKYS.mode = 0; SKYS.cur = mkCur(SKY_PRESETS[0]); BDFX.rain = 0; skyL.forEach(f => f()); resetKSky(); }
/** called every frame by the director while the Sunny Lake is on screen */
export function tickSky(dt: number) {
  const P = SKY_PRESETS[SKYS.mode], c = SKYS.cur, k = 1 - Math.exp(-1.5 * Math.min(dt, 0.05)), n = (a: number, b: number) => a + (b - a) * k;
  c.top.lerp(C3(P.top), k); c.mid.lerp(C3(P.mid), k); c.bot.lerp(C3(P.bot), k); c.bg.lerp(C3(P.bg), k); c.hemi.lerp(C3(P.hemi), k);
  c.light = n(c.light, P.light); c.near = n(c.near, P.near); c.far = n(c.far, P.far);
  c.laC.lerp(C3(P.la[0]), k); c.laP.lerp(_v.set(...P.la[1]), k); c.laI = n(c.laI, P.la[2]); c.lbC.lerp(C3(P.lb[0]), k); c.lbP.lerp(_v.set(...P.lb[1]), k); c.lbI = n(c.lbI, P.lb[2]);
  c.sun.lerp(_v.set(...P.sun), k); c.sunCol.lerp(C3(P.sunCol), k); c.sunVis = n(c.sunVis, P.sunVis); c.sunGlow = n(c.sunGlow, P.sunGlow); c.sunScale = n(c.sunScale, P.sunScale);
  c.cloud = n(c.cloud, P.cloud); c.cloudCol.lerp(C3(P.cloudCol), k); c.rain = n(c.rain, P.rain); c.lake.lerp(C3(P.lake), k); c.lakeEm.lerp(C3(P.lakeEm), k); c.lakeEmI = n(c.lakeEmI, P.lakeEmI); c.spark = n(c.spark, P.spark); c.sparkCol.lerp(C3(P.sparkCol), k);
  BDFX.rain = c.rain < 0.03 ? 0 : c.rain;   // the falling rain follows the weather
}
const _v = new THREE.Vector3();

/** the sky gradient, repainted as the weather / time of day changes */
export function SkyLive({ src = SKYS }: { src?: { cur: { top: THREE.Color; mid: THREE.Color; bot: THREE.Color } } }) {
  const cv = useMemo(() => { const e = document.createElement('canvas'); e.width = 8; e.height = 256; return e; }, []);
  const tex = useMemo(() => { const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; return t; }, [cv]);
  useFrame(() => { const c = src.cur, x = cv.getContext('2d')!, g = x.createLinearGradient(0, 0, 0, 256); g.addColorStop(0, '#' + c.top.getHexString()); g.addColorStop(0.55, '#' + c.mid.getHexString()); g.addColorStop(1, '#' + c.bot.getHexString()); x.fillStyle = g; x.fillRect(0, 0, 8, 256); tex.needsUpdate = true; });
  return <mesh><sphereGeometry args={[1300, 24, 16]} /><meshBasicMaterial map={tex} side={THREE.BackSide} fog={false} depthWrite={false} /></mesh>;
}
/** the sun: high and white at noon, low and orange at sunrise / sunset, hidden behind the clouds when it is grey */
export function SkySun({ src = SKYS }: { src?: { cur: { sun: THREE.Vector3; sunCol: THREE.Color; sunVis: number; sunGlow: number; sunScale: number } } }) {
  const g = useRef<THREE.Group>(null!), disc = useRef<THREE.MeshBasicMaterial>(null!), glow = useRef<THREE.MeshBasicMaterial>(null!), gm = useRef<THREE.Mesh>(null!), dm = useRef<THREE.Mesh>(null!), tex = useMemo(() => radialTex('rgba(255,248,210,.95)'), []);
  useFrame(() => { const c = src.cur; if (!g.current) return; g.current.position.copy(c.sun); disc.current.color.copy(c.sunCol); disc.current.opacity = c.sunVis; glow.current.color.copy(c.sunCol); glow.current.opacity = Math.min(1, c.sunGlow * 0.9); dm.current.scale.setScalar(c.sunScale); gm.current.scale.setScalar(420 * c.sunScale); g.current.visible = c.sunVis > 0.01 || c.sunGlow > 0.01; });
  return (<group ref={g}><mesh ref={dm}><circleGeometry args={[34, 32]} /><meshBasicMaterial ref={disc} color="#fffbe0" transparent fog={false} depthWrite={false} /></mesh><mesh ref={gm} position={[0, 0, 5]}><planeGeometry args={[1, 1]} /><meshBasicMaterial ref={glow} map={tex} color="#fffbe0" transparent depthWrite={false} blending={THREE.AdditiveBlending} fog={false} /></mesh></group>);
}
/** a bank of clouds: a few when sunny, more when cloudy, a full dark ceiling in the rain */
export function SkyClouds({ n = 34 }: { n?: number }) {
  const G = useRef<(THREE.Group | null)[]>([]), mat = useMemo(() => new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.92, depthWrite: false, fog: false }), []);
  const C = useMemo(() => Array.from({ length: n }, (_, i) => { const low = i % 2 === 0; return { x: rnd(-300, 300), y: low ? rnd(16, 48) : rnd(55, 125), z: low ? rnd(-330, -150) : rnd(-440, -150), s: low ? rnd(13, 24) : rnd(9, 18), rank: ((i * 0.618034) % 1), dr: rnd(0.5, 1.5) }; }), [n]);
  useFrame(({ clock }) => { const c = SKYS.cur, T = clock.elapsedTime; mat.color.copy(c.cloudCol); C.forEach((q, i) => { const g = G.current[i]; if (!g) return; const on = Math.min(1, Math.max(0, (c.cloud * 1.1 - q.rank) * 5)); g.scale.setScalar(Math.max(0.0001, q.s * on)); g.position.set(q.x + Math.sin(T * 0.03 * q.dr + i) * 10, q.y, q.z); }); });
  return (<>{C.map((q, i) => <group key={i} ref={el => { G.current[i] = el; }} position={[q.x, q.y, q.z]}>{[[0, 0, 0, 1.6], [1.5, -0.1, 0.2, 1.2], [-1.5, -0.15, -0.1, 1.25], [0.6, 0.5, 0.2, 1.1], [-0.7, 0.4, -0.2, 1.0]].map(([x, y, z, r], k) => <mesh key={k} position={[x, y, z]} scale={[r, r * 0.55, r * 0.9]} material={mat}><sphereGeometry args={[1, 12, 8]} /></mesh>)}</group>)}</>);
}

/* =====================================================================================================
 *  HOGWARTS · floating candles (🕯️ button): dozens of tall wax candles drift up into the air above and around the couple,
 *  each with a flickering teardrop flame and a warm halo — like the ceiling of the Great Hall.
 * ===================================================================================================== */
export function FloatingCandles({ fx = 'candles', n = 70 }: { fx?: string; n?: number }) {
  const wax = useRef<THREE.InstancedMesh>(null!), cap = useRef<THREE.InstancedMesh>(null!), flame = useRef<THREE.InstancedMesh>(null!), core = useRef<THREE.InstancedMesh>(null!), halo = useRef<THREE.InstancedMesh>(null!), d = useMemo(() => new THREE.Object3D(), []), hq = useMemo(() => new THREE.Quaternion(), []);
  const S = useMemo(() => { const out: { x: number; y: number; z: number; h: number; ph: number; sp: number; rank: number }[] = []; let guard = 0;
    while (out.length < n && guard++ < 5000) { const dep = rnd(5, 26), x = rnd(-1, 1) * dep * 0.62, y = rnd(1.5, 2.8 + dep * 0.3); if (Math.abs(x) < 2.2 && dep < 10 && y < 4.2) continue; out.push({ x, y, z: 7 - dep, h: rnd(0.5, 0.95), ph: rnd(0, 6.3), sp: rnd(0.6, 1.2), rank: Math.random() }); }
    return out; }, [n]);
  const flameGeo = useMemo(() => new THREE.LatheGeometry([[0, 0], [0.42, 0.1], [0.58, 0.38], [0.44, 0.78], [0.18, 1.2], [0, 1.5]].map(([r, y]) => new THREE.Vector2(r, y)), 10), []);
  const tex = useMemo(() => radialTex('rgba(255,205,120,.95)'), []);
  useFrame(({ clock, camera }) => {
    if (!wax.current) return; const T = clock.elapsedTime, k = BDFX[fx]; hq.copy(camera.quaternion);
    S.forEach((s, i) => {
      const u = Math.min(1, Math.max(0, k * 1.5 - s.rank * 0.5)), e = u * u * (3 - 2 * u);
      if (e < 0.01) { d.scale.setScalar(0.0001); d.position.set(0, -999, 0); d.updateMatrix(); [wax, cap, flame, core, halo].forEach(r => r.current.setMatrixAt(i, d.matrix)); return; }
      const x = s.x + Math.sin(T * 0.3 * s.sp + s.ph) * 0.25, y = s.y + (1 - e) * -2.4 + Math.sin(T * 0.7 * s.sp + s.ph) * 0.13, z = s.z + Math.cos(T * 0.25 * s.sp + s.ph) * 0.2, h = s.h, fl = 0.85 + 0.15 * Math.sin(T * 11 + s.ph * 5) + 0.08 * Math.sin(T * 23 + s.ph);
      d.rotation.set(0, 0, 0); d.position.set(x, y, z); d.scale.set(e, e * h / 0.55, e); d.updateMatrix(); wax.current.setMatrixAt(i, d.matrix);
      d.position.set(x, y + h / 2, z); d.scale.set(e, e, e); d.updateMatrix(); cap.current.setMatrixAt(i, d.matrix);
      d.position.set(x, y + h / 2 + 0.03, z); d.rotation.set(0, 0, Math.sin(T * 3 + s.ph) * 0.07); d.scale.set(0.085 * e * fl, 0.13 * e * fl, 0.085 * e * fl); d.updateMatrix(); flame.current.setMatrixAt(i, d.matrix);
      d.scale.set(0.045 * e * fl, 0.075 * e * fl, 0.045 * e * fl); d.updateMatrix(); core.current.setMatrixAt(i, d.matrix);
      d.rotation.set(0, 0, 0); d.quaternion.copy(hq); d.position.set(x, y + h / 2 + 0.12, z); d.scale.setScalar(1.5 * e * (0.9 + 0.1 * fl)); d.updateMatrix(); halo.current.setMatrixAt(i, d.matrix);
    });
    [wax, cap, flame, core, halo].forEach(r => { r.current.instanceMatrix.needsUpdate = true; });
  });
  return (<>
    <instancedMesh ref={wax} args={[undefined, undefined, n]} frustumCulled={false}><cylinderGeometry args={[0.07, 0.075, 0.55, 12]} /><meshStandardMaterial color="#f7eed8" emissive="#ffcf80" emissiveIntensity={0.6} roughness={0.55} /></instancedMesh>
    <instancedMesh ref={cap} args={[undefined, undefined, n]} frustumCulled={false}><cylinderGeometry args={[0.088, 0.075, 0.05, 12]} /><meshStandardMaterial color="#fff7e0" emissive="#ffd890" emissiveIntensity={0.8} roughness={0.4} /></instancedMesh>
    <instancedMesh ref={flame} args={[flameGeo, undefined, n]} frustumCulled={false}><meshBasicMaterial color="#ffb83a" toneMapped={false} /></instancedMesh>
    <instancedMesh ref={core} args={[flameGeo, undefined, n]} frustumCulled={false}><meshBasicMaterial color="#fff6d0" toneMapped={false} /></instancedMesh>
    <instancedMesh ref={halo} args={[undefined, undefined, n]} frustumCulled={false}><planeGeometry args={[1, 1]} /><meshBasicMaterial map={tex} transparent depthWrite={false} blending={THREE.AdditiveBlending} opacity={0.85} fog={false} /></instancedMesh>
  </>);
}

/* =====================================================================================================
 *  HOGWARTS · the spell (🪄 button): glowing runic circles spin up on the ground, a column of light rises, ribbons of
 *  violet / gold sparks spiral around the two of them, then gather into a big glowing HEART above their heads, hold, and burst into sparks.
 *  (about 12 s: edit the timings in `t` below)
 * ===================================================================================================== */
const HEART = (t: number): [number, number] => [16 * Math.pow(Math.sin(t), 3), 13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)];
function runeTex(seed: number, rings: number) {
  const cv = document.createElement('canvas'); cv.width = cv.height = 512; const x = cv.getContext('2d')!; let r = seed; const rd = () => { r = (r * 16807) % 2147483647; return r / 2147483647; };
  x.translate(256, 256); x.strokeStyle = '#fff'; x.fillStyle = '#fff'; x.lineCap = 'round';
  [[246, 5], [232, 2], [rings > 1 ? 168 : 190, 3], [rings > 1 ? 156 : 178, 1.5]].forEach(([rad, w]) => { x.lineWidth = w; x.beginPath(); x.arc(0, 0, rad, 0, 6.2832); x.stroke(); });
  for (let i = 0; i < 72; i++) { const a = (i / 72) * 6.2832, l = i % 6 === 0 ? 14 : 6; x.lineWidth = i % 6 === 0 ? 3 : 1.5; x.beginPath(); x.moveTo(Math.cos(a) * 232, Math.sin(a) * 232); x.lineTo(Math.cos(a) * (232 - l), Math.sin(a) * (232 - l)); x.stroke(); }
  const G = 20; for (let i = 0; i < G; i++) { const a = (i / G) * 6.2832; x.save(); x.rotate(a); x.translate(0, -208); x.lineWidth = 3; x.beginPath(); const pts = 3 + Math.floor(rd() * 3); for (let k = 0; k < pts; k++) { const px = (rd() - 0.5) * 20, py = (rd() - 0.5) * 22; if (k === 0) x.moveTo(px, py); else x.lineTo(px, py); } x.stroke(); x.beginPath(); x.arc((rd() - 0.5) * 8, 12, 2, 0, 6.3); x.fill(); x.restore(); }
  const pts = rings > 1 ? 7 : 5, R = rings > 1 ? 140 : 160; x.lineWidth = 2.5; x.beginPath(); for (let i = 0; i <= pts; i++) { const a = ((i * 2) % pts) / pts * 6.2832 - 1.5708 + (i === pts ? 0 : 0); const px = Math.cos(a) * R, py = Math.sin(a) * R; if (i === 0) x.moveTo(px, py); else x.lineTo(px, py); } x.closePath(); x.stroke();
  x.beginPath(); x.arc(0, 0, 38, 0, 6.2832); x.stroke(); x.beginPath(); for (let i = 0; i < 6; i++) { const a = (i / 6) * 6.2832; x.lineTo(Math.cos(a) * 38, Math.sin(a) * 38); } x.closePath(); x.stroke();
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; return t;
}
export function SpellCast({ fx = 'spell', at = [0, 2.9, -0.6] as [number, number, number] }: { fx?: string; at?: [number, number, number] }) {
  const NH = 170, NS = 240, N = NH + NS;
  const sp = useRef<THREE.InstancedMesh>(null!), g1 = useRef<THREE.Group>(null!), g2 = useRef<THREE.Group>(null!), m1 = useRef<THREE.MeshBasicMaterial>(null!), m2 = useRef<THREE.MeshBasicMaterial>(null!), pil = useRef<THREE.MeshBasicMaterial>(null!), hg = useRef<THREE.Mesh>(null!), hgm = useRef<THREE.MeshBasicMaterial>(null!), d = useMemo(() => new THREE.Object3D(), []), hq = useMemo(() => new THREE.Quaternion(), []), clk = useMemo(() => ({ t: 0 }), []);
  const S = useMemo(() => Array.from({ length: N }, (_, i) => { const heart = i < NH; let hx = 0, hy = 0; if (heart) { const tt = i < 110 ? (i / 110) * 6.2832 : rnd(0, 6.2832), [x, y] = HEART(tt), f = i < 110 ? 1 : Math.sqrt(rnd(0.05, 1)) * 0.9; hx = x * 0.075 * f; hy = y * 0.075 * f; }
    return { heart, hx, hy, ph: Math.random(), r0: rnd(0.8, 2.1), a0: rnd(0, 6.28), sp: rnd(0.8, 1.3), rank: Math.random(), s: rnd(0.55, 1.0), dir: new THREE.Vector3(rnd(-1, 1), rnd(-0.1, 1), rnd(-1, 1)).normalize(), v: rnd(1.4, 4.2) }; }), [N]);
  const tex = useMemo(() => radialTex('rgba(255,255,255,1)'), []), glowT = useMemo(() => radialTex('rgba(255,150,210,.95)'), []);
  const rune1 = useMemo(() => runeTex(7, 2), []), rune2 = useMemo(() => runeTex(31, 1), []);
  const pillarT = useMemo(() => { const cv = document.createElement('canvas'); cv.width = 4; cv.height = 256; const x = cv.getContext('2d')!, g = x.createLinearGradient(0, 0, 0, 256); g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(0.6, 'rgba(255,255,255,.35)'); g.addColorStop(1, 'rgba(255,255,255,1)'); x.fillStyle = g; x.fillRect(0, 0, 4, 256); return new THREE.CanvasTexture(cv); }, []);
  useEffect(() => { const c = new THREE.Color(), H = ['#ffd86a', '#ffb0e0', '#ffffff', '#ffe9a0', '#ff9ac8'], V = ['#b48aff', '#7ad0ff', '#ffd86a', '#ff9ae0', '#d0b8ff']; S.forEach((s, i) => sp.current.setColorAt(i, c.set(pickOf(s.heart ? H : V)))); if (sp.current.instanceColor) sp.current.instanceColor.needsUpdate = true; }, [S]);
  useFrame(({ camera }, dt) => {
    if (!sp.current) return; const k = BDFX[fx], on = k > 0.001; if (on) clk.t += Math.min(dt, 0.05); else clk.t = 0; const t = clk.t; hq.copy(camera.quaternion);
    const sstf = (u: number) => { const q = Math.min(1, Math.max(0, u)); return q * q * (3 - 2 * q); };
    const ringA = on ? sstf(t / 1.4) * (1 - sstf((t - 9.6) / 2.2)) : 0, pulse = 0.85 + 0.15 * Math.sin(t * 5), hold = on ? sstf((t - 5.2) / 1.2) * (1 - sstf((t - 9.4) / 0.5)) : 0, bt = t - 9.4, flash = on && bt > 0 ? Math.exp(-bt * 1.8) : 0;
    g1.current.rotation.y = t * 0.45; g2.current.rotation.y = -t * 0.7; m1.current.opacity = ringA * 0.9 * pulse; m2.current.opacity = ringA * 0.8 * pulse; pil.current.opacity = ringA * 0.42 * pulse;
    hg.current.position.set(at[0], at[1], at[2] - 0.3); hg.current.scale.setScalar(5.2 + flash * 8 + 0.3 * Math.sin(t * 5)); hgm.current.opacity = Math.min(1, hold * 0.85 + flash * 0.9);
    S.forEach((s, i) => {
      if (!on) { d.scale.setScalar(0.0001); d.position.set(0, -999, 0); d.updateMatrix(); sp.current.setMatrixAt(i, d.matrix); return; }
      const h = (((t * 0.17 * s.sp + s.ph) % 1) + 1) % 1, ang = s.a0 + t * 1.5 * s.sp + h * 5.5, rad = s.r0 * (1 - 0.4 * h), hx = Math.cos(ang) * rad, hy = 0.1 + h * 7, hz = Math.sin(ang) * rad * 0.8;
      const hA = Math.sin(Math.PI * h) * sstf(t / 1.2) * (1 - sstf((t - 7.5) / 1.8));
      let px = hx, py = hy, pz = hz, a = hA;
      if (s.heart) {
        const conv = sstf((t - 3.4) / 2.6 * 1.45 - s.rank * 0.45), bx = at[0] + s.hx * (1 + 0.05 * Math.sin(t * 5)), by = at[1] + s.hy * (1 + 0.05 * Math.sin(t * 5)), bz = at[2];
        px = hx + (bx - hx) * conv; py = hy + (by - hy) * conv; pz = hz + (bz - hz) * conv; a = Math.max(hA, conv);
        if (bt > 0) { const f = bt * s.v; px = bx + s.dir.x * f; py = by + s.dir.y * f - 0.5 * 1.8 * bt * bt; pz = bz + s.dir.z * f; a = 1 - sstf(bt / 2.6); }
      }
      const sz = (s.heart ? 0.32 : 0.24) * s.s * (0.75 + 0.25 * Math.sin(t * 7 + s.ph * 20)) * a;
      d.quaternion.copy(hq); d.position.set(px, py, pz); d.scale.setScalar(Math.max(0.0001, sz)); d.updateMatrix(); sp.current.setMatrixAt(i, d.matrix);
    });
    sp.current.instanceMatrix.needsUpdate = true;
  });
  return (<>
    <group ref={g1} position={[0, 0.04, 0]}><mesh rotation={[-PI / 2, 0, 0]}><planeGeometry args={[7.6, 7.6]} /><meshBasicMaterial ref={m1} map={rune1} color="#ffd98a" transparent opacity={0} depthWrite={false} blending={THREE.AdditiveBlending} fog={false} /></mesh></group>
    <group ref={g2} position={[0, 0.06, 0]}><mesh rotation={[-PI / 2, 0, 0]}><planeGeometry args={[4.6, 4.6]} /><meshBasicMaterial ref={m2} map={rune2} color="#c8a4ff" transparent opacity={0} depthWrite={false} blending={THREE.AdditiveBlending} fog={false} /></mesh></group>
    <mesh position={[0, 4.5, 0]}><cylinderGeometry args={[2.3, 2.6, 9, 28, 1, true]} /><meshBasicMaterial ref={pil} map={pillarT} color="#d8b8ff" transparent opacity={0} side={THREE.BackSide} depthWrite={false} blending={THREE.AdditiveBlending} fog={false} /></mesh>
    <mesh ref={hg}><planeGeometry args={[1, 1]} /><meshBasicMaterial ref={hgm} map={glowT} transparent opacity={0} depthWrite={false} blending={THREE.AdditiveBlending} fog={false} /></mesh>
    <instancedMesh ref={sp} args={[undefined, undefined, N]} frustumCulled={false}><planeGeometry args={[1, 1]} /><meshBasicMaterial map={tex} transparent depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false} fog={false} /></instancedMesh>
  </>);
}

/* =====================================================================================================
 *  CLOUD KINGDOM · the "Sky" button: Dawn → Blue day → Sunset → Moonlit night → Aurora → Space → Dawn …
 *  Every press fades the whole sky into the next one (colours, light, sun / moon, stars, northern lights, nebula + planet).
 *  To change a sky, edit KS_PRESETS below.
 * ===================================================================================================== */
interface KPre { name: string; emoji: string; top: string; mid: string; bot: string; bg: string; hemi: string; light: number; laC: string; laP: [number, number, number]; laI: number; near?: number; far?: number; lbC?: string; lbP?: [number, number, number]; lbI?: number; sun?: [number, number, number]; sunCol?: string; sunVis?: number; sunGlow?: number; sunScale?: number; cloudCol?: string; cloudA?: number; stars?: number; moon?: number; aurora?: number; nebula?: number }
export const KS_PRESETS: KPre[] = [
  { name: 'Dawn', emoji: '🌅', top: '#6a5ae0', mid: '#ffa8b8', bot: '#ffe0a0', bg: '#ffb0b8', hemi: '#fff0e8', light: 2.3, laC: '#ffd8a8', laP: [0, 12, -20], laI: 320 },
  { name: 'Blue day', emoji: '☀️', top: '#2f7ae0', mid: '#8cc8ff', bot: '#e6f4ff', bg: '#a8d4ff', hemi: '#ffffff', light: 2.5, laC: '#fff4d0', laP: [-20, 40, 20], laI: 520, lbI: 70, sun: [-60, 120, -480], sunCol: '#fffbe0', cloudCol: '#ffffff' },
  { name: 'Sunset', emoji: '🌇', top: '#2a2d7a', mid: '#ea5a7c', bot: '#ffb15e', bg: '#ec9372', hemi: '#ffb596', light: 1.9, laC: '#ff7a4a', laP: [30, 9, 14], laI: 330, lbC: '#ffb0a0', lbI: 55, sun: [140, 34, -480], sunCol: '#ffb070', sunGlow: 1.4, sunScale: 1.4, cloudCol: '#ff9a8c' },
  { name: 'Moonlit night', emoji: '🌙', top: '#04061e', mid: '#10205a', bot: '#2a3a7a', bg: '#12204f', hemi: '#9ab0ff', light: 1.5, near: 120, far: 900, laC: '#9ab0ff', laP: [0, 14, 8], laI: 110, lbC: '#ffc890', lbP: [0, 3, 5], lbI: 50, sunVis: 0, sunGlow: 0, cloudCol: '#6a78b8', cloudA: 0.85, stars: 1, moon: 1 },
  { name: 'Aurora', emoji: '🌌', top: '#02051a', mid: '#0a1e48', bot: '#1a3a5a', bg: '#0a1a38', hemi: '#9affd0', light: 1.55, near: 120, far: 900, laC: '#7affc8', laP: [0, 16, 8], laI: 110, lbC: '#c8a0ff', lbP: [0, 4, 6], lbI: 60, sunVis: 0, sunGlow: 0, cloudCol: '#4a6a98', cloudA: 0.8, stars: 1, moon: 0.4, aurora: 1 },
  { name: 'Space', emoji: '🪐', top: '#000008', mid: '#0a0626', bot: '#1c0a40', bg: '#080420', hemi: '#b8a0ff', light: 1.4, near: 120, far: 900, laC: '#a890ff', laP: [0, 14, 8], laI: 100, lbC: '#ff90d8', lbP: [0, 4, 6], lbI: 60, sunVis: 0, sunGlow: 0, cloudCol: '#5a3a98', cloudA: 0.3, stars: 1, nebula: 1 },
];
const KDEF = { near: 200, far: 1400, lbC: '#ffffff', lbP: [0, 5, 8] as [number, number, number], lbI: 80, sun: [40, 14, -480] as [number, number, number], sunCol: '#fff0c8', sunVis: 1, sunGlow: 1, sunScale: 1, cloudCol: '#fff0f0', cloudA: 0.92, stars: 0, moon: 0, aurora: 0, nebula: 0 };
const mkK = (p: KPre) => { const o = { ...KDEF, ...p } as Required<KPre>; return { top: C3(o.top), mid: C3(o.mid), bot: C3(o.bot), bg: C3(o.bg), hemi: C3(o.hemi), light: o.light, near: o.near, far: o.far, laC: C3(o.laC), laP: new THREE.Vector3(...o.laP), laI: o.laI, lbC: C3(o.lbC), lbP: new THREE.Vector3(...o.lbP), lbI: o.lbI, sun: new THREE.Vector3(...o.sun), sunCol: C3(o.sunCol), sunVis: o.sunVis, sunGlow: o.sunGlow, sunScale: o.sunScale, cloudCol: C3(o.cloudCol), cloudA: o.cloudA, stars: o.stars, moon: o.moon, aurora: o.aurora, nebula: o.nebula }; };
export const KS = { mode: 0, cur: mkK(KS_PRESETS[0]) };
const KT = KS_PRESETS.map(mkK);
const ksL = new Set<() => void>();
export const subscribeKSky = (f: () => void) => { ksL.add(f); return () => { ksL.delete(f); }; };
export const getKSkyMode = () => KS.mode;
export function cycleKSky() { KS.mode = (KS.mode + 1) % KS_PRESETS.length; ksL.forEach(f => f()); return KS.mode; }
export function resetKSky() { KS.mode = 0; KS.cur = mkK(KS_PRESETS[0]); ksL.forEach(f => f()); }
/** called every frame by the director while the Cloud Kingdom is on screen */
export function tickKSky(dt: number) {
  const T = KT[KS.mode] as Record<string, any>, c = KS.cur as Record<string, any>, k = 1 - Math.exp(-1.6 * Math.min(dt, 0.05));
  for (const key of Object.keys(c)) { const a = c[key], b = T[key]; if (typeof a === 'number') c[key] = a + (b - a) * k; else a.lerp(b, k); }
}
/** dotted stars (night / aurora / space): fade with KS.cur[key] */
export function SkyStars({ k = 'stars', n = 800, size = 2.2, r = 1200 }: { k?: 'stars' | 'nebula'; n?: number; size?: number; r?: number }) {
  const m = useRef<THREE.PointsMaterial>(null!);
  const pos = useMemo(() => { const a = new Float32Array(n * 3); for (let i = 0; i < n; i++) { const th = Math.random() * PI * 2, u = rnd(0.02, 1), q = Math.sqrt(1 - u * u); a[i * 3] = Math.cos(th) * q * r; a[i * 3 + 1] = u * r; a[i * 3 + 2] = Math.sin(th) * q * r; } return a; }, [n, r]);
  useFrame(({ clock }) => { if (!m.current) return; m.current.opacity = Math.min(1, KS.cur[k]) * (0.8 + 0.2 * Math.sin(clock.elapsedTime * (k === 'stars' ? 1.3 : 0.9))); m.current.visible = KS.cur[k] > 0.02; });
  return <points frustumCulled={false}><bufferGeometry><bufferAttribute attach="attributes-position" count={n} array={pos} itemSize={3} /></bufferGeometry><pointsMaterial ref={m} size={size} sizeAttenuation={false} color="#ffffff" transparent opacity={0} depthWrite={false} fog={false} /></points>;
}
/** the night sky extras: a moon, northern-light curtains, and (in space) nebula clouds + a ringed planet */
export function SkyExtras() {
  const moon = useRef<THREE.Group>(null!), mm = useRef<THREE.MeshBasicMaterial>(null!), mh = useRef<THREE.MeshBasicMaterial>(null!), au = useRef<THREE.Mesh[]>([]), neb = useRef<THREE.MeshBasicMaterial[]>([]), planet = useRef<THREE.Group>(null!);
  const aTex = useMemo(() => { const cv = document.createElement('canvas'); cv.width = 128; cv.height = 256; const x = cv.getContext('2d')!, g = x.createLinearGradient(0, 256, 0, 0); g.addColorStop(0, 'rgba(80,255,170,0)'); g.addColorStop(0.25, 'rgba(80,255,170,.8)'); g.addColorStop(0.7, 'rgba(120,150,255,.4)'); g.addColorStop(1, 'rgba(200,120,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 128, 256); for (let i = 0; i < 40; i++) { x.fillStyle = `rgba(255,255,255,${Math.random() * 0.14})`; x.fillRect(Math.random() * 128, 0, 1 + Math.random() * 3, 256); } const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; return t; }, []);
  const pTex = useMemo(() => { const cv = document.createElement('canvas'); cv.width = 256; cv.height = 128; const x = cv.getContext('2d')!; const cols = ['#e8b88a', '#d49a6a', '#f2cfa6', '#c98a62', '#ebc59a', '#b8794e']; for (let i = 0; i < 12; i++) { x.fillStyle = cols[i % cols.length]; x.fillRect(0, i * 10.7, 256, 11); } const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; return t; }, []);
  const nT = useMemo(() => [radialTex('rgba(150,90,255,.7)'), radialTex('rgba(255,90,190,.6)'), radialTex('rgba(70,150,255,.6)'), radialTex('rgba(120,60,220,.6)')], []);
  const NEB: [number, number, number, number][] = [[-260, 220, -760, 900], [300, 140, -780, 820], [20, 330, -820, 760], [-420, 60, -740, 700]];
  useFrame(({ clock }) => { const c = KS.cur, T = clock.elapsedTime;
    if (moon.current) { moon.current.visible = c.moon > 0.02; mm.current.opacity = c.moon; mh.current.opacity = 0.13 * c.moon; }
    au.current.forEach((a, i) => { if (!a) return; a.visible = c.aurora > 0.02; a.position.x = (i - 1) * 110 + Math.sin(T * 0.15 + i) * 14; a.scale.x = 1 + 0.18 * Math.sin(T * 0.3 + i * 2); a.rotation.y = Math.sin(T * 0.1 + i) * 0.12; (a.material as THREE.MeshBasicMaterial).opacity = c.aurora * (0.6 + 0.3 * Math.sin(T * 0.7 + i)); });
    neb.current.forEach((m, i) => { if (m) m.opacity = c.nebula * (0.55 + 0.1 * Math.sin(T * 0.25 + i)); });
    if (planet.current) { planet.current.visible = c.nebula > 0.02; planet.current.scale.setScalar(Math.max(0.0001, c.nebula)); planet.current.rotation.y = T * 0.03; } });
  return (<>
    <group ref={moon} position={[-150, 150, -560]} visible={false}><mesh><sphereGeometry args={[42, 24, 18]} /><meshBasicMaterial ref={mm} color="#f7f3e2" transparent opacity={0} fog={false} /></mesh><mesh><sphereGeometry args={[95, 24, 18]} /><meshBasicMaterial ref={mh} color="#9fb2ff" transparent opacity={0} depthWrite={false} fog={false} blending={THREE.AdditiveBlending} /></mesh></group>
    {[0, 1, 2].map(i => <mesh key={i} ref={m => { if (m) au.current[i] = m; }} position={[(i - 1) * 110, 90, -330 - i * 20]} visible={false}><planeGeometry args={[260, 150]} /><meshBasicMaterial map={aTex} transparent opacity={0} depthWrite={false} blending={THREE.AdditiveBlending} side={THREE.DoubleSide} fog={false} /></mesh>)}
    {NEB.map(([x, y, z, s], i) => <mesh key={`n${i}`} position={[x, y, z]}><planeGeometry args={[s, s]} /><meshBasicMaterial ref={m => { if (m) neb.current[i] = m; }} map={nT[i]} transparent opacity={0} depthWrite={false} blending={THREE.AdditiveBlending} fog={false} /></mesh>)}
    <group ref={planet} position={[210, 130, -600]} visible={false} rotation={[0.3, 0, 0.35]}><mesh><sphereGeometry args={[46, 32, 20]} /><meshBasicMaterial map={pTex} fog={false} /></mesh><mesh rotation={[PI / 2.2, 0, 0]}><ringGeometry args={[62, 98, 64]} /><meshBasicMaterial color="#e8d0b0" transparent opacity={0.55} side={THREE.DoubleSide} depthWrite={false} fog={false} /></mesh></group>
  </>);
}
/** the sea of clouds under the kingdom: takes the colour of whatever sky is showing (and almost vanishes in space) */
export function KingdomClouds({ n = 36 }: { n?: number }) {
  const mat = useMemo(() => new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.92, depthWrite: false, fog: false }), []);
  const C = useMemo(() => Array.from({ length: n }, () => ({ p: [rnd(-220, 220), rnd(-16, -3), rnd(-300, -34)] as [number, number, number], s: rnd(8, 18) })), [n]);
  useFrame(() => { mat.color.copy(KS.cur.cloudCol); mat.opacity = KS.cur.cloudA; });
  return (<>{C.map((q, i) => <group key={i} position={q.p} scale={q.s}>{[[0, 0, 0, 1.6], [1.5, -0.1, 0.2, 1.2], [-1.5, -0.15, -0.1, 1.25], [0.6, 0.5, 0.2, 1.1], [-0.7, 0.4, -0.2, 1.0]].map(([x, y, z, r], k) => <mesh key={k} position={[x, y, z]} scale={[r, r * 0.55, r * 0.9]} material={mat}><sphereGeometry args={[1, 12, 8]} /></mesh>)}</group>)}</>);
}

/* =====================================================================================================
 *  GLOWING SEA · jellyfish (🪼 button): dozens of small pink jellyfish rise out of the sea, pulse and drift above the water
 *  with long trailing tentacles and a soft glow (and a pink glow on the water under each), then sink back into the sea.
 * ===================================================================================================== */
export function JellyBloom({ fx = 'jelly', n = 44 }: { fx?: string; n?: number }) {
  const NT = 8, bell = useRef<THREE.InstancedMesh>(null!), core = useRef<THREE.InstancedMesh>(null!), rim = useRef<THREE.InstancedMesh>(null!), ten = useRef<THREE.InstancedMesh>(null!), halo = useRef<THREE.InstancedMesh>(null!), pool = useRef<THREE.InstancedMesh>(null!);
  const O = useMemo(() => ({ R: new THREE.Matrix4(), L: new THREE.Matrix4(), B: new THREE.Matrix4(), q: new THREE.Quaternion(), q2: new THREE.Quaternion(), e: new THREE.Euler(), p: new THREE.Vector3(), s: new THREE.Vector3(), one: new THREE.Vector3(1, 1, 1), hq: new THREE.Quaternion(), d: new THREE.Object3D() }), []);
  const S = useMemo(() => Array.from({ length: n }, () => { const dep = rnd(14, 38); return { x: rnd(-1, 1) * dep * 0.62, z: 7 - dep, yH: rnd(0.8, 0.9 + dep * 0.2), sc: (0.32 + dep * 0.028) * rnd(0.8, 1.2), ph: rnd(0, 6.3), sp: rnd(0.8, 1.3), rank: Math.random(), col: pickOf(['#ff8ac8', '#ff6fb8', '#ffa6d8', '#ff9ad0', '#ffc0e4', '#ff7ac0']) }; }), [n]);
  const bellG = useMemo(() => new THREE.SphereGeometry(0.5, 18, 10, 0, PI * 2, 0, PI / 2), []), coreG = useMemo(() => new THREE.SphereGeometry(0.34, 14, 8, 0, PI * 2, 0, PI / 2), []);
  const rimG = useMemo(() => { const g = new THREE.TorusGeometry(0.5, 0.032, 6, 22); g.rotateX(PI / 2); return g; }, []);
  const tenG = useMemo(() => { const g = new THREE.CylinderGeometry(0.018, 0.004, 1, 5, 1, true); g.translate(0, -0.5, 0); return g; }, []);
  const tex = useMemo(() => radialTex('rgba(255,150,210,.95)'), []);
  useEffect(() => { const c = new THREE.Color(); S.forEach((s, i) => { c.set(s.col); [bell, core, rim, halo, pool].forEach(r => r.current.setColorAt(i, c)); for (let t = 0; t < NT; t++) ten.current.setColorAt(i * NT + t, c); }); [bell, core, rim, ten, halo, pool].forEach(r => { if (r.current.instanceColor) r.current.instanceColor.needsUpdate = true; }); }, [S]);
  useFrame(({ clock, camera }) => {
    if (!bell.current) return; const T = clock.elapsedTime, k = BDFX[fx], { R, L, B, q, q2, e, p, s: sv, one, hq, d } = O; hq.copy(camera.quaternion);
    S.forEach((s, i) => {
      const u = Math.min(1, Math.max(0, k * 1.5 - s.rank * 0.55)), E = u * u * (3 - 2 * u);
      if (E < 0.01) { d.scale.setScalar(0.0001); d.position.set(0, -999, 0); d.quaternion.identity(); d.updateMatrix(); [bell, core, rim, halo, pool].forEach(r => r.current.setMatrixAt(i, d.matrix)); for (let t = 0; t < NT; t++) ten.current.setMatrixAt(i * NT + t, d.matrix); return; }
      const pulse = Math.sin(T * 2.4 * s.sp + s.ph), x = s.x + Math.sin(T * 0.25 * s.sp + s.ph) * 0.9, y = -1.7 + (s.yH + Math.sin(T * 0.6 * s.sp + s.ph) * 0.25 + 0.1 * pulse + 1.7) * E, z = s.z, sc = s.sc * (0.4 + 0.6 * E);
      q.setFromEuler(e.set(0.12 * Math.sin(T * 0.5 + s.ph), s.ph + T * 0.12, 0.08 * Math.cos(T * 0.4 + s.ph))); R.compose(p.set(x, y, z), q, sv.setScalar(sc));
      bell.current.setMatrixAt(i, B.copy(R).multiply(L.makeScale(1 + 0.13 * pulse, 0.88 - 0.17 * pulse, 1 + 0.13 * pulse)));
      core.current.setMatrixAt(i, B.copy(R).multiply(L.makeScale(1 + 0.13 * pulse, 0.88 - 0.17 * pulse, 1 + 0.13 * pulse)));
      rim.current.setMatrixAt(i, B.copy(R).multiply(L.makeScale(1 + 0.13 * pulse, 1, 1 + 0.13 * pulse)));
      for (let t = 0; t < NT; t++) { const a = (t / NT) * 6.2832, len = 0.7 + 0.6 * (((t * 37) % 7) / 7) + 0.12 * pulse, sw = 0.3 * Math.sin(T * 2.4 * s.sp + s.ph - t * 0.7);
        q2.setFromEuler(e.set(sw, 0, 0.25 * Math.sin(T * 1.6 * s.sp + s.ph + t)));
        L.compose(p.set(Math.cos(a) * 0.3, -0.02, Math.sin(a) * 0.3), q2, sv.set(1, len, 1)); ten.current.setMatrixAt(i * NT + t, B.copy(R).multiply(L)); }
      d.quaternion.copy(hq); d.position.set(x, y + 0.05 * sc, z); d.scale.setScalar(sc * 3.4 * (0.9 + 0.1 * pulse)); d.updateMatrix(); halo.current.setMatrixAt(i, d.matrix);
      d.rotation.set(-PI / 2, 0, 0); d.position.set(x, 0.02, z); d.scale.setScalar(sc * 3.2 * E); d.updateMatrix(); pool.current.setMatrixAt(i, d.matrix); d.rotation.set(0, 0, 0);
    });
    [bell, core, rim, ten, halo, pool].forEach(r => { r.current.instanceMatrix.needsUpdate = true; });
  });
  const add = { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide } as const;
  return (<>
    <instancedMesh ref={pool} args={[undefined, undefined, n]} frustumCulled={false}><planeGeometry args={[1, 1]} /><meshBasicMaterial map={tex} {...add} opacity={0.55} fog={false} /></instancedMesh>
    <instancedMesh ref={bell} args={[bellG, undefined, n]} frustumCulled={false}><meshBasicMaterial {...add} color="#ffffff" opacity={0.5} /></instancedMesh>
    <instancedMesh ref={core} args={[coreG, undefined, n]} frustumCulled={false}><meshBasicMaterial {...add} color="#ffe2f2" opacity={0.6} /></instancedMesh>
    <instancedMesh ref={rim} args={[rimG, undefined, n]} frustumCulled={false}><meshBasicMaterial {...add} color="#ffffff" opacity={0.95} toneMapped={false} /></instancedMesh>
    <instancedMesh ref={ten} args={[tenG, undefined, n * NT]} frustumCulled={false}><meshBasicMaterial {...add} color="#ffffff" opacity={0.6} /></instancedMesh>
    <instancedMesh ref={halo} args={[undefined, undefined, n]} frustumCulled={false}><planeGeometry args={[1, 1]} /><meshBasicMaterial map={tex} {...add} opacity={0.6} fog={false} /></instancedMesh>
  </>);
}

/* =====================================================================================================
 *  AURORA SNOW · real snowflakes ❄️ (a gentle fall all the time, a heavy snowfall when ❄️ is pressed)
 *  and little glowing falling stars with a sparkling tail (✨ button)
 * ===================================================================================================== */
const flakeTex = (() => { let t: THREE.CanvasTexture | null = null; return () => { if (t) return t; const cv = document.createElement('canvas'); cv.width = cv.height = 128; const x = cv.getContext('2d')!; x.translate(64, 64);
  const g = x.createRadialGradient(0, 0, 0, 0, 0, 64); g.addColorStop(0, 'rgba(210,230,255,.45)'); g.addColorStop(1, 'rgba(210,230,255,0)'); x.fillStyle = g; x.fillRect(-64, -64, 128, 128);
  x.strokeStyle = '#ffffff'; x.fillStyle = '#ffffff'; x.lineCap = 'round';
  for (let i = 0; i < 6; i++) { x.save(); x.rotate((i / 6) * 6.2832); x.lineWidth = 5; x.beginPath(); x.moveTo(0, 0); x.lineTo(0, -54); x.stroke(); x.lineWidth = 3.5; for (const [y, l] of [[-22, 17], [-38, 12]]) { x.beginPath(); x.moveTo(0, y); x.lineTo(-l * 0.72, y - l * 0.72); x.moveTo(0, y); x.lineTo(l * 0.72, y - l * 0.72); x.stroke(); } x.beginPath(); x.arc(0, -56, 3, 0, 6.3); x.fill(); x.restore(); }
  x.beginPath(); x.arc(0, 0, 7, 0, 6.3); x.fill(); t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; return t; }; })();
export function Snowflakes({ fx = 'snow', n = 900, ambient = 0 }: { fx?: string; n?: number; ambient?: number }) {
  const ref = useRef<THREE.InstancedMesh>(null!), O = useMemo(() => ({ d: new THREE.Object3D(), f: new THREE.Vector3(), r: new THREE.Vector3(), q: new THREE.Quaternion(), qz: new THREE.Quaternion(), z: new THREE.Vector3(0, 0, 1) }), []);
  const P = useMemo(() => Array.from({ length: n }, () => ({ f: rnd(2.5, 24), lat: rnd(-1, 1), y: Math.random(), s: rnd(0.045, 0.1), sp: rnd(0.7, 1.3), ph: rnd(0, 6.3), spin: rnd(-0.8, 0.8) })), [n]);
  const tex = useMemo(() => flakeTex(), []);
  useEffect(() => { const c = new THREE.Color(); P.forEach((_, i) => ref.current.setColorAt(i, c.set(pickOf(['#ffffff', '#eaf4ff', '#d8ecff', '#ffffff'])))); if (ref.current.instanceColor) ref.current.instanceColor.needsUpdate = true; }, [P]);
  useFrame(({ clock, camera }, dt) => {
    const m = ref.current; if (!m) return; dt = Math.min(dt, 0.05); const T = clock.elapsedTime, k = Math.max(BDFX[fx] ?? 0, ambient), { d, f, r, q, qz, z } = O, cam = CINE.cam;
    f.set(cam.look.x - cam.pos.x, 0, cam.look.z - cam.pos.z); f.length() < 0.001 ? f.set(0, 0, -1) : f.normalize(); r.set(-f.z, 0, f.x);
    P.forEach((s, i) => {
      if (i / n >= k) { d.scale.setScalar(0.0001); d.position.set(0, -999, 0); d.quaternion.identity(); d.updateMatrix(); m.setMatrixAt(i, d.matrix); return; }
      s.y -= dt * 1.1 * s.sp / 13; if (s.y < 0) s.y += 1;
      const lat = s.lat * s.f * 0.75 + Math.sin(T * 0.8 * s.sp + s.ph) * 0.6;
      d.position.set(cam.pos.x + f.x * s.f + r.x * lat, cam.pos.y - 3 + s.y * 14, cam.pos.z + f.z * s.f + r.z * lat + Math.cos(T * 0.6 * s.sp + s.ph) * 0.3);
      q.copy(camera.quaternion); qz.setFromAxisAngle(z, s.ph + T * s.spin); q.multiply(qz); d.quaternion.copy(q); d.scale.setScalar(s.s); d.updateMatrix(); m.setMatrixAt(i, d.matrix);
    });
    m.instanceMatrix.needsUpdate = true;
  });
  return <instancedMesh ref={ref} args={[undefined, undefined, n]} frustumCulled={false}><planeGeometry args={[1, 1]} /><meshBasicMaterial map={tex} transparent opacity={0.95} depthWrite={false} toneMapped={false} /></instancedMesh>;
}
export function FallingStars({ fx = 'stars', n = 44 }: { fx?: string; n?: number }) {
  const ND = 8, head = useRef<THREE.InstancedMesh>(null!), tail = useRef<THREE.InstancedMesh>(null!), dust = useRef<THREE.InstancedMesh>(null!), O = useMemo(() => ({ d: new THREE.Object3D(), f: new THREE.Vector3(), r: new THREE.Vector3(), q: new THREE.Quaternion(), qz: new THREE.Quaternion(), z: new THREE.Vector3(0, 0, 1) }), []);
  const S = useMemo(() => Array.from({ length: n }, () => ({ P: rnd(3.4, 6.8), ph: Math.random(), rank: Math.random() })), [n]);
  const hT = useMemo(() => { const cv = document.createElement('canvas'); cv.width = cv.height = 128; const x = cv.getContext('2d')!; x.translate(64, 64); const g = x.createRadialGradient(0, 0, 0, 0, 0, 64); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.14, 'rgba(255,248,215,.95)'); g.addColorStop(0.4, 'rgba(255,215,160,.32)'); g.addColorStop(1, 'rgba(255,200,150,0)'); x.fillStyle = g; x.fillRect(-64, -64, 128, 128);
    x.fillStyle = '#fff'; for (let i = 0; i < 4; i++) { x.save(); x.rotate(i * PI / 2); x.beginPath(); x.moveTo(-4, 0); x.quadraticCurveTo(-1, -14, 0, -62); x.quadraticCurveTo(1, -14, 4, 0); x.closePath(); x.fill(); x.restore(); }
    x.globalAlpha = 0.6; for (let i = 0; i < 4; i++) { x.save(); x.rotate(i * PI / 2 + PI / 4); x.beginPath(); x.moveTo(-2.5, 0); x.lineTo(0, -34); x.lineTo(2.5, 0); x.closePath(); x.fill(); x.restore(); } const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; return t; }, []);
  /* a long comet tail: a wide soft glow with a thin bright core that tapers to nothing, tinted white → gold → rose → blue */
  const tT = useMemo(() => { const cv = document.createElement('canvas'); cv.width = 512; cv.height = 64; const x = cv.getContext('2d')!;
    for (const [hh, a0, col] of [[30, 0.22, '255,170,225'], [14, 0.4, '255,215,170'], [4, 1, '255,255,255']] as [number, number, string][]) {
      const g = x.createLinearGradient(0, 0, 512, 0); g.addColorStop(0, `rgba(${col},0)`); g.addColorStop(0.5, `rgba(${col},${a0 * 0.35})`); g.addColorStop(0.93, `rgba(${col},${a0})`); g.addColorStop(1, `rgba(${col},${a0})`);
      x.fillStyle = g; x.beginPath(); x.moveTo(0, 32); x.quadraticCurveTo(300, 32 - hh * 0.55, 512, 32 - hh); x.lineTo(512, 32 + hh); x.quadraticCurveTo(300, 32 + hh * 0.55, 0, 32); x.closePath(); x.fill(); }
    const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; return t; }, []);
  const dT = useMemo(() => radialTex('rgba(255,244,215,1)'), []);
  const tailG = useMemo(() => { const g = new THREE.PlaneGeometry(1, 1); g.translate(-0.5, 0, 0); return g; }, []);
  useEffect(() => { const c = new THREE.Color(); S.forEach((_, i) => { c.set(pickOf(['#fff3b0', '#ffe9a0', '#d4e8ff', '#ffffff', '#ffd0ec', '#ffd8b0'])); head.current.setColorAt(i, c); tail.current.setColorAt(i, c); for (let j = 0; j < ND; j++) dust.current.setColorAt(i * ND + j, c); }); [head, tail, dust].forEach(r => { if (r.current.instanceColor) r.current.instanceColor.needsUpdate = true; }); }, [S]);
  useFrame(({ clock, camera }) => {
    if (!head.current) return; const T = clock.elapsedTime, k = BDFX[fx] ?? 0, { d, f, r, q, qz, z } = O, cam = CINE.cam; f.set(cam.look.x - cam.pos.x, 0, cam.look.z - cam.pos.z); f.length() < 0.001 ? f.set(0, 0, -1) : f.normalize(); r.set(-f.z, 0, f.x);
    const off = (m: THREE.InstancedMesh, i: number) => { d.scale.setScalar(0.0001); d.position.set(0, -999, 0); d.quaternion.identity(); d.updateMatrix(); m.setMatrixAt(i, d.matrix); };
    S.forEach((s, i) => {
      const cyc = Math.floor(T / s.P + s.ph), ph = (((T / s.P + s.ph) % 1) + 1) % 1, u = ph * s.P / 2.7, on = k > 0.02 && i / n < k && u < 1;
      if (!on) { off(head.current, i); off(tail.current, i); for (let j = 0; j < ND; j++) off(dust.current, i * ND + j); return; }
      const h1 = (Math.sin((cyc + 1) * 12.9898 + i * 78.233) * 43758.5453) % 1, h2 = (Math.sin((cyc + 3) * 39.346 + i * 11.135) * 24634.6345) % 1, h3 = (Math.sin((cyc + 7) * 7.77 + i * 3.1) * 9301.17) % 1, A = (v: number) => Math.abs(v);
      const fd = 9 + A(h1) * 34, lat0 = (A(h2) - 0.5) * 1.3 * fd, top = cam.pos.y + fd * (0.1 + A(h3) * 0.26), dirx = (A(h2) > 0.5 ? 1 : -1) * 0.38, ang = Math.atan2(-1, dirx), run = fd * 0.5;
      const at = (uu: number) => { const e = uu * uu * 0.5 + uu * 0.5; return [cam.pos.x + f.x * fd + r.x * (lat0 + dirx * run * e), top - run * e, cam.pos.z + f.z * fd + r.z * (lat0 + dirx * run * e)] as const; };
      const fade = Math.sin(Math.PI * Math.min(1, u)), size = 0.2 + fd * 0.03, p = at(u);
      d.position.set(p[0], p[1], p[2]); q.copy(camera.quaternion); qz.setFromAxisAngle(z, T * 1.6 + i); q.multiply(qz); d.quaternion.copy(q); d.scale.setScalar(size * 1.15 * fade * (0.85 + 0.15 * Math.sin(T * 16 + i))); d.updateMatrix(); head.current.setMatrixAt(i, d.matrix);
      q.copy(camera.quaternion); qz.setFromAxisAngle(z, ang); q.multiply(qz); d.quaternion.copy(q); d.scale.set(size * 11 * fade, size * 1.1 * fade, 1); d.updateMatrix(); tail.current.setMatrixAt(i, d.matrix);
      for (let j = 0; j < ND; j++) {   // glitter that is shed along the path and fades behind it
        const uj = u - 0.03 * (j + 1) - 0.012 * Math.sin(i * 5 + j * 3); const id = i * ND + j;
        if (uj <= 0) { off(dust.current, id); continue; }
        const pj = at(uj), fj = Math.sin(Math.PI * Math.min(1, uj)) * (1 - j / ND), wob = Math.sin(T * 9 + id * 2.3);
        d.position.set(pj[0] + wob * size * 0.35, pj[1] + Math.cos(T * 7 + id) * size * 0.35 - j * size * 0.12 * u, pj[2]); q.copy(camera.quaternion); d.quaternion.copy(q); d.scale.setScalar(size * (0.2 + 0.32 * fj) * (0.5 + 0.5 * Math.abs(wob)) * fade); d.updateMatrix(); dust.current.setMatrixAt(id, d.matrix);
      }
    });
    head.current.instanceMatrix.needsUpdate = true; tail.current.instanceMatrix.needsUpdate = true; dust.current.instanceMatrix.needsUpdate = true;
  });
  const add = { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, fog: false } as const;
  return (<>
    <instancedMesh ref={tail} args={[tailG, undefined, n]} frustumCulled={false}><meshBasicMaterial map={tT} {...add} /></instancedMesh>
    <instancedMesh ref={dust} args={[undefined, undefined, n * ND]} frustumCulled={false}><planeGeometry args={[1, 1]} /><meshBasicMaterial map={dT} {...add} /></instancedMesh>
    <instancedMesh ref={head} args={[undefined, undefined, n]} frustumCulled={false}><planeGeometry args={[1, 1]} /><meshBasicMaterial map={hT} {...add} /></instancedMesh>
  </>);
}


/* =====================================================================================================
 *  ANGELS' SKY · "Heavenly light" 😇: a soft pink-gold halo opens behind the couple, golden rays fall from the heavens,
 *  a ring of light breathes outward and little glowing hearts float up around them.
 * ===================================================================================================== */
export function HeavenlyLight({ fx = 'glow', n = 46 }: { fx?: string; n?: number }) {
  const halo = useRef<THREE.MeshBasicMaterial>(null!), halo2 = useRef<THREE.MeshBasicMaterial>(null!), ring = useRef<THREE.Mesh>(null!), rayM = useRef<THREE.MeshBasicMaterial[]>([]), hearts = useRef<THREE.InstancedMesh>(null!), spark = useRef<THREE.InstancedMesh>(null!), wash = useRef<THREE.MeshBasicMaterial>(null!);
  const d = useMemo(() => new THREE.Object3D(), []), hq = useMemo(() => new THREE.Quaternion(), []);
  const tHalo = useMemo(() => radialTex('rgba(255,176,214,.95)'), []), tHalo2 = useMemo(() => radialTex('rgba(255,236,170,.95)'), []), tWash = useMemo(() => radialTex('rgba(255,210,235,.8)'), []);
  const tRay = useMemo(() => { const cv = document.createElement('canvas'); cv.width = 64; cv.height = 256; const x = cv.getContext('2d')!; const gv = x.createLinearGradient(0, 0, 0, 256); gv.addColorStop(0, 'rgba(255,240,200,1)'); gv.addColorStop(0.6, 'rgba(255,214,230,.45)'); gv.addColorStop(1, 'rgba(255,214,230,0)'); x.fillStyle = gv; x.fillRect(0, 0, 64, 256); x.globalCompositeOperation = 'destination-in'; const gh = x.createLinearGradient(0, 0, 64, 0); gh.addColorStop(0, 'rgba(0,0,0,0)'); gh.addColorStop(0.5, 'rgba(0,0,0,1)'); gh.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = gh; x.fillRect(0, 0, 64, 256); const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; return t; }, []);
  const tRing = useMemo(() => { const cv = document.createElement('canvas'); cv.width = cv.height = 256; const x = cv.getContext('2d')!, g = x.createRadialGradient(128, 128, 70, 128, 128, 126); g.addColorStop(0, 'rgba(255,225,190,0)'); g.addColorStop(0.55, 'rgba(255,225,190,.8)'); g.addColorStop(0.7, 'rgba(255,190,225,.45)'); g.addColorStop(1, 'rgba(255,190,225,0)'); x.fillStyle = g; x.fillRect(0, 0, 256, 256); const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; return t; }, []);
  const tHeart = useMemo(() => { const cv = document.createElement('canvas'); cv.width = cv.height = 128; const x = cv.getContext('2d')!, g = x.createRadialGradient(64, 64, 8, 64, 64, 64); g.addColorStop(0, 'rgba(255,200,225,.55)'); g.addColorStop(1, 'rgba(255,200,225,0)'); x.fillStyle = g; x.fillRect(0, 0, 128, 128); x.fillStyle = '#ffffff'; x.beginPath(); x.moveTo(64, 98); x.bezierCurveTo(14, 64, 24, 24, 50, 30); x.bezierCurveTo(58, 32, 62, 38, 64, 44); x.bezierCurveTo(66, 38, 70, 32, 78, 30); x.bezierCurveTo(104, 24, 114, 64, 64, 98); x.fill(); const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; return t; }, []);
  const tSp = useMemo(() => radialTex('rgba(255,244,200,1)'), []);
  const RAYS = useMemo(() => Array.from({ length: 11 }, (_, i) => ({ a: (i - 5) * 0.15 + rnd(-0.03, 0.03), w: rnd(2.2, 5.2), ph: rnd(0, 6.3), sp: rnd(0.4, 0.9) })), []);
  const rayG = useMemo(() => { const g = new THREE.PlaneGeometry(1, 1); g.translate(0, -0.5, 0); return g; }, []);
  const S = useMemo(() => Array.from({ length: n }, () => ({ a: rnd(0, 6.3), r: rnd(1.6, 6.5), h: rnd(-0.5, 1), sp: rnd(0.5, 1.1), ph: Math.random(), s: rnd(0.16, 0.34), rank: Math.random(), col: pickOf(['#ffb3d4', '#ffd6e8', '#fff0b8', '#ffc2e0', '#ffffff']) })), [n]);
  useEffect(() => { const c = new THREE.Color(); S.forEach((s, i) => hearts.current.setColorAt(i, c.set(s.col))); if (hearts.current.instanceColor) hearts.current.instanceColor.needsUpdate = true; }, [S]);
  useFrame(({ clock, camera }) => {
    const k = BDFX[fx] ?? 0, T = clock.elapsedTime, br = 0.82 + 0.18 * Math.sin(T * 1.6); hq.copy(camera.quaternion);
    if (halo.current) halo.current.opacity = k * 0.8 * br; if (halo2.current) halo2.current.opacity = k * 0.7 * (0.8 + 0.2 * Math.sin(T * 1.1 + 1)); if (wash.current) wash.current.opacity = k * 0.3;
    if (ring.current) { const u = (T * 0.22) % 1; ring.current.visible = k > 0.03; ring.current.scale.setScalar(5 + u * 26); (ring.current.material as THREE.MeshBasicMaterial).opacity = k * (1 - u) * 0.8; }
    RAYS.forEach((r, i) => { const m = rayM.current[i]; if (m) m.opacity = k * (0.2 + 0.16 * Math.sin(T * r.sp + r.ph)); });
    S.forEach((s, i) => {
      const u = Math.min(1, Math.max(0, k * 1.4 - s.rank * 0.4)), e = u * u * (3 - 2 * u), ph = (((T * 0.08 * s.sp + s.ph) % 1) + 1) % 1, fade = Math.min(1, ph / 0.12, (1 - ph) / 0.2) * e, a = s.a + T * 0.25 * s.sp;
      if (fade < 0.01) { d.scale.setScalar(0.0001); d.position.set(0, -999, 0); d.updateMatrix(); hearts.current.setMatrixAt(i, d.matrix); spark.current.setMatrixAt(i, d.matrix); return; }
      const x = Math.cos(a) * s.r, y = -0.4 + ph * 9 + s.h, z = -2 + Math.sin(a) * s.r * 0.6 - 1;
      d.quaternion.copy(hq); d.position.set(x, y, z); d.scale.setScalar(s.s * fade * (0.9 + 0.1 * Math.sin(T * 3 + s.ph * 9))); d.updateMatrix(); hearts.current.setMatrixAt(i, d.matrix);
      d.position.set(x + 0.5, y + 0.3, z); d.scale.setScalar(s.s * 1.6 * fade * (0.6 + 0.4 * Math.sin(T * 7 + s.ph * 20))); d.updateMatrix(); spark.current.setMatrixAt(i, d.matrix);
    });
    hearts.current.instanceMatrix.needsUpdate = true; spark.current.instanceMatrix.needsUpdate = true;
  });
  const add = { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, toneMapped: false } as const;
  return (<>
    <mesh position={[0, 4, -8]}><planeGeometry args={[70, 40]} /><meshBasicMaterial ref={wash} map={tWash} opacity={0} {...add} /></mesh>
    <mesh position={[0, 2.6, -5]}><planeGeometry args={[30, 30]} /><meshBasicMaterial ref={halo} map={tHalo} opacity={0} {...add} /></mesh>
    <mesh position={[0, 2.6, -4.6]}><planeGeometry args={[14, 14]} /><meshBasicMaterial ref={halo2} map={tHalo2} opacity={0} {...add} /></mesh>
    <mesh ref={ring} position={[0, 2.6, -4.8]} visible={false}><planeGeometry args={[1, 1]} /><meshBasicMaterial map={tRing} opacity={0} {...add} /></mesh>
    <group position={[0, 17, -7]}>{RAYS.map((r, i) => <mesh key={i} geometry={rayG} rotation={[0, 0, r.a]} scale={[r.w, 30, 1]}><meshBasicMaterial ref={m => { if (m) rayM.current[i] = m; }} map={tRay} opacity={0} side={THREE.DoubleSide} {...add} /></mesh>)}</group>
    <instancedMesh ref={hearts} args={[undefined, undefined, n]} frustumCulled={false}><planeGeometry args={[1, 1]} /><meshBasicMaterial map={tHeart} opacity={0.95} {...add} /></instancedMesh>
    <instancedMesh ref={spark} args={[undefined, undefined, n]} frustumCulled={false}><planeGeometry args={[1, 1]} /><meshBasicMaterial map={tSp} opacity={0.9} {...add} /></instancedMesh>
  </>);
}

/* =====================================================================================================
 *  GLOWING FOREST · the little fairy 🧚: she flies in, circles the girl, waves her wand (glitter swirls up around her),
 *  and turns her into a princess (the story code swaps the dress + crown at the "cast" moment, see playMagic in story/bday.ts).
 * ===================================================================================================== */
export const FAIRY = { t: -1, leave: -1, cast: false, burst: 0 };   // t: seconds since she appeared (-1 = not here); leave: seconds since she was told to go
export function fairyReset() { FAIRY.t = -1; FAIRY.leave = -1; FAIRY.cast = false; FAIRY.burst = 0; }
const GIRL: [number, number, number] = [0.4, 1.1, 0.25];   // where the girl is standing (centre of her body)
const FCOL = ['#ffd1ec', '#fff0a8', '#b8fff0', '#cfc0ff', '#ffffff', '#ffb0d8'];
export function FairyMagic() {
  const root = useRef<THREE.Group>(null!), wl = useRef<THREE.Group>(null!), wr = useRef<THREE.Group>(null!), wl2 = useRef<THREE.Group>(null!), wr2 = useRef<THREE.Group>(null!), halo = useRef<THREE.Mesh>(null!), tip = useRef<THREE.Group>(null!), pts = useRef<THREE.InstancedMesh>(null!);
  const NP = 150, O = useMemo(() => ({ d: new THREE.Object3D(), v: new THREE.Vector3(), p: new THREE.Vector3(), c: new THREE.Color(), q: new THREE.Quaternion() }), []);
  const P = useMemo(() => Array.from({ length: NP }, () => ({ x: 0, y: -999, z: 0, vx: 0, vy: 0, vz: 0, life: 0, max: 1, s: 0.1 })), []);
  const nxt = useRef(0), spinA = useRef(0);
  const tHalo = useMemo(() => radialTex('rgba(255,225,245,.95)'), []), tP = useMemo(() => radialTex('rgba(255,255,255,1)'), []);
  const wingTex = useMemo(() => { const cv = document.createElement('canvas'); cv.width = 128; cv.height = 192; const x = cv.getContext('2d')!; const g = x.createLinearGradient(0, 0, 128, 0); g.addColorStop(0, 'rgba(255,255,255,.95)'); g.addColorStop(1, 'rgba(190,230,255,.55)'); x.fillStyle = g; x.beginPath(); x.moveTo(4, 96); x.bezierCurveTo(10, 10, 80, -4, 124, 30); x.bezierCurveTo(128, 80, 90, 120, 4, 96); x.fill(); x.strokeStyle = 'rgba(255,255,255,.9)'; x.lineWidth = 3; x.stroke(); x.strokeStyle = 'rgba(160,200,255,.6)'; x.lineWidth = 1.5; for (let i = 0; i < 4; i++) { x.beginPath(); x.moveTo(6, 96); x.quadraticCurveTo(50, 60 - i * 12, 118, 40 + i * 14); x.stroke(); } const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; return t; }, []);
  const spawn = (x: number, y: number, z: number, vx: number, vy: number, vz: number, life: number, s: number, hex: string) => { const i = nxt.current++ % NP, p = P[i]; p.x = x; p.y = y; p.z = z; p.vx = vx; p.vy = vy; p.vz = vz; p.life = life; p.max = life; p.s = s; O.c.set(hex); pts.current.setColorAt(i, O.c); };
  useFrame(({ clock, camera }, dt) => {
    dt = Math.min(dt, 0.05); const T = clock.elapsedTime, here = FAIRY.t >= 0, g = root.current; if (!g) return;
    if (here) { FAIRY.t += dt; if (FAIRY.leave >= 0) { FAIRY.leave += dt; if (FAIRY.leave > 2.8) { fairyReset(); } } }
    const t = FAIRY.t; g.visible = here && t >= 0;
    if (g.visible) {
      const fin = Math.min(1, t / 3.6), e = fin * fin * (3 - 2 * fin), lv = FAIRY.leave >= 0 ? Math.min(1, FAIRY.leave / 2.8) : 0, le = lv * lv;
      const a = T * 1.5, castK = FAIRY.cast ? 1 : 0;
      // hover spot beside her face; while casting she circles the girl, rising with the swirl
      const hx = 0.95 + Math.sin(T * 1.7) * 0.07, hy = 1.95 + Math.sin(T * 2.3) * 0.06, hz = 1.15;
      const cx = GIRL[0] + Math.cos(a) * 0.95, cy = 1.1 + 0.55 + Math.sin(a * 0.5) * 0.45, cz = GIRL[2] + Math.sin(a) * 0.85;
      const bx = hx + (cx - hx) * castK, by = hy + (cy - hy) * castK, bz = hz + (cz - hz) * castK;
      const arc = (1 - e) * (1 - e), sx = -8 + (bx + 8) * e, sy = 5.5 + (by - 5.5) * e + Math.sin(e * 6) * 0.4 * (1 - e), sz = -10 + (bz + 10) * e;
      g.position.set(sx + le * 9 + arc * 0, sy + le * 5 + Math.sin(T * 6) * 0.03, sz - le * 8);
      O.v.set(GIRL[0] - g.position.x, 0, GIRL[2] - g.position.z); g.rotation.y = Math.atan2(O.v.x, O.v.z); g.scale.setScalar(1);
      const fl = Math.sin(T * 38) * 0.75; wl.current.rotation.y = 0.5 + fl; wr.current.rotation.y = -0.5 - fl; wl2.current.rotation.y = 0.35 + fl * 0.8; wr2.current.rotation.y = -0.35 - fl * 0.8;
      if (halo.current) { halo.current.quaternion.copy(camera.quaternion); halo.current.scale.setScalar(1 + 0.12 * Math.sin(T * 5) + castK * 0.5); }
      // glitter trail from the wand
      tip.current.getWorldPosition(O.p);
      for (let k = 0; k < 2; k++) spawn(O.p.x + rnd(-0.03, 0.03), O.p.y + rnd(-0.03, 0.03), O.p.z + rnd(-0.03, 0.03), rnd(-0.15, 0.15), rnd(-0.35, 0.05), rnd(-0.15, 0.15), rnd(0.9, 1.6), rnd(0.05, 0.1), pickOf(FCOL));
      // the swirl of glitter rising round the girl while the spell is cast
      if (FAIRY.cast) { spinA.current += dt * 5; for (let k = 0; k < 4; k++) { const ang = spinA.current + k * 1.6, r = 0.5 + rnd(0, 0.18), h = ((T * 0.9 + k * 0.27) % 1); spawn(GIRL[0] + Math.cos(ang) * r, 0.1 + h * 1.9, GIRL[2] + Math.sin(ang) * r, -Math.sin(ang) * 0.8, rnd(0.15, 0.5), Math.cos(ang) * 0.8, rnd(0.9, 1.5), rnd(0.07, 0.14), pickOf(FCOL)); } }
    }
    if (FAIRY.burst > 0) { FAIRY.burst = 0; for (let k = 0; k < 90; k++) { const a = rnd(0, 6.283), el = rnd(-0.2, 1), sp = rnd(1.2, 3.4); spawn(GIRL[0], GIRL[1] + 0.2, GIRL[2], Math.cos(a) * sp * (1 - el * 0.3), 0.8 + el * sp, Math.sin(a) * sp * (1 - el * 0.3), rnd(1.2, 2.2), rnd(0.08, 0.2), pickOf(FCOL)); } }
    const { d, q } = O; q.copy(camera.quaternion);
    P.forEach((p, i) => {
      if (p.life <= 0) { d.scale.setScalar(0.0001); d.position.set(0, -999, 0); }
      else { p.life -= dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; p.vy -= dt * 0.25; const u = Math.max(0, p.life / p.max); d.position.set(p.x, p.y, p.z); d.quaternion.copy(q); d.scale.setScalar(p.s * Math.min(1, u * 3) * (0.7 + 0.3 * Math.sin(T * 20 + i))); }
      d.updateMatrix(); pts.current.setMatrixAt(i, d.matrix);
    });
    pts.current.instanceMatrix.needsUpdate = true; if (pts.current.instanceColor) pts.current.instanceColor.needsUpdate = true;
  });
  const add = { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, toneMapped: false } as const;
  const wing = (ref: React.RefObject<THREE.Group>, side: number, big: number) => <group ref={ref} position={[0, 0.07, -0.015]}><mesh position={[side * 0.1 * big, big > 0.8 ? 0.03 : -0.02, 0]} rotation={[0, 0, side * (big > 0.8 ? -0.5 : -1.9)]} scale={[0.17 * big, 0.26 * big, 1]}><planeGeometry args={[1, 1]} /><meshBasicMaterial map={wingTex} side={THREE.DoubleSide} opacity={0.85} {...add} /></mesh></group>;
  return (<>
    <group ref={root} visible={false}>
      <mesh position={[0, 0.115, 0]}><sphereGeometry args={[0.032, 12, 10]} /><meshStandardMaterial color="#ffe2cc" roughness={0.5} emissive="#ffb8a0" emissiveIntensity={0.25} /></mesh>
      <mesh position={[0, 0.138, -0.006]}><sphereGeometry args={[0.034, 12, 8, 0, 6.283, 0, 1.7]} /><meshStandardMaterial color="#ffd36a" roughness={0.4} emissive="#ffb030" emissiveIntensity={0.35} /></mesh>
      <mesh position={[0, 0.04, 0]}><coneGeometry args={[0.055, 0.12, 12]} /><meshStandardMaterial color="#ff9ad0" emissive="#ff70b8" emissiveIntensity={0.55} roughness={0.4} /></mesh>
      <mesh position={[0, 0.088, 0]}><sphereGeometry args={[0.024, 10, 8]} /><meshStandardMaterial color="#ffc2e4" emissive="#ff90c8" emissiveIntensity={0.5} /></mesh>
      {wing(wl, 1, 1)}{wing(wr, -1, 1)}{wing(wl2, 1, 0.65)}{wing(wr2, -1, 0.65)}
      <group position={[0.075, 0.07, 0.05]} rotation={[0.9, 0, -0.5]}><mesh position={[0, 0.06, 0]}><cylinderGeometry args={[0.004, 0.004, 0.12, 6]} /><meshStandardMaterial color="#fff4c8" emissive="#ffe080" emissiveIntensity={0.8} /></mesh><group ref={tip} position={[0, 0.125, 0]}><mesh><octahedronGeometry args={[0.018, 0]} /><meshBasicMaterial color="#fff6c0" toneMapped={false} /></mesh></group></group>
      <mesh ref={halo} position={[0, 0.08, 0]}><planeGeometry args={[0.7, 0.7]} /><meshBasicMaterial map={tHalo} opacity={0.9} {...add} /></mesh>
      <pointLight color="#ffc8ee" intensity={2.2} distance={5} position={[0, 0.1, 0.1]} />
    </group>
    <instancedMesh ref={pts} args={[undefined, undefined, NP]} frustumCulled={false}><planeGeometry args={[1, 1]} /><meshBasicMaterial map={tP} {...add} /></instancedMesh>
  </>);
}

/* =====================================================================================================
 *  GLOWING FOREST · fireflies ✨: little glowing fireflies drift in from the dark, gather into a heart around the girl,
 *  beat like a heart and keep changing colour; then they scatter back into the forest.
 * ===================================================================================================== */
export function FireflyHearts({ fx = 'fireflies', n = 84 }: { fx?: string; n?: number }) {
  const ref = useRef<THREE.InstancedMesh>(null!), core = useRef<THREE.InstancedMesh>(null!), O = useMemo(() => ({ d: new THREE.Object3D(), c: new THREE.Color(), q: new THREE.Quaternion() }), []);
  const S = useMemo(() => Array.from({ length: n }, (_, i) => ({ t0: i / n, bx: rnd(-7, 7), by: rnd(0.4, 3.6), bz: rnd(-5, 3), ph: rnd(0, 6.3), sp: rnd(0.6, 1.4), s: rnd(0.11, 0.2), rank: Math.random(), hue: rnd(0, 360) })), [n]);
  const tex = useMemo(() => radialTex('rgba(255,255,255,1)'), []);
  useFrame(({ clock, camera }) => {
    if (!ref.current) return; const T = clock.elapsedTime, k = BDFX[fx] ?? 0, { d, c, q } = O; q.copy(camera.quaternion);
    const form = Math.min(1, Math.max(0, k * 1.35 - 0.1)), e = form * form * (3 - 2 * form), beat = 1 + 0.05 * Math.pow(Math.max(0, Math.sin(T * 4.2)), 2) + 0.02 * Math.sin(T * 1.3);
    S.forEach((s, i) => {
      if (k < 0.02 || i / n >= Math.min(1, k * 1.8)) { d.scale.setScalar(0.0001); d.position.set(0, -999, 0); d.quaternion.copy(q); d.updateMatrix(); ref.current.setMatrixAt(i, d.matrix); core.current.setMatrixAt(i, d.matrix); return; }
      const a = (((s.t0 + T * 0.02) % 1) + 1) % 1 * 6.2832, hx = 16 * Math.pow(Math.sin(a), 3), hy = 13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a);
      const sc = 0.078 * beat, jx = Math.sin(T * 2 * s.sp + s.ph) * 0.05, jy = Math.cos(T * 1.7 * s.sp + s.ph) * 0.05;
      const tx = GIRL[0] + hx * sc + jx, ty = GIRL[1] + 0.55 + hy * sc + jy, tz = GIRL[2] + 0.1 + Math.sin(T * s.sp + s.ph) * 0.08;
      const wx = s.bx + Math.sin(T * 0.4 * s.sp + s.ph) * 1.2, wy = s.by + Math.sin(T * 0.7 * s.sp + s.ph) * 0.5, wz = s.bz + Math.cos(T * 0.35 * s.sp + s.ph) * 1.0;
      d.position.set(wx + (tx - wx) * e, wy + (ty - wy) * e, wz + (tz - wz) * e); d.quaternion.copy(q);
      const tw = 0.65 + 0.35 * Math.sin(T * (5 + s.sp * 3) + s.ph * 4), fade = Math.min(1, k * 4); d.scale.setScalar(s.s * tw * fade * (1 + e * 0.1)); d.updateMatrix(); ref.current.setMatrixAt(i, d.matrix);
      d.scale.setScalar(s.s * 0.32 * fade); d.updateMatrix(); core.current.setMatrixAt(i, d.matrix);
      c.setHSL(((s.hue + T * 38) % 360) / 360, 1, 0.66); ref.current.setColorAt(i, c);
    });
    ref.current.instanceMatrix.needsUpdate = true; core.current.instanceMatrix.needsUpdate = true; if (ref.current.instanceColor) ref.current.instanceColor.needsUpdate = true;
  });
  const add = { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, toneMapped: false } as const;
  return (<>
    <instancedMesh ref={ref} args={[undefined, undefined, n]} frustumCulled={false}><planeGeometry args={[1, 1]} /><meshBasicMaterial map={tex} opacity={0.95} {...add} /></instancedMesh>
    <instancedMesh ref={core} args={[undefined, undefined, n]} frustumCulled={false}><planeGeometry args={[1, 1]} /><meshBasicMaterial map={tex} color="#ffffff" opacity={1} {...add} /></instancedMesh>
  </>);
}

/* ---------- dolphins / fish leaping out of the water ---------- */
export function Leapers({ kind, origin = [0, 0, -8] as [number, number, number], span = [16, 10] as [number, number], n = 6 }: { kind: 'dolphin' | 'fish'; origin?: [number, number, number]; span?: [number, number]; n?: number }) {
  const ref = useRef<THREE.InstancedMesh>(null!), d = useMemo(() => new THREE.Object3D(), []);
  const S = useMemo(() => Array.from({ length: n }, () => ({ x: rnd(-span[0], span[0]), z: rnd(-span[1] - 4, -3), P: rnd(2.6, 4.6), ph: rnd(0, 5), dir: Math.random() < 0.5 ? 1 : -1, H: kind === 'dolphin' ? rnd(2.2, 3.6) : rnd(1.0, 1.8), L: kind === 'dolphin' ? rnd(6, 9) : rnd(2.5, 4) })), [n, kind, span]);
  useFrame(({ clock }) => {
    if (!ref.current) return; const T = clock.elapsedTime, k = BDFX.leap;
    S.forEach((s, i) => {
      const u = (((T + s.ph) % s.P) / s.P) / 0.4, on = k > 0.05 && i / n < k && u < 1;
      if (!on) { d.scale.setScalar(0.0001); d.position.set(0, -999, 0); }
      else { const q = u, x = origin[0] + s.x + (q - 0.5) * s.L * s.dir, y = origin[1] + Math.sin(q * PI) * s.H - 0.2, dy = Math.cos(q * PI) * PI * s.H / s.L; d.position.set(x, y, origin[2] + s.z); d.rotation.set(0, 0, 0); d.rotation.z = Math.atan2(dy, s.dir) * (s.dir > 0 ? 1 : -1) * (s.dir > 0 ? 1 : 1); d.rotation.y = s.dir > 0 ? 0 : PI; d.scale.setScalar(kind === 'dolphin' ? 1 : 0.35); }
      d.updateMatrix(); ref.current.setMatrixAt(i, d.matrix);
    });
    ref.current.instanceMatrix.needsUpdate = true;
  });
  return <instancedMesh ref={ref} args={[undefined, undefined, n]} frustumCulled={false}>{kind === 'dolphin' ? <capsuleGeometry args={[0.3, 1.6, 4, 10]} /> : <capsuleGeometry args={[0.18, 0.7, 4, 8]} />}<meshStandardMaterial color={kind === 'dolphin' ? '#8aa8c8' : '#d8e8f4'} roughness={0.3} metalness={0.3} emissive={kind === 'dolphin' ? '#2a5a8a' : '#6a8aa8'} emissiveIntensity={0.35} /></instancedMesh>;
}

/* ---------- the permanent little snowman of the snow world ---------- */
export function Snowman({ p = [-3.0, 0, 1.2] as [number, number, number], s = 1 }) {
  const w = (<meshStandardMaterial color="#ffffff" roughness={0.9} emissive="#dfe8ff" emissiveIntensity={0.18} />);
  return (<group position={p} scale={s} rotation={[0, 0.5, 0]}>
    <mesh position={[0, 0.42, 0]}><sphereGeometry args={[0.46, 16, 12]} />{w}</mesh><mesh position={[0, 1.07, 0]}><sphereGeometry args={[0.35, 16, 12]} />{w}</mesh><mesh position={[0, 1.57, 0]}><sphereGeometry args={[0.26, 16, 12]} />{w}</mesh>
    {[-1, 1].map(sd => <mesh key={sd} position={[sd * 0.09, 1.63, 0.22]}><sphereGeometry args={[0.03, 8, 6]} /><meshBasicMaterial color="#111" /></mesh>)}
    <mesh position={[0, 1.55, 0.3]} rotation={[PI / 2, 0, 0]}><coneGeometry args={[0.045, 0.26, 8]} /><meshStandardMaterial color="#ff8a2a" /></mesh>
    {[0, 1, 2].map(k => <mesh key={k} position={[0, 1.15 - k * 0.22, 0.33]}><sphereGeometry args={[0.035, 6, 5]} /><meshBasicMaterial color="#111" /></mesh>)}
    <mesh position={[0, 1.34, 0]} rotation={[PI / 2, 0, 0]}><torusGeometry args={[0.24, 0.06, 8, 18]} /><meshStandardMaterial color="#d8283c" roughness={0.9} /></mesh>
    <mesh position={[0.2, 1.1, 0.2]}><boxGeometry args={[0.1, 0.34, 0.06]} /><meshStandardMaterial color="#d8283c" /></mesh>
    <mesh position={[0, 1.82, 0]}><cylinderGeometry args={[0.2, 0.2, 0.04, 14]} /><meshStandardMaterial color="#1a1a1e" /></mesh><mesh position={[0, 1.97, 0]}><cylinderGeometry args={[0.14, 0.15, 0.28, 14]} /><meshStandardMaterial color="#1a1a1e" /></mesh>
    {[-1, 1].map(sd => <mesh key={`a${sd}`} position={[sd * 0.55, 1.12, 0]} rotation={[0, 0, sd * 0.9]}><cylinderGeometry args={[0.015, 0.02, 0.7, 5]} /><meshStandardMaterial color="#5a3a24" /></mesh>)}
  </group>);
}

/* ---------- balloons + roses falling onto her (the gate opening / the hall entrance) ---------- */
export function PartyFall({ nB = 16, nF = 120 }: { nB?: number; nF?: number }) {
  const bal = useRef<THREE.InstancedMesh>(null!), flo = useRef<THREE.InstancedMesh>(null!), d = useMemo(() => new THREE.Object3D(), []);
  const B = useMemo(() => Array.from({ length: nB }, () => ({ x: rnd(-3.2, 3.2), z: rnd(-2.5, 2.5), ph: Math.random(), sp: rnd(0.07, 0.12), s: rnd(0.8, 1.2) })), [nB]);
  const F = useMemo(() => Array.from({ length: nF }, () => ({ x: rnd(-2.4, 2.4), z: rnd(-2, 2), ph: Math.random(), sp: rnd(0.14, 0.24), s: rnd(0.7, 1.4), w: rnd(0, 6.3) })), [nF]);
  useEffect(() => { const c = new THREE.Color(); B.forEach((_, i) => bal.current.setColorAt(i, c.set(pickOf(['#ff5a8a', '#ffd23f', '#5ec8ff', '#b07cff', '#ff9a3c', '#7dffb0', '#ffffff', '#ff4a4a'])))); F.forEach((_, i) => flo.current.setColorAt(i, c.set(pickOf(['#ff6f8f', '#ffb3d1', '#ffffff', '#ffd23f', '#ff4a6a', '#c48bff', '#ff9a5a'])))); [bal, flo].forEach(r => { if (r.current.instanceColor) r.current.instanceColor.needsUpdate = true; }); }, [B, F]);
  useFrame(({ clock }) => {
    if (!bal.current) return; const T = clock.elapsedTime, k = BDFX.party, her = CINE.p[1], cx = her.x, cz = her.z, y0 = her.y;
    B.forEach((b, i) => { if (k < 0.02 || i / nB >= k) { d.scale.setScalar(0.0001); d.position.set(0, -999, 0); } else { const u = (((T * b.sp + b.ph) % 1) + 1) % 1; d.position.set(cx + b.x + Math.sin(T * 0.7 + i) * 0.5, y0 + 12 - u * 12.4, cz + b.z); d.scale.set(b.s * 1.0, b.s * 1.15, b.s * 1.0); d.rotation.set(0, 0, Math.sin(T + i) * 0.1); } d.updateMatrix(); bal.current.setMatrixAt(i, d.matrix); });
    F.forEach((f, i) => { if (k < 0.02 || i / nF >= k) { d.scale.setScalar(0.0001); d.position.set(0, -999, 0); } else { const u = (((T * f.sp + f.ph) % 1) + 1) % 1; d.position.set(cx + f.x * (1 - u * 0.5) + Math.sin(T * 1.1 + f.w) * 0.35, y0 + 8 - u * 8.2, cz + f.z * (1 - u * 0.4)); d.scale.setScalar(0.1 * f.s); d.rotation.set(T * 1.3 + f.w, T * 0.9, f.w); } d.updateMatrix(); flo.current.setMatrixAt(i, d.matrix); });
    bal.current.instanceMatrix.needsUpdate = true; flo.current.instanceMatrix.needsUpdate = true;
  });
  return (<>
    <instancedMesh ref={bal} args={[undefined, undefined, nB]} frustumCulled={false}><sphereGeometry args={[0.42, 12, 10]} /><meshStandardMaterial roughness={0.25} metalness={0.2} /></instancedMesh>
    <instancedMesh ref={flo} args={[undefined, undefined, nF]} frustumCulled={false}><icosahedronGeometry args={[1, 1]} /><meshStandardMaterial roughness={0.55} emissive="#ff4a7a" emissiveIntensity={0.2} /></instancedMesh>
  </>);
}
void cl;
