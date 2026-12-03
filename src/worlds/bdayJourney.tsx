import { useFrame } from '@react-three/fiber';
import { RoundedBox } from '@react-three/drei';
import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { CINE, BDFX } from './anchors';
import { useGame } from '../state/store';
import { rnd, pickOf, radialTex, stoneTex, woodTex } from './hpUtil';
import { PI, cl, sst, mix, SkyDome, StarDome, PetalFall, Sparkles, Butterflies3D, Bursts, Cloud, FireText } from './bdayKit';
import { PartyFall, BirdFlock } from './bdayFx';
import { makePine } from './bdayShapes';
import { RomanticRoad } from './bdayScenic';

/* ================= birthday journey scenery ================= */

/* ---------- the mountain road + terrain (one height function used by everything) ---------- */
const CTRL: [number, number, number][] = [[0, 0, 40], [0, 0, 0], [0, 0.4, -40], [25, 3, -90], [60, 8, -130], [90, 14, -190], [60, 22, -250], [10, 30, -290], [-40, 40, -330], [-85, 52, -390], [-70, 64, -460], [-20, 76, -520], [40, 90, -560], [100, 104, -620], [130, 118, -700], [100, 130, -780], [40, 140, -850]];
const PINE = makePine();
export const ROAD = new THREE.CatmullRomCurve3(CTRL.map(p => new THREE.Vector3(p[0], p[1], p[2])), false, 'catmullrom', 0.5);
export const ROAD_LEN = ROAD.getLength();
const RP = ROAD.getSpacedPoints(480);
const PEAKS: [number, number, number, number][] = [[-170, -200, 150, 60], [185, -330, 190, 70], [-230, -520, 210, 80], [240, -640, 200, 80], [-130, -780, 170, 70], [135, -900, 150, 60], [-60, -330, 70, 40], [70, -470, 80, 45]];
function nearestRoad(x: number, z: number) { let bd = 1e12, by = 0; for (let i = 0; i < RP.length; i++) { const p = RP[i], d = (p.x - x) * (p.x - x) + (p.z - z) * (p.z - z); if (d < bd) { bd = d; by = p.y; } } return { d: Math.sqrt(bd), y: by }; }
const mount = (x: number, z: number) => Math.sin(x * 0.011 + 1.3) * Math.cos(z * 0.009 + 0.4) * 18 + 11 * Math.sin(x * 0.021 + z * 0.017) + 7 * Math.sin(z * 0.027 - x * 0.013 + 2);
export function terrainH(x: number, z: number) {
  const { d, y } = nearestRoad(x, z), A = cl((-z - 40) / 140), far = sst((d - 8) / 48);
  let h = y + mount(x, z) * A * far;
  for (const [px, pz, ph, pr] of PEAKS) h += ph * Math.exp(-((x - px) * (x - px) + (z - pz) * (z - pz)) / (2 * pr * pr)) * far * 0.9;
  return mix(y - 0.15, h, far);
}
export function roadAt(s: number, pos: THREE.Vector3, tan: THREE.Vector3) { const u = cl(s / ROAD_LEN); ROAD.getPointAt(u, pos); ROAD.getTangentAt(u, tan); }

let TERRAIN: THREE.BufferGeometry | null = null, ROADGEO: THREE.BufferGeometry | null = null;   // built once, reused by every mountain scene
export function MountainWorld() {
  const geo = useMemo(() => {
    if (TERRAIN) return TERRAIN;
    const g = new THREE.PlaneGeometry(900, 1160, 112, 145); g.rotateX(-PI / 2); g.translate(0, 0, -480);
    const p = g.attributes.position as THREE.BufferAttribute, col = new Float32Array(p.count * 3), c = new THREE.Color();
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), y = terrainH(x, z); p.setY(i, y);
      if (y > 118) c.set('#f3f6fb'); else if (y > 92) c.set('#8a8f98').lerp(c.clone().set('#f3f6fb'), (y - 92) / 26); else if (y > 62) c.set('#6f7a5a').lerp(c.clone().set('#8a8f98'), (y - 62) / 30); else c.set('#62b04a').lerp(c.clone().set('#7e9a58'), cl((y - 20) / 42));
      c.offsetHSL(0, 0, (Math.sin(x * 0.3) * Math.cos(z * 0.27)) * 0.025);
      col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b; }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.computeVertexNormals(); TERRAIN = g; return g;
  }, []);
  const road = useMemo(() => {
    if (ROADGEO) return ROADGEO;
    const N = 480, pos = new Float32Array((N + 1) * 2 * 3), idx: number[] = [], t = new THREE.Vector3(), p = new THREE.Vector3();
    for (let i = 0; i <= N; i++) { ROAD.getPointAt(i / N, p); ROAD.getTangentAt(i / N, t); const rx = t.z, rz = -t.x, l = Math.hypot(rx, rz) || 1;
      pos.set([p.x - rx / l * 3.4, p.y + 0.06, p.z - rz / l * 3.4, p.x + rx / l * 3.4, p.y + 0.06, p.z + rz / l * 3.4], i * 6);
      if (i < N) { const a = i * 2; idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); } }   // wound so the road faces UP
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); ROADGEO = g; return g;
  }, []);
  const dashes = useRef<THREE.InstancedMesh>(null!), trees = useRef<THREE.InstancedMesh>(null!), trees2 = useRef<THREE.InstancedMesh>(null!);
  const NT = 480;
  useEffect(() => {
    const d = new THREE.Object3D(), p = new THREE.Vector3(), t = new THREE.Vector3(), n = Math.floor(ROAD_LEN / 7);
    for (let i = 0; i < 200; i++) { if (i < n) { ROAD.getPointAt(i / n, p); ROAD.getTangentAt(i / n, t); d.position.set(p.x, p.y + 0.09, p.z); d.rotation.set(0, Math.atan2(t.x, t.z), 0); d.scale.set(0.16, 0.02, 2.2); } else d.scale.setScalar(0.0001); d.updateMatrix(); dashes.current.setMatrixAt(i, d.matrix); }
    dashes.current.instanceMatrix.needsUpdate = true;
    const col = new THREE.Color(); let k = 0, tries = 0;
    while (k < NT && tries++ < 6000) { const x = rnd(-420, 420), z = rnd(-1040, 60), { d: dd } = nearestRoad(x, z); if (dd < 9) continue; const y = terrainH(x, z); if (y > 100) continue; const h = rnd(5, 12);
      d.position.set(x, y + h * 0.45, z); d.rotation.set(0, rnd(0, 6), 0); d.scale.set(h * 0.36, h, h * 0.36); d.updateMatrix(); trees.current.setMatrixAt(k, d.matrix);
      d.position.set(x, y + h * 0.78, z); d.scale.setScalar(0.0001); d.updateMatrix(); trees2.current.setMatrixAt(k, d.matrix);
      col.setHSL(0.33 + rnd(-0.03, 0.03), 0.4, rnd(0.18, 0.28)); trees.current.setColorAt(k, col); trees2.current.setColorAt(k, col); k++; }
    for (; k < NT; k++) { d.scale.setScalar(0.0001); d.position.set(0, -999, 0); d.updateMatrix(); trees.current.setMatrixAt(k, d.matrix); trees2.current.setMatrixAt(k, d.matrix); }
    [trees, trees2].forEach(r => { r.current.instanceMatrix.needsUpdate = true; if (r.current.instanceColor) r.current.instanceColor.needsUpdate = true; });
  }, []);
  return (<>
    <SkyDome top="#3d6fc0" mid="#f2b27c" bot="#ffe2b0" />
    <mesh position={[0, 90, -1180]}><planeGeometry args={[900, 520]} /><meshBasicMaterial map={radialTex('rgba(255,225,160,1)', 'rgba(255,150,70,0)')} transparent depthWrite={false} blending={THREE.AdditiveBlending} fog={false} /></mesh>
    <mesh geometry={geo}><meshStandardMaterial vertexColors roughness={1} /></mesh>
    <mesh geometry={road}><meshStandardMaterial color="#1d1d22" roughness={0.9} side={THREE.DoubleSide} polygonOffset polygonOffsetFactor={-2} polygonOffsetUnits={-2} /></mesh>
    <instancedMesh ref={dashes} args={[undefined, undefined, 200]} frustumCulled={false}><boxGeometry args={[1, 1, 1]} /><meshBasicMaterial color="#f0e6c0" /></instancedMesh>
    <instancedMesh ref={trees} args={[undefined, undefined, NT]} frustumCulled={false}><primitive object={PINE} attach="geometry" /><meshStandardMaterial vertexColors roughness={1} /></instancedMesh>
    <instancedMesh ref={trees2} args={[undefined, undefined, NT]} frustumCulled={false}><primitive object={PINE} attach="geometry" /><meshStandardMaterial vertexColors roughness={1} /></instancedMesh>
    {Array.from({ length: 14 }, (_, i) => <Cloud key={i} p={[rnd(-380, 380), rnd(150, 260), rnd(-1000, -100)]} s={rnd(10, 22)} color="#fff1dc" opacity={0.75} />)}
    <RomanticRoad curve={ROAD} hAt={terrainH} follow={CAR.pos} from={110 / ROAD_LEN} rainbow={[-60, 10, -520, 150]} />
  </>);
}

/* ---------- the car (a cream vintage open-top jeep). local: forward = +z, x = ±0.42 seats, floor at y = 0.45 ---------- */
export const CAR = { pos: new THREE.Vector3(0, 0, -10), yaw: PI, pitch: 0, roll: 0, spin: 0, steer: 0, lights: 0 };

/* ---------- the two driving buttons: HEADLIGHT (toggle) and HORN ---------- */
export const VCTL = { head: true, flash: 0, honks: 0 };
const vl = new Set<() => void>();
export const subscribeVctl = (f: () => void) => { vl.add(f); return () => { vl.delete(f); }; };
export const getHeadOn = () => VCTL.head;
export function toggleHead() { VCTL.head = !VCTL.head; vl.forEach(f => f()); }
export function resetVctl() { VCTL.head = true; VCTL.flash = 0; vl.forEach(f => f()); }
/** the horn also flashes the lamps for a moment (even when they are off), like a real "flash to pass" */
export function honkFlash() { VCTL.flash = 1; VCTL.honks++; }
/** 0..1: how brightly the lamps burn right now */
const headLevel = () => Math.min(1, CAR.lights * (VCTL.head ? 1 : 0) + VCTL.flash);
const _cOn = new THREE.Color('#fff4c8'), _cOff = new THREE.Color('#8a8a84');
function tickLamps(dt: number, mats: THREE.MeshBasicMaterial[], base: number) {
  VCTL.flash = Math.max(0, VCTL.flash - dt * 2.4); const on = headLevel();
  mats.forEach(m => { if (!m) return; m.opacity = base + (1 - base) * on; m.color.copy(_cOff).lerp(_cOn, on); });
  return on;
}
/** soft light beams + a pool of light on the road ahead of the lamps (local space: forward = +z, road at y = 0) */
function Beams({ lamps, len = 11, rad = 2.6, pool = [0, 6.5, 4.2, 10], spot = 260 }: { lamps: [number, number, number][]; len?: number; rad?: number; pool?: [number, number, number, number]; spot?: number }) {
  const geo = useMemo(() => {
    const g = new THREE.ConeGeometry(rad, len, 22, 1, true); g.translate(0, -len / 2, 0); g.rotateX(-PI / 2); g.rotateX(0.06);
    const pos = g.attributes.position as THREE.BufferAttribute, col = new Float32Array(pos.count * 3);
    for (let i = 0; i < pos.count; i++) { const k = 1 - Math.min(1, pos.getZ(i) / len); col[i * 3] = k * k; col[i * 3 + 1] = k * k * 0.95; col[i * 3 + 2] = k * k * 0.78; }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3)); return g;
  }, [len, rad]);
  const mats = useRef<THREE.MeshBasicMaterial[]>([]), pm = useRef<THREE.MeshBasicMaterial>(null!), sp = useRef<THREE.SpotLight>(null!), grp = useRef<THREE.Group>(null!), tex = useMemo(() => radialTex('rgba(255,244,200,1)'), []);
  useEffect(() => { const g = grp.current, s = sp.current; if (g && s) { s.target.position.set(0, 0, 12); g.add(s.target); return () => { g.remove(s.target); }; } }, []);
  useFrame(() => { const on = headLevel(); mats.current.forEach(m => { if (m) m.opacity = 0.32 * on; }); if (pm.current) pm.current.opacity = 0.55 * on; if (sp.current) sp.current.intensity = spot * on; if (grp.current) grp.current.visible = on > 0.01; });
  return (<group ref={grp}>
    {lamps.map((l, i) => <mesh key={i} position={l} geometry={geo}><meshBasicMaterial ref={m => { if (m) mats.current[i] = m; }} vertexColors transparent opacity={0} depthWrite={false} blending={THREE.AdditiveBlending} side={THREE.DoubleSide} fog={false} /></mesh>)}
    <mesh position={[pool[0], 0.05, pool[1]]} rotation={[-PI / 2, 0, 0]}><planeGeometry args={[pool[2], pool[3]]} /><meshBasicMaterial ref={pm} map={tex} transparent opacity={0} depthWrite={false} blending={THREE.AdditiveBlending} fog={false} /></mesh>
    <spotLight ref={sp} position={[0, 1.05, lamps[0]?.[2] ?? 1]} angle={0.55} penumbra={0.85} intensity={0} distance={48} decay={1.4} color="#fff0c8" />
  </group>);
}
const _v = new THREE.Vector3(), _e = new THREE.Euler();
/** world position of a seat (0 = him (driver, left), 1 = her) */
/** which machine carries them: the cream jeep, or the sports bike (both are driven by the same CAR pose) */
export const VEH = { bike: false };
export function seatPos(i: 0 | 1, out: THREE.Vector3) {
  _e.set(CAR.pitch, CAR.yaw, CAR.roll, 'YXZ');
  if (VEH.bike) out.set(0, i === 0 ? 0.22 : 0.3, i === 0 ? -0.1 : -0.62);   // him in front, her right behind him
  else out.set(i === 0 ? 0.42 : -0.42, 0.47, 0.18);
  return out.applyEuler(_e).add(CAR.pos);
}
export function carPoint(x: number, y: number, z: number, out: THREE.Vector3) { _e.set(CAR.pitch, CAR.yaw, CAR.roll, 'YXZ'); return out.set(x, y, z).applyEuler(_e).add(CAR.pos); }
/* ---------- the car: a pearl-cream classic convertible (curved fenders, chrome grille & bumpers, wire wheels, leather seats).
 *  local: forward = +z, up = +y, origin on the ground. Kept exactly: wheel centres (±0.98, 0.45, ±1.25), seats at x ±0.42 (cushion top ≈ 1.17, z 0.18),
 *  steering wheel at (0.42, 1.43, 0.72) tilted −0.95 rad — the characters sit and reach for those points. ---------- */
