import { useFrame } from '@react-three/fiber';
import { useEffect } from 'react';
import * as THREE from 'three';
import { get, useGame } from '../state/store';
import { CINE, BD, BDFX, HEADW } from './anchors';
import { kfc, pathAt, angDamp, type Row } from './hpRefTime';
import { PI, cl, sst, mix, ramp, BdEnv, fireText } from './bdayKit';
import { MountainWorld, Car, Vehicle, House, Meadow, Hall, LoopMountain, VEH, LOOP_LEN, loopAt, CAR, seatPos, carPoint, roadAt, PAL, meadowH, stairY } from './bdayJourney';
import { LavenderWorld, CliffWorld, VillageWorld, WisteriaWorld, R_LAV, R_CLF, R_VIL, R_WIS, type Route } from './bdayRoute';
import { tickFx, fxStopAll, tickSky, SKYS, tickKSky, KS, RIDE, RIDE_LEN, rideReset } from './bdayFx';
import { NightCelebration, LotusLake, TulipDawn, HogwartsOwl, AngelSky, SunnyLake, GlowSea, AuroraSnow, BalloonSky, GlowForest, CloudKingdom, SakuraFinale, PERCH, BRANCH } from './bdayWorlds';

/* ================= the birthday journey: DIRECTOR =================
 * SC[scene](t, dt) is called every frame with the seconds since that scene began. It only WRITES into CINE (camera, both characters,
 * light) and BD (where the tappable reason items are). What is said, heard and when scenes change lives in story/bday.ts. */
let hallTxt = 0;   // how many of the sky-writings of the celebration have been fired
export const BDS = { hall: 'enter' as 'enter' | 'talk' | 'celebrate', hallT0: 0, kissEnd: false, kissT: 0, drive: { s: 60, v: 9, anchor: null as THREE.Vector3 | null }, vehicle: 'car' as 'car' | 'bike', home: 'walk' as 'walk' | 'end', txt: 0 };
const LK = { bg: new THREE.Color(), hemi: new THREE.Color(), light: 2, near: 60, far: 600 };
const look = (bg: string, hemi: string, light: number, near: number, far: number) => { LK.bg.set(bg); LK.hemi.set(hemi); LK.light = light; LK.near = near; LK.far = far; CINE.look = LK; };
const _la = new THREE.Color(), _lb = new THREE.Color();
/** a colour between two colours, as a CSS string */
const lc = (a: string, b: string, u: number) => '#' + _la.set(a).lerp(_lb.set(b), cl(u)).getHexString();
const lights = (a: [string, [number, number, number], number], b: [string, [number, number, number], number]) => { CINE.lights = [a, b]; };
const cam = (px: number, py: number, pz: number, lx: number, ly: number, lz: number, fov = 44) => { CINE.cam.pos.set(px, py, pz); CINE.cam.look.set(lx, ly, lz); CINE.cam.fov = fov; };
const camRows = (rows: Row[], t: number) => { const v = kfc(rows, t); cam(v[0], v[1], v[2], v[3], v[4], v[5], v[6]); };
const hero = (i: 0 | 1, o: Partial<typeof CINE.p[0]>) => { Object.assign(CINE.p[i], { x: 0, y: 0, z: 0, yaw: 0, pitch: 0, roll: 0, walk: false, sit: false, fly: false, vis: true, pose: undefined, grip: undefined }, o); };
const hide = () => { hero(0, { vis: false }); hero(1, { vis: false }); };
const v1 = new THREE.Vector3(), v2 = new THREE.Vector3(), v3 = new THREE.Vector3(), tn = new THREE.Vector3();
const c1 = new THREE.Vector3(), c2 = new THREE.Vector3(), c3 = new THREE.Vector3(), l1 = new THREE.Vector3(), l2 = new THREE.Vector3(), l3 = new THREE.Vector3();
const D = (i: number) => (i === 0 ? 1 : -1);
/** the rig's own "kiss" body language, as pose keys (copied from the kiss action) */
const kissPose = (d: number, a: number): Record<string, number> => ({ yaw: d * (0.18 + 0.72 * a), x: d * 0.07 * a, lean: 0.1 * a, roll: -d * 0.09 * a, hy: d * (0.42 + 0.08 * a), hp: 0.04 + d * 0.1 * a, hr: 0.42 * a, eye: 1 - 0.97 * a, sm: 0.35 - 0.25 * a, mp: a, bl: 0.1 + 0.85 * a, br: 0.25 * a, ks: a, nik: 0.9 * a, nfc: 0.2 });
const afterPose = (d: number): Record<string, number> => ({ ...kissPose(d, 0.12), eye: 1, sm: 1, mp: 0, mo: 0.15, bl: 0.95, ks: 0, nik: 0, hy: d * 0.3, hp: 0.12, br: 0.4, bt: 0.3 });
const SURPRISE: Record<string, number> = { eye: 1.35, mo: 0.45, sm: 0.5, nS: -1.0, nE: -1.7, fS: -1.0, fE: -1.7 };
const HAPPY: Record<string, number> = { sm: 1, eye: 1, bl: 0.4 };

/* ---------- the car on the road ---------- */
function placeCar(dt: number, v: number, off = 0) {
  roadAt(BDS.drive.s, v1, tn); CAR.pos.copy(v1); CAR.pos.x += off;   // off: parked at the kerb on the house side
  CAR.yaw = angDamp(CAR.yaw, Math.atan2(tn.x, tn.z), 8, dt); CAR.pitch += (-Math.asin(cl(tn.y, -1, 1)) * 0.9 - CAR.pitch) * (1 - Math.exp(-5 * dt)); CAR.roll = Math.sin(CINE.t * 1.7) * 0.006 * (v / 10); CAR.spin += (v * dt) / (VEH.bike ? 0.43 : 0.45); CAR.steer = 0; CAR.lights = 1;
}
/** how they sit on the SPORTS BIKE: he leans over the tank with both hands on the grips; she sits behind him, legs astride, arms round his waist.
 *  The hands are not posed by hand: the rig is given the world points of the grips / his waist and reaches for them. Legs: lh hip, lk knee, lz splay. */
