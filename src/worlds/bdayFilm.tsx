import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { get, useGame } from '../state/store';
import { CINE, BD, BDFX, HEADW } from './anchors';
import { kfc, pathAt, angDamp, type Row } from './hpRefTime';
import { PI, cl, sst, mix, ramp, BdEnv } from './bdayKit';
import { MountainWorld, Car, House, Meadow, Hall, CAR, seatPos, carPoint, roadAt, PAL, meadowH } from './bdayJourney';
import { LotusLake, TulipDawn, HogwartsOwl, AngelSky, SunnyLake, GlowSea, AuroraSnow, BalloonSky, GlowForest, CloudKingdom, SakuraFinale, PERCH, BRANCH } from './bdayWorlds';

/* ================= the birthday journey: DIRECTOR =================
 * SC[scene](t, dt) is called every frame with the seconds since that scene began. It only WRITES into CINE (camera, both characters,
 * light) and BD (where the tappable reason items are). What is said, heard and when scenes change lives in story/bday.ts. */
export const BDS = { hall: 'enter' as 'enter' | 'talk' | 'celebrate', hallT0: 0, kissEnd: false, drive: { s: 60, v: 9, anchor: null as THREE.Vector3 | null }, home: 'walk' as 'walk' | 'end' };
const LK = { bg: new THREE.Color(), hemi: new THREE.Color(), light: 2, near: 60, far: 600 };
const look = (bg: string, hemi: string, light: number, near: number, far: number) => { LK.bg.set(bg); LK.hemi.set(hemi); LK.light = light; LK.near = near; LK.far = far; CINE.look = LK; };
const lights = (a: [string, [number, number, number], number], b: [string, [number, number, number], number]) => { CINE.lights = [a, b]; };
const cam = (px: number, py: number, pz: number, lx: number, ly: number, lz: number, fov = 44) => { CINE.cam.pos.set(px, py, pz); CINE.cam.look.set(lx, ly, lz); CINE.cam.fov = fov; };
const camRows = (rows: Row[], t: number) => { const v = kfc(rows, t); cam(v[0], v[1], v[2], v[3], v[4], v[5], v[6]); };
const hero = (i: 0 | 1, o: Partial<typeof CINE.p[0]>) => { Object.assign(CINE.p[i], { x: 0, y: 0, z: 0, yaw: 0, pitch: 0, roll: 0, walk: false, sit: false, fly: false, vis: true, pose: undefined }, o); };
const hide = () => { hero(0, { vis: false }); hero(1, { vis: false }); };
const v1 = new THREE.Vector3(), v2 = new THREE.Vector3(), v3 = new THREE.Vector3(), tn = new THREE.Vector3();
const D = (i: number) => (i === 0 ? 1 : -1);
/** the rig's own "kiss" body language, as pose keys (copied from the kiss action) */
const kissPose = (d: number, a: number): Record<string, number> => ({ yaw: d * (0.18 + 0.72 * a), x: d * 0.07 * a, lean: 0.1 * a, roll: -d * 0.09 * a, hy: d * (0.42 + 0.08 * a), hp: 0.04 + d * 0.1 * a, hr: 0.42 * a, eye: 1 - 0.97 * a, sm: 0.35 - 0.25 * a, mp: a, bl: 0.1 + 0.85 * a, br: 0.25 * a, ks: a, nik: 0.9 * a, nfc: 0.2 });
const afterPose = (d: number): Record<string, number> => ({ ...kissPose(d, 0.12), eye: 1, sm: 1, mp: 0, mo: 0.15, bl: 0.95, ks: 0, nik: 0, hy: d * 0.3, hp: 0.12, br: 0.4, bt: 0.3 });
const SURPRISE: Record<string, number> = { eye: 1.35, mo: 0.45, sm: 0.5, nS: -1.0, nE: -1.7, fS: -1.0, fE: -1.7 };
const HAPPY: Record<string, number> = { sm: 1, eye: 1, bl: 0.4 };