const CHROME = { color: '#e9edf3', metalness: 0.6, roughness: 0.18, emissive: '#2d3138', emissiveIntensity: 0.55 } as const;
const GOLDT = { color: '#d9b26a', metalness: 0.6, roughness: 0.25, emissive: '#5a4020', emissiveIntensity: 0.45 } as const;
const PAINT = { color: '#f1e8d4', roughness: 0.3, metalness: 0.12, clearcoat: 1, clearcoatRoughness: 0.1 } as const;
const LEATHER = { color: '#7a2c34', roughness: 0.5, metalness: 0.05 } as const;
function extr(sh: THREE.Shape, depth: number, bevel = 0.03, steps = 1) { const g = new THREE.ExtrudeGeometry(sh, { depth, bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 3, curveSegments: 16, steps }); g.translate(0, 0, -depth / 2); return g; }
function rrect(sh: THREE.Path, cx: number, cy: number, w: number, h: number, r: number) { const x0 = cx - w / 2, x1 = cx + w / 2, y0 = cy - h / 2, y1 = cy + h / 2; sh.moveTo(x0 + r, y0); sh.lineTo(x1 - r, y0); sh.quadraticCurveTo(x1, y0, x1, y0 + r); sh.lineTo(x1, y1 - r); sh.quadraticCurveTo(x1, y1, x1 - r, y1); sh.lineTo(x0 + r, y1); sh.quadraticCurveTo(x0, y1, x0, y1 - r); sh.lineTo(x0, y0 + r); sh.quadraticCurveTo(x0, y0, x0 + r, y0); }
let CARG: ReturnType<typeof buildCarGeos> | null = null;
function buildCarGeos() {
  const ca = Math.cos(Math.asin(0.1 / 0.52)), aS = Math.asin(0.1 / 0.52), cf = Math.cos(Math.asin(0.09 / 0.55)), aF = Math.asin(0.09 / 0.55);
  // the body side (thin panel with the wheel arches cut out and a low cut-away where they sit)
  const sl = new THREE.Shape(); sl.moveTo(-2.02, 0.55); sl.quadraticCurveTo(-2.1, 0.78, -2.06, 0.97); sl.quadraticCurveTo(-1.5, 1.04, -0.7, 1.0); sl.quadraticCurveTo(-0.3, 0.9, 0.1, 0.9); sl.quadraticCurveTo(0.6, 0.9, 0.9, 1.04); sl.quadraticCurveTo(1.6, 1.07, 2.14, 0.99); sl.quadraticCurveTo(2.33, 0.92, 2.3, 0.7); sl.lineTo(2.28, 0.55);
  sl.lineTo(1.25 + 0.52 * ca, 0.55); sl.absarc(1.25, 0.45, 0.52, aS, PI - aS, false); sl.lineTo(-1.25 + 0.52 * ca, 0.55); sl.absarc(-1.25, 0.45, 0.52, aS, PI - aS, false); sl.lineTo(-2.02, 0.55);
  const slab = extr(sl, 0.08, 0.02); slab.rotateY(-PI / 2);
  // front fender: flows from the door, crowns over the wheel and runs out to the nose
  const ff = new THREE.Shape(); ff.moveTo(0.6, 0.54); ff.quadraticCurveTo(0.62, 1.0, 1.0, 1.03); ff.quadraticCurveTo(1.7, 1.1, 2.14, 0.97); ff.quadraticCurveTo(2.36, 0.88, 2.32, 0.66); ff.lineTo(2.3, 0.54);
  ff.lineTo(1.25 + 0.55 * cf, 0.54); ff.absarc(1.25, 0.45, 0.55, aF, PI - aF, false); ff.lineTo(0.6, 0.54);
  const fenderF = extr(ff, 0.3, 0.035); fenderF.rotateY(-PI / 2);
  // rear fender: a long teardrop
  const fr = new THREE.Shape(); fr.moveTo(-0.6, 0.54); fr.quadraticCurveTo(-0.62, 1.0, -0.95, 1.04); fr.quadraticCurveTo(-1.6, 1.12, -2.0, 1.02); fr.quadraticCurveTo(-2.19, 0.96, -2.15, 0.7); fr.lineTo(-2.13, 0.54);
  fr.lineTo(-1.25 - 0.55 * cf, 0.54); fr.absarc(-1.25, 0.45, 0.55, PI - aF, aF, true); fr.lineTo(-0.6, 0.54);
  const fenderR = extr(fr, 0.3, 0.035); fenderR.rotateY(-PI / 2);
  // crowned hood and boot lid (cross-section arch, extruded along the car and tapered at the ends)
  const crown = (w: number, y0: number, ye: number, yc: number, len: number, endFront: boolean) => {
    const c = new THREE.Shape(); c.moveTo(-w / 2, y0); c.lineTo(-w / 2, ye); c.quadraticCurveTo(0, yc, w / 2, ye); c.lineTo(w / 2, y0); c.closePath();
    const g = extr(c, len, 0.03, 8), pos = g.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) { const tz = (pos.getZ(i) + len / 2) / len, t = Math.max(0, Math.min(1, endFront ? (tz - 0.5) / 0.5 : (0.5 - tz) / 0.5)), k = t * t; pos.setY(i, pos.getY(i) - (endFront ? 0.11 : 0.09) * k); pos.setX(i, pos.getX(i) * (1 - (endFront ? 0.1 : 0.12) * k)); }
    g.computeVertexNormals(); return g;
  };
  const hood = crown(1.62, 0.8, 1.0, 1.22, 1.45, true), trunk = crown(1.62, 0.8, 0.97, 1.13, 1.42, false);
  // the tyre: rounded shoulders, then turned so its axle runs along x
  const tire = new THREE.LatheGeometry([[0.27, -0.15], [0.4, -0.15], [0.44, -0.12], [0.455, -0.06], [0.455, 0.06], [0.44, 0.12], [0.4, 0.15], [0.27, 0.15]].map(([r, y]) => new THREE.Vector2(r, y)), 32); tire.rotateZ(PI / 2);
  // bow-shaped chrome bumpers
  const bF = new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[-0.98, 0.56, 2.2], [-0.55, 0.52, 2.38], [0, 0.52, 2.43], [0.55, 0.52, 2.38], [0.98, 0.56, 2.2]].map(([x, y, z]) => new THREE.Vector3(x, y, z))), 28, 0.055, 10, false);
  const bR = new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[-0.98, 0.58, -2.1], [-0.55, 0.54, -2.26], [0, 0.54, -2.3], [0.55, 0.54, -2.26], [0.98, 0.58, -2.1]].map(([x, y, z]) => new THREE.Vector3(x, y, z))), 28, 0.055, 10, false);
  // the grille frame
  const gr = new THREE.Shape(); rrect(gr, 0, 0, 0.9, 0.46, 0.12); const hole = new THREE.Path(); rrect(hole, 0, 0, 0.8, 0.36, 0.09); gr.holes.push(hole); const grille = extr(gr, 0.04, 0.012);
  const cushion = new THREE.CapsuleGeometry(0.13, 0.46, 6, 14); cushion.rotateZ(PI / 2);
  return { slab, fenderF, fenderR, hood, trunk, tire, bF, bR, grille, cushion };
}
function plateTex() { const cv = document.createElement('canvas'); cv.width = 256; cv.height = 128; const x = cv.getContext('2d')!; x.fillStyle = '#f7f1df'; x.fillRect(0, 0, 256, 128); x.strokeStyle = '#7a2c34'; x.lineWidth = 6; x.strokeRect(6, 6, 244, 116); x.fillStyle = '#7a2c34'; x.font = 'italic 700 58px Georgia, serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('FOREVER', 128, 66); const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; return t; }
const TOUCH = typeof matchMedia !== 'undefined' && matchMedia('(pointer: coarse)').matches;
/** Paint: the clear-coat (meshPhysicalMaterial) is by far the most expensive material on a phone; there the same colour is drawn with the plain standard material. */
const PAINT_S = { color: PAINT.color, roughness: 0.28, metalness: 0.16 } as const;
const PaintMat = () => (TOUCH ? <meshStandardMaterial {...PAINT_S} /> : <meshPhysicalMaterial {...PAINT} />);
/** Wheels: spokes spinning at the real speed look like they turn BACKWARDS or flicker on a screen (the wagon-wheel effect, worse at 30 fps).
 *  The shown turning speed is capped so that between two drawn frames a wheel never turns more than half the distance between two spokes. */
const WHEEL_MAX = 6.5;   // rad/s shown
const wheelStep = (st: { a: number; l: number }, dt: number) => { const d = CAR.spin - st.l; st.l = CAR.spin; st.a += Math.sign(d) * Math.min(Math.abs(d), WHEEL_MAX * Math.min(dt, 0.05)); return st.a; };
export function Car() {
  const g = useRef<THREE.Group>(null!), wl = useRef<THREE.Group[]>([]), fr = useRef<THREE.Group[]>([]), hl = useRef<THREE.MeshBasicMaterial[]>([]), ws = useRef({ a: 0, l: CAR.spin });
  const G = useMemo(() => CARG ?? (CARG = buildCarGeos()), []), plate = useMemo(() => plateTex(), []);
  useFrame((_, dt) => {
    if (!g.current) return; g.current.position.copy(CAR.pos); g.current.rotation.set(CAR.pitch, CAR.yaw, CAR.roll, 'YXZ');
    { const a = wheelStep(ws.current, dt); wl.current.forEach(w => { if (w) w.rotation.x = a; }); } fr.current.forEach(w => { if (w) w.rotation.y = CAR.steer; });
    tickLamps(Math.min(dt, 0.05), hl.current, 0.25);
  });
  const trim = { color: '#7a5a3a', roughness: 0.45, metalness: 0.1 } as const;
  return (
    <group ref={g}>
      {/* chassis, floor and carpet */}
      <mesh position={[0, 0.45, 0]}><boxGeometry args={[1.7, 0.14, 4.1]} /><meshStandardMaterial color="#1d1d21" roughness={0.8} /></mesh>
      <mesh position={[0, 0.535, 0.05]}><boxGeometry args={[1.5, 0.03, 2.2]} /><meshStandardMaterial color="#4a3030" roughness={0.95} /></mesh>
      <mesh position={[0, 0.36, 0]}><boxGeometry args={[1.5, 0.14, 4.0]} /><meshStandardMaterial color="#121214" roughness={0.9} /></mesh>
      {/* body: side panels, fenders, hood, boot lid */}
      {[-1, 1].map(sx => <group key={`b${sx}`}>
        <mesh position={[sx * 0.84, 0, 0]} geometry={G.slab}><PaintMat /></mesh>
        <mesh position={[sx * 0.95, 0, 0]} geometry={G.fenderF}><PaintMat /></mesh>
        <mesh position={[sx * 0.95, 0, 0]} geometry={G.fenderR}><PaintMat /></mesh>
        <mesh position={[sx * 0.915, 0.83, -0.02]} rotation={[0, 0, 0]}><boxGeometry args={[0.02, 0.014, 1.5]} /><meshStandardMaterial {...GOLDT} /></mesh>
        <mesh position={[sx * 0.9, 0.57, 0]}><boxGeometry args={[0.12, 0.03, 1.14]} /><meshStandardMaterial {...CHROME} /></mesh>
        <mesh position={[sx * 0.9, 0.95, -0.1]}><boxGeometry args={[0.025, 0.035, 0.2]} /><meshStandardMaterial {...CHROME} /></mesh>
        <mesh position={[sx * 0.89, 0.78, 0.66]}><boxGeometry args={[0.012, 0.42, 0.012]} /><meshStandardMaterial color="#2a2a2a" /></mesh>
        <mesh position={[sx * 0.89, 0.78, -0.64]}><boxGeometry args={[0.012, 0.42, 0.012]} /><meshStandardMaterial color="#2a2a2a" /></mesh>
        <mesh position={[sx * 0.79, 0.93, 0.1]}><boxGeometry args={[0.1, 0.04, 1.1]} /><meshStandardMaterial {...LEATHER} /></mesh>
      </group>)}
      <mesh position={[0, 0, 1.675]} geometry={G.hood}><PaintMat /></mesh>
      <mesh position={[0, 0, -1.41]} geometry={G.trunk}><PaintMat /></mesh>
      <mesh position={[0, 1.12, 2.05]}><boxGeometry args={[0.03, 0.012, 0.9]} /><meshStandardMaterial {...CHROME} /></mesh>
      <mesh position={[0, 1.13, 2.38]} rotation={[1.2, 0, 0]}><coneGeometry args={[0.04, 0.12, 6]} /><meshStandardMaterial {...CHROME} /></mesh>
      {/* nose: dark radiator opening, chrome grille, bumpers */}
      <mesh position={[0, 0.78, 2.3]}><boxGeometry args={[1.56, 0.42, 0.05]} /><meshStandardMaterial color="#0e0e10" roughness={0.7} /></mesh>
      <mesh position={[0, 0.78, 2.36]} geometry={G.grille}><meshStandardMaterial {...CHROME} /></mesh>
      {Array.from({ length: 9 }, (_, i) => <mesh key={i} position={[(i - 4) * 0.082, 0.78, 2.345]}><boxGeometry args={[0.014, 0.35, 0.02]} /><meshStandardMaterial {...CHROME} /></mesh>)}
      <mesh geometry={G.bF}><meshStandardMaterial {...CHROME} /></mesh><mesh geometry={G.bR}><meshStandardMaterial {...CHROME} /></mesh>
      {[-0.4, 0.4].map(x => <mesh key={`o${x}`} position={[x, 0.53, 2.43]} rotation={[PI / 2, 0, 0]}><capsuleGeometry args={[0.045, 0.09, 4, 8]} /><meshStandardMaterial {...CHROME} /></mesh>)}
      {[-0.4, 0.4].map(x => <mesh key={`r${x}`} position={[x, 0.55, -2.31]} rotation={[PI / 2, 0, 0]}><capsuleGeometry args={[0.04, 0.08, 4, 8]} /><meshStandardMaterial {...CHROME} /></mesh>)}
      <mesh position={[0, 0.7, -2.24]} rotation={[0, PI, 0]}><planeGeometry args={[0.46, 0.23]} /><meshStandardMaterial map={plate} roughness={0.6} /></mesh>
      <mesh position={[-0.55, 0.4, -2.18]} rotation={[PI / 2, 0, 0]}><cylinderGeometry args={[0.045, 0.05, 0.34, 12]} /><meshStandardMaterial {...CHROME} /></mesh>
      {/* headlamps on chrome pods, tail lamps */}
      {[-1, 1].map(s => <group key={`h${s}`} position={[s * 0.66, 1.03, 2.04]}>
        <mesh position={[0, -0.1, 0]}><cylinderGeometry args={[0.07, 0.1, 0.16, 12]} /><meshStandardMaterial {...CHROME} /></mesh>
        <mesh rotation={[PI / 2, 0, 0]} position={[0, 0.02, 0.05]}><cylinderGeometry args={[0.2, 0.17, 0.18, 22]} /><meshStandardMaterial {...CHROME} /></mesh>
        <mesh position={[0, 0.02, 0.14]}><sphereGeometry args={[0.165, 18, 14]} /><meshBasicMaterial ref={m => { if (m) hl.current[s > 0 ? 1 : 0] = m; }} color="#fff4c8" transparent opacity={0.9} /></mesh>
        <mesh position={[0, 0.02, 0.145]} rotation={[0, 0, 0]}><torusGeometry args={[0.172, 0.014, 8, 26]} /><meshStandardMaterial {...CHROME} /></mesh>
      </group>)}
      <Beams lamps={[[-0.66, 1.05, 2.4], [0.66, 1.05, 2.4]]} len={12} rad={2.2} pool={[0, 7.5, 5, 11]} spot={300} />
      {[-1, 1].map(s => <group key={`t${s}`} position={[s * 0.8, 0.93, -2.15]}><mesh scale={[0.08, 0.11, 0.07]}><sphereGeometry args={[1, 12, 10]} /><meshStandardMaterial color="#d8142a" emissive="#ff2a3a" emissiveIntensity={0.75} roughness={0.3} /></mesh><mesh position={[0, 0, 0.05]} scale={[0.1, 0.13, 0.03]}><sphereGeometry args={[1, 10, 8]} /><meshStandardMaterial {...CHROME} /></mesh></group>)}
      {/* seats: two leather buckets and a rear bench, rolled and cushioned */}
      {[-0.42, 0.42].map(x => <group key={x}>
        <mesh position={[x, 1.06, 0.18]} geometry={G.cushion} scale={[1, 1, 2.8]}><meshStandardMaterial {...LEATHER} /></mesh>
        <mesh position={[x, 1.5, -0.24]} rotation={[-0.14, 0, 0]} geometry={G.cushion} scale={[1, 3.1, 1.05]}><meshStandardMaterial {...LEATHER} /></mesh>
        <mesh position={[x, 1.98, -0.32]} rotation={[-0.14, 0, 0]} geometry={G.cushion} scale={[0.8, 0.9, 0.9]}><meshStandardMaterial {...LEATHER} /></mesh>
      </group>)}
      <mesh position={[0, 1.06, -1.12]} geometry={G.cushion} scale={[2.05, 1, 3.0]}><meshStandardMaterial {...LEATHER} /></mesh>
      <mesh position={[0, 1.46, -1.5]} rotation={[-0.1, 0, 0]} geometry={G.cushion} scale={[2.05, 2.7, 1.0]}><meshStandardMaterial {...LEATHER} /></mesh>
      {/* dashboard: padded top, walnut panel, dials, radio; steering wheel + column; gear lever */}
      <mesh position={[0, 1.1, 1.0]}><boxGeometry args={[1.7, 0.5, 0.3]} /><meshStandardMaterial color="#2a2420" roughness={0.55} /></mesh>
      <mesh position={[0, 1.2, 0.845]}><boxGeometry args={[1.5, 0.2, 0.02]} /><meshStandardMaterial {...trim} /></mesh>
      {[0.42, 0.2].map((x, i) => <group key={x} position={[x, 1.2, 0.83]}><mesh rotation={[PI / 2, 0, 0]}><cylinderGeometry args={[i ? 0.06 : 0.085, i ? 0.06 : 0.085, 0.03, 20]} /><meshStandardMaterial {...CHROME} /></mesh><mesh position={[0, 0, -0.018]} rotation={[0, PI, 0]}><circleGeometry args={[i ? 0.05 : 0.074, 20]} /><meshBasicMaterial color="#f4ead2" /></mesh></group>)}
      <mesh position={[-0.2, 1.2, 0.83]}><boxGeometry args={[0.5, 0.11, 0.03]} /><meshStandardMaterial {...CHROME} /></mesh>
      <mesh position={[0.42, 1.43, 0.72]} rotation={[-0.95, 0, 0]}><torusGeometry args={[0.2, 0.025, 10, 28]} /><meshStandardMaterial color="#3b2a1c" roughness={0.45} /></mesh>
      <mesh position={[0.42, 1.43, 0.72]} rotation={[-0.95, 0, 0]}><torusGeometry args={[0.13, 0.008, 6, 24]} /><meshStandardMaterial {...CHROME} /></mesh>
      {[0, 2.09, 4.19].map((a, i) => <mesh key={i} position={[0.42, 1.43, 0.72]} rotation={[-0.95, 0, a]}><boxGeometry args={[0.012, 0.38, 0.012]} /><meshStandardMaterial {...CHROME} /></mesh>)}
      <mesh position={[0.42, 1.43, 0.72]} rotation={[-0.95, 0, 0]}><cylinderGeometry args={[0.035, 0.035, 0.03, 14]} /><meshStandardMaterial {...GOLDT} /></mesh>
      <mesh position={[0.42, 1.27, 0.84]} rotation={[-0.95, 0, 0]}><cylinderGeometry args={[0.018, 0.018, 0.3, 8]} /><meshStandardMaterial color="#222" /></mesh>
      <mesh position={[0, 0.85, 0.48]}><cylinderGeometry args={[0.012, 0.012, 0.3, 8]} /><meshStandardMaterial {...CHROME} /></mesh><mesh position={[0, 1.02, 0.48]}><sphereGeometry args={[0.035, 10, 8]} /><meshStandardMaterial {...CHROME} /></mesh>
      {/* windscreen: chrome frame, glass, mirror; side mirrors */}
      <mesh position={[0, 1.62, 1.1]} rotation={[-0.35, 0, 0]}><planeGeometry args={[1.76, 0.72]} /><meshStandardMaterial color="#9fd0ff" transparent opacity={0.16} side={THREE.DoubleSide} depthWrite={false} /></mesh>
      {[-0.9, 0.9].map(x => <mesh key={`p${x}`} position={[x, 1.62, 1.1]} rotation={[-0.35, 0, 0]}><cylinderGeometry args={[0.024, 0.03, 0.8, 10]} /><meshStandardMaterial {...CHROME} /></mesh>)}
      <mesh position={[0, 1.99, 1.0]} rotation={[0, 0, PI / 2]}><cylinderGeometry args={[0.025, 0.025, 1.86, 10]} /><meshStandardMaterial {...CHROME} /></mesh>
      <mesh position={[0, 1.27, 1.15]} rotation={[-0.35, 0, 0]}><boxGeometry args={[1.86, 0.04, 0.05]} /><meshStandardMaterial {...CHROME} /></mesh>
      <mesh position={[0, 1.86, 0.98]}><boxGeometry args={[0.2, 0.07, 0.03]} /><meshStandardMaterial color="#1a1a1a" /></mesh>
      {[-1, 1].map(s => <group key={`m${s}`} position={[s * 0.98, 1.2, 0.95]}><mesh position={[-s * 0.04, 0, 0]} rotation={[0, 0, PI / 2]}><cylinderGeometry args={[0.008, 0.008, 0.1, 6]} /><meshStandardMaterial {...CHROME} /></mesh><mesh position={[s * 0.02, 0.01, 0]} scale={[0.35, 1, 0.8]}><sphereGeometry args={[0.07, 12, 10]} /><meshStandardMaterial {...CHROME} /></mesh></group>)}
      {/* wheels: whitewall tyres on chrome wire wheels */}
      {[[-1, 1.25], [1, 1.25], [-1, -1.25], [1, -1.25]].map(([sx, z], i) => <group key={i} ref={r => { if (r && z > 0) fr.current[i] = r; }} position={[sx * 0.98, 0.45, z]}>
        <group ref={r => { if (r) wl.current[i] = r; }}>
          <mesh geometry={G.tire}><meshStandardMaterial color="#141416" roughness={0.9} /></mesh>
          {[-1, 1].map(f => <group key={f} position={[f * 0.152, 0, 0]} rotation={[0, f * PI / 2, 0]}>
            <mesh><ringGeometry args={[0.3, 0.385, 36]} /><meshStandardMaterial color="#f4f1e8" roughness={0.6} side={THREE.DoubleSide} /></mesh>
            <mesh position={[0, 0, -0.012]}><circleGeometry args={[0.3, 30]} /><meshStandardMaterial color="#cfd3da" metalness={0.5} roughness={0.35} emissive="#2d3138" emissiveIntensity={0.4} /></mesh>
            {Array.from({ length: 6 }, (_, k) => <mesh key={k} position={[0, 0, 0.004]} rotation={[0, 0, (k * PI) / 6]}><boxGeometry args={[0.6, 0.009, 0.006]} /><meshStandardMaterial {...CHROME} /></mesh>)}
            <mesh position={[0, 0, 0.012]} scale={[1, 1, 0.55]}><sphereGeometry args={[0.1, 16, 10]} /><meshStandardMaterial {...CHROME} /></mesh>
          </group>)}
        </group></group>)}
    </group>
  );
}

/* ---------- the sports bike: a crimson-and-pearl super-sport (full fairing, gold forks, dark engine). local: forward = +z, up = +y, origin on the ground ----------
 * The riders are posed against fixed points of this bike (seat tops y 0.74 / 0.845, grips (±0.3, 0.988, 0.432), pegs), so those stay where they are.
 * The maker's name sits where real bikes carry it: along the lower fairing sides, plus a small badge on the tank. Nothing on the tail or nose. */
export const BIKE_SCALE = 1.25, BIKE_WHEEL = 0.345 * BIKE_SCALE;
/** the maker's name and model line (a made-up make — type any name you like) */
export const BIKE_BRAND = 'VELOCE', BIKE_MODEL = 'SUPERSPORT 1000', BIKE_NUM = '14';
const mkTex = (w: number, h: number, draw: (x: CanvasRenderingContext2D) => void) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d')!; draw(x); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; };
export function Bike() {
  const g = useRef<THREE.Group>(null!), wl = useRef<THREE.Group[]>([]), fr = useRef<THREE.Group[]>([]), hl = useRef<THREE.MeshBasicMaterial[]>([]), ws = useRef({ a: 0, l: CAR.spin });
  const tex = useMemo(() => ({
    // lower fairing (white): the name, a thin model line under it and a crimson swoosh — reads front → back along the bike
    fair: mkTex(1024, 256, x => {
      x.clearRect(0, 0, 1024, 256);
      x.fillStyle = '#c8102e'; x.beginPath(); x.moveTo(40, 196); x.lineTo(985, 176); x.lineTo(985, 196); x.lineTo(60, 222); x.closePath(); x.fill();
      x.textBaseline = 'alphabetic'; x.textAlign = 'left'; x.font = 'italic 900 150px "Arial Black", Impact, sans-serif'; x.fillStyle = '#c8102e'; x.fillText(BIKE_BRAND, 40, 140);
      x.font = '600 38px Arial, sans-serif'; x.fillStyle = '#23232a'; x.fillText(BIKE_MODEL.split('').join('\u200a'), 46, 176);
    }),
    // tank badge (on crimson): a little winged emblem and the name in white
    tank: mkTex(512, 128, x => {
      x.clearRect(0, 0, 512, 128);
      x.fillStyle = '#f2ede4'; for (const sg of [-1, 1]) for (let k = 0; k < 3; k++) { x.beginPath(); x.moveTo(70 + sg * 5, 54 + k * 9); x.lineTo(70 + sg * (50 - k * 10), 40 + k * 9); x.lineTo(70 + sg * (44 - k * 10), 58 + k * 9); x.closePath(); x.fill(); }
      x.beginPath(); x.arc(70, 66, 8, 0, 7); x.fill();
      x.textBaseline = 'middle'; x.textAlign = 'left'; x.font = 'italic 900 62px "Arial Black", Impact, sans-serif'; x.fillText(BIKE_BRAND, 150, 66);
    }),
  }), []);
  useFrame((_, dt) => {
    if (!g.current) return; g.current.position.copy(CAR.pos); g.current.rotation.set(CAR.pitch, CAR.yaw, CAR.roll, 'YXZ');
    { const a = wheelStep(ws.current, dt); wl.current.forEach(w => { if (w) w.rotation.x = a; }); } fr.current.forEach(w => { if (w) w.rotation.y = CAR.steer; });
    tickLamps(Math.min(dt, 0.05), hl.current, 0.35);
  });
  const red = { color: '#c8102e', roughness: 0.22, metalness: 0.45 }, pearl = { color: '#f2ede4', roughness: 0.3, metalness: 0.25 }, dark = { color: '#14141a', roughness: 0.5, metalness: 0.45 }, engine = { color: '#2b2c33', roughness: 0.45, metalness: 0.7 };
  const gold = { color: '#d9a93a', roughness: 0.25, metalness: 0.85 }, chrome = { color: '#c9cdd5', roughness: 0.25, metalness: 0.9 }, rubber = { color: '#0c0c0f', roughness: 0.95, metalness: 0.0 }, seat = { color: '#1a1a1f', roughness: 0.85 };
  /** a flat sticker on the side of a panel, facing outwards (x = the panel's half-width + a hair) */
  const dec = (t: THREE.Texture, side: 1 | -1, x: number, y: number, z: number, w: number, h: number) =>
    <mesh key={`${side}${x}${y}${z}`} position={[side * x, y, z]} rotation={[0, side * PI / 2, 0]}><planeGeometry args={[w, h]} /><meshBasicMaterial map={t} transparent depthWrite={false} polygonOffset polygonOffsetFactor={-4} polygonOffsetUnits={-4} toneMapped={false} /></mesh>;
  const wheel = (z: number, front: boolean, idx: number) => (
    <group key={idx} ref={r => { if (r && front) fr.current[idx] = r; }} position={[0, 0.345, z]}>
      <group ref={r => { if (r) wl.current[idx] = r; }}>
        <mesh rotation={[0, PI / 2, 0]}><torusGeometry args={[0.26, 0.085, 14, 36]} /><meshStandardMaterial {...rubber} /></mesh>
        <mesh rotation={[0, PI / 2, 0]}><torusGeometry args={[0.2, 0.02, 8, 36]} /><meshStandardMaterial {...chrome} /></mesh>
        {[0, 1, 2, 3, 4, 5].map(k => <mesh key={k} rotation={[k * PI / 3, 0, 0]}><boxGeometry args={[0.05, 0.4, 0.022]} /><meshStandardMaterial {...dark} /></mesh>)}
        <mesh rotation={[0, 0, PI / 2]}><cylinderGeometry args={[0.045, 0.045, 0.19, 14]} /><meshStandardMaterial {...chrome} /></mesh>
        {(front ? [-1, 1] : [1]).map(sx => <mesh key={sx} rotation={[0, 0, PI / 2]} position={[sx * 0.055, 0, 0]}><cylinderGeometry args={[0.165, 0.165, 0.008, 30]} /><meshStandardMaterial color="#b9bdc6" metalness={0.9} roughness={0.35} /></mesh>)}
      </group>
    </group>);
  const RB = (pos: [number, number, number], size: [number, number, number], mat: object, rx = 0, r = 0.04) => <RoundedBox position={pos} rotation={[rx, 0, 0]} args={size} radius={r} smoothness={4}><meshStandardMaterial {...mat} /></RoundedBox>;
  return (
    <group ref={g}><group scale={BIKE_SCALE}>
      {wheel(0.74, true, 0)}{wheel(-0.74, false, 1)}
      {/* front end: gold upside-down forks (rake ~22°), black upper tubes, triple clamp, fender, brake calipers */}
      {[-0.1, 0.1].map(x => <group key={`fk${x}`}>
        <mesh position={[x, 0.53, 0.675]} rotation={[-0.39, 0, 0]}><cylinderGeometry args={[0.03, 0.034, 0.4, 12]} /><meshStandardMaterial {...gold} /></mesh>
        <mesh position={[x, 0.82, 0.545]} rotation={[-0.39, 0, 0]}><cylinderGeometry args={[0.04, 0.04, 0.34, 12]} /><meshStandardMaterial {...dark} /></mesh>
      </group>)}
      <mesh position={[0, 0.97, 0.49]}><boxGeometry args={[0.3, 0.045, 0.07]} /><meshStandardMaterial {...dark} /></mesh>
      {RB([0, 0.745, 0.77], [0.15, 0.035, 0.42], red, 0.2, 0.016)}
      {[-1, 1].map(sx => <mesh key={`cal${sx}`} position={[sx * 0.1, 0.43, 0.66]}><boxGeometry args={[0.05, 0.1, 0.1]} /><meshStandardMaterial {...red} /></mesh>)}
      {/* engine block, frame cover under the tank, rear sub-frame, swing-arms, shock, exhaust */}
      {RB([0, 0.5, 0.08], [0.3, 0.38, 0.6], engine, 0, 0.06)}
      {RB([0, 0.76, 0.3], [0.26, 0.2, 0.54], { color: '#23242a', roughness: 0.5, metalness: 0.5 }, -0.14, 0.05)}
      {RB([0, 0.64, -0.4], [0.14, 0.07, 0.5], dark, 0, 0.02)}
      {[-0.1, 0.1].map(x => <mesh key={`sw${x}`} position={[x, 0.365, -0.46]} rotation={[0.02, 0, 0]}><boxGeometry args={[0.06, 0.09, 0.62]} /><meshStandardMaterial {...chrome} /></mesh>)}
      <mesh position={[0, 0.5, -0.36]} rotation={[0.55, 0, 0]}><cylinderGeometry args={[0.03, 0.03, 0.32, 10]} /><meshStandardMaterial {...red} /></mesh>
      <mesh position={[0.145, 0.3, -0.46]} rotation={[PI / 2 - 0.07, 0, 0]}><cylinderGeometry args={[0.05, 0.05, 0.74, 18]} /><meshStandardMaterial {...chrome} /></mesh>
      <mesh position={[0.145, 0.31, -0.84]} rotation={[PI / 2, 0, 0]}><cylinderGeometry args={[0.052, 0.052, 0.025, 18]} /><meshStandardMaterial color="#1b1b20" metalness={0.5} roughness={0.5} /></mesh>
      {/* fairing: pearl lower half (the name along its sides), crimson upper half, smoked screen, twin lamps */}
      {RB([0, 0.5, 0.27], [0.34, 0.3, 0.7], pearl, 0, 0.1)}
      {dec(tex.fair, 1, 0.172, 0.5, 0.25, 0.56, 0.14)}{dec(tex.fair, -1, 0.172, 0.5, 0.25, 0.56, 0.14)}
      {RB([0, 0.91, 0.57], [0.3, 0.26, 0.52], red, 0.245, 0.09)}
      <mesh position={[0, 1.12, 0.51]} rotation={[-0.95, 0, 0]}><planeGeometry args={[0.26, 0.28]} /><meshStandardMaterial color="#7fa8c8" transparent opacity={0.32} side={THREE.DoubleSide} depthWrite={false} /></mesh>
      {[-1, 1].map(sx => <mesh key={`hl${sx}`} position={[sx * 0.09, 0.85, 0.81]} rotation={[0.245, 0, sx * 0.25]}><boxGeometry args={[0.12, 0.045, 0.05]} /><meshBasicMaterial ref={m => { if (m) hl.current[sx > 0 ? 1 : 0] = m; }} color="#fff6d0" transparent opacity={0.9} /></mesh>)}
      <Beams lamps={[[0, 0.86, 0.95]]} len={10} rad={1.5} pool={[0, 6, 3, 9]} spot={220} />
      {RB([0, 0.79, 0.85], [0.1, 0.05, 0.05], dark, 0.245, 0.015)}
      {/* tank (the little badge on its sides), seats, tail */}
      <group position={[0, 0.95, 0.2]} rotation={[-0.12, 0, 0]}>
        {RB([0, 0, 0], [0.3, 0.2, 0.46], red, 0, 0.08)}
        {dec(tex.tank, 1, 0.152, 0, 0.02, 0.3, 0.075)}{dec(tex.tank, -1, 0.152, 0, 0.02, 0.3, 0.075)}
      </group>
      {RB([0, 0.705, -0.08], [0.3, 0.08, 0.5], seat, 0, 0.035)}
      {RB([0, 0.805, -0.62], [0.26, 0.08, 0.42], seat, 0, 0.035)}
      {RB([0, 0.83, -0.98], [0.24, 0.13, 0.5], red, 0.17, 0.05)}
      <mesh position={[0, 0.87, -1.24]}><boxGeometry args={[0.2, 0.03, 0.03]} /><meshBasicMaterial color="#ff2a2a" /></mesh>
      <mesh position={[0, 0.76, -1.235]} rotation={[0.35, PI, 0]}><planeGeometry args={[0.19, 0.1]} /><meshBasicMaterial color="#f6f1e8" /></mesh>
      {/* clip-on bars (the rider's hands close on the grips), mirrors, dash, pegs */}
      <mesh position={[0, 0.988, 0.432]} rotation={[0, 0, PI / 2]}><cylinderGeometry args={[0.018, 0.018, 0.6, 10]} /><meshStandardMaterial {...dark} /></mesh>
      {[-0.3, 0.3].map(x => <mesh key={`gr${x}`} position={[x, 0.988, 0.432]} rotation={[0, 0, PI / 2]}><cylinderGeometry args={[0.03, 0.03, 0.13, 10]} /><meshStandardMaterial {...rubber} /></mesh>)}
      {[-1, 1].map(sx => <group key={`mr${sx}`}><mesh position={[sx * 0.2, 1.03, 0.5]} rotation={[0, 0, sx * -0.5]}><boxGeometry args={[0.012, 0.1, 0.012]} /><meshStandardMaterial {...dark} /></mesh>{RB([sx * 0.235, 1.09, 0.5], [0.09, 0.05, 0.025], dark, 0, 0.012)}</group>)}
      {RB([0, 1.07, 0.47], [0.13, 0.04, 0.08], { color: '#101216', roughness: 0.3, metalness: 0.4, emissive: '#0a2a4a' }, -0.5, 0.012)}
      {[-1, 1].map(sx => [[0.21, 0.17, 0.14], [0.215, 0.15, -0.46]].map(([x, y, z]) => <mesh key={`pg${sx}${z}`} position={[sx * x, y, z]}><boxGeometry args={[0.16, 0.025, 0.07]} /><meshStandardMaterial {...chrome} /></mesh>))}
    </group></group>
  );
}
/** whichever machine she chose */
export function Vehicle() { const bike = useGame(g => g.bdBike); return bike ? <Bike /> : <Car />; }

/* ---------- the rounded ride: one great mountain, a road that spirals right round it, ringed by blue peaks ---------- */
const LH = 130, LR0 = 125;
const LPEAKS: [number, number, number, number][] = [[-300, -90, 95, 70], [290, 150, 85, 66], [-130, 330, 115, 82], [160, -310, 100, 72], [-345, 250, 70, 58], [330, -150, 80, 62], [0, -360, 90, 70]];
const loopBase = (x: number, z: number) => { let h = LH * Math.exp(-(x * x + z * z) / (LR0 * LR0)); for (const [px, pz, ph, pr] of LPEAKS) h += ph * Math.exp(-((x - px) * (x - px) + (z - pz) * (z - pz)) / (2 * pr * pr)); return h; };
const loopNoise = (x: number, z: number) => Math.sin(x * 0.05 + 1.3) * Math.cos(z * 0.045 + 0.4) * 9 + Math.sin(x * 0.11 + z * 0.09) * 4 + Math.sin(z * 0.2 - x * 0.13) * 1.6;
const LOOP_PTS: THREE.Vector3[] = [];
for (let k = 0; k <= 96; k++) { const u = k / 96, th = 0.5 + u * 2.55 * PI, r = mix(122, 64, u), x = Math.cos(th) * r, z = -Math.sin(th) * r; LOOP_PTS.push(new THREE.Vector3(x, loopBase(x, z) + 0.2, z)); }
const LOOP = new THREE.CatmullRomCurve3(LOOP_PTS, false, 'catmullrom', 0.5);
export const LOOP_LEN = LOOP.getLength();
const LOOP_RP = LOOP.getSpacedPoints(400);
export function loopAt(s: number, pos: THREE.Vector3, tan: THREE.Vector3) { const u = cl(s / LOOP_LEN); LOOP.getPointAt(u, pos); LOOP.getTangentAt(u, tan); }
/** the terrain: natural slopes, carved flat along the road */
export function loopH(x: number, z: number) {
  let bd = 1e12, by = 0; for (let i = 0; i < LOOP_RP.length; i++) { const p = LOOP_RP[i], d = (p.x - x) * (p.x - x) + (p.z - z) * (p.z - z); if (d < bd) { bd = d; by = p.y; } }
  const far = sst((Math.sqrt(bd) - 6) / 36);
  return mix(by - 0.15, loopBase(x, z) + loopNoise(x, z) * far * 0.9, far);
}
const SNOW = new THREE.Color('#fbfcff'), ROCK1 = new THREE.Color('#a39482'), ROCK2 = new THREE.Color('#8a7c6c'), GRASS1 = new THREE.Color('#5d9c46'), GRASS2 = new THREE.Color('#86a553');
export function LoopMountain() {
  const geo = useMemo(() => {
    const g = new THREE.PlaneGeometry(780, 780, 170, 170); g.rotateX(-PI / 2); const p = g.attributes.position as THREE.BufferAttribute, col = new Float32Array(p.count * 3), c = new THREE.Color();
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), z = p.getZ(i), h = loopH(x, z); p.setY(i, h);
      const n = 0.5 + 0.5 * Math.sin(x * 0.09) * Math.cos(z * 0.08);
      if (h < 38) c.copy(GRASS1).lerp(GRASS2, n); else if (h < 78) c.copy(GRASS2).lerp(ROCK1, sst((h - 38) / 40)); else if (h < 112) c.copy(ROCK1).lerp(ROCK2, n * 0.6); else c.copy(ROCK2).lerp(SNOW, sst((h - 108) / 14));
      col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b;
    }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.computeVertexNormals(); return g;
  }, []);
  const road = useMemo(() => {
    const N = 320, pos = new Float32Array((N + 1) * 6), idx: number[] = [], p = new THREE.Vector3(), t = new THREE.Vector3();
    for (let i = 0; i <= N; i++) { LOOP.getPointAt(i / N, p); LOOP.getTangentAt(i / N, t); const rx = t.z, rz = -t.x, l = Math.hypot(rx, rz) || 1, w = 3.6;
      pos.set([p.x - (rx / l) * w, p.y + 0.06, p.z - (rz / l) * w, p.x + (rx / l) * w, p.y + 0.06, p.z + (rz / l) * w], i * 6); if (i < N) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
  }, []);
  const dashes = useRef<THREE.InstancedMesh>(null!), trees = useRef<THREE.InstancedMesh>(null!), NT = 900, ND = 150;
  useEffect(() => {
    const d = new THREE.Object3D(), p = new THREE.Vector3(), t = new THREE.Vector3(), c = new THREE.Color();
    for (let k = 0; k < ND; k++) { LOOP.getPointAt((k + 0.5) / ND, p); LOOP.getTangentAt((k + 0.5) / ND, t); d.position.set(p.x, p.y + 0.1, p.z); d.rotation.set(0, Math.atan2(t.x, t.z), 0); d.scale.set(0.25, 0.04, 2.4); d.updateMatrix(); dashes.current.setMatrixAt(k, d.matrix); }
    dashes.current.instanceMatrix.needsUpdate = true;
    let k = 0, tries = 0; while (k < NT && tries < 9000) { tries++; const x = rnd(-330, 330), z = rnd(-330, 330), h = loopH(x, z); if (h > 70) continue;
      let dm = 1e9; for (let i = 0; i < LOOP_RP.length; i += 2) { const q = LOOP_RP[i], dd = (q.x - x) * (q.x - x) + (q.z - z) * (q.z - z); if (dd < dm) dm = dd; } if (dm < 100) continue;
      const s = rnd(2.6, 6.2); d.position.set(x, h + s * 0.5, z); d.rotation.set(0, rnd(0, 6), 0); d.scale.set(s * 0.55, s, s * 0.55); d.updateMatrix(); trees.current.setMatrixAt(k, d.matrix); trees.current.setColorAt(k, c.set(pickOf(['#2f6b34', '#3d7d3a', '#27593a', '#4f8a3a', '#e9a24a'])).offsetHSL(0, 0, rnd(-0.04, 0.04))); k++; }
    for (; k < NT; k++) { d.position.set(0, -500, 0); d.scale.setScalar(0.01); d.updateMatrix(); trees.current.setMatrixAt(k, d.matrix); }
    trees.current.instanceMatrix.needsUpdate = true; if (trees.current.instanceColor) trees.current.instanceColor.needsUpdate = true;
  }, []);
  return (<>
    <SkyDome top="#2f5fb0" mid="#f6a56c" bot="#ffdca8" />
    <mesh position={[-420, 140, -900]}><planeGeometry args={[1000, 600]} /><meshBasicMaterial map={radialTex('rgba(255,228,160,1)', 'rgba(255,150,70,0)')} transparent depthWrite={false} blending={THREE.AdditiveBlending} fog={false} /></mesh>
    <mesh geometry={geo}><meshStandardMaterial vertexColors roughness={1} flatShading /></mesh>
    <mesh geometry={road}><meshStandardMaterial color="#26262b" roughness={0.9} side={THREE.DoubleSide} polygonOffset polygonOffsetFactor={-2} polygonOffsetUnits={-2} /></mesh>
    <instancedMesh ref={dashes} args={[undefined, undefined, ND]} frustumCulled={false}><boxGeometry args={[1, 1, 1]} /><meshBasicMaterial color="#f0e6c0" /></instancedMesh>
    <instancedMesh ref={trees} args={[undefined, undefined, NT]} frustumCulled={false}><primitive object={PINE} attach="geometry" /><meshStandardMaterial vertexColors roughness={1} /></instancedMesh>
    {Array.from({ length: 22 }, (_, i) => { const a = i * 2.4, r = 150 + (i % 5) * 45; return <Cloud key={i} p={[Math.cos(a) * r, 55 + (i % 4) * 22, Math.sin(a) * r]} s={rnd(12, 24)} color="#fff1dc" opacity={0.72} />; })}
    <BirdFlock ambient={4} center={[40, 95, 20]} />
    <RomanticRoad curve={LOOP} hAt={loopH} follow={CAR.pos} trees={300} from={0.03} />
  </>);
}

