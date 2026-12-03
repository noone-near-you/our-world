import { useFrame } from '@react-three/fiber';
import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { CINE } from './anchors';
import { rnd, pickOf, radialTex, stoneTex } from './hpUtil';
import { makeCypress, makeRaceme, makeLavenderRow, makeFlowers } from './bdayShapes';
import { PI, cl, sst, mix, SkyDome, StarDome, Cloud, PetalFall } from './bdayKit';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

/* ================= the long road to the palace: FOUR MORE PLACES =================
 *  1 · the Lavender Valley at golden hour      2 · the moonlit Cliff Road with its lighthouse
 *  3 · the Fairy-light Village and its lantern river     4 · the Wisteria Tunnel at dawn
 * Each is its own little world with its own road (a Route). The director in bdayFilm.tsx drives the car / bike along it. */

/* ---------- a road: a smooth curve + helpers (position / tangent at a distance, nearest point, a point beside the road) ---------- */
export interface Route {
  curve: THREE.CatmullRomCurve3; len: number; pts: THREE.Vector3[]; tans: THREE.Vector3[];
  at(s: number, p: THREE.Vector3, t: THREE.Vector3): void;
  /** nearest road point to (x, z): distance, road height, signed side (lat > 0 = the car's LEFT, the same side as rightOf() in the director) and the distance along the road */
  near(x: number, z: number): { d: number; y: number; lat: number; s: number };
  /** the point `off` metres beside the road at distance s (off > 0: the lat > 0 side) */
  frame(s: number, off: number, out: THREE.Vector3): THREE.Vector3;
}
export function makeRoute(ctrl: [number, number, number][]): Route {
  const curve = new THREE.CatmullRomCurve3(ctrl.map(p => new THREE.Vector3(p[0], p[1], p[2])), false, 'catmullrom', 0.5);
  const len = curve.getLength(), N = Math.max(8, Math.ceil(len / 2)), pts = curve.getSpacedPoints(N), tans = pts.map((_, i) => curve.getTangentAt(i / N));
  const tmpP = new THREE.Vector3(), tmpT = new THREE.Vector3();
  return {
    curve, len, pts, tans,
    at(s, p, t) { const u = cl(s / len); curve.getPointAt(u, p); curve.getTangentAt(u, t); },
    near(x, z) {
      let bd = 1e12, bi = 0;
      for (let i = 0; i < pts.length; i++) { const q = pts[i], d = (q.x - x) * (q.x - x) + (q.z - z) * (q.z - z); if (d < bd) { bd = d; bi = i; } }
      const q = pts[bi], t = tans[bi], l = Math.hypot(t.x, t.z) || 1;
      return { d: Math.sqrt(bd), y: q.y, lat: ((x - q.x) * t.z - (z - q.z) * t.x) / l, s: (bi * len) / N };
    },
    frame(s, off, out) { const u = cl(s / len); curve.getPointAt(u, tmpP); curve.getTangentAt(u, tmpT); const l = Math.hypot(tmpT.x, tmpT.z) || 1; return out.set(tmpP.x + (tmpT.z / l) * off, tmpP.y, tmpP.z - (tmpT.x / l) * off); },
  };
}
const rtop = new THREE.Vector3(), rtan = new THREE.Vector3();

/** the four roads. (x, y, z) control points; the car starts at the first and drives to the last */
export const R_LAV = makeRoute([[0, 0.2, 70], [0, 0.2, 10], [14, 0.5, -60], [-6, 0.9, -130], [-34, 1.3, -210], [-8, 1.6, -290], [30, 1.9, -370], [22, 2.2, -450], [10, 2.4, -540]]);
export const R_CLF = makeRoute([[0, 14, 70], [0, 14, 10], [-14, 14, -60], [-52, 14.4, -130], [-96, 14.8, -200], [-104, 15.2, -285], [-66, 15.6, -365], [-14, 16, -440], [28, 16.4, -540]]);
export const R_VIL = makeRoute([[0, 0.15, 60], [0, 0.15, 0], [3, 0.15, -70], [0, 0.15, -125], [0, 0.2, -146], [0, 1.7, -172], [0, 0.2, -198], [0, 0.15, -222], [-6, 0.15, -290], [0, 0.15, -360], [8, 0.15, -440], [8, 0.15, -540]]);
export const R_WIS = makeRoute([[0, 0.1, 70], [0, 0.1, 10], [0, 0.1, -100], [8, 0.1, -200], [0, 0.1, -300], [-8, 0.1, -400], [0, 0.1, -500], [0, 0.1, -600]]);