const GP = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
function bikeRider(i: 0 | 1, pose?: Record<string, number>): { pose: Record<string, number>; grip: THREE.Vector3[] } {
  const fing = { nfc: 0.92, ffc: 0.92, nic: 0.9, fic: 0.9 };
  if (i === 0) { carPoint(-0.375, 1.235, 0.54, GP[0]); carPoint(0.375, 1.235, 0.54, GP[1]); return { pose: { ...(pose ?? {}), ...fing, lean: 0.5, hp: -0.38, hy: 0, lh: -1.3, lk: 1.75, lz: 0.34 }, grip: [GP[0], GP[1]] }; }
  carPoint(-0.24, 1.13, -0.1, GP[2]); carPoint(0.24, 1.13, -0.1, GP[3]); return { pose: { ...(pose ?? {}), nfc: 0.5, ffc: 0.5, nic: 0.4, fic: 0.4, lean: 0.4, hp: -0.1, hy: 0.5, hr: 0.1, lh: -1.0, lk: 1.55, lz: 0.34 }, grip: [GP[2], GP[3]] };
}
/** the JEEP: he drives with both hands on the steering wheel (10 and 2 o'clock); the rig reaches for those two world points. She keeps her own pose. */
const WP = [new THREE.Vector3(), new THREE.Vector3()];
function carRider(i: 0 | 1, pose?: Record<string, number>): { pose: Record<string, number>; grip: THREE.Vector3[] } | null {
  if (i !== 0) return null;
  // wheel centre (0.42, 1.43, 0.72), radius 0.2, tilted -0.95 rad about x: a rim point at angle a is (cx + r cos a, cy + r sin a * cos .95, cz - r sin a * sin .95)
  const r = 0.2, c = Math.cos(0.95), sn = Math.sin(0.95), pt = (a: number, o: THREE.Vector3) => carPoint(0.42 + r * Math.cos(a), 1.43 + r * Math.sin(a) * c, 0.72 - r * Math.sin(a) * sn, o);
  pt(Math.PI - 0.55, WP[0]); pt(0.55, WP[1]);
  return { pose: { ...(pose ?? {}), nfc: 0.92, ffc: 0.92, nic: 0.9, fic: 0.9 }, grip: [WP[0], WP[1]] };
}
const seated = (pose?: Record<string, number>) => { for (const i of [0, 1] as const) { seatPos(i, v2); const b = VEH.bike ? bikeRider(i, pose) : carRider(i, pose); hero(i, { x: v2.x, y: v2.y, z: v2.z, yaw: CAR.yaw, pitch: CAR.pitch, roll: CAR.roll, sit: true, pose: b ? b.pose : pose, grip: b ? b.grip : undefined }); } };
/** where the machine waits at their gate (metres along the road) and where they stop beside it — chosen so the seats sit on the line they walk */
const parkS = () => (VEH.bike ? 50.0 : PARK_S), doorX = () => (VEH.bike ? -1.9 : DOOR_X);
/** where the car waits at their gate (metres toward the house from the road centre) and where they stop beside its door */
const PARK_X = -1.0, DOOR_X = -2.25;
/** where along the road (metres) the car waits: its seats sit exactly on the straight line they walk from their front door, so nobody has to sidestep into it */
const PARK_S = 49.4, WALK_A = -9.9, WALK_B = -9.1;
/** one of them steps from the door into the seat (u: 0 = at the door, 1 = sitting): walks in, turns, and the body lowers into the seat */
function stepIn(i: 0 | 1, x0: number, z0: number, u: number) {
  seatPos(i, v2); const e = sst(u), y0 = PI / 2, dy = Math.atan2(Math.sin(CAR.yaw - y0), Math.cos(CAR.yaw - y0));
  if (u >= 1) { const b = VEH.bike ? bikeRider(i, HAPPY) : carRider(i, HAPPY); hero(i, { x: v2.x, y: v2.y, z: v2.z, yaw: CAR.yaw, pitch: CAR.pitch, roll: CAR.roll, sit: true, pose: b ? b.pose : HAPPY, grip: b ? b.grip : undefined }); return; }
  hero(i, { x: mix(x0, v2.x, e), y: v2.y * e, z: mix(z0, v2.z, e), yaw: y0 + dy * e, pitch: CAR.pitch * e, roll: CAR.roll * e, walk: u < 0.7, sit: u > 0.25, pose: HAPPY });
}
const rightOf = (yaw: number, out: THREE.Vector3) => out.set(Math.cos(yaw), 0, -Math.sin(yaw));
const fwdOf = (yaw: number, out: THREE.Vector3) => out.set(Math.sin(yaw), 0, Math.cos(yaw));