/* ---------- their house (front faces +z): a luxurious modern villa ---------- */
const VG = { gold: '#d9b25a', stone: '#efe9dd', char: '#2d3036', wood: '#8a5a36', warm: '#ffd9a0' };
/** warm interior seen through the glass: a glow with downlights and a chandelier */
const winTex = (() => { let t: THREE.CanvasTexture | null = null; return () => {
  if (t) return t; const cv = document.createElement('canvas'); cv.width = 128; cv.height = 256; const x = cv.getContext('2d')!;
  const g = x.createLinearGradient(0, 0, 0, 256); g.addColorStop(0, '#fff0cf'); g.addColorStop(0.45, '#ffd493'); g.addColorStop(1, '#e8a55a'); x.fillStyle = g; x.fillRect(0, 0, 128, 256);
  for (const px of [24, 64, 104]) { const r = x.createRadialGradient(px, 14, 0, px, 14, 34); r.addColorStop(0, 'rgba(255,255,255,.95)'); r.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = r; x.fillRect(px - 34, 0, 68, 60); }
  x.fillStyle = 'rgba(90,50,20,.35)'; x.fillRect(0, 200, 128, 56); x.fillStyle = 'rgba(120,70,30,.25)'; x.fillRect(18, 150, 92, 60);
  x.strokeStyle = 'rgba(255,255,255,.55)'; x.lineWidth = 2; x.beginPath(); x.moveTo(64, 0); x.lineTo(64, 50); x.stroke(); x.fillStyle = 'rgba(255,240,200,.9)'; x.beginPath(); x.arc(64, 58, 12, 0, 7); x.fill();
  t = new THREE.CanvasTexture(x.canvas); t.colorSpace = THREE.SRGBColorSpace; return t; }; })();