/* ---------- the car on the road ---------- */
function placeCar(dt: number, v: number) {
  roadAt(BDS.drive.s, v1, tn); CAR.pos.copy(v1); CAR.yaw = angDamp(CAR.yaw, Math.atan2(tn.x, tn.z), 8, dt); CAR.pitch = -Math.asin(cl(tn.y, -1, 1)) * 0.9; CAR.roll = Math.sin(CINE.t * 1.7) * 0.006 * (v / 10); CAR.spin += (v * dt) / 0.45; CAR.steer = 0; CAR.lights = 1;
}
const seated = (pose?: Record<string, number>) => { for (const i of [0, 1] as const) { seatPos(i, v2); hero(i, { x: v2.x, y: v2.y, z: v2.z, yaw: CAR.yaw, pitch: CAR.pitch, roll: CAR.roll, sit: true, pose }); } };
const rightOf = (yaw: number, out: THREE.Vector3) => out.set(Math.cos(yaw), 0, -Math.sin(yaw));
const fwdOf = (yaw: number, out: THREE.Vector3) => out.set(Math.sin(yaw), 0, Math.cos(yaw));

/* ---------- the reason items ---------- */
const CO = { present: false, leaving: false, lt0: 0, last: new THREE.Vector3(), kind: '' };
const T9 = 9;   // slot 9 = the courier body (angel / bird / balloon)
function driveItems(kind: string, dt: number) {
  const items = get().bdItems, now = Date.now(), T = CINE.t; void dt;
  for (let i = 0; i < 10; i++) { BD.v[i] = false; BD.r[i] = false; }
  if (kind === 'scroll') {
    for (const it of items) {
      const s = it.slot, a = (now - it.born) / 1000 - s * 0.18, u = sst(a / 1.5), th = mix(-1.15, 1.15, s / 9);
      const rx = Math.sin(th) * 3.5, ry = 1.1 + 1.9 * (0.5 + 0.5 * Math.cos(th * 1.4)) + Math.sin(T * 1.4 + s) * 0.07, rz = 1.0 + 0.5 * Math.cos(th);
      BD.t[s].set(mix(PERCH.x, rx, u), mix(PERCH.y, ry, u) + Math.sin(u * PI) * 1.3, mix(PERCH.z, rz, u)); BD.v[s] = a > 0; BD.r[s] = u >= 1;
    }
    return;
  }
  const it = items[0];
  if (kind === 'butterfly') {
    if (!it) return; const a = (now - it.born) / 1000, u = sst(a / 5), OFF = [[-0.22, -0.2, 0.13], [0.24, -0.17, 0.12], [0.0, -0.42, 0.2], [0.13, 0.04, 0.15], [-0.26, -0.36, 0.1], [0.26, -0.36, 0.12]][it.n % 6];
    const tx = HEADW[1].x + OFF[0], ty = HEADW[1].y + OFF[1], tz = HEADW[1].z + OFF[2], f = 1 - u;
    BD.t[0].set(mix(7.5, tx, u) + Math.sin(T * 3) * 0.5 * f, mix(3.6, ty, u) + Math.sin(T * 2.4) * 0.6 * f + Math.sin(T * 6) * 0.015, mix(-6, tz, u) + Math.sin(u * PI) * 3 + Math.cos(T * 2.2) * 0.4 * f); BD.v[0] = true; BD.r[0] = u >= 1; return;
  }
  if (kind === 'bottle') { if (!it) return; const a = (now - it.born) / 1000, u = sst(a / 8); BD.t[0].set(mix(-9 + (it.n % 5) * 4, 1.5, u) + Math.sin(a * 0.9) * 1.2 * (1 - u), 0.12 + Math.sin(T * 1.5) * 0.05 + u * 0.28, mix(-26, 1.1, u)); BD.v[0] = true; BD.r[0] = u >= 1; return; }
  if (kind === 'star') { if (!it) return; const a = (now - it.born) / 1000, u = cl(a / 3), e = u * u; BD.t[0].set(mix(-26 + (it.n % 5) * 12, 1.6, e), mix(42, 1.9, e) + Math.sin(T * 2) * 0.05 * e, mix(-60, 0.9, e)); BD.v[0] = true; BD.r[0] = u >= 1; return; }
  if (kind === 'flower') { if (!it) return; const a = (now - it.born) / 1000; BD.t[0].set(1.6 + ((it.n % 3) - 1) * 0.5, 1.15, 0.9); BD.v[0] = a > 0.2; BD.r[0] = a > 3.2; return; }
  if (kind === 'kite') { if (!it) return; const a = (now - it.born) / 1000, u = sst(a / 6), f = 1 - u; BD.t[0].set(mix(-20, 1.7, u) + Math.sin(a * 1.3) * 4 * f, mix(14, 2.1, u) + Math.sin(T * 1.3) * 0.12, mix(-34, 0.8, u) + Math.cos(a * 1.1) * 3 * f); BD.v[0] = true; BD.r[0] = u >= 1; return; }
  /* couriers that arrive, hand over a paper, and leave: angel / bird / balloon (body in slot 9, the paper in slot 0) */
  const away = v3.set(1, 0.6, -1).normalize();
  if (it) {
    CO.present = true; CO.leaving = false; CO.kind = kind; const a = (now - it.born) / 1000;
    if (kind === 'angel') { const u = sst(a / 6.5), f = 1 - u, side = it.n % 2 ? 1 : -1; BD.t[T9].set(mix(side * 16, 1.75, u) + Math.sin(a * 1.4) * 2.2 * f, mix(11, 0, u), mix(-16, 0.75, u) + Math.cos(a * 1.1) * 2 * f); BD.r[T9] = u >= 1; BD.t[0].set(BD.t[T9].x + 0.3, BD.t[T9].y + 0.95, BD.t[T9].z + 0.15); BD.v[0] = u > 0.02; BD.r[0] = u >= 1; }
    else if (kind === 'bird') { const u = sst(a / 4.2), f = 1 - u; BD.t[T9].set(mix(16, BRANCH.x, u) + Math.sin(a * 2) * 1.2 * f, mix(8, BRANCH.y, u) + Math.sin(a * 3.5) * 0.4 * f, mix(-12, BRANCH.z, u)); BD.r[T9] = u >= 1; const p = sst((a - 5) / 1.8); BD.t[0].set(mix(BRANCH.x, 1.6, p), mix(BRANCH.y, 1.3, p) + Math.sin(p * PI) * 1.2 - p * p * 0.0, mix(BRANCH.z, 1.0, p)); BD.v[0] = a > 5; BD.r[0] = p >= 1; }
    else if (kind === 'balloon') { const u = sst(a / 6), f = 1 - u; BD.t[T9].set(mix(12, 3.0, u) + Math.sin(a * 0.9) * 1.5 * f, mix(18, 1.15, u), mix(-30, 0.1, u)); BD.r[T9] = u >= 1; BD.t[0].set(BD.t[T9].x, BD.t[T9].y + 0.78, BD.t[T9].z + 0.45); BD.v[0] = u > 0.02; BD.r[0] = u >= 1; }
    BD.v[T9] = true; CO.last.copy(BD.t[T9]);
  } else if (CO.present && CO.kind === kind) {
    if (!CO.leaving) { CO.leaving = true; CO.lt0 = now; }
    const b = (now - CO.lt0) / 1000;
    if (b < 3.2) { BD.t[T9].copy(CO.last).addScaledVector(away, b * b * (kind === 'balloon' ? 1.6 : 3.2)); if (kind === 'angel') BD.t[T9].y += b * b * 1.2; BD.v[T9] = true; } else CO.present = false;
  } else if (kind === 'bird' && CO.kind !== 'bird') { BD.t[T9].copy(BRANCH); BD.v[T9] = false; }
}