/* ---------- shared pieces ---------- */
function Ground({ cx, cz, w, l, sx, sz, h, col }: { cx: number; cz: number; w: number; l: number; sx: number; sz: number; h: (x: number, z: number) => number; col: (x: number, y: number, z: number, c: THREE.Color) => void }) {
  const geo = useMemo(() => {
    const g = new THREE.PlaneGeometry(w, l, sx, sz); g.rotateX(-PI / 2); g.translate(cx, 0, cz);
    const p = g.attributes.position as THREE.BufferAttribute, a = new Float32Array(p.count * 3), c = new THREE.Color();
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), y = h(x, z); p.setY(i, y); col(x, y, z, c); a[i * 3] = c.r; a[i * 3 + 1] = c.g; a[i * 3 + 2] = c.b; }
    g.setAttribute('color', new THREE.BufferAttribute(a, 3)); g.computeVertexNormals(); return g;
  }, []);   // eslint-disable-line
  return <mesh geometry={geo}><meshStandardMaterial vertexColors roughness={1} /></mesh>;
}
function RoadStrip({ route, width = 7, color = '#26262c', tex, dash = '#f0e6c0' }: { route: Route; width?: number; color?: string; tex?: THREE.Texture; dash?: string }) {
  const geo = useMemo(() => {
    const N = Math.ceil(route.len / 2), pos = new Float32Array((N + 1) * 6), uv = new Float32Array((N + 1) * 4), idx: number[] = [], p = new THREE.Vector3(), t = new THREE.Vector3();
    for (let i = 0; i <= N; i++) {
      route.at((i / N) * route.len, p, t); const l = Math.hypot(t.x, t.z) || 1, rx = t.z / l, rz = -t.x / l;
      pos.set([p.x - rx * width / 2, p.y + 0.06, p.z - rz * width / 2, p.x + rx * width / 2, p.y + 0.06, p.z + rz * width / 2], i * 6); uv.set([0, i / N, 1, i / N], i * 4);
      if (i < N) { const a = i * 2; idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); return g;
  }, [route, width]);
  const dashes = useRef<THREE.InstancedMesh>(null!), n = Math.floor(route.len / 7);
  useEffect(() => {
    if (!dashes.current) return;   // no dashed line on this road
    const d = new THREE.Object3D(), p = new THREE.Vector3(), t = new THREE.Vector3();
    for (let i = 0; i < n; i++) { route.at(i * 7 + 3, p, t); d.position.set(p.x, p.y + 0.09, p.z); d.rotation.set(0, Math.atan2(t.x, t.z), 0); d.scale.set(0.16, 0.02, 2.2); d.updateMatrix(); dashes.current.setMatrixAt(i, d.matrix); }
    dashes.current.instanceMatrix.needsUpdate = true;
  }, [route, n]);
  return (<>
    <mesh geometry={geo}><meshStandardMaterial color={color} map={tex ?? null} roughness={0.9} side={THREE.DoubleSide} polygonOffset polygonOffsetFactor={-2} polygonOffsetUnits={-2} /></mesh>
    {dash && <instancedMesh ref={dashes} args={[undefined, undefined, n]} frustumCulled={false}><boxGeometry args={[1, 1, 1]} /><meshBasicMaterial color={dash} /></instancedMesh>}
  </>);
}
/** glowing dust / pollen / fireflies that always drifts around wherever the camera is looking */
function Drift({ n = 140, color = '#ffe9a8', size = 0.55, box = [30, 10, 30] as [number, number, number], rise = 0.1 }) {
  const ref = useRef<THREE.Points>(null!), tex = useMemo(() => radialTex('rgba(255,255,255,1)', 'rgba(255,255,255,0)'), []);
  const S = useMemo(() => ({ pos: new Float32Array(n * 3), ph: Array.from({ length: n }, () => ({ x: rnd(-1, 1), y: Math.random(), z: rnd(-1, 1), a: rnd(0, 6.3), v: rnd(0.5, 1.5) })) }), [n]);
  useFrame(({ clock }) => {
    const T = clock.elapsedTime, p = ref.current; if (!p) return; const c = CINE.cam, fx = c.look.x - c.pos.x, fz = c.look.z - c.pos.z, L = Math.max(0.001, Math.hypot(fx, fz)), k = Math.min(9, L * 0.5) / L, cx = c.pos.x + fx * k, cz = c.pos.z + fz * k;
    S.ph.forEach((q, i) => { const y = ((q.y + T * rise * q.v / box[1] * 4) % 1 + 1) % 1; S.pos[i * 3] = cx + q.x * box[0] + Math.sin(T * 0.6 * q.v + q.a) * 0.8; S.pos[i * 3 + 1] = c.pos.y - 3 + y * box[1]; S.pos[i * 3 + 2] = cz + q.z * box[2] + Math.cos(T * 0.5 * q.v + q.a) * 0.8; });
    (p.geometry.attributes.position as THREE.BufferAttribute).needsUpdate = true;
  });
  return <points ref={ref} frustumCulled={false}><bufferGeometry><bufferAttribute attach="attributes-position" count={n} array={S.pos} itemSize={3} /></bufferGeometry><pointsMaterial map={tex} size={size} color={color} transparent depthWrite={false} blending={THREE.AdditiveBlending} sizeAttenuation /></points>;
}
/** a fixed set of glowing points (strings of fairy lights, lamps, far-away windows …) */
function Glow({ pts, colors, size = 0.9, opacity = 1 }: { pts: Float32Array; colors?: Float32Array; size?: number; opacity?: number }) {
  const tex = useMemo(() => radialTex('rgba(255,255,255,1)', 'rgba(255,255,255,0)'), []);
  return <points frustumCulled={false}><bufferGeometry><bufferAttribute attach="attributes-position" count={pts.length / 3} array={pts} itemSize={3} />{colors && <bufferAttribute attach="attributes-color" count={colors.length / 3} array={colors} itemSize={3} />}</bufferGeometry><pointsMaterial map={tex} size={size} vertexColors={!!colors} color="#ffffff" transparent opacity={opacity} depthWrite={false} blending={THREE.AdditiveBlending} sizeAttenuation /></points>;
}
const TOUCH = typeof matchMedia !== 'undefined' && matchMedia('(pointer: coarse)').matches;
/** ONE wisteria bunch = a hanging cone with a light-to-dark vertex gradient (10 triangles). The old bunch was 31 little rounded blobs (~620 triangles) × 2160 bunches = 1.3 MILLION triangles
 *  drawn on every frame, even for the half of the tunnel behind the camera: that was the lag in the flower tunnel. Looks the same from the road, costs ~60x less. */
function makeRacemeLite() {
  const g = new THREE.ConeGeometry(0.9, 1, 6, 1, true); g.rotateX(Math.PI); g.translate(0, 0, 0);
  const pos = g.attributes.position, col = new Float32Array(pos.count * 3);
  for (let i = 0; i < pos.count; i++) { const t = 0.5 - pos.getY(i), b = 0.78 + 0.22 * Math.min(1, Math.max(0, t)); col[i * 3] = col[i * 3 + 1] = col[i * 3 + 2] = b; }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3)); return g;
}
const RACEME = makeRacemeLite(), LROW = makeLavenderRow(), CYP = makeCypress(), POSY = makeFlowers();
const place = (m: THREE.InstancedMesh, i: number, d: THREE.Object3D) => { d.updateMatrix(); m.setMatrixAt(i, d.matrix); };
const hide = (m: THREE.InstancedMesh, from: number, to: number, d: THREE.Object3D) => { for (let i = from; i < to; i++) { d.position.set(0, -999, 0); d.scale.setScalar(0.0001); place(m, i, d); } };
const fin = (...ms: THREE.InstancedMesh[]) => ms.forEach(m => { m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; });

/* ========================================================================================================================
 *  1 · THE MIRROR LAKE AT SUNSET (scene id stays 'lavender') — a causeway road across a glass-still lake, a huge sun on the horizon with its glittering path,
 *      lotus flowers on the water, lamps along the road, far violet mountains, and a giant heart of light floating over the water.
 *      (It replaces the old lavender valley: 12,800 flower rows were drawn every frame and that was the stutter on phones. This one is ~40 draw calls and a few thousand triangles.)
 * ====================================================================================================================== */