/* ---------- the reason items ---------- */
const CO = { present: false, leaving: false, lt0: 0, last: new THREE.Vector3(), kind: '' };
const T9 = 9;   // slot 9 = the courier body (angel / bird / balloon)
const SOLO = new Set(['butterfly', 'bottle', 'star', 'flower', 'kite']);
const LV = { t0: 0, last: new THREE.Vector3() };
/** where a single carrier flies in to and hovers (it stays there while reasons are tapped) */
function solo(kind: string, it: { n: number; hue: number; born: number }, now: number, T: number) {
  if (kind === 'butterfly') {
    const a = (now - it.born) / 1000, u = sst(a / 5), OFF = [[-0.22, -0.2, 0.13], [0.24, -0.17, 0.12], [0.0, -0.42, 0.2], [0.13, 0.04, 0.15], [-0.26, -0.36, 0.1], [0.26, -0.36, 0.12]][Math.floor(it.hue / 60) % 6];
    const tx = HEADW[1].x + OFF[0], ty = HEADW[1].y + OFF[1], tz = HEADW[1].z + OFF[2], f = 1 - u;
    BD.t[0].set(mix(7.5, tx, u) + Math.sin(T * 3) * 0.5 * f, mix(3.6, ty, u) + Math.sin(T * 2.4) * 0.6 * f + Math.sin(T * 6) * 0.015, mix(-6, tz, u) + Math.sin(u * PI) * 3 + Math.cos(T * 2.2) * 0.4 * f); BD.v[0] = true; BD.r[0] = u >= 1; return;
  }
  if (kind === 'bottle') { const a = (now - it.born) / 1000, u = sst(a / 8); BD.t[0].set(mix(-9 + (Math.floor(it.hue / 72) % 5) * 4, 1.5, u) + Math.sin(a * 0.9) * 1.2 * (1 - u), 0.12 + Math.sin(T * 1.5) * 0.05 + u * 0.28, mix(-26, 1.1, u)); BD.v[0] = true; BD.r[0] = u >= 1; return; }
  if (kind === 'star') { const a = (now - it.born) / 1000, u = cl(a / 3), e = u * u; BD.t[0].set(mix(-26 + (Math.floor(it.hue / 72) % 5) * 12, 1.6, e), mix(42, 1.9, e) + Math.sin(T * 2) * 0.05 * e, mix(-60, 0.9, e)); BD.v[0] = true; BD.r[0] = u >= 1; return; }
  if (kind === 'flower') { const a = (now - it.born) / 1000; BD.t[0].set(1.6 + ((Math.floor(it.hue / 120) % 3) - 1) * 0.5, 1.15, 0.9); BD.v[0] = a > 0.2; BD.r[0] = a > 3.2; return; }
  if (kind === 'kite') { const a = (now - it.born) / 1000, u = sst(a / 6), f = 1 - u; BD.t[0].set(mix(-20, 1.7, u) + Math.sin(a * 1.3) * 4 * f, mix(14, 2.1, u) + Math.sin(T * 1.3) * 0.12, mix(-34, 0.8, u) + Math.cos(a * 1.1) * 3 * f); BD.v[0] = true; BD.r[0] = u >= 1; return; }
}
function driveItems(kind: string, dt: number) {
  const items = get().bdItems, now = Date.now(), T = CINE.t; void dt;
  for (let i = 0; i < 10; i++) { BD.v[i] = false; BD.r[i] = false; }
  if (kind === 'scroll') {
    for (const it of items) {
      const s = it.slot, a = (now - it.born) / 1000 - s * 0.18, u = sst(a / 1.5), th = mix(-1.0, 1.0, s / 4);
      const rx = Math.sin(th) * 3.5, ry = 1.1 + 1.9 * (0.5 + 0.5 * Math.cos(th * 1.4)) + Math.sin(T * 1.4 + s) * 0.07, rz = 1.0 + 0.5 * Math.cos(th);
      BD.t[s].set(mix(PERCH.x, rx, u), mix(PERCH.y, ry, u) + Math.sin(u * PI) * 1.3, mix(PERCH.z, rz, u)); BD.v[s] = a > 0; BD.r[s] = u >= 1;
    }
    return;
  }
  const it = items[0];
  const away0 = v3.set(1, 0.6, -1).normalize();
  if (SOLO.has(kind)) {   // a single carrier that STAYS by her until its five reasons are tapped (it.left counts down), then flies off (left < 0)
    if (!it) { LV.t0 = 0; return; }
    if (it.left !== undefined && it.left < 0) {
      if (!LV.t0) LV.t0 = now; const b = (now - LV.t0) / 1000;
      BD.t[0].copy(LV.last).addScaledVector(away0, b * b * 2.4); BD.t[0].y += b * 0.9; BD.v[0] = true; BD.r[0] = false; return;
    }
    LV.t0 = 0; solo(kind, it, now, T); LV.last.copy(BD.t[0]); return;
  }
  /* couriers that arrive, hand over a paper, and leave: angel / bird / balloon (body in slot 9, the paper in slot 0) */
  const away = v3.set(1, 0.6, -1).normalize();
  if (it) {
    CO.present = true; CO.leaving = false; CO.kind = kind; const a = (now - it.born) / 1000;
    if (kind === 'angel') { const u = sst(a / 6.5), f = 1 - u, side = Math.floor(it.hue / 180) % 2 ? 1 : -1; BD.t[T9].set(mix(side * 16, 1.75, u) + Math.sin(a * 1.4) * 2.2 * f, mix(11, 0, u), mix(-16, 0.75, u) + Math.cos(a * 1.1) * 2 * f); BD.r[T9] = u >= 1; BD.t[0].set(BD.t[T9].x + 0.3, BD.t[T9].y + 0.95, BD.t[T9].z + 0.15); BD.v[0] = u > 0.02; BD.r[0] = u >= 1; }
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
let hallClose = 0;
/* ---------- the long road: four more places (lavender valley · cliff road · fairy-light village · wisteria tunnel) ----------
 * Each place is its own little world with its own road. The same car / bike drives it, whichever she is on right now (she can swap at any moment). */
const q3 = new THREE.Vector3(), q4 = new THREE.Vector3();
let aheadA: THREE.Vector3 | null = null, lastShot = '';
function placeRoute(R: Route, dt: number, v: number, lightOn = 1) {
  R.at(BDS.drive.s, v1, tn); CAR.pos.copy(v1);
  const yaw = Math.atan2(tn.x, tn.z); CAR.yaw = CINE.t < 0.1 ? yaw : angDamp(CAR.yaw, yaw, 8, dt);
  CAR.pitch += (-Math.asin(cl(tn.y, -1, 1)) * 0.9 - CAR.pitch) * (1 - Math.exp(-5 * dt)); CAR.roll = Math.sin(CINE.t * 1.7) * 0.006 * (v / 10); CAR.spin += (v * dt) / (VEH.bike ? 0.43 : 0.45); CAR.steer = 0; CAR.lights = lightOn;
}
/** one camera angle on the vehicle (returns the field of view) — the bike and the car each get their own framing */
function shotAt(id: string, t: number, R: Route, pos: THREE.Vector3, lk: THREE.Vector3): number {
  const bike = VEH.bike, sway = Math.sin(t * 0.7);
  switch (id) {
    case 'cockpit': if (bike) { carPoint(-1.5, 1.2, 2.6, pos); carPoint(0, 1.15, -0.1, lk); return 42; } carPoint(0, 1.95 + sway * 0.02, -1.05, pos); carPoint(0, 1.55, 7, lk); return 54;
    case 'chase': if (bike) { carPoint(0.5, 2.1, -5.0, pos); carPoint(0, 1.4, 6, lk); return 54; } carPoint(0, 3.0, -8.8, pos); carPoint(0, 1.6, 7, lk); return 54;
    case 'chaseWide': if (bike) { carPoint(3.4, 2.4, -6.2, pos); carPoint(-0.5, 1.3, 6, lk); return 54; } carPoint(4.4, 3.0, -9.5, pos); carPoint(-0.6, 1.6, 7, lk); return 54;
    case 'chaseHigh': if (bike) { carPoint(0.6, 3.4, -7.4, pos); carPoint(0, 1.2, 8, lk); return 56; } carPoint(0, 4.6, -11.5, pos); carPoint(0, 1.6, 9, lk); return 56;
    case 'chaseLow': if (bike) { carPoint(1.3, 1.2, -4.6, pos); carPoint(0, 1.5, 7, lk); return 56; } carPoint(1.6, 1.7, -7.2, pos); carPoint(0, 2.0, 8, lk); return 58;
    case 'front': carPoint(bike ? 1.7 : 2.3, bike ? 1.1 : 1.4, bike ? 3.6 : 5.0, pos); carPoint(0, bike ? 1.15 : 1.25, 0.1, lk); return 44;
    case 'side': case 'sideL': { rightOf(CAR.yaw, q3); fwdOf(CAR.yaw, q4); const sg = id === 'side' ? 1 : -1, k = Math.sin(t * 0.4) * 3; pos.set(CAR.pos.x + q3.x * 8 * sg + q4.x * (-2 + k), CAR.pos.y + 1.7, CAR.pos.z + q3.z * 8 * sg + q4.z * (-2 + k)); lk.set(CAR.pos.x, CAR.pos.y + 1.2, CAR.pos.z); return 34; }
    case 'high': carPoint(-3, 15, -17, pos); carPoint(0, 1, 9, lk); return 42;
    case 'low': carPoint(2.1, 0.5, 5.2 - Math.sin(t * 0.5) * 1.2, pos); carPoint(0, 1.0, 0, lk); return 50;
    default: { if (!aheadA) { R.at(BDS.drive.s + 34, q3, q4); aheadA = new THREE.Vector3(q3.x + q4.z * 4.8, q3.y + 1.1, q3.z - q4.x * 4.8); } pos.copy(aheadA); lk.set(CAR.pos.x, CAR.pos.y + 1.1, CAR.pos.z); return 40; }
  }
}
/** drives the vehicle along a road and cuts between the camera angles of `plan` ([seconds, angle] pairs, ~1.2 s smooth blends) */
const ROUTE_NONE = null as unknown as Route;
let stageR: Route | null = null, stageT = 1e9, driveT = 1e9;
function stage(R: Route, plan: [number, string][], t: number, dt: number) {
  const D0 = BDS.drive, fresh = R !== stageR || t < stageT; stageR = R; stageT = t;   // a slow first frame must never leave the car at the previous road's distance
  if (fresh) { D0.s = 14; D0.v = 9; D0.anchor = null; aheadA = null; lastShot = ''; }
  D0.v = Math.min(10.5, D0.v + 1.0 * dt); const s0 = D0.s; D0.s = Math.min(R.len - 10, D0.s + D0.v * dt); placeRoute(R, dt, (D0.s - s0) / Math.max(dt, 1e-4));
  const sway = Math.sin(t * 0.7), happy = Math.sin(t * 0.25) > 0.2 ? HAPPY : undefined;
  seated({ ...(happy ?? {}), hy: sway * 0.25 });
  let k = 0; for (let i = 0; i < plan.length; i++) if (t >= plan[i][0]) k = i;
  const id = plan[k][1], next = plan[k + 1], nextAt = next ? next[0] : 1e9;
  if (lastShot === 'ahead' && id !== 'ahead') aheadA = null; lastShot = id;
  let fov = shotAt(id, t, R, c1, l1);
  if (next && nextAt - t < 3) { const u = sst(1 - (nextAt - t) / 3), f2 = shotAt(next[1], t, R, c2, l2); c1.lerp(c2, u); l1.lerp(l2, u); fov = mix(fov, f2, u); }
  cam(c1.x, c1.y, c1.z, l1.x, l1.y, l1.z, fov);
}

const SC: Record<string, (t: number, dt: number) => void> = {
  /* 1 · outside their house: they walk to the car and drive off */
  house(t, dt) {
    const D0 = BDS.drive, go = Math.max(0, t - 11.5); if (t < 0.05) { D0.s = parkS(); D0.v = 0; }
    if (go > 0) { D0.v = Math.min(9, D0.v + 1.6 * dt); D0.s += D0.v * dt; } else { D0.v = 0; }
    placeCar(dt, D0.v, PARK_X * (1 - ramp(t, 11.5, 14.5))); CAR.lights = t > 9 ? 1 : 0.15;   // the car waits right at their gate, then eases back onto the road
    // they walk to the car door (just outside the body), then step in and sit down — no teleport
    const A: Row[] = [[0, -10.2, WALK_A, PI / 2], [9, doorX(), WALK_A, PI / 2]], B: Row[] = [[0.8, -10.2, WALK_B, PI / 2], [9.6, doorX(), WALK_B, PI / 2]];   // straight lines, no sidestep
    const ua = ramp(t, 9.4, 10.5), ub = ramp(t, 9.6, 10.9);
    if (ua <= 0) { const a = pathAt(A, t); hero(0, { x: a.x, z: a.z, yaw: a.yaw, walk: a.moving }); } else stepIn(0, A[1][1], A[1][2], ua);
    if (ub <= 0) { const b = pathAt(B, t); hero(1, { x: b.x, z: b.z, yaw: b.yaw, walk: b.moving, vis: t > 0.8 }); } else stepIn(1, B[1][1], B[1][2], ub);
    camRows([[0, -4, 2.6, 10, -9.5, 2.4, -9, 44], [6, -5.5, 2.0, -1, -5.5, 1.4, -9, 38], [11, -4, 1.6, -4.5, -1.8, 1.3, -8.4, 34], [15, 3.5, 1.8, -1, 0, 1.2, -14, 40], [18, 4, 2.2, 0, 0, 1.2, -30, 42]], t);
    look('#f6c89a', '#ffe8c8', 2.3, 150, 1000); lights(['#ffcf90', [-10, 8, 6], 420], ['#ffe8c8', [0, 5, 6], 90]);
  },
  /* 2 · the long drive through the mountains: inside, outside, and the great zoom-out */
  drive(t, dt) {
    const D0 = BDS.drive; if (t < 0.05 || t < driveT) { D0.s = 60; D0.v = 9; D0.anchor = null; } driveT = t; stageR = null;
    D0.v = Math.min(10, D0.v + 0.8 * dt); D0.s += D0.v * dt; placeCar(dt, D0.v);
    const sway = Math.sin(t * 0.7), happy = (t > 9 && t < 20) || t > 38 ? HAPPY : undefined;
    seated({ ...(happy ?? {}), hy: sway * 0.25 });
    if (t < 49) {   // a slow, steady third-person camera behind the vehicle (like GTA) that drifts between a few gentle framings so the scenery stays in view
      const id = t < 14 ? 'chase' : t < 26 ? 'chaseWide' : t < 38 ? 'chaseHigh' : 'chase', nx = t < 14 ? 'chaseWide' : t < 26 ? 'chaseHigh' : t < 38 ? 'chase' : 'chase', na = t < 14 ? 14 : t < 26 ? 26 : t < 38 ? 38 : 1e9;
      let f = shotAt(id, t, ROUTE_NONE, c1, l1); if (na - t < 3) { const u = sst(1 - (na - t) / 3), f2 = shotAt(nx, t, ROUTE_NONE, c2, l2); c1.lerp(c2, u); l1.lerp(l2, u); f = mix(f, f2, u); }
      cam(c1.x, c1.y, c1.z, l1.x, l1.y, l1.z, f);
    }
    else {   // THE ZOOM-OUT: pull back and up until the whole mountain valley, the winding road and the sunset fill the frame
      const u = cl((t - 49) / 27), e = sst(u) * (0.35 + 0.65 * u); carPoint(-2.6, 2.2, -4.2, v1);
      const ox = mix(-4, 150, e), oy = mix(3, 260, e), oz = mix(-9, 190, e);
      cam(CAR.pos.x + ox, CAR.pos.y + oy, CAR.pos.z + oz, CAR.pos.x, CAR.pos.y + mix(1.5, -4, e), CAR.pos.z - mix(0, 40, e), mix(50, 36, e));
    }
    look('#f2b27c', '#ffe0b8', 2.2, 380, FAR); lights(['#ffcf90', [CINE.cam.pos.x + 30, CINE.cam.pos.y + 70, CINE.cam.pos.z - 40], 700], ['#ffe8c8', [CAR.pos.x, CAR.pos.y + 20, CAR.pos.z + 10], 240]);
  },
  /* 3 · the long road to the palace — four more places (each ~36 s) */
  lavender(t, dt) {
    stage(R_LAV, [[0, 'chase'], [12, 'chaseWide'], [24, 'chaseHigh'], [31, 'chase']], t, dt);
    look('#f7b09a', '#ffe6dc', 2.3, 300, FAR); lights(['#ffb890', [CINE.cam.pos.x - 40, 40, CINE.cam.pos.z - 80], 700], ['#ffc8e0', [CAR.pos.x, CAR.pos.y + 6, CAR.pos.z], 160]);
  },
  cliff(t, dt) {
    stage(R_CLF, [[0, 'chase'], [12, 'chaseHigh'], [24, 'chaseWide'], [31, 'chase']], t, dt);
    look('#0b1438', '#8aa4e0', 1.7, 140, FAR); lights(['#a8bcff', [CINE.cam.pos.x - 60, 80, CINE.cam.pos.z - 80], 520], ['#ffcf90', [CAR.pos.x, CAR.pos.y + 4, CAR.pos.z + 2], 120]);
  },
  village(t, dt) {
    stage(R_VIL, [[0, 'chase'], [12, 'chaseLow'], [24, 'chaseWide'], [31, 'chase']], t, dt);
    look('#0a1030', '#ffd9a8', 1.6, 110, FAR); lights(['#ffcf90', [CAR.pos.x, CAR.pos.y + 8, CAR.pos.z], 260], ['#ffd9f0', [CAR.pos.x + 3, CAR.pos.y + 4, CAR.pos.z - 6], 140]);
  },
  wisteria(t, dt) {
    BDFX.petals = 0.85;
    stage(R_WIS, [[0, 'chase'], [12, 'chaseLow'], [24, 'chaseHigh'], [31, 'chase']], t, dt);
    look('#10304a', '#9cc4ee', 1.7, 120, FAR); lights(['#9ad8ff', [CAR.pos.x - 20, CAR.pos.y + 40, CAR.pos.z - 30], 380], ['#ffd8a0', [CAR.pos.x, CAR.pos.y + 4, CAR.pos.z + 3], 130]);
  },
  /* 2b · (bike only) the great rounded ride: the road spirals right round a mountain while we circle it from the heights, then come in close */
  loop(t, dt) {
    const V = 19, s = Math.min(LOOP_LEN - 6, 8 + V * t);
    loopAt(s, v1, tn); CAR.pos.copy(v1); const yaw = Math.atan2(tn.x, tn.z); CAR.pitch = -Math.asin(cl(tn.y, -1, 1)) * 0.9;
    loopAt(Math.min(LOOP_LEN, s + 4), v3, tn); const yaw2 = Math.atan2(tn.x, tn.z), dyaw = Math.atan2(Math.sin(yaw2 - yaw), Math.cos(yaw2 - yaw)) / 4;
    CAR.yaw = yaw; CAR.roll += (-Math.atan((V * V * dyaw) / 9.8) * (VEH.bike ? 0.55 : 0.1) - CAR.roll) * (1 - Math.exp(-4 * dt)); CAR.spin += (V * dt) / 0.43; CAR.steer = 0; CAR.lights = 1;
    seated(HAPPY);
    const sw = Math.sin(t * 0.9);
    // 1) chase cam behind and to the side  2) the orbit: high above, circling the mountain with them  3) close in front of the bars
    carPoint(2.7, 1.8 + sw * 0.1, -6.2, c1); carPoint(0, 1.2, 2.5, l1);
    const th = Math.atan2(-CAR.pos.z, CAR.pos.x), ph = th + 0.62, u = cl((t - 8) / 20), R = 285;
    c2.set(Math.cos(ph) * R, mix(150, 205, u), -Math.sin(ph) * R); l2.set(CAR.pos.x, CAR.pos.y + 4, CAR.pos.z).lerp(v2.set(0, 85, 0), 0.4);
    carPoint(2.3, 1.25, 4.4, c3); carPoint(0, 1.15, 0.1, l3);
    const a = sst((t - 7) / 3), b = sst((t - 27) / 3);
    c1.lerp(c2, a).lerp(c3, b); l1.lerp(l2, a).lerp(l3, b);
    cam(c1.x, c1.y, c1.z, l1.x, l1.y, l1.z, mix(mix(50, 38, a), 42, b));
    look('#f2b27c', '#ffe0b8', 2.2, 700, FAR); lights(['#ffcf90', [CINE.cam.pos.x + 30, CINE.cam.pos.y + 70, CINE.cam.pos.z - 40], 700], ['#ffe8c8', [CAR.pos.x, CAR.pos.y + 20, CAR.pos.z + 10], 240]);
  },
  /* 3 · the valley of flowers and butterflies, then the golden palace on the hill: up the stairs (we follow from behind), the big gate swings open */
  meadow(t, dt) {
    const zc = mix(70, -10, 1 - Math.pow(1 - cl(t / 16), 3)), zPrev = CAR.pos.z; CAR.pos.set(0, meadowH(0, zc), zc); CAR.yaw = PI; CAR.pitch = 0; CAR.roll = 0; CAR.spin += (zPrev - zc) / (VEH.bike ? 0.43 : 0.45); CAR.lights = 0; if (t < 0.05) { CAR.spin = 0; }
    PAL.door = ramp(t, 55.5, 63);
    const ZB = -86.4, ZT = -100.6, T1 = 19 + (-12 - ZB) / 2.6, T2 = T1 + (ZB - ZT) / 1.35;   // foot of the stairs / the gate (world z) and when they get there
    const zH = t < 19 ? -12 : t < T1 ? -12 - 2.6 * (t - 19) : t < T2 ? ZB - 1.35 * (t - T1) : t < 62 ? ZT : Math.max(-107, ZT - 1.6 * (t - 62));
    const walking = (t > 19 && t < T2) || (t > 62 && t < 66.6), out = ramp(t, 16.5, 19);
    const gnd = (x: number, z: number) => meadowH(x, z) + stairY(z);   // the steps are real: they climb them one by one
    if (t < 16.5) { seated(HAPPY); }
    else for (const i of [0, 1] as const) {   // they step off the seat and onto the path (no jump)
      const sx = i === 0 ? -0.8 : 0.8, e = sst(out), zt = i === 0 ? zH : zH - 0.2; seatPos(i, v2);
      const x = mix(v2.x, sx, e), zz = mix(v2.z, zt, e);
      hero(i, { x, y: mix(v2.y, gnd(x, zz), e), z: zz, yaw: PI, sit: out < 0.3, walk: walking || (out > 0.3 && out < 1), pose: t > 56 ? { sm: 1, eye: 1.1 } : { sm: 0.9 } });
    }
    if (t >= 67.2) hide();
    BDFX.party = ramp(t, 58, 60) * (1 - ramp(t, 66.5, 69)); BDFX.confetti = ramp(t, 58, 59.5) * 0.9 * (1 - ramp(t, 67, 70)); BDFX.petals = ramp(t, 58.5, 61);
    const gy = gnd(0, zH);
    if (t < 8) cam(6, 0.8, 34, CAR.pos.x, CAR.pos.y + 1, CAR.pos.z, 40);
    else if (t < 16) cam(CAR.pos.x + 5.5, CAR.pos.y + 1.7, CAR.pos.z + 5, CAR.pos.x, CAR.pos.y + 1, CAR.pos.z, 38);
    else if (t < 20) { const u = (t - 16) / 4; cam(mix(14, 3, u), mix(3, 7, u), mix(-2, 9, u), 0, mix(1.4, 3, u), mix(-12, -30, u), 44); }
    else if (t < 32) cam(2.2, gy + 1.3 + Math.sin(t) * 0.05, zH + 4.8, 0, gy + 1.4, zH - 4, 40);                  // from behind, among the flowers
    else if (t < 44) cam(-2.5, gy + 2.8, zH + 7, 0, gy + 1.8, zH - 5, 42);                                        // from behind and above
    else if (t < T1) cam(Math.sin(t * 0.3) * 1.2, gy + 1.2, zH + 9, 0, gy + 7, -106, 54);                                                // low, the palace rising ahead of them
    else if (t < T2) cam(0.6 + Math.sin(t * 0.35) * 0.8, gy + 1.1, zH + 5.2, 0, gy + 4.5, -112, 56);                                          // climbing the stairs, still from behind (the camera rises with them)
    else if (t < 66) { const u = ramp(t, T2, 66); cam(0, gnd(0, -95) + 1.5, -86, 0, 10, -106, mix(48, 42, u)); }   // the gate swings open
    else cam(0, gnd(0, -98) + 1.6, -96.5, 0, 8.5, -112, 40);
    look('#bfe0ff', '#fff6e0', 2.4, 300, 1800); lights(['#ffe8c0', [0, 60, 40], 650], ['#ffd0e0', [CINE.cam.pos.x, 8, CINE.cam.pos.z - 4], 120]);
    void dt;
  },
  /* 4 · inside the decorated palace: flowers, the sudden sky and fireworks, then the stage where they talk */
  hall(t, dt) {
    // the instant the gate is fully open we cut straight in: they walk in under the fireworks, the hall decorated, the guests cheering
    const ph = BDS.hall, A: Row[] = [[0, -0.8, 32, PI], [9, -0.8, 12, PI], [15, -0.8, 12, PI], [26, -0.8, -24, PI], [28.2, -0.8, -26, PI]], B: Row[] = [[0, 0.8, 32.3, PI], [9, 0.8, 12.3, PI], [15, 0.8, 12.3, PI], [26, 0.8, -23.7, PI], [28.2, 0.8, -25.7, PI]];
    BDFX.dome = 1;   // the roof is already open to the sky: the fireworks are there from the very first frame
    const tt = t - BDS.hallT0;
    if (ph === 'enter') {
      BDFX.petals = 0.7; BDFX.confetti = 0.9 * (1 - ramp(t, 13, 18)) + 0.2; BDFX.fw = 1; BDFX.party = 1 - ramp(t, 14, 19);
      const a = pathAt(A, t), b = pathAt(B, t), turn = ramp(t, 29, 31.6);
      hero(0, { x: a.x, z: a.z, yaw: a.moving ? a.yaw : mix(PI, 0, turn), walk: a.moving, pose: t > 9 && t < 18 ? HAPPY : undefined });
      hero(1, { x: b.x, z: b.z, yaw: b.moving ? b.yaw : mix(PI, 0, turn), walk: b.moving, pose: t > 9.2 && t < 18.5 ? SURPRISE : t >= 18.5 ? HAPPY : undefined });
      const Mz = (a.z + b.z) / 2;
      if (t < 9) cam(0, 1.9, Mz + 5.2, 0, mix(7, 3.6, ramp(t, 1, 9)), Mz - 14, 52);   // right behind them as they step through the opened gate, the fireworks overhead
      else if (t < 15) { const u = (t - 9) / 6; cam(mix(0.3, 0.1, u), 1.5, Mz - 3.4 + u * 0.6, 0.35, 1.45, Mz, mix(36, 32, u)); }
      else if (t < 20) { const u = (t - 15) / 5; cam(0, 2 + u * 3, Mz + 7, 0, 6 + u * 8, Mz - 25, 56); }
      else if (t < 28) { const u = (t - 20) / 8; cam(0, mix(5, 1.5, u), mix(Mz + 7, -15, u), 0, mix(60, 2.2, ramp(t, 24, 28)), -34, mix(62, 40, u)); }
      else { const u = ramp(t, 28, 34); cam(0, mix(3, 1.8, u), mix(-12, -19.2, u), 0, 1.65, -26, 36); }
    } else {
      BDFX.petals = 0.7; BDFX.dome = 1;
      hallClose += ((CINE.actLive ? 1 : 0) - hallClose) * Math.min(1, dt * 3.5);   // while they hug / kiss they step close together
      const hx = mix(0.75, 0.33, hallClose);
      // the 44 s celebration: they waltz round each other (two full turns) while the camera sweeps, dips low and finally pulls back
      const cel = ph === 'celebrate', wk = cel ? ramp(tt, 12.5, 15) * (1 - ramp(tt, 33.5, 36)) : 0, w = cel ? PI * 4 * sst(ramp(tt, 14, 35)) : 0, rr = mix(0.75, 0.55, wk);
      if (cel && wk > 0.001) {
        const face = (ang: number) => mix(0, Math.atan2(-Math.cos(ang), -Math.sin(ang)), wk);
        hero(0, { x: Math.cos(w + PI) * rr, z: -26 + Math.sin(w + PI) * rr, yaw: face(w + PI), acts: true, pose: HAPPY }); hero(1, { x: Math.cos(w) * rr, z: -26 + Math.sin(w) * rr, yaw: face(w), acts: true, pose: { sm: 0.9 } });
      } else { hero(0, { x: -hx, z: -26, yaw: 0, acts: true, pose: HAPPY }); hero(1, { x: hx, z: -26, yaw: 0, acts: true, pose: { sm: 0.8 } }); }
      if (!cel) hallTxt = 0;
      if (ph === 'talk') { const k = Math.sin(tt * 0.2) * 0.25 * (1 - hallClose); cam(k, 1.75 + Math.sin(tt * 0.3) * 0.03 - 0.1 * hallClose, mix(-19.2, -20.6, hallClose), 0, 1.65, -26, mix(36, 30, hallClose)); BDFX.fw = 1; BDFX.confetti = 0.25; }
      else {
        /* 0–9 the camera rises to the sky and the fireworks · 9–20 a slow sweep across the front · 20–34 low and close, circling the waltz · 34–44 pulls back wide for the finale */
        const CX = 0, CZ = -26;
        if (tt < 9) { const u = sst(ramp(tt, 0, 9)); cam(0, mix(1.75, 9, u), mix(-19.2, 4, u), 0, mix(1.65, 22, u), mix(-26, -30, u), mix(36, 62, u)); }
        else if (tt < 20) { const u = (tt - 9) / 11, az = mix(0.0, -0.95, sst(u)), R = mix(13, 9, u); cam(CX + Math.sin(az) * R, mix(7, 3.2, u), CZ + Math.cos(az) * R, 0, mix(14, 2.4, sst(u)), CZ, mix(60, 42, u)); }
        else if (tt < 34) { const u = (tt - 20) / 14, az = mix(-0.95, 1.0, sst(u)), R = mix(7.5, 5.2, Math.sin(u * PI)) ; cam(CX + Math.sin(az) * R, 1.5 + 0.5 * Math.sin(u * PI * 2), CZ + Math.cos(az) * R, 0, 1.7, CZ, mix(40, 34, Math.sin(u * PI))); }
        else { const u = sst(ramp(tt, 34, 44)); cam(mix(0.6, 0, u), mix(2.2, 6, u), mix(-17, 6, u), 0, mix(1.8, 12, u), CZ, mix(36, 58, u)); }
        BDFX.fw = tt < 4 ? 1 : tt < 12 ? 3 : tt < 22 ? 2 : tt < 34 ? 3 : tt < 40 ? 1 : 3; BDFX.confetti = 1; BDFX.petals = 1; BDFX.party = 1;
        for (const [at, txt] of [[11, 'Happy Birthday'], [24, 'Ishu'], [36, 'I love you']] as [number, string][]) if (tt > at && hallTxt < ([11, 24, 36].indexOf(at) + 1)) { hallTxt = [11, 24, 36].indexOf(at) + 1; fireText(txt); }
      }
    }
    look('#0a0a20', '#fff0d8', 2.3, 90, 500); lights(['#ffd9a0', [0, 16, CINE.cam.pos.z - 6], 300], ['#fff2d0', [0, 6, CINE.cam.pos.z + 4], 100]);
  },
  /* THE FINALE (about 66 s)
   *   0–11   the tree grows (trunk → branches → a big round blossom crown) while the camera pulls back from them to show the whole tree
   *   9–60   the long kiss; from 9 s petals, leaves and blossoms shower over them
   *   17–55  the camera goes once all the way round them · the sky turns pink dusk → twilight → a starry night · angels · fireworks (hearts, "I love you Ishu", a big celebration)
   *   55–66  the camera comes back to them, the kiss ends, they smile — and he asks if she wants to go home */
  sakura(t, dt) {
    void dt; if (t < 0.05) BDS.txt = 0;
    BDFX.sakura = cl(t / 10.5); BDFX.shower = ramp(t, 9.2, 13); BDFX.night = ramp(t, 17, 33); BDFX.angels = ramp(t, 25, 30) * (1 - ramp(t, 58, 63));
    BDFX.fw = t < 25 ? 0 : t < 41 ? 2 : t < 54 ? 3 : t < 60 ? 1 : 2; BDFX.confetti = 0; BDFX.petals = 0;
    for (const [at, txt] of [[28, 'I love you Ishu'], [35.5, 'I love you Ishu'], [44, 'I love you Ishu'], [51, 'I love you Ishu']] as [number, string][]) if (t > at && BDS.txt < [28, 35.5, 44, 51].indexOf(at) + 1) { BDS.txt = [28, 35.5, 44, 51].indexOf(at) + 1; fireText(txt); }
    const a = ramp(t, 9.5, 12.5), end = ramp(t, 55, 59), kiss = a * (1 - end), sep = 1 - 0.5 * end;
    hero(0, { x: mix(-0.75, -0.31 * sep, a), z: 0, yaw: 0, pose: t < 9.5 ? HAPPY : kiss > 0.02 ? kissPose(1, kiss) : afterPose(1) });
    hero(1, { x: mix(0.75, 0.31 * sep, a), z: 0, yaw: 0, pose: t < 9.5 ? HAPPY : kiss > 0.02 ? kissPose(-1, kiss) : afterPose(-1) });
    // the camera: pull back while the tree grows → hold → once round them → back in close
    let az = 0, R: number, H: number, ty: number, fov: number;
    if (t < 11) { const u = sst(t / 11); R = mix(6.2, 27, u); H = mix(1.5, 9.5, u); ty = mix(1.9, 5.3, u); fov = mix(48, 42, u); az = 0.1 * Math.sin(t * 0.4) * (1 - u); }
    else if (t < 17) { const u = (t - 11) / 6; R = mix(27, 29, u); H = mix(9.5, 11, u); ty = mix(5.3, 5.6, u); fov = 42; }
    else if (t < 55) { const v = (t - 17) / 38, e = sst(v), b = Math.sin(v * PI); az = PI * 2 * mix(v, e, 0.65); R = 29 + 7 * b; H = 11 + 5 * b; ty = 5.6 + 2.6 * b; fov = 42 + 4 * b; }
    else { const w = sst((t - 55) / 9); az = PI * 2; R = mix(29, 8.8, w); H = mix(11, 2.1, w); ty = mix(5.6, 2.35, w); fov = mix(42, 37, w); az += 0.05 * Math.sin((t - 55) * 0.3) * w; }
    cam(Math.sin(az) * R, H, -1 + Math.cos(az) * R, 0, ty, -1.5, fov);
    const n = BDFX.night;
    look(lc('#ffc8dc', '#0a0a28', Math.min(1, n * 1.15)), lc('#fff0f4', '#c8b8ff', n), mix(2.0, 1.7, n), 100, 900);
    lights([lc('#ffd8e8', '#b8a0ff', n), [0, mix(12, 15, n), mix(6, 15, n)], mix(170, 95, n)], [lc('#ffb8d0', '#ff9ac8', n), [0, mix(4, 3, n), 4], mix(90, 95, n)]);
  },
  /* the same kiss, suddenly under a chaotic night sky: stars, angels, firecrackers everywhere */
  night(t, dt) {
    void dt; BDFX.fw = 3; BDFX.sakura = 1;
    const k = BDS.kissEnd ? 1 - ramp(t, BDS.kissT, BDS.kissT + 2) : 1;
    const x = mix(0.75, 0.31, 1 - (BDS.kissEnd ? ramp(t, BDS.kissT, BDS.kissT + 2) * 0.5 : 0));
    hero(0, { x: -x, z: 0, yaw: 0, pose: k > 0.02 ? kissPose(1, k) : afterPose(1) }); hero(1, { x, z: 0, yaw: 0, pose: k > 0.02 ? kissPose(-1, k) : afterPose(-1) });
    const u = ramp(t, 0, 10); cam(Math.sin(t * 0.15) * 0.6, mix(1.3, 2.0, u), mix(6.2, 7.4, u), 0, mix(7.5, 5.8, u), -7, mix(60, 52, u));
    look('#0a0a28', '#c8b8ff', 1.7, 120, 900); lights(['#ffb8e0', [0, 6, 5], 160], ['#a8b0ff', [0, 14, 8], 120]);
  },
  /* the end: they walk back to the house under the stars */
  home(t, dt) {
    const D0 = BDS.drive; if (t < 0.05) { D0.s = parkS(); D0.v = 0; } placeCar(dt, 0, PARK_X); CAR.lights = 0.15;
    const A: Row[] = [[0, doorX(), WALK_A, -PI / 2], [11, -10.0, WALK_A, -PI / 2]], B: Row[] = [[0.3, doorX(), WALK_B, -PI / 2], [11.3, -10.0, WALK_B, -PI / 2]];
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
let closeK = 0;
RW.forEach((w, i) => {
  SC[`r${i + 1}`] = (t, dt) => {
    tickFx(dt); closeK += ((CINE.actLive ? 1 : 0) - closeK) * Math.min(1, dt * 3.5);   // when a hug / kiss is playing they stand close
    const hx = mix(0.46, 0.31, closeK);   // standing close together (≈0.9 m apart; hug / kiss ≈0.6 m)
    hero(0, { x: -hx, z: 0, yaw: 0, acts: true, pose: HAPPY }); hero(1, { x: hx, z: 0, yaw: 0, acts: true, pose: { sm: 0.85 } });
    const u = 0.5 - 0.5 * Math.cos(t * 0.15), up = i === 3 ? 0.9 : 0;   // slow breathing push-in
    if (t < 2.4) { const k = ramp(t, 0, 2.4); cam(mix(0.5, 0.5, k), mix(2.6, 1.7, k), mix(10, 7, k), 0.2, 1.45, 0, mix(54, 40, k)); } else cam(mix(0.5, -0.4, u), 1.7 - up * 0.1, mix(7.0, 6.0, u), 0.2, 1.45, 0, 40);
    const [bg, hemi, light, near, far] = w.look; look(bg, hemi, light, near, far); CINE.lights = w.lights; driveItems(w.kind, dt);
    if (i === 4) { tickSky(dt); const c = SKYS.cur; LK.bg.copy(c.bg); LK.hemi.copy(c.hemi); LK.light = c.light; LK.near = c.near; LK.far = c.far; CINE.lights = [['#' + c.laC.getHexString(), [c.laP.x, c.laP.y, c.laP.z], c.laI], ['#' + c.lbC.getHexString(), [c.lbP.x, c.lbP.y, c.lbP.z], c.lbI]]; }   // Sunny Lake: the Sky button repaints the light
    if (i === 7 && RIDE.t >= 0) {   // Balloon Sunrise · the balloon ride: they lift off, the camera orbits, shows the sky and then THEIR view of the land, and they glide back down
      RIDE.t += dt; const T = RIDE.t;
      if (T >= RIDE_LEN) rideReset();
      else {
        const h = ramp(T, 4, 34) - ramp(T, 40, 60), alt = 110 * h, bx = 7 * Math.sin(T * 0.1) * h, bz = -28 * h, bob = Math.sin(T * 0.9) * 0.04;
        RIDE.alt = alt; RIDE.bx = bx; RIDE.bz = bz;
        const yaw = PI * (ramp(T, 14, 20) - ramp(T, 46, 52));   // they turn to face the view, then turn back
        hero(0, { x: bx - hx, y: alt + 0.22 + bob, z: bz, yaw, acts: false, pose: HAPPY }); hero(1, { x: bx + hx, y: alt + 0.22 + bob, z: bz, yaw, acts: false, pose: { sm: 0.9, eye: 1, bl: 0.4 } });
        type Sh = { p: [number, number, number]; l: [number, number, number]; f: number };
        const orb = (th: number, r: number, hy: number, ly: number, f: number): Sh => ({ p: [bx + Math.sin(th) * r, alt + hy, bz + Math.cos(th) * r], l: [bx, alt + ly, bz], f });
        const A = (): Sh => { const u = ramp(T, 0, 9); return orb(mix(0, 1.3, u), 6, mix(1.6, 2.8, u), 1.6, mix(46, 42, u)); };
        const B = (): Sh => { const u = ramp(T, 9, 22); return orb(mix(1.3, 3.7, u), mix(6, 17, u), mix(2.8, 5.5, u), mix(1.8, 5, u), mix(44, 54, u)); };
        const C = (): Sh => { const u = ramp(T, 22, 36), ps = mix(-0.6, 0.65, u), pit = mix(-0.28, -0.52, Math.sin(u * PI) * 0.5 + u * 0.5), px = bx, py = alt + 2.05, pz = bz - 0.5; return { p: [px, py, pz], l: [px + Math.sin(ps) * Math.cos(pit) * 20, py + Math.sin(pit) * 20, pz - Math.cos(ps) * Math.cos(pit) * 20], f: 66 }; };   // THEIR point of view
        const Dd = (): Sh => { const u = ramp(T, 36, 47); return { p: [bx + mix(24, -18, u), alt + mix(5, 14, u), bz + mix(18, 22, u)], l: [bx, alt + mix(4.5, 3, u), bz], f: 52 }; };
        const E = (): Sh => { const u = ramp(T, 47, 63); return orb(mix(5.45, 6.283, u), mix(28, 6.4, u), mix(10, 1.7, u), 1.6, mix(50, 40, u)); };
        const shots = [A, B, C, Dd, E], st = [0, 9, 22, 36, 47]; let k = 0; while (k < 4 && T >= st[k + 1] + 0.9) k++;
        let S = shots[k](); if (k < 4 && T > st[k + 1] - 0.9) { const w = ramp(T, st[k + 1] - 0.9, st[k + 1] + 0.9), N = shots[k + 1](); S = { p: [mix(S.p[0], N.p[0], w), mix(S.p[1], N.p[1], w), mix(S.p[2], N.p[2], w)], l: [mix(S.l[0], N.l[0], w), mix(S.l[1], N.l[1], w), mix(S.l[2], N.l[2], w)], f: mix(S.f, N.f, w) }; }
        const w = ramp(T, 0, 1.5) * (1 - ramp(T, 61, 63)), cp = CINE.cam;   // fade in from / out to the normal view
        cp.pos.set(mix(cp.pos.x, S.p[0], w), mix(cp.pos.y, S.p[1], w), mix(cp.pos.z, S.p[2], w)); cp.look.set(mix(cp.look.x, S.l[0], w), mix(cp.look.y, S.l[1], w), mix(cp.look.z, S.l[2], w)); cp.fov = mix(cp.fov, S.f, w);
        CINE.lights = (CINE.lights as any).map(([c, p, I]: [string, number[], number]) => [c, [p[0] + bx, p[1] + alt, p[2] + bz], I]);   // the lights travel with the basket
      }
    }
    if (i === 9) {   // Cloud Kingdom: the Sky button repaints the light; the Rainbow button pulls the camera back so the whole rainbow fits
      tickKSky(dt); const c = KS.cur; LK.bg.copy(c.bg); LK.hemi.copy(c.hemi); LK.light = c.light; LK.near = c.near; LK.far = c.far; CINE.lights = [['#' + c.laC.getHexString(), [c.laP.x, c.laP.y, c.laP.z], c.laI], ['#' + c.lbC.getHexString(), [c.lbP.x, c.lbP.y, c.lbP.z], c.lbI]];
      CINE.cam.pos.y += 0.9; CINE.cam.pos.z += 3; CINE.cam.look.y += 3.2; CINE.cam.fov += 16;   // zoom-out view, tilted up so the whole sky (moon, aurora, stars, planet) is visible
      const z = sst(BDFX.rainbow); if (z > 0.001) { CINE.cam.pos.y += 0.9 * z; CINE.cam.pos.z += 4.5 * z; CINE.cam.look.y += 4.2 * z; CINE.cam.fov += 14 * z; }
    }
  };
});
void [hide];

/* ---------- mounting ---------- */
function Rise({ children }: { children: any }) { return <>{children}</>; }
export function BdayScenes({ scene, birdColor }: { scene: string; birdColor: string }) {
  const R = Rise;
  switch (scene) {
    case 'house': return <><MountainWorld /><group position={[-14, 0, -10]} rotation={[0, PI / 2, 0]}><House /></group><Vehicle /></>;
    case 'drive': return <><MountainWorld /><Vehicle /></>;
    case 'loop': return <><LoopMountain /><Vehicle /></>;
    case 'lavender': return <><LavenderWorld /><Vehicle /></>;
    case 'cliff': return <><CliffWorld /><Vehicle /></>;
    case 'village': return <><VillageWorld /><Vehicle /></>;
    case 'wisteria': return <><WisteriaWorld /><Vehicle /></>;
    case 'meadow': return <><Meadow /><Vehicle /></>;
    case 'hall': return <Hall />;
    case 'sakura': return <SakuraFinale />;
    case 'night': return <NightCelebration />;
    case 'home': return <><MountainWorld /><group position={[-14, 0, -10]} rotation={[0, PI / 2, 0]}><House /></group><Vehicle /></>;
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
const DT = { v: 0 };
function BdayDriver() {
  useEffect(() => () => { CINE.on = false; CINE.look = null; CINE.lights = null; }, []);   // leaving the birthday world: the bedroom gets its characters, camera and lights back
  useFrame((_, dt) => {
    // steady steps: frame times wobble by a few ms, and moving the car by that wobble shows up as shaking / back-and-forth. Normal frames use a smoothed step; a real long frame (a hitch) still uses its true length.
    dt = Math.min(dt, 0.05); DT.v = DT.v ? DT.v + (dt - DT.v) * 0.12 : dt; if (dt < DT.v * 2.2) dt = DT.v;
    const g = get(), fn = g.world === 'bday' && g.bd ? SC[g.bd] : undefined;
    if (!fn) { if (g.world === 'bday') CINE.on = false; return; }
    if (g.bd !== lastId) { lastId = g.bd; for (const k of Object.keys(BDFX)) BDFX[k] = 0; fxStopAll(); CO.present = false; CO.leaving = false; for (let i = 0; i < 10; i++) { BD.v[i] = false; BD.r[i] = false; } }
    CINE.on = true; CINE.t = (Date.now() - g.bdAt) / 1000; CINE.speaker = '';
    fn(CINE.t, dt);
    const talk = !!g.line && g.options.length === 0; CINE.p[0].talk = talk && CINE.p[0].vis;
  });
  return null;
}