/* ---------- the scenes ---------- */
const FAR = 2600;
const SC: Record<string, (t: number, dt: number) => void> = {
  /* 1 · outside their house: they walk to the car and drive off */
  house(t, dt) {
    const D0 = BDS.drive, go = Math.max(0, t - 11.5); if (t < 0.05) { D0.s = 48; D0.v = 0; }
    if (go > 0) { D0.v = Math.min(9, D0.v + 1.6 * dt); D0.s += D0.v * dt; } else { D0.v = 0; }
    placeCar(dt, D0.v); CAR.lights = t > 9 ? 1 : 0.15;
    const A: Row[] = [[0, -10.2, -10.9, PI / 2], [9, -1.5, -8.9, PI / 2]], B: Row[] = [[0.8, -10.2, -9.5, PI / 2], [9.6, -1.5, -7.3, PI / 2]];
    if (t < 9.6) { const a = pathAt(A, t); hero(0, { x: a.x, z: a.z, yaw: a.yaw, walk: a.moving }); } else seated(HAPPY);
    if (t < 10.4) { const b = pathAt(B, t); hero(1, { x: b.x, z: b.z, yaw: b.yaw, walk: b.moving, vis: t > 0.8 }); } else if (t >= 9.6) { seatPos(1, v2); hero(1, { x: v2.x, y: v2.y, z: v2.z, yaw: CAR.yaw, pitch: CAR.pitch, sit: true, pose: HAPPY }); }
    camRows([[0, -4, 2.6, 10, -9.5, 2.4, -9, 44], [6, -5.5, 2.0, -1, -5.5, 1.4, -9, 38], [11, -4, 1.6, -4.5, -1.2, 1.3, -8.4, 34], [15, 3.5, 1.8, -1, 0, 1.2, -14, 40], [18, 4, 2.2, 0, 0, 1.2, -30, 42]], t);
    look('#f6c89a', '#ffe8c8', 2.3, 150, 1000); lights(['#ffcf90', [-10, 8, 6], 420], ['#ffe8c8', [0, 5, 6], 90]);
  },
  /* 2 · the long drive through the mountains: inside, outside, and the great zoom-out */
  drive(t, dt) {
    const D0 = BDS.drive; if (t < 0.05) { D0.s = 60; D0.v = 9; D0.anchor = null; }
    D0.v = Math.min(11.5, D0.v + 0.8 * dt); D0.s += D0.v * dt; placeCar(dt, D0.v);
    const sway = Math.sin(t * 0.7), happy = (t > 9 && t < 20) || t > 38 ? HAPPY : undefined;
    seated({ ...(happy ?? {}), hy: sway * 0.25 });
    if (t < 9) { carPoint(0, 1.95 + sway * 0.02, -1.05, v1); carPoint(0, 1.55, 7, v2); cam(v1.x, v1.y, v1.z, v2.x, v2.y, v2.z, 54); }
    else if (t < 18) { carPoint(0.1, 1.9, 2.5, v1); carPoint(0, 1.5, 0.1, v2); cam(v1.x, v1.y, v1.z, v2.x, v2.y, v2.z, 46); }
    else if (t < 26) { if (!D0.anchor) { roadAt(D0.s + 38, v1, tn); D0.anchor = new THREE.Vector3(v1.x + tn.z * 4.5, v1.y + 1.0, v1.z - tn.x * 4.5); } carPoint(0, 1.1, 0, v2); cam(D0.anchor.x, D0.anchor.y, D0.anchor.z, v2.x, v2.y, v2.z, 40); }
    else if (t < 38) { D0.anchor = null; rightOf(CAR.yaw, v1); fwdOf(CAR.yaw, v3); const k = Math.sin((t - 26) * 0.4) * 3; cam(CAR.pos.x + v1.x * 8 + v3.x * (-2 + k), CAR.pos.y + 1.7, CAR.pos.z + v1.z * 8 + v3.z * (-2 + k), CAR.pos.x, CAR.pos.y + 1.2, CAR.pos.z, 34); }
    else if (t < 49) { carPoint(1.75, 1.65, 2.3, v1); carPoint(0.1, 1.65, 0.2, v2); cam(v1.x, v1.y, v1.z, v2.x, v2.y, v2.z, 42); }
    else {   // THE ZOOM-OUT: pull back and up until the whole mountain valley, the winding road and the sunset fill the frame
      const u = cl((t - 49) / 27), e = sst(u) * (0.35 + 0.65 * u); carPoint(-2.6, 2.2, -4.2, v1);
      const ox = mix(-4, 150, e), oy = mix(3, 260, e), oz = mix(-9, 190, e);
      cam(CAR.pos.x + ox, CAR.pos.y + oy, CAR.pos.z + oz, CAR.pos.x, CAR.pos.y + mix(1.5, -4, e), CAR.pos.z - mix(0, 40, e), mix(50, 36, e));
    }
    look('#f2b27c', '#ffe0b8', 2.2, 380, FAR); lights(['#ffcf90', [CINE.cam.pos.x + 30, CINE.cam.pos.y + 70, CINE.cam.pos.z - 40], 700], ['#ffe8c8', [CAR.pos.x, CAR.pos.y + 20, CAR.pos.z + 10], 240]);
  },
  /* 3 · the valley of flowers and butterflies, then the golden palace on the hill */
  meadow(t, dt) {
    const zc = mix(70, -10, 1 - Math.pow(1 - cl(t / 16), 3)), zPrev = CAR.pos.z; CAR.pos.set(0, meadowH(0, zc), zc); CAR.yaw = PI; CAR.pitch = 0; CAR.roll = 0; CAR.spin += (zPrev - zc) / 0.45; CAR.lights = 0; if (t < 0.05) { CAR.spin = 0; }
    PAL.door = ramp(t, 60, 66);
    const dz = cl((t - 19) * 2.6, 0, 80), dz2 = cl((t - 66) * 2.6, 0, 9), zH = -12 - dz - dz2, walking = (dz > 0 && dz < 80) || (dz2 > 0 && dz2 < 9), out = ramp(t, 16.5, 19);
    if (t < 17) { seated(HAPPY); }
    else for (const i of [0, 1] as const) { const sx = i === 0 ? -0.8 : 0.8, x = mix(i === 0 ? -1.6 : 1.6, sx, out), zz = i === 0 ? zH : zH - 0.2; hero(i, { x, y: meadowH(x, zz), z: zz, yaw: PI, walk: walking, pose: t > 64 ? HAPPY : { sm: 0.9 } }); }
    if (t >= 70) hide();
    if (t < 8) cam(6, 0.8, 34, CAR.pos.x, CAR.pos.y + 1, CAR.pos.z, 40);
    else if (t < 16) cam(CAR.pos.x + 5.5, CAR.pos.y + 1.7, CAR.pos.z + 5, CAR.pos.x, CAR.pos.y + 1, CAR.pos.z, 38);
    else if (t < 20) { const u = (t - 16) / 4; cam(mix(14, 3, u), mix(3, 7, u), mix(-2, 9, u), 0, mix(1.4, 3, u), mix(-12, -30, u), 44); }
    else if (t < 32) cam(2.2, 1.3 + Math.sin(t) * 0.05, zH + 4.8, 0, 1.4, zH - 4, 40);
    else if (t < 44) cam(4.5, 1.2, zH - 2.6, -0.3, 1.4, zH + 0.3, 38);
    else if (t < 52) { const u = (t - 44) / 8; cam(9, mix(2.5, 4.5, u), zH, 0, 1.4, zH, 34); }
    else if (t < 64) { const u = (t - 52) / 12; cam(0, mix(1.1, 3, u), zH + 9 + u * 3, 0, 9, -104, 46); }
    else cam(0, 2.0, -78, 0, mix(4, 6, ramp(t, 64, 72)), -101, 40);
    look('#bfe0ff', '#fff6e0', 2.4, 300, 1800); lights(['#ffe8c0', [0, 60, 40], 650], ['#ffd0e0', [CINE.cam.pos.x, 8, CINE.cam.pos.z - 4], 120]);
    void dt;
  },
  /* 4 · inside the decorated palace: flowers, the sudden sky and fireworks, then the stage where they talk */
  hall(t, dt) {
    const ph = BDS.hall, A: Row[] = [[0, -0.8, 38, PI], [9, -0.8, 12, PI], [15, -0.8, 12, PI], [26, -0.8, -24, PI], [28.2, -0.8, -26, PI]], B: Row[] = [[0, 0.8, 38.3, PI], [9, 0.8, 12.3, PI], [15, 0.8, 12.3, PI], [26, 0.8, -23.7, PI], [28.2, 0.8, -25.7, PI]];
    BDFX.dome = ramp(t, 19.8, 22.4); const tt = t - BDS.hallT0;
    if (ph === 'enter') {
      BDFX.petals = ramp(t, 0.4, 3); BDFX.confetti = ramp(t, 6, 9) * 0.6; BDFX.fw = t > 20.5 ? 1 : 0;
      const a = pathAt(A, t), b = pathAt(B, t), turn = ramp(t, 29, 31.6);
      hero(0, { x: a.x, z: a.z, yaw: a.moving ? a.yaw : mix(PI, 0, turn), walk: a.moving, pose: t > 9 && t < 18 ? HAPPY : undefined });
      hero(1, { x: b.x, z: b.z, yaw: b.moving ? b.yaw : mix(PI, 0, turn), walk: b.moving, pose: t > 9.2 && t < 18.5 ? SURPRISE : t >= 18.5 ? HAPPY : undefined });
      const Mz = (a.z + b.z) / 2;
      if (t < 9) cam(0, 1.9, Mz + 5.2, 0, 3.6, Mz - 14, 52);
      else if (t < 15) { const u = (t - 9) / 6; cam(mix(0.3, 0.1, u), 1.5, Mz - 3.4 + u * 0.6, 0.35, 1.45, Mz, mix(36, 32, u)); }
      else if (t < 20) { const u = (t - 15) / 5; cam(0, 2 + u * 3, Mz + 7, 0, 6 + u * 8, Mz - 25, 56); }
      else if (t < 28) { const u = (t - 20) / 8; cam(0, mix(5, 1.5, u), mix(Mz + 7, -15, u), 0, mix(60, 2.2, ramp(t, 24, 28)), -34, mix(62, 40, u)); }
      else { const u = ramp(t, 28, 34); cam(0, mix(3, 1.8, u), mix(-12, -19.2, u), 0, 1.65, -26, 36); }
    } else {
      BDFX.petals = 0.7; BDFX.dome = 1;
      hero(0, { x: -0.75, z: -26, yaw: 0, pose: HAPPY }); hero(1, { x: 0.75, z: -26, yaw: 0, pose: { sm: 0.8 } });
      if (ph === 'talk') { const k = Math.sin(tt * 0.2) * 0.25; cam(k, 1.75 + Math.sin(tt * 0.3) * 0.03, -19.2, 0, 1.65, -26, 36); BDFX.fw = 1; BDFX.confetti = 0.25; }
      else { const u = ramp(tt, 0, 9); cam(0, mix(1.75, 9, u), mix(-19.2, 4, u), 0, mix(1.65, 22, u), mix(-26, -30, u), mix(36, 62, u)); BDFX.fw = tt > 2 ? 2 : 1; BDFX.confetti = 1; BDFX.petals = 1; }
    }
    look('#0a0a20', '#fff0d8', 2.3, 90, 500); lights(['#ffd9a0', [0, 16, CINE.cam.pos.z - 6], 300], ['#fff2d0', [0, 6, CINE.cam.pos.z + 4], 100]); void dt;
  },
  /* the finale: the sakura tree grows, the long kiss, heart fireworks */
  sakura(t, dt) {
    BDFX.sakura = cl(t / 10); BDFX.fw = t > 21 ? 2 : 0; void dt;
    const a = ramp(t, 10, 13.5), settle = !BDS.kissEnd, ends = ramp(t, 40, 42) * (BDS.kissEnd ? 1 : 0);
    const kd = settle ? a : a * (1 - ends);
    hero(0, { x: -0.6, z: 0, yaw: 0, pose: t < 10 ? HAPPY : kd > 0.02 ? kissPose(1, kd) : afterPose(1) }); hero(1, { x: 0.6, z: 0, yaw: 0, pose: t < 10 ? HAPPY : kd > 0.02 ? kissPose(-1, kd) : afterPose(-1) });
    if (t < 8) cam(0, mix(1.0, 1.5, t / 8), 7, 0, mix(2.0, 3.4, t / 8), -4.5, 46);
    else if (t < 12) { const u = (t - 8) / 4; cam(0, mix(1.5, 1.6, u), mix(7, 5.4, u), 0, mix(3.4, 2.0, u), mix(-4.5, 0, u), mix(46, 38, u)); }
    else if (t < 40) { const k = (t - 12) / 28; cam(Math.sin(k * 3.2) * 1.5, 1.55 + k * 0.3, 5.0 - k * 0.7, 0, 1.8, 0, mix(34, 30, k)); }
    else cam(0, 1.7, 5.6, 0, 1.8, 0, 36);
    look('#ffc8dc', '#fff0f4', 2.4, 100, 900); lights(['#ffd8e8', [0, 12, 6], 220], ['#ffb8d0', [0, 4, 4], 90]);
  },
  /* the end: they walk back to the house under the stars */
  home(t, dt) {
    const D0 = BDS.drive; if (t < 0.05) { D0.s = 48; D0.v = 0; } placeCar(dt, 0); CAR.lights = 0.15;
    const A: Row[] = [[0, -1.6, -2.5, -PI / 2], [11, -10.0, -10.5, -PI / 2]], B: Row[] = [[0.3, -1.6, -1.2, -PI / 2], [11.3, -10.0, -9.2, -PI / 2]];
    const a = pathAt(A, t), b = pathAt(B, t); hero(0, { x: a.x, z: a.z, yaw: a.yaw, walk: a.moving, pose: HAPPY }); hero(1, { x: b.x, z: b.z, yaw: b.yaw, walk: b.moving, pose: HAPPY });
    if (t > 12.5) hide();
    camRows([[0, 3.5, 1.8, 6, -5, 1.4, -6, 44], [8, 2, 2.2, 2, -8, 1.8, -9, 44], [14, 8, 6, 9, -9, 3, -10, 46], [20, 22, 13, 28, -12, 3, -10, 50]], t);
    look('#0a1030', '#a0b0ff', 1.7, 120, 1000); lights(['#ffc890', [-10, 4, -6], 160], ['#a0b0ff', [0, 14, 8], 120]);
  },
};

