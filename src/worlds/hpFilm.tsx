import { useFrame } from '@react-three/fiber';
import { useEffect } from 'react';
import * as THREE from 'three';
import { get, useGame } from '../state/store';
import { CINE, BM, type CinePose } from './anchors';
import { setNpc } from './hpNpc';

/* ================= the opening film of the magic-school world =================
 * CHOREO[chapter](t) is called every frame with the seconds since that chapter began. It only WRITES into CINE:
 * the camera, where the two of them stand / walk / sit / fly, the NPCs, the train. Subtitles, sounds and chapter order live in story/hpCinema.ts. */
const PI = Math.PI;
const cl = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const smooth = (a: number, b: number, x: number) => { const t = cl((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const mix = (a: number, b: number, u: number) => a + (b - a) * u;
const cam = (px: number, py: number, pz: number, lx: number, ly: number, lz: number, fov = 46) => { CINE.cam.pos.set(px, py, pz); CINE.cam.look.set(lx, ly, lz); CINE.cam.fov = fov; };
/** blend two camera shots: a / b = [px,py,pz, lx,ly,lz, fov] */
type Shot = [number, number, number, number, number, number, number];
const shot = (a: Shot, b: Shot, u: number) => cam(mix(a[0], b[0], u), mix(a[1], b[1], u), mix(a[2], b[2], u), mix(a[3], b[3], u), mix(a[4], b[4], u), mix(a[5], b[5], u), mix(a[6], b[6], u));
const hero = (i: 0 | 1, o: Partial<CinePose>) => { Object.assign(CINE.p[i], { x: 0, y: 0, z: 0, yaw: 0, pitch: 0, roll: 0, walk: false, sit: false, fly: false, vis: true, pose: undefined }, o); };
const hide = () => { hero(0, { vis: false }); hero(1, { vis: false }); };
const LK = { bg: new THREE.Color(), hemi: new THREE.Color(), light: 1.8, near: 60, far: 260 };
const tc = new THREE.Color(), tc2 = new THREE.Color();
const setLook = (bg: string, hemi: string, light: number, near: number, far: number) => { LK.bg.set(bg); LK.hemi.set(hemi); LK.light = light; LK.near = near; LK.far = far; CINE.look = LK; };
const fadeLook = (bg1: string, bg2: string, h1: string, h2: string, u: number, light: number, near: number, far: number) => { LK.bg.set(bg1).lerp(tc.set(bg2), u); LK.hemi.set(h1).lerp(tc2.set(h2), u); LK.light = light; LK.near = near; LK.far = far; CINE.look = LK; };

type Pts = [number, number][];
const plen = (pts: Pts) => { let L = 0; for (let k = 0; k < pts.length - 1; k++) L += Math.hypot(pts[k + 1][0] - pts[k][0], pts[k + 1][1] - pts[k][1]); return L; };
function along(pts: Pts, d: number) {
  let rem = Math.max(0, d);
  for (let k = 0; k < pts.length - 1; k++) {
    const [ax, az] = pts[k], [bx, bz] = pts[k + 1], L = Math.hypot(bx - ax, bz - az), last = k === pts.length - 2;
    if (rem <= L || last) { const u = L ? Math.min(1, rem / L) : 1; return { x: ax + (bx - ax) * u, z: az + (bz - az) * u, yaw: Math.atan2(bx - ax, bz - az), end: last && rem >= L }; }
    rem -= L;
  }
  return { x: pts[0][0], z: pts[0][1], yaw: 0, end: true };
}
/** the two of them walking side by side along a path; d = metres covered so far */
function pairWalk(pts: Pts, d: number, gap = 0.95, lag = 0.15) {
  const a = along(pts, d), b = along(pts, d - lag), rx = Math.cos(a.yaw), rz = -Math.sin(a.yaw), w = !a.end;
  hero(0, { x: a.x - rx * gap / 2, z: a.z - rz * gap / 2, yaw: a.yaw, walk: w }); hero(1, { x: b.x + rx * gap / 2, z: b.z + rz * gap / 2, yaw: b.yaw, walk: w });
  return a;
}
function npcWalk(id: string, pts: Pts, d: number, extra: { sc?: number; act?: string } = {}) { const a = along(pts, d); setNpc(id, { x: a.x, z: a.z, yaw: a.yaw, walk: !a.end, ...extra }); return a; }

/* ---------- the three outdoor train shots: camera keyframes copied one-to-one from the reference film ----------
 * Each row = [seconds, camX, camY, camZ, lookX, lookY, lookZ, fov], interpolated with the same Catmull-Rom curve.
 * They were authored in the reference's own coordinates, so each set is translated into this scene:
 *   leaving  – rows are absolute around the station; train position = reference train position − 14
 *   journey  – rows are relative to the train's nose (the train itself never moves in the reference, the world flows past)
 *   viaduct  – rows are absolute around the bridge centre, the castle lies far off to the left across the valley */
type Row = number[];
function kfc(rows: Row[], t: number): number[] {
  const n = rows.length, out: number[] = [];
  if (t <= rows[0][0]) return rows[0].slice(1);
  if (t >= rows[n - 1][0]) return rows[n - 1].slice(1);
  let i = 0; while (i < n - 2 && t > rows[i + 1][0]) i++;
  const p0 = rows[Math.max(0, i - 1)], p1 = rows[i], p2 = rows[i + 1], p3 = rows[Math.min(n - 1, i + 2)];
  const u = (t - p1[0]) / (p2[0] - p1[0]), u2 = u * u, u3 = u2 * u, dt1 = p2[0] - p1[0];
  for (let k = 1; k < p1.length; k++) {
    const m1 = (p2[k] - p0[k]) / Math.max(0.001, p2[0] - p0[0]) * dt1, m2 = (p3[k] - p1[k]) / Math.max(0.001, p3[0] - p1[0]) * dt1;
    out.push((2 * u3 - 3 * u2 + 1) * p1[k] + (u3 - 2 * u2 + u) * m1 + (-2 * u3 + 3 * u2) * p2[k] + (u3 - u2) * m2);
  }
  return out;
}
const LEAVE_ROWS: Row[] = [[0, 32, 1.5, 3.5, 42, 1.9, -8, 40], [4, 54, 3, 4, 72, 2.4, -8, 38], [8, 84, 6, 8, 112, 3, -8, 36], [13, 128, 15, 16, 172, 4, -8, 38], [18, 192, 28, 24, 250, 3, -8, 42], [26, 300, 46, 40, 372, 2, -8, 44]];
const JOURNEY_ROWS: Row[] = [[0, 53, 2.2, 4, 42, 1.8, -8, 40], [5, 58, 2, 1, 46, 2, -8, 38], [9, 32, 2.4, 7, 34, 2, -8, 46], [12, 72, 2.6, -2, 46, 2, -8, 40], [18, 72, 4, -17, 44, 2.5, -8, 40], [21, 46, 17, 9, 40, 0, -8, 50], [26, 38, 26, 13, 36, 0, -8, 52], [30, 22, 10, 11, 40, 2, -8, 46]];
const VIADUCT_ROWS: Row[] = [[0, -40, 3.5, 6, -58, 2.5, -26, 42], [6, -32, 6, 26, -44, 3, -36, 40], [14, -14, 28, 90, -4, 6, -130, 44], [24, 0, 62, 200, 0, 18, -330, 50], [34, 0, 100, 340, 0, 30, -520, 58]];
const LEAVE_X = (t: number) => 5 * t + 0.3 * t * t;      // my train's x while it pulls out (reference: 14 + 5t + 0.3t², minus its 14 m head start)
const JOURNEY_X0 = LEAVE_X(26);                             // = where the leaving shot ended
/** outdoor colour grading over the three shots (90 s: morning → golden hour → dusk) */
function outdoorLook(tg: number, near: number, far: number) {
  const u = cl(tg / 90), k = u < 0.55 ? u / 0.55 : (u - 0.55) / 0.45;
  fadeLook(u < 0.55 ? '#cfe2f0' : '#f2c690', u < 0.55 ? '#f2c690' : '#7a5f8a', '#fff0e0', '#ffc890', k, mix(2.1, 1.5, u), near, far);
}
function leaving(t: number) {
  hide(); CINE.trainX = LEAVE_X(t); CINE.speed = 5 + 0.6 * t;
  const v = kfc(LEAVE_ROWS, t); cam(v[0] - 53.4, v[1] + 0.9, v[2] + 7.9, v[3] - 53.4, v[4] + 0.9, v[5] + 7.9, v[6]);
  outdoorLook(t, 120, 1400);
}
function journeyRide(t: number) {
  hide(); CINE.speed = 26; CINE.trainX = JOURNEY_X0 + 26 * t;
  const v = kfc(JOURNEY_ROWS, t), tx = CINE.trainX - 39.3;
  cam(tx + v[0], v[1] + 0.9, v[2] + 7.9, tx + v[3], v[4] + 0.9, v[5] + 7.9, v[6]);
  outdoorLook(26 + t, 120, 1400);
}
function viaduct(t: number) {
  hide(); CINE.speed = 5.5;
  const th = -0.4 + 5.5 * t / 140; CINE.trainX = BM + 140 * Math.sin(th);     // the reference train rides a curve; here it rides the straight bridge at the same pace
  const v = kfc(VIADUCT_ROWS, t); cam(BM + v[0], v[1], v[2] + 20, BM + v[3], v[4], v[5] + 20, v[6]);
  outdoorLook(56 + t, 380, 2600);
}

/* ---------- broom flight ---------- */
const FLY = new THREE.CatmullRomCurve3([[-3, 1.4, 8], [-2, 4, 0], [6, 9, -20], [16, 14, -42], [4, 21, -68], [-18, 30, -80], [-24, 20, -60], [-8, 9, -30], [0, 3.5, -13], [0, 0.78, -6]].map(p => new THREE.Vector3(p[0], p[1], p[2])), false, 'catmullrom', 0.5);
const LOOP = new THREE.CatmullRomCurve3(Array.from({ length: 12 }, (_, k) => { const a = k / 12 * PI * 2; return new THREE.Vector3(Math.cos(a) * 40, 13 + Math.sin(a * 2) * 5, -58 + Math.sin(a) * 26); }), true, 'catmullrom', 0.5);
const fp = new THREE.Vector3(), ft = new THREE.Vector3(), ft2 = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0), eul = new THREE.Euler(0, 0, 0, 'YXZ'), off = new THREE.Vector3();
function flight(curve: THREE.CatmullRomCurve3, u: number, camMode: number, bank = 1, cycle = 4) {
  u = cl(u, 0, 0.9999); curve.getPointAt(u, fp); curve.getTangentAt(u, ft); curve.getTangentAt(Math.min(0.9999, u + 0.01), ft2);
  const yaw = Math.atan2(ft.x, ft.z), yaw2 = Math.atan2(ft2.x, ft2.z); let dy = yaw2 - yaw; if (dy > PI) dy -= PI * 2; if (dy < -PI) dy += PI * 2;
  const pitch = -Math.asin(cl(ft.y, -1, 1)) * 0.8, roll = cl(-dy * 14 * bank, -0.55, 0.55);
  const rx = -Math.cos(yaw), rz = Math.sin(yaw), fx = Math.sin(yaw), fz = Math.cos(yaw);
  const base = fp.clone();
  [0, 1].forEach(i => {
    const side = i === 0 ? -0.85 : 0.85, back = i === 0 ? 0 : 0.5, lift = i === 0 ? 0 : 0.35 + Math.sin(u * 40) * 0.05;
    const cx = base.x + rx * side - fx * back, cy = base.y + lift + Math.sin(u * 55 + i * 2) * 0.05, cz = base.z + rz * side - fz * back;
    eul.set(pitch, yaw, roll); off.set(0, -0.7, 0).applyEuler(eul);
    hero(i as 0 | 1, { x: cx + off.x, y: cy + off.y, z: cz + off.z, yaw, pitch, roll, fly: true });
    setNpc(`broom${i}`, { x: cx, y: cy, z: cz, yaw, sc: pitch });
  });
  const mid = base.clone();
  // cameras: 0 chase, 1 side, 2 wide, 3 front
  const R = new THREE.Vector3(rx, 0, rz), F = new THREE.Vector3(fx, 0, fz);
  const shots: THREE.Vector3[] = [mid.clone().addScaledVector(F, -8).addScaledVector(R, 2.2).add(new THREE.Vector3(0, 2.6, 0)), mid.clone().addScaledVector(R, 11).addScaledVector(F, 1).add(new THREE.Vector3(0, 1.2, 0)), mid.clone().addScaledVector(F, -16).addScaledVector(R, -14).add(new THREE.Vector3(0, 8, 0)), mid.clone().addScaledVector(F, 12).addScaledVector(R, 2).add(new THREE.Vector3(0, 1.5, 0))];
  const ia = Math.floor(camMode) % cycle, ib = (ia + 1) % cycle, a = shots[ia], b = shots[ib], k = smooth(0, 1, camMode - Math.floor(camMode));
  const front = (ia === 3 ? 1 - k : 0) + (ib === 3 ? k : 0), ahead = 3 * (1 - front);
  cam(mix(a.x, b.x, k), mix(a.y, b.y, k), mix(a.z, b.z, k), mid.x + fx * ahead, mid.y + 0.4, mid.z + fz * ahead, 50);
}
export function skyFree(T: number) {
  const u = (T * 0.045) % 1, cm = (T / 14) % 3;   // a new camera angle every ~14 s: chase → side → wide → chase…
  flight(LOOP, u, cm, 0.8, 3);
}

/* ---------- the chapters ---------- */
type Fn = (t: number) => void;
const NPC_AREA: Record<string, (T: number) => void> = {
  grounds: T => { setNpc('hagrid', { x: -5.2, z: -3.4, yaw: 0.7, act: Math.sin(T * 0.4) > 0.7 ? 'wave' : '' }); setNpc('kid1', { x: 2.5 + Math.sin(T * 0.2) * 3, z: -4.5, yaw: Math.cos(T * 0.2) > 0 ? PI / 2 : -PI / 2, walk: true }); setNpc('mcgonagall', { x: 4.2, z: -6.2, yaw: -0.5 }); },
  hall: T => { setNpc('dumbledore', { x: -1.5, z: -4.5, yaw: 0.35 }); setNpc('mcgonagall', { x: 1.7, z: -6, yaw: -0.3 }); setNpc('nick', { x: 2.4, y: 1.15 + Math.sin(T) * 0.1, z: -2.6, yaw: -0.6 }); },
  platform: T => { setNpc('kid1', { x: -3 + ((T * 0.6) % 9), z: 2.4, yaw: PI / 2, walk: true }); setNpc('kid2', { x: 6 - ((T * 0.5) % 9), z: 3.2, yaw: -PI / 2, walk: true }); },
  pitch: T => { setNpc('harry', { x: -3.2, z: -1.6, yaw: 0.5, act: 'point' }); setNpc('ron', { x: 3.2, z: -2, yaw: -0.5, act: Math.sin(T * 0.5) > 0.6 ? 'cheer' : '' }); },
  common: () => { setNpc('hermione', { x: 2.4, z: -2.8, yaw: -0.6 }); setNpc('ron', { x: -2.5, z: -3, yaw: 0.6 }); },
  chamber: () => { setNpc('snape', { x: -2.8, z: -4, yaw: 0.5 }); },
};
const CHOREO: Record<string, Fn> = {
  /* 1. King's Cross: they run at the wall between platforms 9 and 10 */
  kings: t => {
    CINE.look = null;
    const P: Pts = [[-5.5, 8.2], [-1.2, 3.2], [0, -4.6]], d = Math.min(plen(P), t * 1.5), a = pairWalk(P, d, 0.95, 0.2);
    const vis = t < 9.75; CINE.p[0].vis = vis; CINE.p[1].vis = vis;
    setNpc('trolley', { x: a.x + Math.cos(a.yaw) * 1.25, z: a.z - Math.sin(a.yaw) * 1.25, yaw: a.yaw + PI / 2, vis });
    CINE.fx.portal = smooth(5, 9, t) * (1 - smooth(10.2, 12.5, t));
    const u = smooth(0, 12, t); cam(mix(-7, -0.6, u), mix(1.9, 1.7, u), mix(10, 2.6, u), mix(-3, 0, u), mix(1.4, 2.6, u), mix(2, -5.5, u), mix(44, 40, u));
  },
  /* 2. platform nine and three-quarters: the board, then the walk to the scarlet train */
  board: t => {
    CINE.look = null;
    const P: Pts = [[-9, -3.3], [-9, -1.2], [-4.6, -1.2], [-4.6, -7.1]], d = Math.max(0, (t - 5.2) * 1.15), a = pairWalk(P, d, 0.95, 0.2);
    const vis = t > 5.2 && t < 16.4; CINE.p[0].vis = vis; CINE.p[1].vis = vis;
    setNpc('trolley', { x: a.x + Math.cos(a.yaw) * 1.25, z: a.z - Math.sin(a.yaw) * 1.25, yaw: a.yaw + PI / 2, vis });
    const A: Shot = [-9.6, 4.5, 4.6, -9, 5.6, -3, 40], A2: Shot = [-8.6, 4.2, 2.8, -9, 5.6, -3, 40], B: Shot = [-6.4, 1.9, 4.2, -8, 1.5, -3, 46], C: Shot = [-1.4, 1.8, 3.4, a.x - 0.6, 1.3, a.z, 46];
    if (t < 5) shot(A, A2, smooth(0, 5, t)); else if (t < 9) shot(A2, B, smooth(5, 9, t)); else shot(B, C, smooth(9, 12, t));
  },
  /* 3. the compartment: they sit across from each other, the window slides into motion */
  carriage: t => {
    CINE.look = null; const sp = cl(CINE.speed / 12);
    CINE.speed = t < 15.6 ? 0 : (t - 15.6) * 1.1;
    hero(0, { x: -1.62, y: 0.06, z: 0.1, yaw: PI / 2, sit: true, roll: Math.sin(t * 9) * 0.004 * sp }); hero(1, { x: 1.62, y: 0.06, z: 0.1, yaw: -PI / 2, sit: true, roll: Math.sin(t * 9 + 1) * 0.004 * sp });
    const u = smooth(0, 18, t); cam(0, mix(1.58, 1.5, u), mix(4.5, 3.4, u), 0, 1.4, -2.4, 52);
  },
  /* 4 + 5. outside: the Express pulls out of the station and rushes through the countryside to the great viaduct */
  leaving, journey: journeyRide, viaduct,
  /* 6. night: Hagrid is waiting on the little platform at Hogsmeade */
  arrive: t => {
    setLook('#0a1024', '#7f98d8', 1.4, 25, 150);
    const P: Pts = [[-4.6, -7.0], [-4.6, -1.3]], d = Math.min(plen(P), t * 1.5);
    if (t < 13) {
      const a = along(P, d), yawEnd = mix(0, 1.0, smooth(5, 6.6, t)), rest = a.end;
      hero(0, { x: a.x - 0.5, z: a.z, yaw: rest ? yawEnd : a.yaw, walk: !rest }); hero(1, { x: a.x + 0.5, z: a.z + (rest ? 0 : -0.25), yaw: rest ? yawEnd : a.yaw, walk: !rest });
    } else {
      const a = along([[-4.6, -1.3], [16, -1.3]], Math.max(0, (t - 14) * 1.7) + 0.001);
      hero(0, { x: a.x - 0.5, z: a.z - 0.3, yaw: PI / 2, walk: true }); hero(1, { x: a.x - 0.5, z: a.z + 0.4, yaw: PI / 2, walk: true });
    }
    if (t < 7.4) npcWalk('hagrid', [[14, -1.1], [1.7, -1.1]], Math.max(0, (t - 0.8) * 2.1)); else if (t < 14) setNpc('hagrid', { x: 1.7, z: -1.1, yaw: -1.35, act: t > 7.6 && t < 9 ? 'wave' : '' }); else npcWalk('hagrid', [[1.7, -1.1], [20, -1.1]], (t - 13.4) * 1.9);
    const u = smooth(0, 14, t); shot([-2.6, 1.7, 4.8, -1, 1.4, -1.5, 44], [0.2, 1.6, 3.9, 0.4, 1.5, -1.2, 40], u);
    if (t > 13) { CINE.cam.pos.x += (t - 13) * 1.5; CINE.cam.look.x += (t - 13) * 1.9; }
  },
  /* 7. Ollivanders: the wand chooses the wizard */
  shop: t => {
    CINE.look = null;
    const Ph: Pts = [[-4, 0.8], [-0.9, -1.35]], Pr: Pts = [[-4.6, 1.6], [0.9, -1.35]], k = cl(t / 3.6);
    const a = along(Ph, k * plen(Ph)), b = along(Pr, k * plen(Pr)), yaw = mix(a.yaw, PI, smooth(3.6, 4.6, t)), yaw2 = mix(b.yaw, PI, smooth(3.6, 4.6, t));
    hero(0, { x: a.x, z: a.z, yaw, walk: k < 1 }); hero(1, { x: b.x, z: b.z, yaw: yaw2, walk: k < 1 });
    setNpc('ollivander', { x: 0, z: -3.95, yaw: 0, act: t > 8 && t < 10 ? 'point' : '' }); setNpc('hagrid', { x: 3.5, z: -1.1, yaw: -1.5 });
    // the wands: his from 8.5, hers from 16.5 — they glow when the wand has chosen
    const g0 = smooth(12, 13.2, t) * (1 - 0.65 * smooth(15, 17, t)), g1 = smooth(20, 21.2, t);
    setNpc('wand0', { x: -0.62, y: 1.18, z: -1.75, yaw: 0, vis: t > 8.5, sc: g0 }); setNpc('wand1', { x: 1.18, y: 1.18, z: -1.75, yaw: 0, vis: t > 16.5, sc: g1 });
    CINE.fx.spark = t >= 20 ? t - 20 : t >= 12 ? t - 12 : -1; CINE.fx.wx = t >= 20 ? 1.18 : -0.62; CINE.fx.wy = 1.45; CINE.fx.wz = -1.9;
    const u = smooth(0, 28, t); cam(0, mix(1.62, 1.5, u), mix(4.0, 2.9, u), 0, 1.5, -3, 46);
  },
  /* 8. on brooms over the lake to the castle */
  fly: t => {
    CINE.look = null; const u = smooth(0, 24, t) * 0.9999;
    flight(FLY, u, cl(t / 6, 0, 3.0));
    if (t > 22) CINE.cam.fov = 50;
  },
  /* 9. the grounds: McGonagall, Hagrid, a flurry of students, Hedwig */
  grounds: t => {
    CINE.look = null;
    hero(0, { x: -0.55, z: 0.9, yaw: 0.2 }); hero(1, { x: 0.55, z: 0.9, yaw: -0.2 });
    npcWalk('mcgonagall', [[0, -22], [0, -2.0]], Math.max(0, (t - 0.2) * 3.4), {}); setNpc('hagrid', { x: -3.4, z: -2.4, yaw: 0.6, act: t > 8 && t < 11 ? 'wave' : '' });
    npcWalk('kid1', [[-14, -8], [14, -8]], t * 1.4); npcWalk('kid2', [[14, -10], [-14, -10]], t * 1.2); npcWalk('kid3', [[-10, -14], [12, -14]], t * 1.1);
    const u = smooth(0, 18, t); shot([0, 1.7, 8.2, 0, 2.6, -12, 46], [0.4, 1.7, 5.6, 0, 1.8, -3, 42], u);
  },
  /* 10. the Great Hall */
  hall: t => {
    CINE.look = null;
    hero(0, { x: -0.6, z: 2.1, yaw: 0.2 }); hero(1, { x: 0.6, z: 2.1, yaw: -0.2 });
    npcWalk('dumbledore', [[0, -14], [-0.4, -2.2]], Math.max(0, (t - 0.2) * 2.6)); npcWalk('mcgonagall', [[1.6, -14], [1.9, -3.2]], Math.max(0, (t - 0.6) * 2.4)); setNpc('hagrid', { x: -2.6, z: -5.5, yaw: 0.4, act: t > 9 && t < 12 ? 'cheer' : '' });
    setNpc('nick', { x: 2.5 + Math.sin(t * 0.6) * 0.6, y: 1.3 + Math.sin(t * 1.1) * 0.12, z: -2.4, yaw: -0.7 });
    setNpc('kid1', { x: -2.2, z: -1.2, yaw: 0.6, act: t > 9 ? 'cheer' : '' }); setNpc('kid2', { x: 2.3, z: -0.4, yaw: -0.6, act: t > 9 ? 'cheer' : '' });
    const u = smooth(0, 22, t); shot([0, 1.6, 6.8, 0, 2.0, -6, 50], [0, 1.5, 5.0, 0, 2.2, -6, 46], u);
  },
  /* 11. the Quidditch pitch */
  pitch: t => {
    CINE.look = null;
    hero(0, { x: -0.6, z: 2.3, yaw: 0.2 }); hero(1, { x: 0.6, z: 2.3, yaw: -0.2 });
    setNpc('harry', { x: -2.6, z: 0.2, yaw: 0.6, act: 'point' }); setNpc('ron', { x: 2.7, z: -0.2, yaw: -0.6, act: t > 9 ? 'cheer' : '' });
    const u = smooth(0, 14, t); shot([0, 1.7, 8.0, 0, 3.8, -16, 48], [0.8, 1.9, 6.2, 0, 4.6, -16, 44], u);
  },
  /* 12. the Gryffindor common room */
  common: t => {
    CINE.look = null;
    hero(0, { x: -0.6, z: 1.8, yaw: 0.25 }); hero(1, { x: 0.6, z: 1.8, yaw: -0.25 });
    setNpc('hermione', { x: 1.9, z: -0.8, yaw: -0.8 }); setNpc('ron', { x: -2.1, z: -1.0, yaw: 0.8 });
    const u = smooth(0, 14, t); shot([0, 1.7, 6.4, 0, 2.0, -4, 52], [-0.4, 1.6, 5.2, 0, 1.9, -4, 48], u);
  },
  /* 13. the Chamber, where Snape turns up at the worst moment */
  chamber: t => {
    CINE.look = null;
    hero(0, { x: -0.6, z: 2.0, yaw: 0.2 }); hero(1, { x: 0.6, z: 2.0, yaw: -0.2 });
    npcWalk('snape', [[0, -10], [0, -1.0]], Math.max(0, (t - 0.2) * 2.2));
    const u = smooth(0, 10, t); shot([0, 1.6, 7.0, 0, 2.2, -12, 48], [0, 1.5, 5.4, 0, 2.0, -6, 44], u);
  },
};
/** the driver: runs inside the 3D scene every frame */
export function CinemaDriver() {
  const cine = useGame(g => g.cine);
  useEffect(() => () => { CINE.on = false; CINE.look = null; CINE.speed = 0; for (const k in CINE.npc) CINE.npc[k].vis = false; }, []);
  useFrame(() => {
    const g = get();
    const on = g.world === 'hogwarts' && (g.cine || g.hpArea === 'sky');
    CINE.on = on; for (const k in CINE.npc) CINE.npc[k].vis = false;
    if (g.world !== 'hogwarts') return;
    CINE.look = null; CINE.fx.spark = -1; CINE.fx.portal = 0;
    if (g.cine) { const f = CHOREO[g.cineCh]; if (f) f((performance.now() - CINE.t0) / 1000); }
    else if (g.hpArea === 'sky') skyFree(performance.now() / 1000);
    else { CINE.speed = 0; NPC_AREA[g.hpArea]?.(performance.now() / 1000); }
    CINE.p[0].talk = CINE.speaker === 'him'; CINE.p[1].talk = CINE.speaker === 'her';
  });
  void cine;
  return null;
}