const Flat = ({ p, s, c, r = 0.7, mt = 0, e, ei = 0 }: { p: [number, number, number]; s: [number, number, number]; c: string; r?: number; mt?: number; e?: string; ei?: number }) =>
  <mesh position={p}><boxGeometry args={s} /><meshStandardMaterial color={c} roughness={r} metalness={mt} emissive={e ?? '#000000'} emissiveIntensity={ei} /></mesh>;
const GoldBox = ({ p, s }: { p: [number, number, number]; s: [number, number, number] }) => <mesh position={p}><boxGeometry args={s} /><meshStandardMaterial color={VG.gold} metalness={0.5} roughness={0.35} emissive="#7a5410" emissiveIntensity={0.3} /></mesh>;
const GlowDisc = ({ p, s, c, o = 0.7 }: { p: [number, number, number]; s: number; c: string; o?: number }) => <mesh position={p}><planeGeometry args={[s, s]} /><meshBasicMaterial map={radialTex(c)} transparent opacity={o} depthWrite={false} blending={THREE.AdditiveBlending} /></mesh>;
/** a big pane of glass with a dark frame and a warm lit room behind it */
const Pane = ({ p, w, h }: { p: [number, number, number]; w: number; h: number }) => {
  const n = Math.max(0, Math.round(w / 1.1) - 1);
  return (
  <group position={p}>
    {/* frame sits BEHIND the glass (front face at z = -0.03), never at the same depth */}
    <mesh position={[0, 0, -0.08]}><boxGeometry args={[w + 0.18, h + 0.18, 0.1]} /><meshStandardMaterial color="#1b1e23" roughness={0.45} metalness={0.5} /></mesh>
    {/* glass: a little in front of the frame, and pulled towards the camera in the depth buffer */}
    <mesh position={[0, 0, 0.01]} renderOrder={2}><planeGeometry args={[w, h]} /><meshBasicMaterial map={winTex()} toneMapped={false} polygonOffset polygonOffsetFactor={-4} polygonOffsetUnits={-4} /></mesh>
    {Array.from({ length: n }, (_, i) => <mesh key={i} position={[-w / 2 + ((i + 1) * w) / (n + 1), 0, 0.04]}><boxGeometry args={[0.05, h, 0.04]} /><meshStandardMaterial color="#1b1e23" metalness={0.5} roughness={0.4} /></mesh>)}
  </group>);
};
export function House() {
  const hedge = useRef<THREE.InstancedMesh>(null!), slats = useRef<THREE.InstancedMesh>(null!), beds = useRef<THREE.InstancedMesh>(null!);
  useEffect(() => {
    const d = new THREE.Object3D(), col = new THREE.Color(); let n = 0;
    for (let side = 0; side < 2; side++) for (let i = 0; i < 16; i++) { const x = (side ? 3.4 : -3.4) + (side ? 1 : -1) * i * 0.62; d.position.set(x, 0.5, 9.1); d.scale.set(0.62, 0.52 + 0.05 * Math.sin(i), 0.62); d.updateMatrix(); hedge.current.setMatrixAt(n++, d.matrix); }
    hedge.current.instanceMatrix.needsUpdate = true;
    for (let i = 0; i < 18; i++) { d.position.set(-2.4 + i * 0.145, 5.7, 4.66); d.scale.set(0.085, 3.15, 0.07); d.updateMatrix(); slats.current.setMatrixAt(i, d.matrix); }
    slats.current.instanceMatrix.needsUpdate = true;
    const FL = ['#ff7fa5', '#ffd23f', '#ffffff', '#c48bff', '#ff9a5a', '#ff5a6e']; n = 0;
    for (let k = 0; k < 40; k++) { const side = k % 2 ? 1 : -1, x = side * (4.2 + (k >> 1) * 0.3 + Math.random() * 0.1); d.position.set(x, 0.16, 7.6 + Math.random() * 0.8); d.scale.setScalar(0.12 + Math.random() * 0.08); d.updateMatrix(); beds.current.setMatrixAt(n, d.matrix); beds.current.setColorAt(n, col.set(FL[k % 6])); n++; }
    beds.current.instanceMatrix.needsUpdate = true; if (beds.current.instanceColor) beds.current.instanceColor.needsUpdate = true;
  }, []);
  return (
    <group>
      {/* ground floor + the slab over it */}
      <Flat p={[0, 1.9, 0]} s={[15, 3.8, 8]} c="#f4eee3" r={0.85} />
      <Flat p={[0, 3.95, 0]} s={[15.4, 0.3, 8.4]} c="#fbf8f2" r={0.6} />
      {/* the upper floor: charcoal volume that overhangs the front, wood slats, a long glowing window */}
      <Flat p={[2.4, 5.7, 0.6]} s={[9.8, 3.2, 7.8]} c={VG.char} r={0.55} mt={0.1} />
      <instancedMesh ref={slats} args={[undefined, undefined, 18]} frustumCulled={false}><boxGeometry args={[1, 1, 1]} /><meshStandardMaterial color={VG.wood} roughness={0.7} /></instancedMesh>
      <Pane p={[3.3, 5.7, 4.52]} w={6.4} h={2.3} />
      <Flat p={[2.4, 7.45, 0.6]} s={[10.8, 0.34, 8.8]} c="#fbf8f2" r={0.5} />
      <Flat p={[2.4, 7.22, 5.0]} s={[10.2, 0.05, 0.06]} c="#fff0c8" e="#ffe6a8" ei={2} />
      <Flat p={[0, 3.78, 4.15]} s={[15, 0.05, 0.06]} c="#fff0c8" e="#ffe6a8" ei={2} />
      {/* glass walls of the ground floor */}
      <Pane p={[1.0, 1.75, 4.03]} w={2.1} h={3.1} /><Pane p={[3.5, 1.75, 4.03]} w={2.1} h={3.1} /><Pane p={[6.0, 1.75, 4.03]} w={2.1} h={3.1} />
      {/* the terrace on the left part of the slab, with a glass railing and a few plants */}
      <mesh position={[-5.0, 4.72, 4.0]}><boxGeometry args={[5.4, 1.0, 0.05]} /><meshStandardMaterial color="#bfe0ee" transparent opacity={0.28} roughness={0.1} /></mesh>
      <Flat p={[-5.0, 5.24, 4.0]} s={[5.4, 0.07, 0.09]} c="#cfd3d8" mt={0.6} r={0.3} />
      {[-6.6, -5.4, -4.2].map(x => <mesh key={x} position={[x, 4.38, 3.0]}><sphereGeometry args={[0.3, 10, 8]} /><meshStandardMaterial color="#3f8a45" roughness={0.9} /></mesh>)}
      {/* stone tower on the far left */}
      <Flat p={[-7.0, 3.6, 0.5]} s={[1.5, 7.2, 5]} c="#9a9180" r={1} />
      {Array.from({ length: 8 }, (_, i) => <Flat key={i} p={[-7.0, 0.5 + i * 0.9, 3.02]} s={[1.55, 0.04, 0.06]} c="#6e675a" r={1} />)}
      {/* the entrance: portico, marble columns, tall walnut doors with gold handles, a glowing fanlight */}
      <Flat p={[-4.2, 3.95, 5.4]} s={[4.8, 0.3, 2.8]} c="#fbf8f2" r={0.5} />
      <Flat p={[-4.2, 3.78, 6.6]} s={[4.6, 0.05, 0.06]} c="#fff0c8" e="#ffe6a8" ei={2} />
      {[-6.3, -2.1].map(x => <group key={x}><mesh position={[x, 1.95, 6.5]}><cylinderGeometry args={[0.24, 0.26, 3.9, 20]} /><meshStandardMaterial color="#f6f0e4" roughness={0.45} /></mesh><GoldBox p={[x, 3.85, 6.5]} s={[0.7, 0.14, 0.7]} /><GoldBox p={[x, 0.07, 6.5]} s={[0.7, 0.14, 0.7]} /></group>)}
      {[-1, 1].map(sd => <group key={sd} position={[-4.2 + sd * 0.6, 1.7, 4.06]}>
        <mesh><boxGeometry args={[1.14, 3.4, 0.1]} /><meshStandardMaterial color="#4a2c1c" roughness={0.45} metalness={0.1} /></mesh>
        <mesh position={[0, 0.4, 0.06]}><boxGeometry args={[0.8, 1.2, 0.03]} /><meshStandardMaterial color="#5d3824" roughness={0.5} /></mesh><mesh position={[0, -0.9, 0.06]}><boxGeometry args={[0.8, 1.0, 0.03]} /><meshStandardMaterial color="#5d3824" roughness={0.5} /></mesh>
        <GoldBox p={[-sd * 0.4, 0, 0.1]} s={[0.05, 1.3, 0.05]} /></group>)}
      <GoldBox p={[-4.2, 3.55, 4.04]} s={[2.5, 0.07, 0.08]} /><GoldBox p={[-4.2, 0.02, 4.04]} s={[2.5, 0.06, 0.1]} />
      <mesh position={[-4.2, 3.7, 4.05]} renderOrder={2}><planeGeometry args={[2.2, 0.4]} /><meshBasicMaterial map={winTex()} toneMapped={false} polygonOffset polygonOffsetFactor={-4} polygonOffsetUnits={-4} /></mesh>
      <GlowDisc p={[-4.2, 1.8, 4.5]} s={5.5} c="rgba(255,205,130,.55)" o={0.55} />
      {/* three wide marble steps */}
      {[0, 1, 2].map(i => <Flat key={i} p={[-4.2, (0.3 - i * 0.1) / 2, 4.3 + i * 0.5]} s={[4.4 + i * 0.4, 0.3 - i * 0.1, 0.5]} c="#f3eee4" r={0.35} />)}
      {/* wall lanterns + downlights under the portico */}
      {[-6.8, -1.6].map(x => <group key={x}><mesh position={[x, 2.4, 4.12]}><sphereGeometry args={[0.13, 10, 8]} /><meshBasicMaterial color="#ffe2a8" /></mesh><GlowDisc p={[x, 2.4, 4.3]} s={1.4} c="rgba(255,210,140,1)" o={0.8} /></group>)}
      {[-5.6, -4.2, -2.8].map(x => <group key={x}><mesh position={[x, 3.78, 5.6]} rotation={[PI / 2, 0, 0]}><circleGeometry args={[0.1, 14]} /><meshBasicMaterial color="#fff6dc" /></mesh><GlowDisc p={[x, 3.4, 5.6]} s={1.2} c="rgba(255,235,190,1)" o={0.6} /></group>)}
      {/* the paved forecourt, the driveway, a gold inlay */}
      <Flat p={[0, 0.03, 7.2]} s={[22, 0.06, 6.5]} c="#e6dfd2" r={0.6} />
      <Flat p={[0, 0.07, 7.4]} s={[3.4, 0.03, 5.6]} c="#8e8b86" r={0.8} />
      <Flat p={[0, 0.095, 7.4]} s={[0.07, 0.01, 5.6]} c={VG.gold} r={0.4} mt={0.3} /><Flat p={[-1.6, 0.095, 7.4]} s={[0.05, 0.01, 5.6]} c={VG.gold} /><Flat p={[1.6, 0.095, 7.4]} s={[0.05, 0.01, 5.6]} c={VG.gold} />
      <Flat p={[-4.2, 0.06, 6.9]} s={[2.0, 0.02, 4.6]} c="#d9d1c2" r={0.7} />
      {/* the low stone wall along the road with an open gate in the middle, big lanterns on the pillars */}
      {[-1, 1].map(sd => <group key={sd}>
        <Flat p={[sd * 7.6, 0.55, 10]} s={[10.4, 1.1, 0.4]} c="#e8dfcd" r={0.8} /><GoldBox p={[sd * 7.6, 1.13, 10]} s={[10.4, 0.06, 0.46]} />
        {[4.8, 7.2, 9.6, 12].map(x => <Flat key={x} p={[sd * x, 0.8, 10]} s={[0.55, 1.6, 0.55]} c="#efe7d6" r={0.7} />)}
        <Flat p={[sd * 2.6, 1.3, 10]} s={[0.8, 2.6, 0.8]} c="#f3ecdc" r={0.6} /><GoldBox p={[sd * 2.6, 2.65, 10]} s={[1.0, 0.12, 1.0]} />
        <mesh position={[sd * 2.6, 2.95, 10]}><sphereGeometry args={[0.24, 12, 10]} /><meshBasicMaterial color="#ffe2a8" /></mesh><GlowDisc p={[sd * 2.6, 2.95, 10.3]} s={2.2} c="rgba(255,205,130,1)" o={0.85} />
        <group position={[sd * 2.2, 0, 10]} rotation={[0, -sd * 1.3, 0]}><Flat p={[-sd * 0.6, 0.9, 0]} s={[1.2, 1.8, 0.05]} c="#1f2126" mt={0.4} r={0.5} /><GoldBox p={[-sd * 0.6, 1.4, 0.04]} s={[1.0, 0.05, 0.06]} /><GoldBox p={[-sd * 0.6, 0.4, 0.04]} s={[1.0, 0.05, 0.06]} /></group>
      </group>)}
      {/* hedges, flower beds, topiary, tall cypress trees, garden uplights */}
      <instancedMesh ref={hedge} args={[undefined, undefined, 32]} frustumCulled={false}><sphereGeometry args={[1, 10, 8]} /><meshStandardMaterial color="#2f6e3a" roughness={1} /></instancedMesh>
      <instancedMesh ref={beds} args={[undefined, undefined, 40]} frustumCulled={false}><sphereGeometry args={[1, 8, 6]} /><meshStandardMaterial roughness={0.8} /></instancedMesh>
      {[-7.9, -1.5].map(x => <group key={x} position={[x, 0, 5.2]}><mesh position={[0, 0.3, 0]}><cylinderGeometry args={[0.3, 0.24, 0.6, 14]} /><meshStandardMaterial color={VG.gold} metalness={0.5} roughness={0.4} /></mesh><mesh position={[0, 0.9, 0]}><cylinderGeometry args={[0.05, 0.05, 0.7, 6]} /><meshStandardMaterial color="#5a3a24" /></mesh><mesh position={[0, 1.55, 0]}><sphereGeometry args={[0.55, 14, 12]} /><meshStandardMaterial color="#3f8a45" roughness={1} /></mesh></group>)}
      {[[-10.5, 3], [-10.8, 8], [10.8, 2.5], [10.5, 8.5], [-5.2, 11.6], [5.4, 11.6]].map(([x, z], i) => <group key={i} position={[x, 0, z]}><mesh position={[0, 0.2, 0]}><cylinderGeometry args={[0.12, 0.16, 0.4, 6]} /><meshStandardMaterial color="#5a3a24" /></mesh><mesh position={[0, 2.2, 0]} scale={[0.75, 2.6, 0.75]}><sphereGeometry args={[1, 10, 10]} /><meshStandardMaterial color="#2a6a3a" roughness={1} flatShading /></mesh></group>)}
      {[[-9.6, 6.2], [-3, 8.2], [3, 8.2], [9.6, 6.2], [-8.2, 4.3], [8.2, 4.3]].map(([x, z], i) => <group key={i} position={[x, 0, z]}><mesh position={[0, 0.07, 0]}><cylinderGeometry args={[0.08, 0.1, 0.14, 8]} /><meshStandardMaterial color="#2a2c30" /></mesh><GlowDisc p={[0, 0.5, 0.2]} s={1.6} c="rgba(255,225,160,1)" o={0.55} /></group>)}
      {/* an infinity pool on the right with two loungers, glowing turquoise */}
      <group position={[10.6, 0, 5.6]}>
        <Flat p={[0, 0.07, 0]} s={[6.6, 0.14, 4.4]} c="#efe9dd" r={0.5} />
        <mesh position={[0, 0.16, 0]}><boxGeometry args={[5.6, 0.04, 3.4]} /><meshStandardMaterial color="#38d8e8" emissive="#1cb0d0" emissiveIntensity={1.1} roughness={0.15} /></mesh>
        <GlowDisc p={[0, 0.9, 0.5]} s={7} c="rgba(70,220,240,1)" o={0.4} />
        {[-1.4, 0.2].map(x => <group key={x} position={[x, 0, 2.7]}><Flat p={[0, 0.28, 0]} s={[0.7, 0.14, 1.6]} c="#fbf8f2" /><Flat p={[0, 0.5, -0.65]} s={[0.7, 0.1, 0.55]} c="#fbf8f2" r={0.6} /></group>)}
      </group>
    </group>
  );
}
/** a little flat ground for the start (house + driveway) so the road start never floats */
export function HouseGround() { return <mesh rotation={[-PI / 2, 0, 0]} position={[-6, 0.0, 6]}><planeGeometry args={[60, 80]} /><meshStandardMaterial color="#4f9440" roughness={1} /></mesh>; }