const WATER_Y = -0.9;
const hLav = (x: number, z: number) => { const r = R_LAV.near(x, z); return mix(r.y - 0.12, -2.6, sst((r.d - 5.2) / 6)); };   // the road is a raised causeway: the ground falls away under the water on both sides
export function LavenderWorld() {
  const lot = useRef<THREE.InstancedMesh>(null!), mtn = useRef<THREE.InstancedMesh>(null!), post = useRef<THREE.InstancedMesh>(null!), spark = useRef<THREE.Texture>(null!);
  const NLo = TOUCH ? 90 : 160, NM = 16, NP = 26;
  const tex = useMemo(() => {
    const mk = (w: number, h: number, f: (x: CanvasRenderingContext2D) => void) => { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d')!); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; };
    const water = mk(4, 256, x => { const g = x.createLinearGradient(0, 0, 0, 256); g.addColorStop(0, '#ffd2a0'); g.addColorStop(0.35, '#f08aa4'); g.addColorStop(0.75, '#a2569a'); g.addColorStop(1, '#5a3a86'); x.fillStyle = g; x.fillRect(0, 0, 4, 256); });
    const glit = mk(128, 512, x => { for (let i = 0; i < 520; i++) { const px = 64 + (Math.random() + Math.random() + Math.random() - 1.5) * 34 * (1 - (i % 7) / 14), py = Math.random() * 512, a = 0.25 + Math.random() * 0.7, r = 0.8 + Math.random() * 2.2; x.fillStyle = `rgba(255,236,190,${a})`; x.beginPath(); x.ellipse(px, py, r * 2.4, r * 0.7, 0, 0, 7); x.fill(); } });
    glit.wrapT = THREE.RepeatWrapping; return { water, glit };
  }, []);
  const lamps = useMemo(() => { const o: number[] = [], col: number[] = [], v = new THREE.Vector3(), c = new THREE.Color('#ffd49a'); for (let i = 0; i < NP; i++) { R_LAV.frame(14 + i * 21, 4.3, v); o.push(v.x, v.y + 3.3, v.z); col.push(c.r, c.g, c.b); } return { p: new Float32Array(o), c: new Float32Array(col) }; }, []);
  const heart = useMemo(() => {
    const v = new THREE.Vector3(); R_LAV.frame(R_LAV.len * 0.5, -62, v); const cx = v.x, cz = v.z, up: number[] = [], upC: number[] = [], dn: number[] = [], dnC: number[] = [], c = new THREE.Color();
    const N = TOUCH ? 70 : 110, K = 1.5, Y0 = 34;
    for (let i = 0; i < N; i++) {
      const t = (i / N) * PI * 2, hx = 16 * Math.pow(Math.sin(t), 3), hy = 13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t);
      up.push(cx + hx * K, Y0 + hy * K, cz); c.setHSL(0.94 + 0.03 * Math.sin(i), 0.9, 0.68); upC.push(c.r, c.g, c.b);
      dn.push(cx + hx * K, 2 * WATER_Y - (Y0 + hy * K), cz); dnC.push(c.r * 0.38, c.g * 0.38, c.b * 0.38);   // its reflection in the lake
    }
    return { p: new Float32Array(up), c: new Float32Array(upC) };
  }, []);
  useEffect(() => {
    const d = new THREE.Object3D(), c = new THREE.Color(), v = new THREE.Vector3();
    for (let i = 0; i < NLo; i++) {   // lotus flowers and pads on the water
      const side = Math.random() < 0.5 ? -1 : 1; R_LAV.frame(rnd(0, R_LAV.len), side * rnd(10.5, 70), v);
      d.position.set(v.x, WATER_Y + 0.04, v.z); d.rotation.set(0, rnd(0, 6), 0); d.scale.setScalar(rnd(0.7, 1.7)); d.updateMatrix(); lot.current.setMatrixAt(i, d.matrix);
      if (Math.random() < 0.45) c.set(pickOf(['#ffb3d1', '#fff0f6', '#ff8fb8', '#ffd6e8'])); else c.set(pickOf(['#4f7f4a', '#5f9a58', '#3f6f46']));
      lot.current.setColorAt(i, c);
    }
    for (let i = 0; i < NM; i++) {   // far violet mountains: soft silhouettes in the haze
      const a = rnd(-1, 1), x = a * 1000, z = -rnd(760, 1000), h = rnd(50, 150);
      d.position.set(x, WATER_Y + h * 0.4, z); d.rotation.set(0, rnd(0, 3), 0); d.scale.set(rnd(130, 260), h, rnd(90, 140)); d.updateMatrix(); mtn.current.setMatrixAt(i, d.matrix);
      c.setHSL(0.76 + rnd(-0.03, 0.03), 0.35, rnd(0.34, 0.5)); mtn.current.setColorAt(i, c);
    }
    for (let i = 0; i < NP; i++) { R_LAV.frame(14 + i * 21, 4.3, v); d.position.set(v.x, v.y + 1.6, v.z); d.rotation.set(0, 0, 0); d.scale.set(0.1, 3.2, 0.1); d.updateMatrix(); post.current.setMatrixAt(i, d.matrix); }
    fin(lot.current, mtn.current, post.current);
  }, []);
  useFrame(({ clock }) => { tex.glit.offset.y = (clock.elapsedTime * 0.03) % 1; });   // the glitter slowly drifts across the water
  void spark;
  return (<>
    <SkyDome top="#4a3a9a" mid="#ff8aa0" bot="#ffc890" />
    <mesh position={[-140, 60, -1000]}><planeGeometry args={[1100, 620]} /><meshBasicMaterial map={radialTex('rgba(255,225,160,1)', 'rgba(255,120,110,0)')} transparent depthWrite={false} blending={THREE.AdditiveBlending} fog={false} /></mesh>
    <mesh position={[-140, 40, -1010]}><sphereGeometry args={[40, 20, 14]} /><meshBasicMaterial color="#fff2cc" fog={false} /></mesh>
    <instancedMesh ref={mtn} args={[undefined, undefined, NM]} frustumCulled={false}><coneGeometry args={[1, 1, 5, 1]} /><meshBasicMaterial /></instancedMesh>
    {/* the lake */}
    <mesh rotation={[-PI / 2, 0, 0]} position={[0, WATER_Y, -900]}><planeGeometry args={[3400, 2400]} /><meshBasicMaterial map={tex.water} /></mesh>
    <mesh rotation={[-PI / 2, 0, 0.1]} position={[-120, WATER_Y + 0.06, -520]}><planeGeometry args={[120, 1100]} /><meshBasicMaterial map={tex.glit} transparent depthWrite={false} blending={THREE.AdditiveBlending} fog={false} /></mesh>
    <Ground cx={0} cz={-230} w={150} l={700} sx={60} sz={140} h={hLav} col={(x, y, z, c) => { const r = R_LAV.near(x, z); c.set('#9ab868').lerp(new THREE.Color('#dcc08e'), sst((r.d - 6) / 3)).lerp(new THREE.Color('#6a6a8a'), sst((r.d - 9.5) / 3)); }} />
    <RoadStrip route={R_LAV} width={7} color="#4a4048" dash="#f0e6c0" />
    <instancedMesh ref={lot} args={[undefined, undefined, NLo]} frustumCulled={false} rotation={[0, 0, 0]}><circleGeometry args={[0.6, 8]} onUpdate={g => g.rotateX(-PI / 2)} /><meshBasicMaterial side={THREE.DoubleSide} /></instancedMesh>
    <instancedMesh ref={post} args={[undefined, undefined, NP]} frustumCulled={false}><cylinderGeometry args={[1, 1, 1, 5]} /><meshStandardMaterial color="#3a2a30" roughness={0.8} /></instancedMesh>
    <Glow pts={lamps.p} colors={lamps.c} size={2.4} />
    <Glow pts={heart.p} colors={heart.c} size={TOUCH ? 3.2 : 2.6} />
    {Array.from({ length: 7 }, (_, i) => <Cloud key={i} p={[rnd(-520, 520), rnd(110, 210), rnd(-950, -300)]} s={rnd(16, 28)} color="#ffc4cc" opacity={0.65} />)}
    <Drift n={TOUCH ? 50 : 110} color="#ffd9a0" size={0.5} box={[34, 9, 34]} rise={0.12} />
    <Drift n={TOUCH ? 24 : 60} color="#ffb8d8" size={0.45} box={[26, 5, 26]} rise={0.06} />
  </>);
}