/* ---------- the ten reason worlds ---------- */
export const RW: { kind: string; look: [string, string, number, number, number]; lights: [[string, [number, number, number], number], [string, [number, number, number], number]]; name: string }[] = [
  { kind: 'butterfly', name: 'The Moonlit Lotus Lake', look: ['#050a26', '#9ab0ff', 1.5, 60, 700], lights: [['#ffc890', [0, 2.5, 3], 70], ['#9ab0ff', [0, 10, 8], 90]] },
  { kind: 'butterfly', name: 'The Tulip Dawn', look: ['#ffd0c0', '#fff0e0', 2.3, 200, 1200], lights: [['#ffe0b0', [0, 20, 10], 280], ['#ffc8d8', [0, 3, 6], 60]] },
  { kind: 'scroll', name: 'The Magic Grounds', look: ['#3a2a5e', '#c8b0e8', 1.9, 60, 320], lights: [['#ffb878', [0, 5, 2], 70], ['#9ab0ff', [0, 6, 8], 50]] },
  { kind: 'angel', name: 'The Angels’ Sky', look: ['#0a0a30', '#b8b0ff', 1.7, 80, 900], lights: [['#cfc8ff', [0, 6, 6], 100], ['#ffe8b0', [2, 3, 3], 50]] },
  { kind: 'bird', name: 'The Sunny Lake', look: ['#a8d8ff', '#ffffff', 2.5, 200, 1500], lights: [['#fff4d0', [-20, 40, 20], 520], ['#ffffff', [0, 6, 8], 70]] },
  { kind: 'bottle', name: 'The Glowing Sea', look: ['#02031a', '#6aa8ff', 1.4, 60, 700], lights: [['#6affff', [0, 2, 4], 70], ['#a0b0ff', [0, 10, 8], 70]] },
  { kind: 'star', name: 'The Aurora Snow', look: ['#02041a', '#9ab8ff', 1.7, 60, 900], lights: [['#ffc888', [-9, 2, -10], 60], ['#a0c0ff', [0, 10, 8], 90]] },
  { kind: 'balloon', name: 'The Balloon Sunrise', look: ['#ffb8c8', '#fff0e0', 2.3, 200, 1200], lights: [['#ffd8a0', [0, 10, -30], 320], ['#ffe8d0', [0, 4, 6], 80]] },
  { kind: 'flower', name: 'The Glowing Forest', look: ['#02100f', '#80ffd0', 1.5, 40, 300], lights: [['#a0ffd8', [0, 3, 2], 80], ['#ff9ae8', [3, 2, 4], 50]] },
  { kind: 'kite', name: 'The Cloud Kingdom', look: ['#ffb0b8', '#fff0e8', 2.3, 200, 1400], lights: [['#ffd8a8', [0, 12, -20], 320], ['#ffffff', [0, 5, 8], 80]] },
];
RW.forEach((w, i) => {
  SC[`r${i + 1}`] = (t, dt) => {
    hero(0, { x: -0.75, z: 0, yaw: 0, pose: HAPPY }); hero(1, { x: 0.75, z: 0, yaw: 0, pose: { sm: 0.85 } });
    const u = 0.5 - 0.5 * Math.cos(t * 0.15), up = i === 3 ? 0.9 : 0;   // slow breathing push-in
    if (t < 2.4) { const k = ramp(t, 0, 2.4); cam(mix(0.5, 0.5, k), mix(2.6, 1.7, k), mix(10, 7, k), 0.2, 1.45, 0, mix(54, 40, k)); } else cam(mix(0.5, -0.4, u), 1.7 - up * 0.1, mix(7.0, 6.0, u), 0.2, 1.45, 0, 40);
    const [bg, hemi, light, near, far] = w.look; look(bg, hemi, light, near, far); CINE.lights = w.lights; driveItems(w.kind, dt);
  };
});
void [hide];