/* ---------- the flower meadow + the golden palace on the hill ---------- */
export const meadowH = (x: number, z: number) => { const f = sst((Math.abs(x) - 3) / 16); const hill = mix(sst((-z - 60) / 60) * 9, 9, sst((-z - 45) / 35)); /* …and a FLAT plateau (y = 9) from z = −80 on, where the palace stands */ return f * (2.2 * Math.sin(x * 0.05) * Math.cos(z * 0.04) + 1.2 * Math.sin(x * 0.11 + z * 0.07)) + hill; };
const FLOWER_COLORS = ['#ff6fa5', '#ffd23f', '#ff9a3c', '#ffffff', '#b07cff', '#5ec8ff', '#ff5a5a', '#ffb3d1', '#fff08a'];
export function Meadow() {
  const geo = useMemo(() => { const g = new THREE.PlaneGeometry(520, 520, 90, 90); g.rotateX(-PI / 2); g.translate(0, 0, -150); const p = g.attributes.position as THREE.BufferAttribute; for (let i = 0; i < p.count; i++) p.setY(i, meadowH(p.getX(i), p.getZ(i))); g.computeVertexNormals(); return g; }, []);
  const NF = 3400, stems = useRef<THREE.InstancedMesh>(null!), heads = useRef<THREE.InstancedMesh>(null!), tall = useRef<THREE.InstancedMesh>(null!);
  useEffect(() => {
    const d = new THREE.Object3D(), c = new THREE.Color(); let k = 0;
    while (k < NF) { const x = rnd(-110, 110), z = rnd(-250, 60); if (Math.abs(x) < 3.2 || (Math.abs(x) < 44 && z < -80 && z > -155)) continue; const y = meadowH(x, z), h = rnd(0.45, 0.9);
      d.position.set(x, y + h / 2, z); d.rotation.set(0, 0, 0); d.scale.set(1, h, 1); d.updateMatrix(); stems.current.setMatrixAt(k, d.matrix);
      d.position.set(x, y + h, z); d.scale.set(1, 0.7, 1); d.updateMatrix(); heads.current.setMatrixAt(k, d.matrix); heads.current.setColorAt(k, c.set(pickOf(FLOWER_COLORS))); k++; }
    for (let i = 0; i < 260; i++) { const x = rnd(-30, 30), z = rnd(-75, 30); const sx = Math.abs(x) < 3.5 ? x + 6 : x, y = meadowH(sx, z), h = rnd(1.4, 2.4); d.position.set(sx, y + h / 2, z); d.scale.set(1, h, 1); d.updateMatrix(); tall.current.setMatrixAt(i, d.matrix); }
    [stems, heads, tall].forEach(r => { r.current.instanceMatrix.needsUpdate = true; if (r.current.instanceColor) r.current.instanceColor.needsUpdate = true; });
  }, []);
  return (<>
    <SkyDome top="#6fb6f2" mid="#ffd9c0" bot="#fff1d6" />
    <mesh position={[160, 50, -520]}><planeGeometry args={[460, 460]} /><meshBasicMaterial map={radialTex('rgba(255,236,190,1)', 'rgba(255,190,110,0)')} transparent depthWrite={false} blending={THREE.AdditiveBlending} fog={false} /></mesh>
    <mesh geometry={geo}><meshStandardMaterial color="#6cc04a" roughness={1} /></mesh>
    <mesh rotation={[-PI / 2, 0, 0]} position={[0, 0.06, -100]}><planeGeometry args={[5, 330]} /><meshStandardMaterial color="#efe0c0" roughness={1} /></mesh>
    <instancedMesh ref={stems} args={[undefined, undefined, NF]} frustumCulled={false}><cylinderGeometry args={[0.02, 0.025, 1, 4]} /><meshStandardMaterial color="#3f9a3a" /></instancedMesh>
    <instancedMesh ref={heads} args={[undefined, undefined, NF]} frustumCulled={false}><sphereGeometry args={[0.2, 8, 6]} /><meshStandardMaterial roughness={0.7} /></instancedMesh>
    <instancedMesh ref={tall} args={[undefined, undefined, 260]} frustumCulled={false}><cylinderGeometry args={[0.04, 0.05, 1, 5]} /><meshStandardMaterial color="#3a8a34" /></instancedMesh>
    <PalaceGarden />
    {Array.from({ length: 8 }, (_, i) => <mesh key={`t${i}`} position={[(i % 2 ? 1 : -1) * rnd(22, 70), 0, -rnd(10, 220)]}><sphereGeometry args={[0.1]} /><meshBasicMaterial visible={false} /></mesh>)}
    <Butterflies3D n={90} center={[0, 2.4, -90]} spread={[70, 2.5, 140]} size={1.2} />
    <Butterflies3D n={24} center={[0, 1.6, -20]} spread={[12, 1.2, 22]} size={1.35} />
    <PetalFall n={140} palette={['#ffd1e3', '#ffffff', '#ffe27a', '#ffb3d1']} size={0.12} box={[40, 14, 40]} speed={0.6} fx="petals" />
    <Sparkles n={80} center={[0, 3, -70]} box={[60, 6, 160]} size={0.45} color="#fff2b0" />
    {Array.from({ length: 10 }, (_, i) => <Cloud key={i} p={[rnd(-300, 300), rnd(70, 130), rnd(-480, -120)]} s={rnd(8, 16)} color="#fff6ea" opacity={0.85} />)}
    <group position={[0, meadowH(0, -125) + 2.95, -125]}><Palace /></group>
    <BirdFlock ambient={5} center={[0, 2.4, -40]} />
    <PetalFall n={260} palette={['#ff6fa5', '#ffd23f', '#5ec8ff', '#b07cff', '#7dffb0', '#ff5a5a', '#ffffff']} size={0.15} box={[18, 12, 18]} speed={2} fx="confetti" /><PartyFall />
  </>);
}