/* ========================================================================================================================
 *  2 · THE MOONLIT CLIFF ROAD — the sea on one side, a lighthouse sweeping its beam, lanterns along the fence, the moon's path on the water
 * ====================================================================================================================== */
const hClf = (x: number, z: number) => {
  const r = R_CLF.near(x, z);
  if (r.lat > 0) return mix(r.y - 0.15, -4, sst((r.lat - 4.5) / 13));   // the sea side: the cliff falls away under the fence
  const k = sst((-r.lat - 5) / 30), hills = (Math.sin(x * 0.02 + 2) * Math.cos(z * 0.015) + 0.7 * Math.sin(x * 0.04 - z * 0.025)) * 6;
  return r.y - 0.12 + (hills * k + 0.05 * Math.max(0, -r.lat - 6)) * (0.4 + 0.6 * k);
};
export const CLF_MOON: [number, number, number] = [-330, 250, -800];
export function CliffWorld() {
  const post = useRef<THREE.InstancedMesh>(null!), rail = useRef<THREE.InstancedMesh>(null!), flw = useRef<THREE.InstancedMesh>(null!), beam = useRef<THREE.Group>(null!);
  const NP = 130, NF = 700;
  const glitter = useMemo(() => { const c = document.createElement('canvas'); c.width = 128; c.height = 512; const x = c.getContext('2d')!; for (let i = 0; i < 700; i++) { const px = 64 + (Math.random() + Math.random() + Math.random() - 1.5) * 34 * (1 - (i % 7) / 14), py = Math.random() * 512, a = 0.25 + Math.random() * 0.7, r = 1 + Math.random() * 2.4; x.fillStyle = `rgba(230,240,255,${a})`; x.fillRect(px, py, r * 2.4, r * 0.6); } const g = x.createLinearGradient(0, 0, 0, 512); g.addColorStop(0, 'rgba(0,0,0,0.9)'); g.addColorStop(0.5, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,0)'); x.globalCompositeOperation = 'destination-out'; x.fillStyle = g; x.fillRect(0, 0, 128, 512); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; }, []);
  const lamps = useMemo(() => { const out: number[] = [], v = new THREE.Vector3(); for (let s = 8; s < R_CLF.len; s += 26) { R_CLF.frame(s, 4.6, v); out.push(v.x, v.y + 2.5, v.z); } return new Float32Array(out); }, []);
  const far = useMemo(() => { const o: number[] = [], col: number[] = [], c = new THREE.Color(); for (let i = 0; i < 160; i++) { o.push(rnd(-900, -300), rnd(1, 14), rnd(-1000, -250)); c.set(pickOf(['#ffcf80', '#ffe2a8', '#ffb870', '#fff0c8'])); col.push(c.r, c.g, c.b); } return { p: new Float32Array(o), c: new Float32Array(col) }; }, []);
  useEffect(() => {
    const d = new THREE.Object3D(), v = new THREE.Vector3(), t = new THREE.Vector3(), c = new THREE.Color(); let k = 0;
    for (let s = 2; s < R_CLF.len && k < NP; s += 6) { R_CLF.frame(s, 4.4, v); R_CLF.at(s, rtop, t); const yaw = Math.atan2(t.x, t.z); d.position.set(v.x, v.y + 0.55, v.z); d.rotation.set(0, yaw, 0); d.scale.set(0.14, 1.1, 0.14); place(post.current, k, d); d.position.set(v.x, v.y + 0.85, v.z); d.scale.set(0.07, 0.09, 6.0); place(rail.current, k, d); k++; }
    hide(post.current, k, NP, d); hide(rail.current, k, NP, d);
    for (let i = 0; i < NF; i++) { R_CLF.frame(rnd(0, R_CLF.len), -rnd(5.2, 16), v); const y = hClf(v.x, v.z); d.position.set(v.x, y + 0.18, v.z); d.rotation.set(0, 0, 0); d.scale.setScalar(rnd(0.12, 0.26)); place(flw.current, i, d); c.set(pickOf(['#f6c9e0', '#ffffff', '#ffe29a', '#c9b8ff'])); flw.current.setColorAt(i, c); }
    fin(post.current, rail.current, flw.current);
  }, []);
  useFrame(({ clock }) => { if (beam.current) beam.current.rotation.y = clock.elapsedTime * 0.65; });
  const LH: [number, number, number] = [-205, 18, -330];
  return (<>
    <SkyDome top="#04061c" mid="#0e1e4a" bot="#2a4274" />
    <StarDome moon moonPos={CLF_MOON} />
    <mesh rotation={[-PI / 2, 0, 0]} position={[-300, 0, -300]}><planeGeometry args={[1500, 1500]} /><meshStandardMaterial color="#0e2a52" roughness={0.18} metalness={0.45} emissive="#06142e" emissiveIntensity={0.7} /></mesh>
    <mesh rotation={[-PI / 2, 0, 0.42]} position={[-250, 0.3, -560]}><planeGeometry args={[80, 640]} /><meshBasicMaterial map={glitter} transparent depthWrite={false} blending={THREE.AdditiveBlending} fog={false} /></mesh>
    <Ground cx={-30} cz={-240} w={700} l={900} sx={120} sz={150} h={hClf} col={(x, y, z, c) => { const r = R_CLF.near(x, z); if (r.lat > 0) { c.set('#4a4a56').lerp(new THREE.Color('#2e3a34'), sst((r.y - y - 2) / 10) * 0 + 0); if (y > r.y - 3) c.set('#31503c'); } else { c.set('#2c4a3a').lerp(new THREE.Color('#3a5a44'), cl(0.5 + 0.5 * Math.sin(x * 0.06) * Math.cos(z * 0.05))); } c.offsetHSL(0, 0, Math.sin(x * 0.3) * Math.cos(z * 0.27) * 0.02); }} />
    <RoadStrip route={R_CLF} width={7} color="#202128" dash="#e8e2c8" />
    <instancedMesh ref={post} args={[undefined, undefined, NP]} frustumCulled={false}><boxGeometry args={[1, 1, 1]} /><meshStandardMaterial color="#d8d4c8" roughness={0.9} /></instancedMesh>
    <instancedMesh ref={rail} args={[undefined, undefined, NP]} frustumCulled={false}><boxGeometry args={[1, 1, 1]} /><meshStandardMaterial color="#c9c4b4" roughness={0.9} /></instancedMesh>
    <instancedMesh ref={flw} args={[undefined, undefined, NF]} frustumCulled={false}><icosahedronGeometry args={[1, 0]} /><meshStandardMaterial roughness={1} emissive="#201830" emissiveIntensity={0.35} /></instancedMesh>
    <Glow pts={lamps} size={4.2} />
    <Glow pts={far.p} colors={far.c} size={3.2} opacity={0.9} />
    {/* the lighthouse on its rock, its beam sweeping round */}
    <group position={LH}>
      <mesh position={[0, -11, 0]}><cylinderGeometry args={[9, 22, 22, 9]} /><meshStandardMaterial color="#3e3e46" roughness={1} flatShading /></mesh>
      {[0, 1, 2, 3, 4].map(i => <mesh key={i} position={[0, 3.5 + i * 7, 0]}><cylinderGeometry args={[3.5 - i * 0.22 - 0.2, 3.5 - i * 0.22, 7, 16]} /><meshStandardMaterial color={i % 2 ? '#d8402c' : '#f2ede2'} roughness={0.8} /></mesh>)}
      <mesh position={[0, 36.5, 0]}><cylinderGeometry args={[3.2, 2.6, 0.7, 16]} /><meshStandardMaterial color="#2a2a30" /></mesh>
      <mesh position={[0, 38.5, 0]}><cylinderGeometry args={[1.9, 1.9, 3.4, 14]} /><meshBasicMaterial color="#fff2b0" /></mesh>
      <mesh position={[0, 41.8, 0]}><coneGeometry args={[2.6, 2.6, 14]} /><meshStandardMaterial color="#8a1e1e" /></mesh>
      <mesh position={[0, 38.5, 0]}><sphereGeometry args={[9, 14, 10]} /><meshBasicMaterial map={radialTex('rgba(255,236,160,.9)')} transparent depthWrite={false} blending={THREE.AdditiveBlending} opacity={0.55} /></mesh>
      <group ref={beam} position={[0, 38.5, 0]}>{[0, PI].map(a => <mesh key={a} rotation={[0, a, PI / 2]} position={[Math.cos(a) * 120, 0, -Math.sin(a) * 0]}><cylinderGeometry args={[0.5, 15, 240, 14, 1, true]} /><meshBasicMaterial color="#fff0b0" transparent opacity={0.2} depthWrite={false} blending={THREE.AdditiveBlending} side={THREE.DoubleSide} fog={false} /></mesh>)}</group>
    </group>
    <Drift n={90} color="#bcd0ff" size={0.42} box={[30, 8, 30]} rise={0.05} />
  </>);
}

/* ========================================================================================================================
 *  3 · THE FAIRY-LIGHT VILLAGE — cottages with warm windows, strings of lights over the street, a stone bridge, lanterns drifting down the river
 * ====================================================================================================================== */
const RIVER_Z = -172, RIVER_W = 17;
const hVil = (x: number, z: number) => {
  const r = R_VIL.near(x, z), hills = (Math.sin(x * 0.03 + 1) * Math.cos(z * 0.02) + 0.5 * Math.sin(x * 0.07 + z * 0.04)) * 3.2, k = sst((r.d - 14) / 40);
  let h = mix(r.y - 0.1, 0.1 + hills * k + Math.max(0, r.d - 100) * 0.08, k);
  const rv = sst((Math.abs(z - RIVER_Z) - RIVER_W) / -8);   // 1 inside the river bed
  h = mix(h, -1.6, rv * (r.d > 3.5 || true ? 1 : 0));
  return h;
};
export function VillageWorld() {
  const body = useRef<THREE.InstancedMesh>(null!), roof = useRef<THREE.InstancedMesh>(null!), win = useRef<THREE.InstancedMesh>(null!), door = useRef<THREE.InstancedMesh>(null!), belly = useRef<THREE.InstancedMesh>(null!), parapet = useRef<THREE.InstancedMesh>(null!), lan = useRef<THREE.InstancedMesh>(null!);
  const lanterns = useRef<THREE.Points>(null!), roadTex = useMemo(() => stoneTex('#8a8276', '#6a6358', [2, Math.round(R_VIL.len / 5)]), []);
  const bridge = useMemo(() => { let a = 1e9, b = -1; R_VIL.pts.forEach((p, i) => { if (p.y > 0.35) { const s = (i * R_VIL.len) / (R_VIL.pts.length - 1); a = Math.min(a, s); b = Math.max(b, s); } }); return { a, b }; }, []);
  const homes = useMemo(() => {
    const out: { x: number; z: number; y: number; w: number; d: number; h: number; yaw: number; c: string; rc: string }[] = [], v = new THREE.Vector3(), q = new THREE.Vector3();
    for (let s = 6; s < R_VIL.len - 12; s += 11.5) { if (s > bridge.a - 26 && s < bridge.b + 26) continue; for (const side of [-1, 1]) {
      const off = side * (8.7 + Math.random() * 1.3); R_VIL.frame(s + rnd(-1.5, 1.5), off, v); R_VIL.frame(s, 0, q); const w = rnd(5.6, 7.6), d = rnd(5, 7), h = rnd(3.6, 5.4);
      out.push({ x: v.x, z: v.z, y: hVil(v.x, v.z), w, d, h, yaw: Math.atan2(q.x - v.x, q.z - v.z), c: pickOf(['#f2e3c8', '#efd2b4', '#d8dde8', '#e6d8d0', '#f0e8d0', '#dcc8c0']), rc: pickOf(['#9a4a38', '#7a3a30', '#5a5a6a', '#6a4a40']) }); } }
    return out;
  }, [bridge]);
  const NH = homes.length;
  const strings = useMemo(() => { const o: number[] = [], col: number[] = [], c = new THREE.Color(), A = new THREE.Vector3(), B = new THREE.Vector3(); for (let s = 12; s < R_VIL.len - 12; s += 11.5) { if (s > bridge.a - 20 && s < bridge.b + 20) continue; R_VIL.frame(s, 8.3, A); R_VIL.frame(s, -8.3, B); for (let k = 0; k <= 16; k++) { const u = k / 16; o.push(mix(A.x, B.x, u), 5.4 - 1.5 * 4 * u * (1 - u) + A.y * 0, mix(A.z, B.z, u)); c.set(pickOf(['#fff0c0', '#ffd68a', '#ffc8e0', '#fff8e8', '#ffe0a0'])); col.push(c.r, c.g, c.b); } } return { p: new Float32Array(o), c: new Float32Array(col) }; }, [bridge]);
  const lampPts = useMemo(() => { const o: number[] = [], v = new THREE.Vector3(); for (let s = 4; s < R_VIL.len - 4; s += 22) for (const side of [-1, 1]) { R_VIL.frame(s, side * 4.4, v); o.push(v.x, v.y + 3.3, v.z); } return new Float32Array(o); }, []);
  const lanternData = useMemo(() => Array.from({ length: 70 }, () => ({ x: rnd(-140, 140), z: RIVER_Z + rnd(-12, 12), sp: rnd(0.8, 1.7), c: pickOf(['#ffb860', '#ff9ab8', '#ffe08a', '#ffd0a0']), ph: rnd(0, 6) })), []);
  const lanPos = useMemo(() => new Float32Array(70 * 3), []), lanCol = useMemo(() => { const a = new Float32Array(70 * 3), c = new THREE.Color(); lanternData.forEach((l, i) => { c.set(l.c); a.set([c.r, c.g, c.b], i * 3); }); return a; }, [lanternData]);
  useEffect(() => {
    const d = new THREE.Object3D(), c = new THREE.Color(); let wi = 0;
    homes.forEach((hm, i) => {
      d.position.set(hm.x, hm.y + hm.h / 2, hm.z); d.rotation.set(0, hm.yaw, 0); d.scale.set(hm.w, hm.h, hm.d); place(body.current, i, d); body.current.setColorAt(i, c.set(hm.c));
      const rh = rnd(1.7, 2.5); d.position.set(hm.x, hm.y + hm.h + rh / 2 - 0.05, hm.z); d.rotation.set(0, hm.yaw + PI / 4, 0); d.scale.set(hm.w / 1.414 * 1.16, rh, hm.d / 1.414 * 1.16); place(roof.current, i, d); roof.current.setColorAt(i, c.set(hm.rc));
      const fx = Math.sin(hm.yaw), fz = Math.cos(hm.yaw), rx = Math.cos(hm.yaw), rz = -Math.sin(hm.yaw);   // front direction / right direction of the house
      for (const sx of [-0.27, 0.27]) { if (wi >= 2 * NH) break; d.position.set(hm.x + fx * (hm.d / 2 + 0.03) + rx * sx * hm.w, hm.y + hm.h * 0.6, hm.z + fz * (hm.d / 2 + 0.03) + rz * sx * hm.w); d.rotation.set(0, hm.yaw, 0); d.scale.set(1.05, 1.25, 1); place(win.current, wi, d); win.current.setColorAt(wi, c.set(pickOf(['#ffc878', '#ffd9a0', '#ffb870', '#ffe0b0']))); wi++; }
      d.position.set(hm.x + fx * (hm.d / 2 + 0.05) + rx * 0.0, hm.y + 1.0, hm.z + fz * (hm.d / 2 + 0.05)); d.rotation.set(0, hm.yaw, 0); d.scale.set(1.0, 2.0, 0.14); place(door.current, i, d);
    });
    hide(win.current, wi, 2 * NH, d);
    // the bridge: a stone belly under the road, and parapet walls along both sides
    const v = new THREE.Vector3(), t = new THREE.Vector3(); let bi = 0, pi = 0;
    for (let s = bridge.a - 3; s < bridge.b + 3; s += 2.2) { R_VIL.at(s, v, t); const yaw = Math.atan2(t.x, t.z); d.position.set(v.x, v.y - 0.9, v.z); d.rotation.set(0, yaw, 0); d.scale.set(8.2, 1.7, 2.4); place(belly.current, bi++, d); for (const side of [-1, 1]) { R_VIL.frame(s, side * 3.8, v); d.position.set(v.x, v.y + 0.55, v.z); d.scale.set(0.5, 1.0, 2.4); place(parapet.current, pi++, d); } }
    hide(belly.current, bi, 40, d); hide(parapet.current, pi, 80, d);
    fin(body.current, roof.current, win.current, door.current, belly.current, parapet.current);
  }, [homes, bridge, NH]);
  useFrame(({ clock }) => {
    const T = clock.elapsedTime; if (!lanterns.current) return;
    lanternData.forEach((l, i) => { const x = ((l.x + T * l.sp + 140) % 280) - 140; lanPos[i * 3] = x; lanPos[i * 3 + 1] = -0.35 + Math.sin(T * 1.4 + l.ph) * 0.06; lanPos[i * 3 + 2] = l.z + Math.sin(T * 0.4 + l.ph) * 0.6; });
    (lanterns.current.geometry.attributes.position as THREE.BufferAttribute).needsUpdate = true;
  });
  return (<>
    <SkyDome top="#050824" mid="#14204a" bot="#2c3d6e" />
    <StarDome moon moonPos={[260, 300, -900]} />
    <Ground cx={0} cz={-250} w={700} l={900} sx={140} sz={180} h={hVil} col={(x, y, z, c) => { const r = R_VIL.near(x, z); c.set('#2f4a36').lerp(new THREE.Color('#3a5a40'), cl(0.5 + 0.5 * Math.sin(x * 0.07) * Math.cos(z * 0.05))); if (y < -0.6) c.set('#2a2a30'); else if (r.d < 10) c.lerp(new THREE.Color('#5a5448'), 0.4); }} />
    <mesh rotation={[-PI / 2, 0, 0]} position={[0, -0.55, RIVER_Z]}><planeGeometry args={[700, RIVER_W * 2 + 4]} /><meshStandardMaterial color="#10224a" roughness={0.1} metalness={0.5} emissive="#0a1838" emissiveIntensity={0.9} /></mesh>
    <RoadStrip route={R_VIL} width={7.4} color="#8a8276" tex={roadTex} dash="" />
    <instancedMesh ref={body} args={[undefined, undefined, NH]} frustumCulled={false}><boxGeometry args={[1, 1, 1]} /><meshStandardMaterial roughness={0.95} /></instancedMesh>
    <instancedMesh ref={roof} args={[undefined, undefined, NH]} frustumCulled={false}><coneGeometry args={[1, 1, 4]} /><meshStandardMaterial roughness={0.9} flatShading /></instancedMesh>
    <instancedMesh ref={win} args={[undefined, undefined, 2 * NH]} frustumCulled={false}><planeGeometry args={[1, 1]} /><meshBasicMaterial /></instancedMesh>
    <instancedMesh ref={door} args={[undefined, undefined, NH]} frustumCulled={false}><boxGeometry args={[1, 1, 1]} /><meshStandardMaterial color="#4a2e1c" roughness={0.9} /></instancedMesh>
    <instancedMesh ref={belly} args={[undefined, undefined, 40]} frustumCulled={false}><boxGeometry args={[1, 1, 1]} /><meshStandardMaterial color="#7a7468" roughness={1} /></instancedMesh>
    <instancedMesh ref={parapet} args={[undefined, undefined, 80]} frustumCulled={false}><boxGeometry args={[1, 1, 1]} /><meshStandardMaterial color="#8a8276" roughness={1} /></instancedMesh>
    <Glow pts={strings.p} colors={strings.c} size={1.5} />
    <Glow pts={lampPts} size={5} />
    <points ref={lanterns} frustumCulled={false}><bufferGeometry><bufferAttribute attach="attributes-position" count={70} array={lanPos} itemSize={3} /><bufferAttribute attach="attributes-color" count={70} array={lanCol} itemSize={3} /></bufferGeometry><pointsMaterial map={radialTex('rgba(255,255,255,1)', 'rgba(255,255,255,0)')} size={3.4} vertexColors transparent depthWrite={false} blending={THREE.AdditiveBlending} sizeAttenuation /></points>
    <Drift n={120} color="#fff0a8" size={0.5} box={[30, 8, 30]} rise={0.07} />
    <Drift n={50} color="#ffc8e8" size={0.45} box={[22, 6, 22]} rise={0.05} />
    <instancedMesh ref={lan} args={[undefined, undefined, 1]} frustumCulled={false} visible={false}><boxGeometry args={[1, 1, 1]} /><meshBasicMaterial /></instancedMesh>
  </>);
}

/* ========================================================================================================================
 *  4 · THE AURORA SNOW PASS (scene id stays 'wisteria') — a quiet road through fresh snow under dancing northern lights: snowy pines, glowing ice crystals,
 *      far white peaks, a warm little cabin, falling snow and a sky full of stars.
 *      (It replaces the wisteria tunnel: 2,160 flower bunches × ~620 triangles were drawn every frame. This scene is ~35 draw calls and ~25k triangles.)
 * ====================================================================================================================== */
const hWis = (x: number, z: number) => { const r = R_WIS.near(x, z), k = sst((r.d - 6) / 30); return mix(r.y - 0.1, 0.5 * Math.sin(x * 0.05 + z * 0.03) + 2.2 * k * Math.cos(z * 0.02 + x * 0.015) + 0.02 * Math.max(0, r.d - 60), k); };
function makePine(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [], tones: [number, number, number][] = [[0.07, 0.2, 0.2], [0.12, 0.3, 0.28], [0.85, 0.92, 0.98]];   // dark teal-green, lighter, snow on top
  [[2.0, 3.2, 1.6], [1.55, 2.8, 3.4], [1.0, 2.4, 5.0]].forEach(([r, h, y], i) => {
    const g = new THREE.ConeGeometry(r, h, 6, 1); g.translate(0, y, 0); const n = g.attributes.position.count, col = new Float32Array(n * 3);
    for (let k = 0; k < n; k++) col.set(tones[i], k * 3); g.setAttribute('color', new THREE.BufferAttribute(col, 3)); parts.push(g);
  });
  const trunk = new THREE.CylinderGeometry(0.25, 0.3, 1.6, 5); trunk.translate(0, 0.8, 0); { const n = trunk.attributes.position.count, col = new Float32Array(n * 3); for (let k = 0; k < n; k++) col.set([0.25, 0.16, 0.12], k * 3); trunk.setAttribute('color', new THREE.BufferAttribute(col, 3)); parts.push(trunk); }
  return mergeGeometries(parts.map(g => g.toNonIndexed()))!;
}
const PINE = makePine();
export function WisteriaWorld() {
  const pine = useRef<THREE.InstancedMesh>(null!), peak = useRef<THREE.InstancedMesh>(null!), ice = useRef<THREE.InstancedMesh>(null!), post = useRef<THREE.InstancedMesh>(null!);
  const NT = TOUCH ? 170 : 300, NPk = 14, NI = TOUCH ? 40 : 70, NP = 24;
  const aur = useMemo(() => {
    const mk = (hue: number[]) => {
      const c = document.createElement('canvas'); c.width = 512; c.height = 256; const x = c.getContext('2d')!;
      for (let i = 0; i < 512; i += 2) { const a = 0.2 + 0.8 * Math.pow(0.5 + 0.5 * Math.sin(i * 0.045 + Math.sin(i * 0.013) * 3), 1.6), g = x.createLinearGradient(0, 0, 0, 256), h = hue[(i >> 5) % hue.length];
        g.addColorStop(0, `hsla(${h + 40},90%,60%,0)`); g.addColorStop(0.45, `hsla(${h},95%,62%,${0.5 * a})`); g.addColorStop(0.8, `hsla(${h - 20},95%,70%,${0.85 * a})`); g.addColorStop(1, `hsla(${h - 20},95%,70%,0)`); x.fillStyle = g; x.fillRect(i, 0, 2, 256); }
      const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = THREE.RepeatWrapping; return t;
    };
    return [mk([140, 150, 165]), mk([280, 160, 300])];
  }, []);
  const lamps = useMemo(() => { const o: number[] = [], col: number[] = [], v = new THREE.Vector3(), c = new THREE.Color('#ffd49a'); for (let i = 0; i < NP; i++) { R_WIS.frame(14 + i * 23, 4.4, v); o.push(v.x, v.y + 3.2, v.z); col.push(c.r, c.g, c.b); } return { p: new Float32Array(o), c: new Float32Array(col) }; }, []);
  const crystals = useMemo(() => { const o: number[] = [], col: number[] = [], v = new THREE.Vector3(), c = new THREE.Color(); for (let i = 0; i < NI; i++) { const side = i % 2 ? 1 : -1; R_WIS.frame(rnd(10, R_WIS.len - 10), side * rnd(6, 26), v); o.push(v.x, hWis(v.x, v.z) + rnd(0.9, 2.4), v.z); c.set(pickOf(['#8ae8ff', '#b9a4ff', '#9affd8', '#d8f4ff'])); col.push(c.r, c.g, c.b); } return { p: new Float32Array(o), c: new Float32Array(col) }; }, []);
  const cabin = useMemo(() => { const v = new THREE.Vector3(); R_WIS.frame(R_WIS.len * 0.42, 17, v); return { x: v.x, z: v.z, y: hWis(v.x, v.z) }; }, []);
  useEffect(() => {
    const d = new THREE.Object3D(), c = new THREE.Color(), v = new THREE.Vector3();
    for (let i = 0; i < NT; i++) {
      const side = Math.random() < 0.5 ? -1 : 1, s = rnd(0, R_WIS.len); R_WIS.frame(s, side * rnd(9, 120), v); if (Math.hypot(v.x - cabin.x, v.z - cabin.z) < 9) { d.scale.setScalar(0.0001); d.position.set(0, -999, 0); d.updateMatrix(); pine.current.setMatrixAt(i, d.matrix); continue; }
      d.position.set(v.x, hWis(v.x, v.z) - 0.1, v.z); d.rotation.set(0, rnd(0, 6), 0); d.scale.setScalar(rnd(0.8, 1.9)); d.updateMatrix(); pine.current.setMatrixAt(i, d.matrix); c.setHSL(rnd(0.38, 0.5), 0.12, rnd(0.82, 1)); pine.current.setColorAt(i, c);
    }
    for (let i = 0; i < NPk; i++) { const x = rnd(-1, 1) * 1000, z = -rnd(760, 1000), h = rnd(80, 220); d.position.set(x, h * 0.42, z); d.rotation.set(0, rnd(0, 3), 0); d.scale.set(rnd(150, 300), h, rnd(110, 170)); d.updateMatrix(); peak.current.setMatrixAt(i, d.matrix); c.setHSL(0.6 + rnd(-0.02, 0.03), 0.3, rnd(0.62, 0.82)); peak.current.setColorAt(i, c); }
    for (let i = 0; i < NI; i++) { d.position.set(crystals.p[i * 3], crystals.p[i * 3 + 1], crystals.p[i * 3 + 2]); d.rotation.set(0, rnd(0, 6), rnd(-0.2, 0.2)); d.scale.set(0.25, rnd(0.7, 1.4), 0.25); d.updateMatrix(); ice.current.setMatrixAt(i, d.matrix); c.setRGB(crystals.c[i * 3], crystals.c[i * 3 + 1], crystals.c[i * 3 + 2]); ice.current.setColorAt(i, c); }
    for (let i = 0; i < NP; i++) { R_WIS.frame(14 + i * 23, 4.4, v); d.position.set(v.x, v.y + 1.55, v.z); d.rotation.set(0, 0, 0); d.scale.set(0.1, 3.1, 0.1); d.updateMatrix(); post.current.setMatrixAt(i, d.matrix); }
    fin(pine.current, peak.current, ice.current, post.current);
  }, []);
  useFrame(({ clock }) => { const T = clock.elapsedTime; aur[0].offset.x = (T * 0.012) % 1; aur[1].offset.x = (-T * 0.009) % 1; });   // the northern lights slowly ripple (a texture slide: free)
  return (<>
    <SkyDome top="#04081e" mid="#0a2a4a" bot="#1c6070" />
    <StarDome moon={false} />
    <mesh position={[60, 210, -760]} rotation={[0.15, 0, 0]}><planeGeometry args={[1500, 330]} /><meshBasicMaterial map={aur[0]} transparent depthWrite={false} blending={THREE.AdditiveBlending} fog={false} side={THREE.DoubleSide} opacity={0.95} /></mesh>
    <mesh position={[-420, 250, -620]} rotation={[0.1, 0.5, 0]}><planeGeometry args={[1000, 300]} /><meshBasicMaterial map={aur[1]} transparent depthWrite={false} blending={THREE.AdditiveBlending} fog={false} side={THREE.DoubleSide} opacity={0.8} /></mesh>
    <instancedMesh ref={peak} args={[undefined, undefined, NPk]} frustumCulled={false}><coneGeometry args={[1, 1, 5, 1]} /><meshBasicMaterial /></instancedMesh>
    <Ground cx={0} cz={-300} w={520} l={900} sx={70} sz={130} h={hWis} col={(x, y, z, c) => { const r = R_WIS.near(x, z); c.set('#e8f2ff').lerp(new THREE.Color('#bcd2ee'), cl(0.5 + 0.5 * Math.sin(x * 0.06) * Math.cos(z * 0.05))).lerp(new THREE.Color('#9db8dc'), sst((r.d - 40) / 100)); }} />
    <RoadStrip route={R_WIS} width={7} color="#5a6a86" dash="#e8f0ff" />
    <instancedMesh ref={pine} args={[PINE, undefined, NT]} frustumCulled={false}><meshStandardMaterial vertexColors roughness={0.95} flatShading /></instancedMesh>
    <instancedMesh ref={ice} args={[undefined, undefined, NI]} frustumCulled={false}><octahedronGeometry args={[1, 0]} /><meshBasicMaterial /></instancedMesh>
    <Glow pts={crystals.p} colors={crystals.c} size={2.4} />
    <instancedMesh ref={post} args={[undefined, undefined, NP]} frustumCulled={false}><cylinderGeometry args={[1, 1, 1, 5]} /><meshStandardMaterial color="#2a2a34" roughness={0.8} /></instancedMesh>
    <Glow pts={lamps.p} colors={lamps.c} size={2.6} />
    <group position={[cabin.x, cabin.y, cabin.z]} rotation={[0, -PI / 2.2, 0]}>
      <mesh position={[0, 1.6, 0]}><boxGeometry args={[6, 3.2, 4.6]} /><meshStandardMaterial color="#6a4a36" roughness={1} /></mesh>
      <mesh position={[0, 4.0, 0]} rotation={[0, 0, PI / 4]} scale={[1, 1, 1]}><boxGeometry args={[3.7, 3.7, 5]} /><meshStandardMaterial color="#e8f0fa" roughness={1} /></mesh>
      <mesh position={[0, 1.7, 2.32]}><planeGeometry args={[1.6, 1.3]} /><meshBasicMaterial color="#ffcf80" /></mesh>
      <mesh position={[0, 1.7, 2.4]}><planeGeometry args={[5, 4]} /><meshBasicMaterial map={radialTex('rgba(255,200,120,.75)')} transparent depthWrite={false} blending={THREE.AdditiveBlending} /></mesh>
      <mesh position={[1.9, 4.9, -1]}><boxGeometry args={[0.7, 1.6, 0.7]} /><meshStandardMaterial color="#5a4a44" /></mesh>
    </group>
    <Drift n={TOUCH ? 40 : 90} color="#cfeaff" size={0.4} box={[26, 9, 30]} rise={-0.05} />
    <PetalFall n={TOUCH ? 90 : 200} palette={['#ffffff', '#e8f4ff', '#d4e8ff']} size={0.1} box={[16, 10, 24]} speed={1.1} fx="petals" />
  </>);
}
void sst; void mix;