/* ---------- mounting ---------- */
function Rise({ children }: { children: any }) { return <>{children}</>; }
export function BdayScenes({ scene, birdColor }: { scene: string; birdColor: string }) {
  const R = Rise;
  switch (scene) {
    case 'house': return <><MountainWorld /><group position={[-14, 0, -10]} rotation={[0, PI / 2, 0]}><House /></group><Car /></>;
    case 'drive': return <><MountainWorld /><Car /></>;
    case 'meadow': return <><Meadow /><Car /></>;
    case 'hall': return <Hall />;
    case 'sakura': return <SakuraFinale />;
    case 'home': return <><MountainWorld /><group position={[-14, 0, -10]} rotation={[0, PI / 2, 0]}><House /></group><Car /></>;
    case 'r1': return <R><LotusLake /></R>;
    case 'r2': return <R><TulipDawn /></R>;
    case 'r3': return <R><HogwartsOwl /></R>;
    case 'r4': return <R><AngelSky /></R>;
    case 'r5': return <R><SunnyLake birdColor={birdColor} /></R>;
    case 'r6': return <R><GlowSea /></R>;
    case 'r7': return <R><AuroraSnow /></R>;
    case 'r8': return <R><BalloonSky /></R>;
    case 'r9': return <R><GlowForest /></R>;
    case 'r10': return <R><CloudKingdom /></R>;
    default: return null;
  }
}
let lastId = '';
/** the world 'bday': owns the camera, both characters and the lights while a scene is on */
export function BdaySet() {
  const scene = useGame(s => s.bd), hue = useGame(s => (s.bdItems[0] ? s.bdItems[0].hue : 210));
  return (<>
    <BdEnv /><BdayDriver />
    <BdayScenes scene={scene} birdColor={`hsl(${hue}, 80%, 55%)`} />
  </>);
}
function BdayDriver() {
  useFrame((_, dt) => {
    dt = Math.min(dt, 0.05); const g = get(), fn = g.world === 'bday' && g.bd ? SC[g.bd] : undefined;
    if (!fn) { if (g.world === 'bday') CINE.on = false; return; }
    if (g.bd !== lastId) { lastId = g.bd; BDFX.fw = 0; BDFX.petals = 0; BDFX.confetti = 0; BDFX.dome = 0; BDFX.sakura = 0; CO.present = false; CO.leaving = false; for (let i = 0; i < 10; i++) { BD.v[i] = false; BD.r[i] = false; } }
    CINE.on = true; CINE.t = (Date.now() - g.bdAt) / 1000; CINE.speaker = '';
    fn(CINE.t, dt);
    const talk = !!g.line && g.options.length === 0; CINE.p[0].talk = talk && CINE.p[0].vis;
  });
  return null;
}