/* ---------- the golden palace (front faces +z, doors at z = 24) ---------- */
export const PAL = { door: 0 };
/** the big golden gate: a tall arch, two ornate leaves that swing open, golden light flooding out */
function GrandGate() {
  const lL = useRef<THREE.Group>(null!), lR = useRef<THREE.Group>(null!), glow = useRef<THREE.MeshBasicMaterial>(null!);
  useFrame(({ clock }) => { const o = sst(PAL.door); if (lL.current) lL.current.rotation.y = o * 1.75; if (lR.current) lR.current.rotation.y = -o * 1.75; if (glow.current) glow.current.opacity = (0.3 + o * 0.7) * (0.92 + 0.08 * Math.sin(clock.elapsedTime * 2.2)); });
  const leaf = (sd: number) => (<group>
    <mesh position={[-sd * 2.4, 6.2, 0]}><boxGeometry args={[4.8, 12.4, 0.35]} /><meshStandardMaterial {...GOLD} /></mesh>
    <mesh position={[-sd * 2.4, 6.2, 0.1]}><boxGeometry args={[4.2, 11.8, 0.2]} /><meshStandardMaterial color="#2a1c08" roughness={0.9} /></mesh>
    {Array.from({ length: 9 }, (_, k) => <mesh key={k} position={[-sd * (0.45 + k * 0.5), 6.2, 0.28]}><boxGeometry args={[0.12, 11.6, 0.12]} /><meshStandardMaterial {...GOLD} /></mesh>)}
    {[1.6, 4.4, 8.2, 10.8].map(y => <mesh key={y} position={[-sd * 2.4, y, 0.3]}><boxGeometry args={[4.6, 0.16, 0.14]} /><meshStandardMaterial {...GOLD} /></mesh>)}
    <mesh position={[-sd * 2.4, 6.3, 0.34]}><torusGeometry args={[1.05, 0.1, 8, 28]} /><meshStandardMaterial {...GOLD} /></mesh>
    {Array.from({ length: 12 }, (_, k) => <mesh key={`sp${k}`} position={[-sd * 2.4 + Math.cos(k * PI / 6) * 1.5, 6.3 + Math.sin(k * PI / 6) * 1.5, 0.34]} rotation={[0, 0, k * PI / 6 - PI / 2]}><coneGeometry args={[0.1, 0.5, 5]} /><meshStandardMaterial {...GOLD} /></mesh>)}
    <mesh position={[-sd * 2.4, 6.3, 0.36]}><sphereGeometry args={[0.42, 12, 10]} /><meshStandardMaterial color="#ff8aa8" emissive="#ff4a7a" emissiveIntensity={0.5} roughness={0.3} /></mesh>
    {Array.from({ length: 5 }, (_, k) => <mesh key={`f${k}`} position={[-sd * (0.5 + k * 0.95), 12.6, 0.3]}><coneGeometry args={[0.2, 0.7, 5]} /><meshStandardMaterial {...GOLD} /></mesh>)}
  </group>);
  return (<group position={[0, 0, 24.3]}>
    <mesh position={[0, 6.4, -0.1]}><boxGeometry args={[10.4, 13.2, 0.5]} /><meshBasicMaterial color="#ffd98a" /></mesh>
    <mesh position={[0, 6.4, 0.2]}><planeGeometry args={[10.4, 13.2]} /><meshBasicMaterial ref={glow} map={radialTex('rgba(255,248,214,1)', 'rgba(255,196,100,.55)')} transparent opacity={0.3} depthWrite={false} blending={THREE.AdditiveBlending} /></mesh>
    {[-5.6, 5.6].map(x => <mesh key={x} position={[x, 7.2, 0.2]}><cylinderGeometry args={[0.7, 0.8, 14.4, 14]} /><meshStandardMaterial {...GOLD} /></mesh>)}
    <mesh position={[0, 13.2, 0.2]}><torusGeometry args={[5.6, 0.5, 8, 32, PI]} /><meshStandardMaterial {...GOLD} /></mesh>
    <mesh position={[0, 19.2, 0.2]}><coneGeometry args={[0.7, 2.4, 6]} /><meshStandardMaterial {...GOLD} /></mesh>
    <mesh position={[0, 16.4, 0.4]}><sphereGeometry args={[0.8, 12, 10]} /><meshStandardMaterial color="#ff8aa8" emissive="#ff4a7a" emissiveIntensity={0.5} /></mesh>
    <group ref={lL} position={[-4.8, 0, 0.4]}>{leaf(-1)}</group><group ref={lR} position={[4.8, 0, 0.4]}>{leaf(1)}</group>
    {[-6.6, 6.6].map(x => <group key={x} position={[x, 0, 1.2]}><mesh position={[0, 2.2, 0]}><cylinderGeometry args={[0.1, 0.12, 4.4, 8]} /><meshStandardMaterial {...GOLD} /></mesh><mesh position={[0, 4.8, 0]}><sphereGeometry args={[0.4, 10, 8]} /><meshBasicMaterial color="#ffe6a0" /></mesh></group>)}
  </group>);
}
const GOLD = { color: '#f0c050', metalness: 0.65, roughness: 0.28, emissive: '#8a5a10', emissiveIntensity: 0.3 };
/** the palace stairs: STAIR_N steps of STAIR_R rise and STAIR_T tread, starting at palace-local z = 27 and going out to +z */
export const STAIR_N = 11, STAIR_R = 2.95 / 12, STAIR_T = 0.9;
/** extra height (above the plateau) of the walking surface at world z — the heroes use it to really climb the steps */
export function stairY(z: number) {
  const s = (z + 125 - 27) / STAIR_T;   // 0 at the top edge of the stairs, STAIR_N at the bottom
  if (s <= 0) return 2.95; if (s >= STAIR_N) return 0;
  const i = Math.floor(s), top = 2.95 - (i + 1) * STAIR_R;
  return top + STAIR_R * sst((i + 0.5 - s) / 0.5);   // stand on a step, then lift onto the next one
}
export function Palace() {
  const win = useRef<THREE.InstancedMesh>(null!);
  useEffect(() => { const d = new THREE.Object3D(); let k = 0; for (let r = 0; r < 2; r++) for (let c = -7; c <= 7; c++) { if (Math.abs(c) <= 1 && r === 0) continue; d.position.set(c * 4, 6 + r * 9, 24.1); d.scale.set(1.8, 4.2, 0.1); d.updateMatrix(); win.current.setMatrixAt(k++, d.matrix); } win.current.instanceMatrix.needsUpdate = true; }, []);
  const cream = '#f6ead0';
  return (
    <group>
      <mesh position={[0, 12, 0]}><boxGeometry args={[66, 24, 48]} /><meshStandardMaterial color={cream} roughness={0.7} /></mesh>
      <mesh position={[0, 24.3, 0]}><boxGeometry args={[68, 1.2, 50]} /><meshStandardMaterial {...GOLD} /></mesh>
      <mesh position={[0, 31, 0]}><cylinderGeometry args={[9, 10, 14, 24]} /><meshStandardMaterial color={cream} roughness={0.7} /></mesh>
      <mesh position={[0, 38, 0]} scale={[1, 1.05, 1]}><sphereGeometry args={[10.5, 28, 16, 0, PI * 2, 0, PI / 2]} /><meshStandardMaterial {...GOLD} /></mesh>
      <mesh position={[0, 49.6, 0]}><coneGeometry args={[0.7, 6, 8]} /><meshStandardMaterial {...GOLD} /></mesh>
      {[-1, 1].flatMap(sx => [-1, 1].map(sz => <group key={`${sx}${sz}`} position={[sx * 36, 0, sz * 22]}>
        <mesh position={[0, 18, 0]}><cylinderGeometry args={[3.4, 3.8, 36, 16]} /><meshStandardMaterial color={cream} roughness={0.7} /></mesh>
        <mesh position={[0, 36.5, 0]}><sphereGeometry args={[4.4, 18, 12, 0, PI * 2, 0, PI / 2]} /><meshStandardMaterial {...GOLD} /></mesh>
        <mesh position={[0, 42, 0]}><coneGeometry args={[0.45, 6, 6]} /><meshStandardMaterial {...GOLD} /></mesh></group>))}
      {[-1, 1].map(s => <group key={s} position={[s * 20, 0, 4]}><mesh position={[0, 29, 0]}><sphereGeometry args={[6, 20, 12, 0, PI * 2, 0, PI / 2]} /><meshStandardMaterial {...GOLD} /></mesh><mesh position={[0, 26, 0]}><cylinderGeometry args={[6, 6.3, 4, 16]} /><meshStandardMaterial color={cream} roughness={0.7} /></mesh></group>)}
      {Array.from({ length: 14 }, (_, i) => <mesh key={i} position={[-26 + i * 4, 9, 27]}><cylinderGeometry args={[0.8, 0.9, 18, 12]} /><meshStandardMaterial color="#fff6e0" roughness={0.5} /></mesh>)}
      <mesh position={[0, 19, 27]}><boxGeometry args={[60, 1.4, 4]} /><meshStandardMaterial {...GOLD} /></mesh>
      <mesh position={[0, -1.5, 0]}><boxGeometry args={[70, 3, 54]} /><meshStandardMaterial color="#efe2c4" roughness={0.7} /></mesh>
      {/* the plaza on the plateau, then ELEVEN solid steps (each reaches down to the ground) up to the palace floor */}
      <mesh position={[0, -2.94, 41.5]}><boxGeometry args={[46, 0.12, 9]} /><meshStandardMaterial color="#f4ead6" roughness={0.6} /></mesh>
      {Array.from({ length: STAIR_N }, (_, i) => { const k = i + 1, top = -k * STAIR_R; return <mesh key={`s${i}`} position={[0, (top - 3.2) / 2, 27 + (k - 0.5) * STAIR_T]}><boxGeometry args={[22, top + 3.2, STAIR_T]} /><meshStandardMaterial color={i % 2 ? '#f6ecd6' : '#efe2c4'} roughness={0.6} /></mesh>; })}
      {[-1, 1].map(s2 => <group key={`r${s2}`} position={[s2 * 11.4, -STAIR_R * STAIR_N / 2 + 0.55, 27 + STAIR_N * STAIR_T / 2]} rotation={[Math.atan2(STAIR_R * STAIR_N, STAIR_N * STAIR_T), 0, 0]}>
        <mesh><boxGeometry args={[0.8, 0.5, Math.hypot(STAIR_R * STAIR_N, STAIR_N * STAIR_T)]} /><meshStandardMaterial {...GOLD} /></mesh>
        <mesh position={[0, -0.7, 0]}><boxGeometry args={[0.7, 1.0, Math.hypot(STAIR_R * STAIR_N, STAIR_N * STAIR_T)]} /><meshStandardMaterial color="#efe2c4" roughness={0.6} /></mesh></group>)}
      <GrandGate />
      <instancedMesh ref={win} args={[undefined, undefined, 28]} frustumCulled={false}><boxGeometry args={[1, 1, 1]} /><meshBasicMaterial color="#ffd98a" /></instancedMesh>
      {Array.from({ length: 12 }, (_, i) => <group key={`l${i}`} position={[(i < 6 ? -1 : 1) * (6 + (i % 6) * 3.6), -2.95, 38.5]}><mesh position={[0, 1.6, 0]}><cylinderGeometry args={[0.07, 0.09, 3.2, 6]} /><meshStandardMaterial color="#2a2418" /></mesh><mesh position={[0, 3.4, 0]}><sphereGeometry args={[0.3, 8, 6]} /><meshBasicMaterial color="#ffe0a0" /></mesh></group>)}
      <mesh position={[0, 24, -14]}><planeGeometry args={[220, 120]} /><meshBasicMaterial map={radialTex('rgba(255,220,140,.55)', 'rgba(255,170,70,0)')} transparent depthWrite={false} blending={THREE.AdditiveBlending} fog={false} /></mesh>
      <Sparkles n={60} center={[0, 22, 28]} box={[70, 40, 10]} size={0.7} color="#ffe08a" rise={0.3} />
    </group>
  );
}

/* ---------- the decorated hall (floor y = 0; entrance at z = +30; dais + cake at z = -51, decorated front wall at z = -57.6) ---------- */
const marble = (() => { let t: THREE.CanvasTexture | null = null; return () => { if (t) return t; const cv = document.createElement('canvas'); cv.width = cv.height = 256; const x = cv.getContext('2d')!; for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) { x.fillStyle = (r + c) % 2 ? '#e9dcc0' : '#f8efdc'; x.fillRect(c * 64, r * 64, 64, 64); } x.strokeStyle = 'rgba(190,150,80,.6)'; x.lineWidth = 2; for (let i = 0; i <= 4; i++) { x.beginPath(); x.moveTo(i * 64, 0); x.lineTo(i * 64, 256); x.stroke(); x.beginPath(); x.moveTo(0, i * 64); x.lineTo(256, i * 64); x.stroke(); } t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(11, 22); return t; }; })();
/** where the dais + cake stand (z) and the inner face of the front wall the guests look at */
const CZ = -51, ZW = -57.55;
const heartPath = (x: CanvasRenderingContext2D, cx: number, cy: number, s: number, c: string) => { x.fillStyle = c; x.beginPath(); x.moveTo(cx, cy + s * 0.9); x.bezierCurveTo(cx - s * 1.6, cy - s * 0.2, cx - s * 0.7, cy - s * 1.3, cx, cy - s * 0.45); x.bezierCurveTo(cx + s * 0.7, cy - s * 1.3, cx + s * 1.6, cy - s * 0.2, cx, cy + s * 0.9); x.fill(); };
const sparkPath = (x: CanvasRenderingContext2D, cx: number, cy: number, s: number, c: string) => { x.fillStyle = c; x.beginPath(); x.moveTo(cx, cy - s); x.quadraticCurveTo(cx, cy, cx + s, cy); x.quadraticCurveTo(cx, cy, cx, cy + s); x.quadraticCurveTo(cx, cy, cx - s, cy); x.quadraticCurveTo(cx, cy, cx, cy - s); x.fill(); };
/** the big sign on the front wall: HAPPY BIRTHDAY with her name below it, in a golden frame */
const wallTex = (() => { let t: THREE.CanvasTexture | null = null; return () => {
  if (t) return t;
  const W = 2048, H = 420, cv = document.createElement('canvas'); cv.width = W; cv.height = H; const x = cv.getContext('2d')!;
  const g = x.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#fff6fa'); g.addColorStop(1, '#ffd0e2'); x.fillStyle = g; x.fillRect(0, 0, W, H);
  x.strokeStyle = '#e8b64a'; x.lineWidth = 18; x.strokeRect(11, 11, W - 22, H - 22); x.strokeStyle = '#c98f2a'; x.lineWidth = 4; x.strokeRect(38, 38, W - 76, H - 76);
  for (let i = 0; i < 46; i++) { const px = 90 + Math.random() * (W - 180), py = 60 + Math.random() * (H - 120); sparkPath(x, px, py, 6 + Math.random() * 9, Math.random() < 0.5 ? 'rgba(232,182,74,.85)' : 'rgba(255,255,255,.95)'); }
  x.textAlign = 'center'; x.textBaseline = 'middle';
  const fit = (txt: string, px: number, maxW: number, font: string) => { x.font = `${font.replace('#', String(px))}`; const w = x.measureText(txt).width; return w > maxW ? Math.floor(px * maxW / w) : px; };
  // line 1 — Happy Birthday
  const L1 = 'Happy Birthday', f1 = fit(L1, 200, 1560, 'italic bold #px Georgia, serif'); x.font = `italic bold ${f1}px Georgia, serif`;
  x.lineJoin = 'round'; x.lineWidth = 12; x.strokeStyle = '#f6d56a'; x.strokeText(L1, W / 2, 128); x.fillStyle = '#8a1f4a'; x.fillText(L1, W / 2, 128);
  // line 2 — Lovely Ishu (gold, with hearts)
  const L2 = 'Lovely Ishu', f2 = fit(L2, 160, 1000, 'italic bold #px Georgia, serif'); x.font = `italic bold ${f2}px Georgia, serif`;
  const g2 = x.createLinearGradient(0, 255, 0, 350); g2.addColorStop(0, '#fbe08a'); g2.addColorStop(0.5, '#e0a52c'); g2.addColorStop(1, '#b97a14');
  x.lineWidth = 10; x.strokeStyle = '#8a1f4a'; x.strokeText(L2, W / 2, 303); x.fillStyle = g2; x.fillText(L2, W / 2, 303);
  const hw = x.measureText(L2).width / 2 + 90; heartPath(x, W / 2 - hw, 300, 34, '#e0366f'); heartPath(x, W / 2 + hw, 300, 34, '#e0366f'); heartPath(x, W / 2 - hw - 80, 312, 20, '#ff8fb8'); heartPath(x, W / 2 + hw + 80, 312, 20, '#ff8fb8');
  t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; }; })();
/** deep rose velvet drapes (vertical pleats) for the whole front wall */
const drapeTex = (() => { let t: THREE.CanvasTexture | null = null; return () => {
  if (t) return t;
  const cv = document.createElement('canvas'); cv.width = 512; cv.height = 512; const x = cv.getContext('2d')!;
  for (let k = 0; k < 8; k++) { const g = x.createLinearGradient(k * 64, 0, k * 64 + 64, 0); g.addColorStop(0, '#9c2a54'); g.addColorStop(0.5, '#d0507a'); g.addColorStop(1, '#9c2a54'); x.fillStyle = g; x.fillRect(k * 64, 0, 64, 512); }
  const v = x.createLinearGradient(0, 0, 0, 512); v.addColorStop(0, 'rgba(60,0,24,.28)'); v.addColorStop(0.6, 'rgba(60,0,24,0)'); v.addColorStop(1, 'rgba(255,200,220,.12)'); x.fillStyle = v; x.fillRect(0, 0, 512, 512);
  t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(11, 1); return t; }; })();

