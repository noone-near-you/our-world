import { useFrame } from '@react-three/fiber';
import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { CINE } from './anchors';
import { rnd, pickOf, radialTex, stoneTex } from './hpUtil';
import { makeCypress, makeRaceme, makeLavenderRow, makeFlowers } from './bdayShapes';
import { PI, cl, sst, mix, SkyDome, StarDome, Cloud, PetalFall } from './bdayKit';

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
 *  1 · THE LAVENDER VALLEY — rows of lavender to the horizon at golden hour, cypress trees, a stone farmhouse, a windmill
 * ====================================================================================================================== */
const hLav = (x: number, z: number) => {
  const r = R_LAV.near(x, z), hills = (Math.sin(x * 0.018 + 1) * Math.cos(z * 0.013) + 0.6 * Math.sin(x * 0.034 + z * 0.021)) * 7, k = sst((r.d - 7) / 45);
  return mix(r.y - 0.12, r.y + hills * k + Math.max(0, r.d - 130) * 0.1, k);
};
function Farmhouse({ x, z, y, yaw }: { x: number; z: number; y: number; yaw: number }) {
  return (<group position={[x, y, z]} rotation={[0, yaw, 0]}>
    <mesh position={[0, 2.4, 0]}><boxGeometry args={[11, 4.8, 7]} /><meshStandardMaterial color="#e8d8b8" roughness={0.95} /></mesh>
    <mesh position={[0, 5.9, 0]} rotation={[0, PI / 4, 0]} scale={[1, 1, 0.66]}><coneGeometry args={[7.6, 3.2, 4]} /><meshStandardMaterial color="#b5542e" roughness={0.9} flatShading /></mesh>
    <mesh position={[3.4, 6.6, 0.5]}><boxGeometry args={[1, 2.4, 1]} /><meshStandardMaterial color="#c9b896" /></mesh>
    {[-3.3, 0, 3.3].map(wx => <group key={wx}><mesh position={[wx, 2.7, 3.55]}><planeGeometry args={[1.2, 1.5]} /><meshBasicMaterial color="#ffcf80" /></mesh><mesh position={[wx, 2.7, 3.6]}><planeGeometry args={[3.4, 3.4]} /><meshBasicMaterial map={radialTex('rgba(255,200,120,.8)')} transparent depthWrite={false} blending={THREE.AdditiveBlending} /></mesh></group>)}
    <mesh position={[-1.4, 1.1, 3.56]}><boxGeometry args={[1.3, 2.2, 0.1]} /><meshStandardMaterial color="#6a4a2c" /></mesh>
    {[[5.8, 0.5, 5], [7.2, 0.5, 4], [6.4, 1.4, 4.6]].map(([a, b, c], i) => <mesh key={i} position={[a, b, c]} rotation={[0, 0, PI / 2]}><cylinderGeometry args={[0.55, 0.55, 1.1, 14]} /><meshStandardMaterial color="#d8b860" roughness={1} /></mesh>)}
    <mesh position={[0, 0.5, 6.4]}><boxGeometry args={[22, 1, 0.5]} /><meshStandardMaterial color="#a8a090" roughness={1} /></mesh>
  </group>);
}
function Windmill({ x, z, y }: { x: number; z: number; y: number }) {
  const blades = useRef<THREE.Group>(null!);
  useFrame(({ clock }) => { if (blades.current) blades.current.rotation.z = clock.elapsedTime * 0.45; });
  return (<group position={[x, y, z]} rotation={[0, 0.7, 0]}>
    <mesh position={[0, 7, 0]}><cylinderGeometry args={[1.5, 2.6, 14, 14]} /><meshStandardMaterial color="#efe4cc" roughness={0.95} /></mesh>
    <mesh position={[0, 15.2, 0]}><coneGeometry args={[2.1, 2.6, 14]} /><meshStandardMaterial color="#8a4a2c" /></mesh>
    <group ref={blades} position={[0, 13, 2.2]}>{[0, 1, 2, 3].map(k => <group key={k} rotation={[0, 0, k * PI / 2]}><mesh position={[0, 4.6, 0]}><boxGeometry args={[0.35, 9.2, 0.1]} /><meshStandardMaterial color="#6a4a2c" /></mesh><mesh position={[0.9, 5.6, 0]}><boxGeometry args={[1.4, 6, 0.06]} /><meshStandardMaterial color="#f4ecd8" /></mesh></group>)}<mesh><sphereGeometry args={[0.5, 10, 8]} /><meshStandardMaterial color="#3a2a1c" /></mesh></group>
  </group>);
}
export function LavenderWorld() {
  const rowsA = useRef<THREE.InstancedMesh>(null!), rowsB = useRef<THREE.InstancedMesh>(null!), cyp = useRef<THREE.InstancedMesh>(null!), tuft = useRef<THREE.InstancedMesh>(null!);
  const NR = 6400, NC = 90, NT = 500;
  const fh = useMemo(() => { const v = new THREE.Vector3(); R_LAV.frame(R_LAV.len * 0.33, 34, v); const a = { x: v.x, z: v.z, y: hLav(v.x, v.z) }; const r = R_LAV.near(a.x, a.z); void r; const q = new THREE.Vector3(); R_LAV.frame(R_LAV.len * 0.33, 0, q); const wv = new THREE.Vector3(); R_LAV.frame(R_LAV.len * 0.64, -78, wv); return { a, yawA: Math.atan2(q.x - a.x, q.z - a.z), w: { x: wv.x, z: wv.z, y: hLav(wv.x, wv.z) } }; }, []);
  useEffect(() => {
    const d = new THREE.Object3D(), c = new THREE.Color(), v = new THREE.Vector3(), t = new THREE.Vector3(); let k = 0;
    for (const side of [-1, 1]) for (let o = 10.5; o <= 72 && k < NR - 80; o += 2.7) for (let s = 2; s < R_LAV.len - 4 && k < NR - 80; s += 4.3) {
      if (Math.random() < 0.05) continue; R_LAV.frame(s, side * o, v); R_LAV.at(s, rtop, t); const x = v.x, z = v.z, y = hLav(x, z), yaw = Math.atan2(t.x, t.z), L = 3.6 + Math.random() * 0.8;
      d.position.set(x, y + 0.02, z); d.rotation.set(0, yaw, 0); d.scale.set(2.0, 1.0, L); place(rowsA.current, k, d); c.setHSL(0.74 + rnd(-0.035, 0.035), rnd(0.55, 0.8), rnd(0.5, 0.66)); rowsA.current.setColorAt(k, c);
      d.position.set(x, y + 0.1, z); d.scale.set(2.1, 0.3, L * 0.98); place(rowsB.current, k, d); c.setHSL(0.27 + rnd(-0.02, 0.02), 0.35, rnd(0.22, 0.32)); rowsB.current.setColorAt(k, c); k++;
    }
    hide(rowsA.current, k, NR, d); hide(rowsB.current, k, NR, d);
    for (let i = 0; i < NC; i++) { const side = Math.random() < 0.5 ? -1 : 1, s = rnd(0, R_LAV.len); R_LAV.frame(s, side * rnd(13, 95), v); const h = rnd(5, 9), y = hLav(v.x, v.z); d.position.set(v.x, y + h / 2, v.z); d.rotation.set(0, 0, 0); d.scale.set(rnd(0.5, 0.75), h, rnd(0.5, 0.75)); place(cyp.current, i, d); c.setHSL(0.36 + rnd(-0.02, 0.02), 0.45, rnd(0.17, 0.27)); cyp.current.setColorAt(i, c); }
    for (let i = 0; i < NT; i++) { const side = Math.random() < 0.5 ? -1 : 1, s = rnd(0, R_LAV.len); R_LAV.frame(s, side * rnd(4.4, 7.4), v); const y = hLav(v.x, v.z); d.position.set(v.x, y, v.z); d.rotation.set(0, rnd(0, 6), 0); d.scale.setScalar(rnd(0.3, 0.55)); place(tuft.current, i, d); c.setHSL(pickOf([0.0, 0.08, 0.13, 0.9, 0.75, 0.58]) + rnd(-0.02, 0.02), 0.75, rnd(0.62, 0.78)); tuft.current.setColorAt(i, c); }
    fin(rowsA.current, rowsB.current, cyp.current, tuft.current);
  }, []);
  return (<>
    <SkyDome top="#6a7fd0" mid="#ffb27a" bot="#ffe0b0" />
    <mesh position={[-140, 60, -1000]}><planeGeometry args={[1100, 620]} /><meshBasicMaterial map={radialTex('rgba(255,225,160,1)', 'rgba(255,150,70,0)')} transparent depthWrite={false} blending={THREE.AdditiveBlending} fog={false} /></mesh>
    <mesh position={[-140, 46, -1010]}><sphereGeometry args={[34, 20, 14]} /><meshBasicMaterial color="#fff2cc" fog={false} /></mesh>
    <Ground cx={0} cz={-230} w={900} l={1000} sx={130} sz={150} h={hLav} col={(x, y, z, c) => { const r = R_LAV.near(x, z); c.set('#86a04a').lerp(new THREE.Color('#b9a85a'), cl(0.5 + 0.5 * Math.sin(x * 0.05) * Math.cos(z * 0.04))); c.lerp(new THREE.Color('#6f8a3c'), sst((r.d - 70) / 120)); c.offsetHSL(0, 0, Math.sin(x * 0.3) * Math.cos(z * 0.27) * 0.02); }} />
    <RoadStrip route={R_LAV} width={7} color="#4a4540" dash="#f0e6c0" />
    <instancedMesh ref={rowsA} args={[undefined, undefined, NR]} frustumCulled={false}><primitive object={LROW} attach="geometry" /><meshStandardMaterial vertexColors roughness={0.85} emissive="#2a1040" emissiveIntensity={0.18} /></instancedMesh>
    <instancedMesh ref={rowsB} args={[undefined, undefined, NR]} frustumCulled={false}><boxGeometry args={[1, 1, 1]} /><meshStandardMaterial roughness={0.95} /></instancedMesh>
    <instancedMesh ref={cyp} args={[undefined, undefined, NC]} frustumCulled={false}><primitive object={CYP} attach="geometry" /><meshStandardMaterial vertexColors roughness={1} /></instancedMesh>
    <instancedMesh ref={tuft} args={[undefined, undefined, NT]} frustumCulled={false}><primitive object={POSY} attach="geometry" /><meshStandardMaterial vertexColors roughness={1} /></instancedMesh>
    <Farmhouse x={fh.a.x} z={fh.a.z} y={fh.a.y} yaw={fh.yawA} />
    <Windmill x={fh.w.x} z={fh.w.z} y={fh.w.y} />
    {Array.from({ length: 9 }, (_, i) => <Cloud key={i} p={[rnd(-420, 420), rnd(120, 230), rnd(-900, -200)]} s={rnd(14, 26)} color="#ffd9c0" opacity={0.7} />)}
    <Drift n={150} color="#ffe2a0" size={0.5} box={[34, 9, 34]} rise={0.12} />
    <Drift n={70} color="#e6b8ff" size={0.45} box={[26, 5, 26]} rise={0.06} />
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
 *  4 · THE WISTERIA TUNNEL — a long arched tunnel of hanging wisteria and fallen petals, light shafts, dawn waiting at the far end
 * ====================================================================================================================== */
const hWis = (x: number, z: number) => { const r = R_WIS.near(x, z), k = sst((r.d - 7) / 35); return mix(r.y - 0.1, 0.4 * Math.sin(x * 0.05 + z * 0.03) + 1.2 * k * Math.cos(z * 0.02 + x * 0.015), k); };
export const WIS_TUNNEL: [number, number] = [40, 400];   // the tunnel ends well before the stop does: the last seconds are the golden light outside it
export function WisteriaWorld() {
  const arch = useRef<THREE.InstancedMesh>(null!), leaf = useRef<THREE.InstancedMesh>(null!), rac = useRef<THREE.InstancedMesh>(null!), pet = useRef<THREE.InstancedMesh>(null!), shaft = useRef<THREE.InstancedMesh>(null!);
  const NA = 80, NL = NA * 9, NRc = NL * 3, NPt = TOUCH ? 600 : 1100, NS = TOUCH ? 12 : 26;
  const bulbs = useMemo(() => { const o: number[] = [], col: number[] = [], c = new THREE.Color(), v = new THREE.Vector3(), t = new THREE.Vector3(); for (let s = WIS_TUNNEL[0]; s < WIS_TUNNEL[1]; s += 6) { R_WIS.at(s, v, t); const l = Math.hypot(t.x, t.z) || 1, rx = t.z / l, rz = -t.x / l; for (let k = 0; k < 7; k++) { const a = PI * (0.08 + 0.84 * k / 6), r = 5.3; o.push(v.x + rx * Math.cos(a) * r, v.y + Math.sin(a) * r - 0.1, v.z + rz * Math.cos(a) * r); c.set(pickOf(['#fff2c8', '#ffd9f0', '#ffe8a8', '#fff8f0'])); col.push(c.r, c.g, c.b); } } return { p: new Float32Array(o), c: new Float32Array(col) }; }, []);
  useEffect(() => {
    const d = new THREE.Object3D(), c = new THREE.Color(), v = new THREE.Vector3(), t = new THREE.Vector3(); let a = 0, l = 0, r = 0;
    for (let s = WIS_TUNNEL[0]; s < WIS_TUNNEL[1] && a < NA; s += 6, a++) {
      R_WIS.at(s, v, t); const yaw = Math.atan2(t.x, t.z), cx = Math.cos(yaw), sx = Math.sin(yaw);
      d.position.set(v.x, v.y, v.z); d.rotation.set(0, yaw, 0); d.scale.set(1, 1, 1); place(arch.current, a, d);
      for (let k = 0; k < 9; k++) {
        const th = PI * (0.03 + 0.94 * k / 8) + rnd(-0.08, 0.08), rr = 5.5 + rnd(-0.3, 0.5), lx = Math.cos(th) * rr, ly = Math.sin(th) * rr, jz = rnd(-2.4, 2.4);
        const px = v.x + cx * lx + sx * jz, py = v.y + ly - 0.1, pz = v.z - sx * lx + cx * jz;   // (local x → world right, local z → world forward)
        d.position.set(px, py, pz); d.rotation.set(0, rnd(0, 6), 0); d.scale.set(rnd(1.5, 2.3), rnd(0.5, 0.9), rnd(1.5, 2.3)); place(leaf.current, l, d); c.setHSL(0.3 + rnd(-0.03, 0.03), rnd(0.4, 0.55), rnd(0.28, 0.42)); leaf.current.setColorAt(l, c); l++;
        for (let q = 0; q < 3; q++) { const h = rnd(1.1, 2.7), ox = rnd(-0.7, 0.7), oz = rnd(-0.7, 0.7); d.position.set(px + ox, py - 0.5 - h / 2, pz + oz); d.rotation.set(0, 0, 0); d.scale.set(rnd(0.18, 0.3), h, rnd(0.18, 0.3)); place(rac.current, r, d); c.setHSL(pickOf([0.74, 0.78, 0.84, 0.9, 0.72]), rnd(0.35, 0.7), rnd(0.62, 0.82)); rac.current.setColorAt(r, c); r++; }
      }
    }
    hide(arch.current, a, NA, d); hide(leaf.current, l, NL, d); hide(rac.current, r, NRc, d);
    for (let i = 0; i < NPt; i++) { R_WIS.frame(rnd(0, R_WIS.len), rnd(-7.5, 7.5), v); d.position.set(v.x, v.y + 0.11, v.z); d.rotation.set(-PI / 2, 0, rnd(0, 6)); d.scale.setScalar(rnd(0.12, 0.26)); place(pet.current, i, d); c.set(pickOf(['#f6d6ee', '#ffffff', '#e2c8f6', '#ffd9e6'])); pet.current.setColorAt(i, c); }
    for (let i = 0; i < NS; i++) { R_WIS.at(rnd(WIS_TUNNEL[0] + 10, WIS_TUNNEL[1] - 10), v, t); d.position.set(v.x + rnd(-2.6, 2.6), v.y + 4.4, v.z + rnd(-2, 2)); d.rotation.set(0, rnd(0, 6), rnd(-0.3, 0.3)); d.scale.set(rnd(0.8, 1.8), 9.5, 1); place(shaft.current, i, d); }
    fin(arch.current, leaf.current, rac.current, pet.current, shaft.current);
  }, []);
  const end = useMemo(() => { const v = new THREE.Vector3(), t = new THREE.Vector3(); R_WIS.at(WIS_TUNNEL[1] + 6, v, t); return v; }, []);
  return (<>
    <SkyDome top="#ffc8d8" mid="#ffe0c8" bot="#fff4e0" />
    <mesh position={[0, 30, -1000]}><planeGeometry args={[1100, 600]} /><meshBasicMaterial map={radialTex('rgba(255,236,190,1)', 'rgba(255,170,120,0)')} transparent depthWrite={false} blending={THREE.AdditiveBlending} fog={false} /></mesh>
    <Ground cx={0} cz={-270} w={800} l={1000} sx={110} sz={140} h={hWis} col={(x, y, z, c) => { const r = R_WIS.near(x, z); c.set('#7fa05a').lerp(new THREE.Color('#9ab870'), cl(0.5 + 0.5 * Math.sin(x * 0.05) * Math.cos(z * 0.04))); c.lerp(new THREE.Color('#d8c8d8'), (r.d < 12 ? 0.35 : 0) * cl(1 - r.d / 12)); }} />
    <RoadStrip route={R_WIS} width={7} color="#5a5058" dash="" />
    <instancedMesh ref={arch} args={[undefined, undefined, NA]} frustumCulled={false}><torusGeometry args={[5.5, 0.2, 6, 22, PI]} /><meshStandardMaterial color="#4a3a30" roughness={1} /></instancedMesh>
    <instancedMesh ref={leaf} args={[undefined, undefined, NL]} frustumCulled={false}><icosahedronGeometry args={[1, 0]} /><meshStandardMaterial roughness={1} flatShading /></instancedMesh>
    <instancedMesh ref={rac} args={[undefined, undefined, NRc]} frustumCulled={false}><primitive object={RACEME} attach="geometry" /><meshStandardMaterial vertexColors roughness={0.8} emissive="#3a1a4a" emissiveIntensity={0.25} /></instancedMesh>
    <instancedMesh ref={pet} args={[undefined, undefined, NPt]} frustumCulled={false}><planeGeometry args={[1, 1]} /><meshBasicMaterial side={THREE.DoubleSide} /></instancedMesh>
    <instancedMesh ref={shaft} args={[undefined, undefined, NS]} frustumCulled={false}><planeGeometry args={[1, 1]} /><meshBasicMaterial map={radialTex('rgba(255,244,210,.55)', 'rgba(255,244,210,0)')} transparent depthWrite={false} blending={THREE.AdditiveBlending} side={THREE.DoubleSide} fog={false} /></instancedMesh>
    <Glow pts={bulbs.p} colors={bulbs.c} size={1.2} />
    <mesh position={[end.x, 5, end.z]}><planeGeometry args={[34, 24]} /><meshBasicMaterial map={radialTex('rgba(255,248,224,1)', 'rgba(255,236,190,0)')} transparent depthWrite={false} blending={THREE.AdditiveBlending} fog={false} /></mesh>
    <Drift n={TOUCH ? 50 : 120} color="#ffe6f6" size={0.5} box={[16, 9, 40]} rise={0.05} />
    <PetalFall n={TOUCH ? 90 : 220} palette={['#f6d6ee', '#e2c8f6', '#ffffff', '#ffd9e6', '#cdb4f0']} size={0.14} box={[12, 9, 24]} speed={0.9} fx="petals" />
  </>);
}
void sst; void mix;