/** the decorated front wall (behind the dais): velvet drapes, the golden sign, balloon columns, flower banks, fairy-light curtains */
function FrontWall() {
  const bal = useRef<THREE.InstancedMesh>(null!), flo = useRef<THREE.InstancedMesh>(null!), leaf = useRef<THREE.InstancedMesh>(null!), fl = useRef<THREE.InstancedMesh>(null!);
  const BAL = useMemo(() => {
    const a: { x: number; y: number; z: number; s: number }[] = [], P = (x: number, y: number, s: number) => a.push({ x, y, z: ZW + 0.9 + rnd(0, 0.9), s });
    for (const sd of [-1, 1]) {
      for (let r = 0; r < 15; r++) for (let c = 0; c < 3; c++) P(sd * (13.6 + c * 0.95 + rnd(-0.25, 0.25)), 2.6 + r * 0.82 + rnd(-0.2, 0.2), rnd(0.52, 0.78));   // tall balloon columns beside the sign
      for (let k = 0; k < 24; k++) P(sd * (17.5 + rnd(-2.8, 2.8)), 0.9 + rnd(0, 4.4), rnd(0.55, 0.9));                                                          // clusters near the floor
    }
    for (let k = 0; k < 46; k++) { const u = k / 45; P(mix(-13.4, 13.4, u) + rnd(-0.2, 0.2), 14.9 - Math.sin(u * PI) * 0.8 + rnd(-0.25, 0.25), rnd(0.5, 0.75)); }     // garland over the top
    return a;
  }, []);
  const BANK = useMemo(() => { const a: { x: number; y: number; z: number; s: number }[] = []; for (const sd of [-1, 1]) for (let c = 0; c < 24; c++) for (let r = 0; r < 14; r++) a.push({ x: sd * (9.4 + c * 0.47) + rnd(-0.12, 0.12), y: 0.5 + r * 0.5 + rnd(-0.1, 0.1), z: ZW + 0.35 + rnd(0, 0.25), s: rnd(0.24, 0.36) }); return a; }, []);
  const LIT = useMemo(() => { const a: { x: number; y: number; z: number; ph: number }[] = []; for (const sd of [-1, 1]) for (let c = 0; c < 8; c++) { const x = sd * (14.2 + c * 0.9), bot = 5.4 + 2.2 * Math.abs(Math.sin(c * 1.7 + (sd > 0 ? 1 : 0))); for (let y = 17; y > bot; y -= 0.72) a.push({ x, y, z: ZW + 0.5, ph: rnd(0, 6.3) }); } return a; }, []);
  useEffect(() => {
    const d = new THREE.Object3D(), c = new THREE.Color(), bc = ['#ff6fa5', '#ffd1e3', '#ffffff', '#ffd23f', '#c48bff', '#ff9ec0', '#f6d56a'], fc = ['#ff6fa5', '#ffd1e3', '#ffffff', '#ffe08a', '#c48bff', '#ff5a7a'];
    BAL.forEach((b, i) => { d.position.set(b.x, b.y, b.z); d.rotation.set(0, 0, 0); d.scale.set(b.s, b.s * 1.15, b.s); d.updateMatrix(); bal.current.setMatrixAt(i, d.matrix); bal.current.setColorAt(i, c.set(pickOf(bc))); });
    BANK.forEach((b, i) => { d.position.set(b.x, b.y, b.z); d.scale.setScalar(b.s); d.updateMatrix(); flo.current.setMatrixAt(i, d.matrix); flo.current.setColorAt(i, c.set(pickOf(fc))); d.position.set(b.x, b.y - 0.05, b.z - 0.22); d.scale.setScalar(b.s * 1.5); d.updateMatrix(); leaf.current.setMatrixAt(i, d.matrix); });
    [bal, flo, leaf].forEach(r => { r.current.instanceMatrix.needsUpdate = true; if (r.current.instanceColor) r.current.instanceColor.needsUpdate = true; });
  }, [BAL, BANK]);
  useFrame(({ clock }) => {
    if (!fl.current) return; const T = clock.elapsedTime, d = new THREE.Object3D();
    LIT.forEach((l, i) => { d.position.set(l.x, l.y, l.z); d.scale.setScalar(0.13 * (0.7 + 0.3 * Math.sin(T * 2.3 + l.ph))); d.updateMatrix(); fl.current.setMatrixAt(i, d.matrix); });
    fl.current.instanceMatrix.needsUpdate = true;
  });
  return (<group>
    <mesh position={[0, 11, ZW]}><planeGeometry args={[43.6, 22]} /><meshBasicMaterial map={drapeTex()} toneMapped={false} /></mesh>
    <mesh position={[0, 11.5, ZW + 0.12]}><planeGeometry args={[40, 17]} /><meshBasicMaterial map={radialTex('rgba(255,236,176,.75)', 'rgba(255,190,110,0)')} transparent depthWrite={false} blending={THREE.AdditiveBlending} /></mesh>
    {[-20.9, 20.9].map(x => <mesh key={x} position={[x, 11, ZW + 0.5]}><cylinderGeometry args={[0.65, 0.75, 22, 14]} /><meshStandardMaterial {...GOLD} /></mesh>)}
    <mesh position={[0, 11.5, ZW + 0.3]}><boxGeometry args={[25.9, 5.45, 0.3]} /><meshStandardMaterial {...GOLD} /></mesh>
    <mesh position={[0, 11.5, ZW + 0.5]}><planeGeometry args={[25.2, 5.17]} /><meshBasicMaterial map={wallTex()} toneMapped={false} /></mesh>
    {[-1, 1].map(sd => <group key={sd} position={[sd * 13.35, 11.5, ZW + 0.55]}><mesh><sphereGeometry args={[0.42, 12, 10]} /><meshStandardMaterial color="#ff8aa8" emissive="#ff4a7a" emissiveIntensity={0.55} roughness={0.3} /></mesh></group>)}
    <instancedMesh ref={leaf} args={[undefined, undefined, BANK.length]} frustumCulled={false}><sphereGeometry args={[1, 6, 5]} /><meshStandardMaterial color="#3f9a4a" roughness={0.9} /></instancedMesh>
    <instancedMesh ref={flo} args={[undefined, undefined, BANK.length]} frustumCulled={false}><sphereGeometry args={[1, 7, 5]} /><meshStandardMaterial roughness={0.6} emissive="#ffffff" emissiveIntensity={0.18} /></instancedMesh>
    <instancedMesh ref={bal} args={[undefined, undefined, BAL.length]} frustumCulled={false}><sphereGeometry args={[1, 14, 12]} /><meshStandardMaterial roughness={0.25} metalness={0.2} emissive="#ffffff" emissiveIntensity={0.22} /></instancedMesh>
    <instancedMesh ref={fl} args={[undefined, undefined, LIT.length]} frustumCulled={false}><sphereGeometry args={[1, 6, 5]} /><meshBasicMaterial color="#ffe6a0" /></instancedMesh>
    <Sparkles n={70} center={[0, 9, ZW + 2]} box={[42, 18, 3]} size={0.55} color="#ffe6a0" rise={0.2} />
  </group>);
}
export function Hall() {
  const shell = useRef<THREE.MeshStandardMaterial>(null!), ball = useRef<THREE.InstancedMesh>(null!), bunt = useRef<THREE.InstancedMesh>(null!), pet = useRef<THREE.InstancedMesh>(null!), flo = useRef<THREE.InstancedMesh>(null!), flame = useRef<THREE.InstancedMesh>(null!);
  const BALLS = useMemo(() => Array.from({ length: 70 }, () => ({ x: (Math.random() < 0.5 ? -1 : 1) * rnd(14, 20), y: rnd(2, 14), z: rnd(-44, 24), ph: rnd(0, 6.3), s: rnd(0.55, 0.9) })), []);
  useEffect(() => {
    const d = new THREE.Object3D(), c = new THREE.Color(), cols = ['#ff6fa5', '#ffd23f', '#5ec8ff', '#b07cff', '#ff9a3c', '#7dffb0', '#ffffff', '#ff5a5a'];
    BALLS.forEach((b, i) => ball.current.setColorAt(i, c.set(pickOf(cols))));
    for (let i = 0; i < 60; i++) { const u = i / 59, x = mix(-21, 21, u); d.position.set(x, 24 - Math.sin(u * PI) * 3.2 + 1 - 1, -20); d.rotation.set(0, 0, PI); d.scale.set(0.9, 1.2, 0.1); d.updateMatrix(); bunt.current.setMatrixAt(i, d.matrix); bunt.current.setColorAt(i, c.set(pickOf(cols))); }
    for (let i = 0; i < 360; i++) { d.position.set(rnd(-2.4, 2.4), 0.04, rnd(-48, 28)); d.rotation.set(-PI / 2, 0, rnd(0, 6)); d.scale.set(0.2, 0.28, 0.2); d.updateMatrix(); pet.current.setMatrixAt(i, d.matrix); pet.current.setColorAt(i, c.set(pickOf(['#ff8fb8', '#ffd1e3', '#ffffff', '#ff6f8f', '#ffe08a']))); }
    let k = 0; for (let ci = 0; ci < 18; ci++) { const sx = ci % 2 ? 1 : -1, z = 22 - Math.floor(ci / 2) * 9; for (let j = 0; j < 14; j++) { d.position.set(sx * (10.6 + rnd(-0.6, 0.6)), 0.7 + j * 0.09 + rnd(0, 0.3), z + rnd(-0.5, 0.5)); d.rotation.set(0, 0, 0); d.scale.setScalar(rnd(0.22, 0.34)); d.updateMatrix(); flo.current.setMatrixAt(k, d.matrix); flo.current.setColorAt(k, c.set(pickOf(['#ff6fa5', '#ffd23f', '#ffffff', '#ff9a3c', '#c48bff', '#ff5a5a']))); k++; } }
    for (let i = 0; i < 14; i++) { const a = (i / 14) * PI * 2; d.position.set(Math.cos(a) * 1.2, 6.3, CZ + Math.sin(a) * 1.2); d.scale.setScalar(0.09); d.updateMatrix(); flame.current.setMatrixAt(i, d.matrix); }
    [ball, bunt, pet, flo, flame].forEach(r => { r.current.instanceMatrix.needsUpdate = true; if (r.current.instanceColor) r.current.instanceColor.needsUpdate = true; });
  }, [BALLS]);
  useFrame(({ clock }) => {
    const T = clock.elapsedTime, d = new THREE.Object3D();
    if (shell.current) { shell.current.opacity = 1 - sst(BDFX.dome); shell.current.transparent = true; shell.current.visible = BDFX.dome < 0.999; }
    BALLS.forEach((b, i) => { d.position.set(b.x + Math.sin(T * 0.5 + b.ph) * 0.4, b.y + Math.sin(T * 0.7 + b.ph) * 0.5, b.z); d.scale.setScalar(b.s); d.updateMatrix(); ball.current.setMatrixAt(i, d.matrix); });
    ball.current.instanceMatrix.needsUpdate = true;
    if (flame.current) flame.current.visible = true;
  });
  const gold = <meshStandardMaterial {...GOLD} />;
  return (<>
    <mesh rotation={[-PI / 2, 0, 0]} position={[0, 0, -10]}><planeGeometry args={[44, 100]} /><meshStandardMaterial map={marble()} roughness={0.3} metalness={0.15} /></mesh>
    <mesh rotation={[-PI / 2, 0, 0]} position={[0, 0.02, -10]}><planeGeometry args={[5.6, 96]} /><meshStandardMaterial color="#9a1c3a" roughness={0.9} /></mesh>
    {[-2.9, 2.9].map(x => <mesh key={x} rotation={[-PI / 2, 0, 0]} position={[x, 0.03, -10]}><planeGeometry args={[0.25, 96]} /><meshStandardMaterial {...GOLD} /></mesh>)}
    <instancedMesh ref={pet} args={[undefined, undefined, 360]} frustumCulled={false}><circleGeometry args={[1, 6]} /><meshBasicMaterial side={THREE.DoubleSide} /></instancedMesh>
    {[-22, 22].map(x => <mesh key={x} position={[x, 15, -10]}><boxGeometry args={[0.6, 30, 100]} /><meshStandardMaterial color="#f6ead0" roughness={0.8} /></mesh>)}
    <mesh position={[0, 15, -58]}><boxGeometry args={[44, 30, 0.6]} /><meshStandardMaterial color="#f6ead0" roughness={0.8} /></mesh>
    {[-14.5, 14.5].map(x => <mesh key={`fw${x}`} position={[x, 15, 40]}><boxGeometry args={[15, 30, 0.6]} /><meshStandardMaterial color="#f6ead0" roughness={0.8} /></mesh>)}
    <mesh position={[0, 26, 40]}><boxGeometry args={[14, 8, 0.6]} /><meshStandardMaterial color="#f6ead0" roughness={0.8} /></mesh>
    {Array.from({ length: 18 }, (_, ci) => { const sx = ci % 2 ? 1 : -1, z = 22 - Math.floor(ci / 2) * 9; return <group key={ci} position={[sx * 11, 0, z]}>
      <mesh position={[0, 12.5, 0]}><cylinderGeometry args={[0.95, 1.1, 25, 14]} />{gold}</mesh><mesh position={[0, 0.5, 0]}><cylinderGeometry args={[1.5, 1.7, 1, 14]} /><meshStandardMaterial color="#fff6e0" /></mesh><mesh position={[0, 25.2, 0]}><boxGeometry args={[2.6, 0.8, 2.6]} />{gold}</mesh>
      <mesh position={[sx * -0.6, 1.3, 0]}><cylinderGeometry args={[0.5, 0.35, 1.2, 10]} /><meshStandardMaterial color="#fff0e0" roughness={0.4} /></mesh></group>; })}
    <instancedMesh ref={flo} args={[undefined, undefined, 252]} frustumCulled={false}><sphereGeometry args={[1, 7, 5]} /><meshStandardMaterial roughness={0.7} /></instancedMesh>
    {/* the vaulted ceiling (it dissolves when the sky is revealed) + golden ribs */}
    <mesh position={[0, 8, -10]} rotation={[PI / 2, 0, 0]}><cylinderGeometry args={[22, 22, 100, 36, 1, true, PI / 2, PI]} /><meshStandardMaterial ref={shell} color="#f2d890" emissive="#a87a20" emissiveIntensity={0.35} roughness={0.5} side={THREE.DoubleSide} transparent /></mesh>
    {Array.from({ length: 11 }, (_, i) => <mesh key={i} position={[0, 8, 34 - i * 9.4]}><torusGeometry args={[22, 0.3, 6, 36, PI]} />{gold}</mesh>)}
    {[-1, 1].flatMap(s => Array.from({ length: 8 }, (_, i) => <mesh key={`w${s}${i}`} position={[s * 21.6, 12, 26 - i * 10]}><planeGeometry args={[3.4, 11]} /><meshBasicMaterial color="#2a3f8a" /></mesh>))}
    {Array.from({ length: 5 }, (_, i) => <group key={`c${i}`} position={[0, 21, 24 - i * 17]}>
      <mesh rotation={[PI / 2, 0, 0]}><torusGeometry args={[2.2, 0.16, 8, 28]} />{gold}</mesh>
      <mesh rotation={[PI / 2, 0, 0]} position={[0, -0.8, 0]}><torusGeometry args={[1.3, 0.12, 8, 24]} />{gold}</mesh>
      <mesh position={[0, -0.4, 0]}><sphereGeometry args={[0.9, 12, 8]} /><meshBasicMaterial color="#fff0c0" /></mesh>
      <mesh position={[0, -0.4, 0]}><planeGeometry args={[11, 11]} /><meshBasicMaterial map={radialTex('rgba(255,225,150,.7)')} transparent depthWrite={false} blending={THREE.AdditiveBlending} /></mesh></group>)}
    <instancedMesh ref={ball} args={[undefined, undefined, 70]} frustumCulled={false}><sphereGeometry args={[1, 12, 10]} /><meshStandardMaterial roughness={0.25} metalness={0.2} /></instancedMesh>
    <instancedMesh ref={bunt} args={[undefined, undefined, 60]} frustumCulled={false}><coneGeometry args={[0.5, 1, 3]} /><meshBasicMaterial /></instancedMesh>
    <FrontWall />
    {/* dais with the cake */}
    {[0, 1, 2].map(i => <mesh key={i} position={[0, 0.2 + i * 0.4, CZ]}><boxGeometry args={[16 - i * 2.4, 0.4, 9 - i * 1.4]} /><meshStandardMaterial color="#a82a48" roughness={0.8} /></mesh>)}
    <group position={[0, 1.4, CZ]}><mesh position={[0, 1.4, 0]}><cylinderGeometry args={[1.8, 1.8, 2.8, 16]} /><meshStandardMaterial color="#fff6e8" roughness={0.6} /></mesh>
      {[[2.4, 1.5, '#ffb3d1'], [3.6, 1.1, '#ffffff'], [4.6, 0.9, '#ff8fb8']].map(([y, r, c], i) => <mesh key={i} position={[0, (y as number) + 1.5, 0]}><cylinderGeometry args={[(r as number), (r as number) * 1.15, 1.1, 20]} /><meshStandardMaterial color={c as string} roughness={0.5} /></mesh>)}</group>
    <instancedMesh ref={flame} args={[undefined, undefined, 14]} frustumCulled={false}><sphereGeometry args={[1, 6, 5]} /><meshBasicMaterial color="#ffd060" /></instancedMesh>
    <PartyFall nB={14} nF={110} />
    <Sparkles n={90} center={[0, 8, -10]} box={[40, 18, 80]} size={0.6} color="#ffe6a0" rise={0.25} />
    <PetalFall n={320} palette={['#ff8fb8', '#ffd1e3', '#ffffff', '#ffe08a', '#ff6f8f', '#c48bff', '#ff9a3c']} size={0.18} box={[26, 16, 26]} speed={1.6} fx="petals" />
    <PetalFall n={200} palette={['#ff6fa5', '#ffd23f', '#5ec8ff', '#b07cff', '#7dffb0', '#ff5a5a', '#ffffff']} size={0.14} box={[30, 18, 30]} speed={2.4} fx="confetti" />
    {/* the sky above (visible when the ceiling dissolves) */}
    <SkyDome top="#050a24" mid="#141c4a" bot="#2a2a60" />
    <StarDome moonPos={[-200, 360, -500]} />
    <Bursts at={[0, 80, -50]} spread={70} hy={[0, 50]} depth={[-30, 30]} scale={1.15} />
    <FireText center={[0, 0, -26]} dist={44} height={24} width={46} />
  </>);
}

/* helper used by the hall's door: night outside the open palace doors */
export function HallOutside() { return <mesh position={[0, 12, 70]}><planeGeometry args={[200, 80]} /><meshBasicMaterial color="#1a2250" fog={false} /></mesh>; }
export { stoneTex, woodTex };


/* =====================================================================================================
 *  THE ROYAL GARDEN on the way to the palace (z −6 … −88): a petal-strewn stone path with gold edges, eleven rose arches hung with
 *  blossoms and fairy lights, glowing lamp pillars, flower beds, cherry-blossom trees, topiary, and two fountains by the palace stairs.
 *  (everything sits on the real rendered ground, see terrainY)
 * ===================================================================================================== */
/** the height of the meadow MESH (a 90×90 grid: between its grid points it differs a little from meadowH), so things stand exactly on what is drawn */
export function terrainY(x: number, z: number) {
  const W = 520 / 90, fx = (x + 260) / W, fz = (z + 410) / W, ix = Math.max(0, Math.min(89, Math.floor(fx))), iz = Math.max(0, Math.min(89, Math.floor(fz)));
  const u = fx - ix, v = fz - iz, x0 = -260 + ix * W, z0 = -410 + iz * W, x1 = x0 + W, z1 = z0 + W;
  const ha = meadowH(x0, z0), hb = meadowH(x0, z1), hc = meadowH(x1, z1), hd = meadowH(x1, z0);
  return u + v <= 1 ? ha + u * (hd - ha) + v * (hb - ha) : hc + (1 - u) * (hb - hc) + (1 - v) * (hd - hc);
}
const stripGeo = (xa: (z: number) => number, xb: (z: number) => number, dy: number, z0: number, z1: number, step = 1.4) => {
  const pos: number[] = [], idx: number[] = [], n = Math.ceil(Math.abs(z1 - z0) / step);
  for (let i = 0; i <= n; i++) { const z = z0 + (z1 - z0) * i / n, a = xa(z), b = xb(z); pos.push(a, terrainY(a, z) + dy, z, b, terrainY(b, z) + dy, z); if (i < n) { const k = i * 2; idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
};
const BLOOM = ['#ff7fb0', '#ffc2d8', '#ffffff', '#ffd27a', '#ff5a8a', '#c9a0ff', '#ff9a5a', '#ffb3c8'];
const pathW = (z: number) => 2.3 + 1.3 * sst((-z - 66) / 20);
function Fountain({ x, z }: { x: number; z: number }) {
  const y = terrainY(x, z), dr = useRef<THREE.InstancedMesh>(null!), d = useMemo(() => new THREE.Object3D(), []), N = 40;
  const S = useMemo(() => Array.from({ length: N }, () => ({ a: rnd(0, 6.3), sp: rnd(0.7, 1.1), ph: Math.random(), r: rnd(0.6, 2.0), h: rnd(1.4, 2.6) })), []);
  useFrame(({ clock }) => { const T = clock.elapsedTime; S.forEach((s, i) => { const u = (((T * 0.55 * s.sp + s.ph) % 1) + 1) % 1, r = 0.15 + s.r * u; d.position.set(Math.cos(s.a) * r, 2.0 + s.h * 4 * u * (1 - u), Math.sin(s.a) * r); d.scale.setScalar(0.07 * (1 - 0.4 * u)); d.updateMatrix(); dr.current.setMatrixAt(i, d.matrix); }); dr.current.instanceMatrix.needsUpdate = true; });
  return (<group position={[x, y, z]}>
    <mesh position={[0, 0.35, 0]}><cylinderGeometry args={[2.9, 3.1, 0.7, 28]} /><meshStandardMaterial color="#f6ecd6" roughness={0.5} /></mesh>
    <mesh position={[0, 0.72, 0]} rotation={[PI / 2, 0, 0]}><torusGeometry args={[2.9, 0.12, 8, 36]} /><meshStandardMaterial color="#f0c050" metalness={0.65} roughness={0.28} emissive="#8a5a10" emissiveIntensity={0.3} /></mesh>
    <mesh position={[0, 0.62, 0]} rotation={[-PI / 2, 0, 0]}><circleGeometry args={[2.78, 28]} /><meshStandardMaterial color="#38d8e8" emissive="#1cb0d0" emissiveIntensity={1.0} roughness={0.15} /></mesh>
    <mesh position={[0, 1.2, 0]}><cylinderGeometry args={[0.28, 0.4, 1.2, 12]} /><meshStandardMaterial color="#f6ecd6" roughness={0.5} /></mesh>
    <mesh position={[0, 1.8, 0]}><cylinderGeometry args={[1.0, 0.5, 0.25, 20]} /><meshStandardMaterial color="#f6ecd6" roughness={0.5} /></mesh>
    <mesh position={[0, 2.05, 0]}><sphereGeometry args={[0.2, 10, 8]} /><meshStandardMaterial color="#f0c050" metalness={0.65} roughness={0.28} /></mesh>
    <instancedMesh ref={dr} args={[undefined, undefined, N]} frustumCulled={false}><sphereGeometry args={[1, 6, 5]} /><meshBasicMaterial color="#d8f8ff" transparent opacity={0.85} /></instancedMesh>
    <mesh position={[0, 0.9, 0]}><planeGeometry args={[9, 9]} /><meshBasicMaterial map={radialTex('rgba(90,230,255,.9)', 'rgba(90,230,255,0)')} transparent opacity={0.45} depthWrite={false} blending={THREE.AdditiveBlending} /></mesh>
  </group>);
}
export function PalaceGarden() {
  const NA = 11, NB = 15, NT = 20;
  const refs = { bl: useRef<THREE.InstancedMesh>(null!), lf: useRef<THREE.InstancedMesh>(null!), bu: useRef<THREE.InstancedMesh>(null!), mo: useRef<THREE.InstancedMesh>(null!), fl: useRef<THREE.InstancedMesh>(null!), pi: useRef<THREE.InstancedMesh>(null!), or: useRef<THREE.InstancedMesh>(null!), ha: useRef<THREE.InstancedMesh>(null!), tr: useRef<THREE.InstancedMesh>(null!), cr: useRef<THREE.InstancedMesh>(null!), pe: useRef<THREE.InstancedMesh>(null!) };
  const archZ = useMemo(() => Array.from({ length: NA }, (_, k) => -18 - k * 6.4), []);
  const stZ = useMemo(() => Array.from({ length: NB }, (_, k) => -14 - k * 5), []);
  const mid = useMemo(() => stripGeo(z => -pathW(z), z => pathW(z), 0.09, -4, -90), []), eL = useMemo(() => stripGeo(z => -pathW(z) - 0.18, z => -pathW(z) + 0.06, 0.11, -4, -90), []), eR = useMemo(() => stripGeo(z => pathW(z) - 0.06, z => pathW(z) + 0.18, 0.11, -4, -90), []);
  const hq = useMemo(() => new THREE.Quaternion(), []), d = useMemo(() => new THREE.Object3D(), []), halo = useMemo(() => radialTex('rgba(255,215,140,1)'), []);
  useEffect(() => { const c = new THREE.Color(), set = (m: THREE.InstancedMesh, i: number, x: number, y: number, z: number, sx: number, sy = sx, sz = sx, col?: string) => { d.position.set(x, y, z); d.rotation.set(0, 0, 0); d.scale.set(sx, sy, sz); d.updateMatrix(); m.setMatrixAt(i, d.matrix); if (col) m.setColorAt(i, c.set(col)); };
    let kb = 0, kl = 0, ku = 0;
    archZ.forEach(z => { const y0 = terrainY(0, z);   // rose arches over the path: blossoms, leaves and fairy lights on a half circle
      for (let k = 0; k < 30; k++) { const a = rnd(0.05, PI - 0.05), r = 3.4 + rnd(-0.22, 0.22); set(refs.bl.current, kb++, Math.cos(a) * r, y0 + Math.sin(a) * r * 0.95 + 0.1, z + rnd(-0.2, 0.2), rnd(0.12, 0.24), rnd(0.12, 0.2), rnd(0.12, 0.24), pickOf(BLOOM)); }
      for (let k = 0; k < 24; k++) { const a = rnd(0.0, PI), r = 3.4 + rnd(-0.3, 0.3); set(refs.lf.current, kl++, Math.cos(a) * r, y0 + Math.sin(a) * r * 0.95 + 0.1, z + rnd(-0.25, 0.25), rnd(0.12, 0.2), rnd(0.07, 0.12), rnd(0.12, 0.2), pickOf(['#2f7a3a', '#3f9a45', '#4aa84e', '#2a6a36'])); }
      for (let k = 0; k < 12; k++) { const a = (k + 0.5) / 12 * PI; set(refs.bu.current, ku++, Math.cos(a) * 3.2, y0 + Math.sin(a) * 3.2 * 0.95 + 0.05, z + 0.28, 0.06, 0.06, 0.06); } });
    let km = 0, kf = 0, kp = 0;
    stZ.forEach((z, i) => [-1, 1].forEach(sd => { const bx = sd * (6.8 + 1.0 * (i % 2)) + rnd(-0.3, 0.3), by = terrainY(bx, z);   // flower beds
      set(refs.mo.current, km++, bx, by + 0.05, z, 2.5, 0.5, 2.0, '#3a8a40');
      for (let k = 0; k < 20; k++) { const a = rnd(0, 6.3), r = Math.sqrt(Math.random()), x = bx + Math.cos(a) * r * 2.3, zz = z + Math.sin(a) * r * 1.85; set(refs.fl.current, kf++, x, terrainY(x, zz) + 0.22 + (1 - r * r) * 0.35, zz, rnd(0.13, 0.22), rnd(0.1, 0.16), rnd(0.13, 0.22), pickOf(BLOOM)); }
      const lx = sd * 4.5; set(refs.pi.current, kp, lx, terrainY(lx, z) + 0.6, z, 1); })); 
    for (let i = 0; i < NB * 2; i++) { const z = stZ[i >> 1], lx = (i % 2 ? 1 : -1) * 4.5, y = terrainY(lx, z); set(refs.pi.current, i, lx, y + 0.55, z, 1); set(refs.or.current, i, lx, y + 1.45, z, 0.2); }
    for (let i = 0; i < 240; i++) { const z = rnd(-84, -7), x = rnd(-1, 1) * (pathW(z) - 0.3); d.position.set(x, terrainY(x, z) + 0.12, z); d.rotation.set(rnd(-0.1, 0.1), rnd(0, 6.3), rnd(-0.1, 0.1)); d.scale.set(rnd(0.07, 0.11), 0.014, rnd(0.05, 0.08)); d.updateMatrix(); refs.pe.current.setMatrixAt(i, d.matrix); refs.pe.current.setColorAt(i, c.set(pickOf(['#ffb3cf', '#ff7fa8', '#ffffff', '#ffd2e2', '#ff9ec4']))); }
    for (let i = 0; i < NT; i++) { const sd = i % 2 ? 1 : -1, z = -22 - (i >> 1) * 6.3 + rnd(-1, 1), x = sd * (13 + rnd(0, 5)), y = terrainY(x, z), h = rnd(3.2, 4.4);   // cherry-blossom trees
      d.position.set(x, y + h / 2, z); d.rotation.set(0, 0, rnd(-0.06, 0.06)); d.scale.set(1, h, 1); d.updateMatrix(); refs.tr.current.setMatrixAt(i, d.matrix);
      [[0, 0.5, 0, 2.3], [1.3, 0.1, 0.5, 1.7], [-1.2, 0.2, -0.6, 1.8]].forEach(([ox, oy, oz, r], q) => set(refs.cr.current, i * 3 + q, x + ox, y + h + oy, z + oz, r, r * 0.8, r, pickOf(['#ffb3cf', '#ffc9dc', '#ff9ec4', '#ffd6e4']))); }
    Object.values(refs).forEach(r => { r.current.instanceMatrix.needsUpdate = true; if (r.current.instanceColor) r.current.instanceColor.needsUpdate = true; }); }, [archZ, stZ, d]); // eslint-disable-line
  useFrame(({ camera }) => { const m = refs.ha.current; if (!m) return; hq.copy(camera.quaternion); for (let i = 0; i < NB * 2; i++) { const z = stZ[i >> 1], lx = (i % 2 ? 1 : -1) * 4.5; d.position.set(lx, terrainY(lx, z) + 1.45, z); d.quaternion.copy(hq); d.scale.setScalar(2.2); d.updateMatrix(); m.setMatrixAt(i, d.matrix); } m.instanceMatrix.needsUpdate = true; });
  const GOLDM = { color: '#f0c050', metalness: 0.65, roughness: 0.28, emissive: '#8a5a10', emissiveIntensity: 0.3 };
  return (<>
    <mesh geometry={mid}><meshStandardMaterial color="#efe3c8" roughness={0.7} side={THREE.DoubleSide} polygonOffset polygonOffsetFactor={-2} polygonOffsetUnits={-2} /></mesh>
    <mesh geometry={eL}><meshStandardMaterial {...GOLDM} side={THREE.DoubleSide} polygonOffset polygonOffsetFactor={-3} polygonOffsetUnits={-3} /></mesh><mesh geometry={eR}><meshStandardMaterial {...GOLDM} side={THREE.DoubleSide} polygonOffset polygonOffsetFactor={-3} polygonOffsetUnits={-3} /></mesh>
    <instancedMesh ref={refs.pe} args={[undefined, undefined, 240]} frustumCulled={false}><sphereGeometry args={[1, 6, 4]} /><meshStandardMaterial roughness={0.6} /></instancedMesh>
    {archZ.map((z, i) => <mesh key={i} position={[0, terrainY(0, z) + 0.05, z]}><torusGeometry args={[3.4, 0.11, 8, 26, PI]} /><meshStandardMaterial {...GOLDM} /></mesh>)}
    <instancedMesh ref={refs.bl} args={[undefined, undefined, NA * 30]} frustumCulled={false}><sphereGeometry args={[1, 8, 6]} /><meshStandardMaterial roughness={0.6} emissive="#ff6fa0" emissiveIntensity={0.12} /></instancedMesh>
    <instancedMesh ref={refs.lf} args={[undefined, undefined, NA * 24]} frustumCulled={false}><sphereGeometry args={[1, 6, 5]} /><meshStandardMaterial roughness={0.9} /></instancedMesh>
    <instancedMesh ref={refs.bu} args={[undefined, undefined, NA * 12]} frustumCulled={false}><sphereGeometry args={[1, 6, 5]} /><meshBasicMaterial color="#fff0b0" toneMapped={false} /></instancedMesh>
    <instancedMesh ref={refs.mo} args={[undefined, undefined, NB * 2]} frustumCulled={false}><sphereGeometry args={[1, 10, 8]} /><meshStandardMaterial roughness={1} /></instancedMesh>
    <instancedMesh ref={refs.fl} args={[undefined, undefined, NB * 2 * 20]} frustumCulled={false}><sphereGeometry args={[1, 7, 5]} /><meshStandardMaterial roughness={0.6} emissive="#ff6fa0" emissiveIntensity={0.1} /></instancedMesh>
    <instancedMesh ref={refs.pi} args={[undefined, undefined, NB * 2]} frustumCulled={false}><cylinderGeometry args={[0.2, 0.26, 1.1, 10]} /><meshStandardMaterial color="#f6ecd6" roughness={0.5} /></instancedMesh>
    <instancedMesh ref={refs.or} args={[undefined, undefined, NB * 2]} frustumCulled={false}><sphereGeometry args={[1, 10, 8]} /><meshBasicMaterial color="#ffe6a8" toneMapped={false} /></instancedMesh>
    <instancedMesh ref={refs.ha} args={[undefined, undefined, NB * 2]} frustumCulled={false}><planeGeometry args={[1, 1]} /><meshBasicMaterial map={halo} transparent opacity={0.8} depthWrite={false} blending={THREE.AdditiveBlending} fog={false} /></instancedMesh>
    <instancedMesh ref={refs.tr} args={[undefined, undefined, NT]} frustumCulled={false}><cylinderGeometry args={[0.16, 0.26, 1, 8]} /><meshStandardMaterial color="#5a3a28" roughness={1} /></instancedMesh>
    <instancedMesh ref={refs.cr} args={[undefined, undefined, NT * 3]} frustumCulled={false}><sphereGeometry args={[1, 12, 9]} /><meshStandardMaterial roughness={0.8} emissive="#ff8ab8" emissiveIntensity={0.15} /></instancedMesh>
    {[-1, 1].map(sd => <group key={sd} position={[sd * 8.2, terrainY(sd * 8.2, -83), -83]}>{/* topiary beside the stairs */}
      <mesh position={[0, 0.5, 0]}><cylinderGeometry args={[0.5, 0.6, 1, 12]} /><meshStandardMaterial color="#f6ecd6" roughness={0.5} /></mesh>
      {[[1.5, 0.95], [2.65, 0.7], [3.5, 0.45]].map(([y, r], k) => <mesh key={k} position={[0, y, 0]}><sphereGeometry args={[r, 14, 12]} /><meshStandardMaterial color="#2f7a3a" roughness={1} /></mesh>)}
      <mesh position={[0, 4.05, 0]}><sphereGeometry args={[0.2, 10, 8]} /><meshStandardMaterial color="#ff7fb0" emissive="#ff5a8a" emissiveIntensity={0.5} /></mesh></group>)}
    <Fountain x={-14} z={-82} /><Fountain x={14} z={-82} />
    <Sparkles n={150} center={[0, 3.2, -48]} box={[26, 7, 90]} size={0.5} color="#ffe9b0" rise={0.1} />
    <Sparkles n={80} center={[0, 2.4, -48]} box={[22, 5, 84]} size={0.42} color="#ffc2dd" rise={0.14} />
  </>);
}
