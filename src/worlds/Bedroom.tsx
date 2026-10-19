import { Canvas, useFrame } from '@react-three/fiber';
import { RoundedBox } from '@react-three/drei';
import { useEffect, useMemo, useRef, useState, type MutableRefObject } from 'react';
import * as THREE from 'three';
import { sfx, startHeavyBreath, stopHeavyBreath, type Sfx } from '../audio/audio';
import { get, set, useGame, subscribe } from '../state/store';
import { registerActRunner, startHogwarts, startFountain, startProposal, secretHint } from '../story/engine';
import type { Act } from '../story/script';
import { radialTex } from './hpUtil';
import { anch, tk, tkx, dsc, mood, wet, HEADW, BODY, CINE } from './anchors';
import { DiscoLights, PetalRain, BubbleBurst, BeachBall, Birds, Scorpions, Fireflies, Rain } from './Effects';
import { BeachSet, PoolSet, SKY } from './BeachSet';
import { ProposalSet } from './Proposal';
import { FountainSet, fx } from './Fountain';
import { HogwartsSet, hp, HP_CAM } from './Hogwarts';

import { ACTS, Person, mat, Ell, Cap, type Ctl, type V3 } from './rig';

/* ---------- the room (rounded furniture, matches the reference) ---------- */
const W = '#5b3a28', W2 = '#7a5236';
const Box = ({ p, s, c, r, k }: { p: V3; s: V3; c: string; r?: V3; k?: number }) =>
  <RoundedBox args={s} radius={k ?? Math.min(0.04, Math.min(...s) * 0.4)} smoothness={3} position={p} rotation={r} castShadow receiveShadow><meshStandardMaterial color={c} roughness={0.85} /></RoundedBox>;
const Plant = ({ p, sc = 1 }: { p: V3; sc?: number }) => (
  <group position={p} scale={sc}><mesh position={[0, 0.1, 0]} castShadow><cylinderGeometry args={[0.13, 0.1, 0.2, 20]} />{mat('#8a6a52', 0.9)}</mesh>
    {[0, 1, 2, 3, 4, 5].map(k => <mesh key={k} position={[Math.sin(k * 1.05) * 0.07, 0.34, Math.cos(k * 1.05) * 0.07]} rotation={[Math.cos(k * 1.05) * 0.55, 0, -Math.sin(k * 1.05) * 0.55]} castShadow><capsuleGeometry args={[0.03, 0.26, 4, 8]} />{mat('#4d8a45', 0.7)}</mesh>)}</group>);
function Clock() {
  const sec = useRef<THREE.Group>(null!), min = useRef<THREE.Group>(null!), hr = useRef<THREE.Group>(null!);
  useFrame(() => { const n = new Date(); sec.current.rotation.z = -n.getSeconds() / 60 * Math.PI * 2; min.current.rotation.z = -(n.getMinutes() + n.getSeconds() / 60) / 60 * Math.PI * 2; hr.current.rotation.z = -((n.getHours() % 12) + n.getMinutes() / 60) / 12 * Math.PI * 2; });
  return (<group position={[0.55, 3.05, -2.94]} rotation={[Math.PI / 2, 0, 0]}>
    <mesh><cylinderGeometry args={[0.42, 0.42, 0.06, 32]} />{mat('#3a2c25')}</mesh>
    <mesh position={[0, 0.032, 0]}><cylinderGeometry args={[0.36, 0.36, 0.02, 32]} />{mat('#efe8d8')}</mesh>
    <group position={[0, 0.05, 0]} rotation={[-Math.PI / 2, 0, 0]}>
      <group ref={hr}><Box p={[0, 0.1, 0]} s={[0.035, 0.22, 0.01]} c="#222" /></group>
      <group ref={min}><Box p={[0, 0.14, 0.01]} s={[0.025, 0.3, 0.01]} c="#222" /></group>
      <group ref={sec}><Box p={[0, 0.14, 0.02]} s={[0.012, 0.32, 0.01]} c="#c8553d" /></group></group></group>);
}

const SKY_MORNING = new THREE.Color('#b8d9f5');
const SKY_AFTERNOON = new THREE.Color('#9ccbf2');
const SKY_EVENING = new THREE.Color('#f0b07a'); // pale orange
const SKY_NIGHT = new THREE.Color('#16224a');
function Window() {
  // real-time sky outside the bedroom window
  const sky = useRef<THREE.MeshBasicMaterial>(null!);
  const star = useMemo(() => new THREE.MeshBasicMaterial({ color: '#fff6d6', transparent: true, opacity: 0 }), []);
  const pts = useMemo(() => Array.from({ length: 26 }, (_, k) => [(((k * 53) % 100) / 100 - 0.5) * 1.0, (((k * 37) % 100) / 100 - 0.5) * 1.1] as [number, number]), []);
  const target = useRef(new THREE.Color('#9ccbf2'));
  useFrame((_, dt) => {
    if (!sky.current) return;
    const tod = get().tod;
    if (tod === 'morning') target.current.copy(SKY_MORNING);
    else if (tod === 'afternoon') target.current.copy(SKY_AFTERNOON);
    else if (tod === 'evening') target.current.copy(SKY_EVENING);
    else target.current.copy(SKY_NIGHT);
    sky.current.color.lerp(target.current, 1 - Math.exp(-2.2 * dt));
    const starT = tod === 'night' ? 1 : tod === 'evening' ? 0.25 : 0;
    star.opacity += (starT - star.opacity) * (1 - Math.exp(-2 * dt));
  });
  return (<group>
    <mesh position={[2.9, 2.55, -3.0]}><boxGeometry args={[1.5, 1.7, 0.06]} /><meshBasicMaterial ref={sky} color="#9ccbf2" /></mesh>
    <group position={[2.9, 2.55, -2.965]}>{pts.map((q, k) => <mesh key={k} position={[q[0], q[1], 0]} material={star}><boxGeometry args={[0.025, 0.025, 0.005]} /></mesh>)}</group>
  </group>);
}

/* ---------- lamp shade glow (follows tk.l), bedside table with the table lamp, and the blanket they pull over themselves ---------- */
const LampMat = ({ on = '#ffd48a', off = '#43342a' }: { on?: string; off?: string }) => {
  const m = useRef<THREE.MeshBasicMaterial>(null!), a = useMemo(() => new THREE.Color(on), [on]), b = useMemo(() => new THREE.Color(off), [off]);
  useFrame(() => { m.current.color.copy(b).lerp(a, tk.l).lerp(mood.c, mood.w * tk.l * 0.85); });
  return <meshBasicMaterial ref={m} side={THREE.DoubleSide} />;
};
const TableLamp = () => (
  <group position={[1.3, 0, -2.35]}>
    <Box p={[0, 0.28, 0]} s={[0.55, 0.56, 0.5]} c={W} /><Box p={[0, 0.3, 0.255]} s={[0.46, 0.2, 0.02]} c="#4a2f20" /><Box p={[0, 0.575, 0]} s={[0.6, 0.03, 0.55]} c={W2} />
    <mesh position={[0, 0.62, 0]} castShadow><cylinderGeometry args={[0.1, 0.12, 0.05, 20]} />{mat('#2a2220')}</mesh>
    <mesh position={[0, 0.8, 0]}><cylinderGeometry args={[0.018, 0.018, 0.34, 8]} />{mat('#2a2220')}</mesh>
    <mesh position={[0, 1.0, 0]}><cylinderGeometry args={[0.12, 0.2, 0.26, 24, 1, true]} /><LampMat /></mesh>
    <mesh position={[0, 1.13, 0]} rotation={[-Math.PI / 2, 0, 0]}><circleGeometry args={[0.12, 24]} /><LampMat on="#fff0c8" off="#2e2620" /></mesh>
  </group>);
function Blanket() {   // slides over the two of them once they are lying down (driven by tk.b)
  const g = useRef<THREE.Group>(null!);
  useFrame(() => { const u = THREE.MathUtils.clamp((tk.b - 0.55) / 0.4, 0, 1), e = u * u * (3 - 2 * u); g.current.visible = e > 0.01; g.current.scale.y = Math.max(e, 0.001); });
  return (<group ref={g} position={[-0.55, 0.72, -1.55]} visible={false}>
    <Box p={[0, 0.36, 0]} s={[2.4, 0.74, 1.62]} c="#e7bfc8" k={0.2} /><Box p={[-1.12, 0.46, 0]} s={[0.22, 0.34, 1.66]} c="#f6e3e6" k={0.1} /><Box p={[0.3, 0.74, 0]} s={[0.1, 0.03, 1.5]} c="#d9a5b1" k={0.015} />
    <Box p={[-1.8, 0.2, -0.4]} s={[0.7, 0.3, 0.85]} c="#f3eee4" k={0.13} />
  </group>);
}

/* ---------- the worlds. Each set only draws the place; the seat for the two of them is always at the same spot ---------- */
const Bench = ({ c = '#8a6a4a' }: { c?: string }) => (<group position={[-0.15, 0, -0.95]}><Box p={[0, 0.62, 0]} s={[2.6, 0.14, 0.8]} c={c} />{[-1.1, 1.1].map(sx => <Box key={sx} p={[sx, 0.28, 0]} s={[0.14, 0.56, 0.7]} c={c} />)}</group>);
/** SECRET: a white feather. Every so often it drifts in through the window, spins down and rests on the bedside table for a while
 *  (two quick taps on it open the Harry Potter world), then lifts off and floats back out. */
const F_REST = new THREE.Vector3(1.5, 0.64, -2.2), F_WIN = new THREE.Vector3(2.9, 2.75, -3.5), F_CTL = new THREE.Vector3(2.3, 2.5, -2.3);
function SecretFeather() {
  const last = useRef(0), g = useRef<THREE.Group>(null!), S = useRef({ ph: 'wait' as 'wait' | 'in' | 'rest' | 'out', t0: -1, dur: 5 });
  const tmp = useMemo(() => new THREE.Vector3(), []);
  const bez = (a: THREE.Vector3, c: THREE.Vector3, b: THREE.Vector3, e: number, o: THREE.Vector3) => o.set((1 - e) * (1 - e) * a.x + 2 * (1 - e) * e * c.x + e * e * b.x, (1 - e) * (1 - e) * a.y + 2 * (1 - e) * e * c.y + e * e * b.y, (1 - e) * (1 - e) * a.z + 2 * (1 - e) * e * c.z + e * e * b.z);
  useFrame(({ clock }) => {
    const T = clock.elapsedTime, s = S.current, f = g.current; if (!f) return;
    if (s.t0 < 0) { s.t0 = T; s.dur = 4 + Math.random() * 3; }
    const u = Math.min(1, (T - s.t0) / s.dur);
    if (s.ph === 'wait') {
      f.visible = false;
      if (u >= 1) { s.ph = 'in'; s.t0 = T; s.dur = 7; }
    } else if (s.ph === 'in') {   // flutters through the window, S-curves down, lands softly
      f.visible = true; const e = 1 - Math.pow(1 - u, 1.7), calm = 1 - u;
      bez(F_WIN, F_CTL, F_REST, e, tmp); tmp.x += Math.sin(u * 15) * 0.2 * calm; tmp.z += Math.cos(u * 11) * 0.12 * calm; tmp.y += Math.sin(u * 19) * 0.07 * calm;
      f.position.copy(tmp); f.rotation.set(0.08 + Math.cos(u * 9) * 0.7 * calm, 0.7 + u * 2.2 * calm, 0.05 + Math.sin(u * 14) * 0.7 * calm);
      if (u >= 1) { s.ph = 'rest'; s.t0 = T; s.dur = 45 + Math.random() * 25; }
    } else if (s.ph === 'rest') {
      f.visible = true; f.position.set(F_REST.x, F_REST.y + Math.sin(T * 1.6) * 0.01, F_REST.z); f.rotation.set(0.08, 0.7, 0.05);
      if (u >= 1) { s.ph = 'out'; s.t0 = T; s.dur = 5.5; }
    } else {   // a little gust: lifts off and drifts back out of the window
      f.visible = true; const e = Math.pow(u, 1.5), calm = Math.min(1, u * 2.2);
      bez(F_REST, F_CTL, F_WIN, e, tmp); tmp.x += Math.sin(u * 13) * 0.18 * calm; tmp.y += Math.sin(u * 17) * 0.06 * calm;
      f.position.copy(tmp); f.rotation.set(0.08 + Math.cos(u * 9) * 0.6 * calm, 0.7 + u * 2.0, 0.05 + Math.sin(u * 14) * 0.6 * calm);
      if (u >= 1) { s.ph = 'wait'; s.t0 = T; s.dur = 12 + Math.random() * 14; f.visible = false; }
    }
  });
  return (
    <group ref={g} visible={false} position={[1.5, 0.64, -2.2]} rotation={[0.08, 0.7, 0.05]}>
      <mesh scale={[0.3, 0.012, 0.06]}><sphereGeometry args={[1, 16, 10]} /><meshStandardMaterial color="#ffffff" roughness={0.9} emissive="#fff6dc" emissiveIntensity={0.35} /></mesh>
      <mesh position={[-0.04, 0.012, 0]} scale={[0.34, 0.006, 0.008]}><boxGeometry args={[1, 1, 1]} /><meshStandardMaterial color="#e6dfcf" roughness={1} /></mesh>
      <mesh><sphereGeometry args={[0.17, 12, 10]} /><meshBasicMaterial color="#fff2c8" transparent opacity={0.16} depthWrite={false} /></mesh>
      <mesh onClick={e => { e.stopPropagation(); if (S.current.ph !== 'rest') return; const now = Date.now(); if (now - last.current < 1600) { last.current = 0; startHogwarts(); } else last.current = now; }}>
        <sphereGeometry args={[0.32, 10, 8]} /><meshBasicMaterial transparent opacity={0} depthWrite={false} /></mesh>
    </group>);
}
/** can a secret world be opened right now? (not during the intro, a scene, or another transition) */
const secretReady = () => { const g = get(); return g.intro === 'done' && g.started && !g.busy && !g.scene; };
/** SECRET: a single red rose in a little glass vase beside the table lamp. Tapping it opens the proposal world. */
function SecretRose() {
  return (
    <group position={[1.12, 0.59, -2.27]}>
      <mesh position={[0, 0.07, 0]}><cylinderGeometry args={[0.035, 0.045, 0.14, 14]} /><meshStandardMaterial color="#cfe8f0" transparent opacity={0.55} roughness={0.1} /></mesh>
      <mesh position={[0, 0.2, 0]}><cylinderGeometry args={[0.008, 0.008, 0.26, 6]} />{mat('#3a7a3a')}</mesh>
      <mesh position={[0.025, 0.17, 0]} rotation={[0, 0, -0.7]} scale={[0.04, 0.012, 0.02]}><sphereGeometry args={[1, 8, 6]} />{mat('#3f8a3f')}</mesh>
      <mesh position={[0, 0.35, 0]} scale={[0.05, 0.05, 0.05]}><sphereGeometry args={[1, 12, 10]} /><meshStandardMaterial color="#c4132b" roughness={0.6} /></mesh>
      <mesh position={[0, 0.375, 0]} scale={[0.04, 0.035, 0.04]}><sphereGeometry args={[1, 10, 8]} /><meshStandardMaterial color="#e02a44" roughness={0.6} /></mesh>
      <mesh onClick={e => { e.stopPropagation(); if (get().world === 'bedroom' && secretReady()) startProposal(); }}>
        <sphereGeometry args={[0.3, 10, 8]} /><meshBasicMaterial transparent opacity={0} depthWrite={false} /></mesh>
    </group>);
}
/** SECRET (garden): every so often EITHER a small bird of a new colour lands on the ground, OR a swarm of fireflies drifts down, gathers into a
 *  tiny glowing cluster of wishes, then scatters again. Tapping the bird or the cluster opens the wish-fountain world. */
const BIRD_SPOTS: [number, number][] = [[-1.7, 2.0], [3.0, 1.8], [0.9, 2.8], [-0.4, 3.4], [2.2, 0.2], [-2.4, 0.6], [4.0, 2.9], [1.5, 1.4]];
const BIRD_COLORS = ['#4a86d8', '#d8504a', '#e8c040', '#4aa860', '#8a5ad0', '#e888b8', '#e88a3a', '#3ab8b8', '#f4f0e8', '#7a8a9a'];
function SecretBird() {
  const root = useRef<THREE.Group>(null!), wl = useRef<THREE.Group>(null!), wr = useRef<THREE.Group>(null!), head = useRef<THREE.Group>(null!);
  const flies = useRef<THREE.InstancedMesh>(null!), hub = useRef<THREE.Mesh>(null!), dummy = useMemo(() => new THREE.Object3D(), []);
  const bodyM = useMemo(() => new THREE.MeshStandardMaterial({ color: '#4a86d8', flatShading: true, roughness: 0.8 }), []);
  const wingM = useMemo(() => new THREE.MeshStandardMaterial({ color: '#2e62b0', flatShading: true, roughness: 0.8 }), []);
  const FL = useMemo(() => Array.from({ length: 16 }, () => ({ a: Math.random() * 6.28, r: 1.2 + Math.random() * 2.6, h: 2.2 + Math.random() * 3, cr: 0.08 + Math.random() * 0.3, ch: (Math.random() - 0.5) * 0.5, ph: Math.random() * 6.28, sp: 1 + Math.random() * 2, sa: Math.random() * 6.28 })), []);
  const S = useRef({ ph: 'wait' as 'wait' | 'in' | 'sit' | 'out', kind: 'bird' as 'bird' | 'flies', t0: -1, dur: 3, spot: 0, from: new THREE.Vector3(), to: new THREE.Vector3(), yaw: 0, last: -1, lastKind: 'flies', side: 1, lastCol: -1 });
  useFrame(({ clock }) => {
    const T = clock.elapsedTime, s = S.current, g = root.current; if (!g) return;
    if (s.t0 < 0) { s.t0 = T; s.dur = 3 + Math.random() * 3; }   // first visit a few seconds after arriving
    const u = Math.min(1, (T - s.t0) / s.dur), SC = 0.55, GY = 0.1 * SC, bird = s.kind === 'bird';   // SC: a small bird
    const hx = BIRD_SPOTS[s.spot][0], hz = BIRD_SPOTS[s.spot][1];
    if (s.ph === 'wait') {
      g.visible = false; flies.current.visible = false; hub.current.visible = false;
      if (u >= 1) {
        let k = Math.floor(Math.random() * BIRD_SPOTS.length); if (k === s.last) k = (k + 1) % BIRD_SPOTS.length; s.spot = k; s.last = k;
        s.kind = tk.v < 0.3 ? 'bird' : 'flies'; s.lastKind = s.kind;   // daytime → a small bird on the ground; evening / night → fireflies gather into a wish cluster
        secretHint(s.kind === 'bird' ? 'bird' : 'flies');
        if (s.kind === 'bird') {
          let ci = Math.floor(Math.random() * BIRD_COLORS.length); if (ci === s.lastCol) ci = (ci + 1 + Math.floor(Math.random() * (BIRD_COLORS.length - 1))) % BIRD_COLORS.length; s.lastCol = ci;   // a different colour every visit
          const c = new THREE.Color(BIRD_COLORS[ci]); bodyM.color.copy(c); wingM.color.copy(c).multiplyScalar(0.62);
          s.side = Math.random() < 0.5 ? -1 : 1; s.to.set(BIRD_SPOTS[k][0], GY, BIRD_SPOTS[k][1]); s.from.set(s.to.x + s.side * 9, 4.2, s.to.z - 5); s.ph = 'in'; s.t0 = T; s.dur = 3.2;
        } else { s.ph = 'in'; s.t0 = T; s.dur = 4.5; }
      }
    } else if (bird) {
      flies.current.visible = false; hub.current.visible = false;
      if (s.ph === 'in') {
        g.visible = true; const e = 1 - Math.pow(1 - u, 2.2);
        g.position.lerpVectors(s.from, s.to, e); g.position.y += Math.sin(u * Math.PI * 2) * 0.15 * (1 - u);
        const d = s.to.clone().sub(s.from); g.rotation.set(0, -Math.atan2(d.z, d.x), (1 - u) * -0.15 * s.side); g.scale.setScalar(SC);
        const f = Math.sin(T * 24) * (u < 0.85 ? 0.8 : 0.8 * (1 - (u - 0.85) / 0.15) + 0.15); wl.current.rotation.x = -f; wr.current.rotation.x = f;
        if (u >= 1) { s.ph = 'sit'; s.t0 = T; s.dur = 8 + Math.random() * 6; s.yaw = (Math.random() - 0.5) * 2.4; }
      } else if (s.ph === 'sit') {
        g.visible = true; g.position.copy(s.to); g.position.y += Math.max(0, Math.sin(T * 3.1 + s.spot)) * (Math.sin(T * 0.45 + s.spot) > 0.7 ? 1 : 0) * 0.03;
        g.rotation.set(0, -(Math.PI * 0.5) + s.yaw + Math.sin(T * 0.7) * 0.12, 0); g.scale.setScalar(SC);
        wl.current.rotation.x = 0.05; wr.current.rotation.x = -0.05; head.current.rotation.z = Math.sin(T * 5) * 0.18 * (Math.sin(T * 0.9) > 0.3 ? 1 : 0);
        if (u >= 1) { s.ph = 'out'; s.t0 = T; s.dur = 2.6; s.from.copy(s.to); s.to.set(s.to.x + (Math.random() < 0.5 ? -1 : 1) * 9, 4.6, s.to.z - 5); }
      } else {
        g.visible = true; const e = u * u; g.position.lerpVectors(s.from, s.to, e); g.position.y += Math.sin(Math.min(1, u * 3) * Math.PI * 0.5) * 0.35;
        const d = s.to.clone().sub(s.from); g.rotation.set(0, -Math.atan2(d.z, d.x), 0.1); g.scale.setScalar(SC); head.current.rotation.z = 0;
        const f = Math.sin(T * 24) * 0.8; wl.current.rotation.x = -f; wr.current.rotation.x = f;
        if (u >= 1) { s.ph = 'wait'; s.t0 = T; s.dur = 6 + Math.random() * 8; g.visible = false; }
      }
    } else {   // fireflies: drift down → gather into a small cluster of wishes → scatter and rise
      g.visible = false; flies.current.visible = true; hub.current.visible = true;
      const gather = s.ph === 'in' ? 1 - Math.pow(1 - u, 2.4) : s.ph === 'sit' ? 1 : 1 - Math.pow(u, 1.6);
      const spread = s.ph === 'out' ? Math.pow(u, 1.4) : 0, hy = 0.85, hubOn = s.ph === 'out' ? 1 - u : Math.min(1, gather * 1.5);
      FL.forEach((f, i) => {
        const wob = Math.sin(T * f.sp + f.ph), loose = { x: hx + Math.cos(f.a + T * 0.15) * f.r, y: f.h, z: hz + Math.sin(f.a + T * 0.15) * f.r }, tight = { x: hx + Math.cos(f.sa + T * f.sp * 0.6) * f.cr, y: hy + f.ch + wob * 0.06, z: hz + Math.sin(f.sa + T * f.sp * 0.6) * f.cr };
        let x = loose.x + (tight.x - loose.x) * gather, y = loose.y + (tight.y - loose.y) * gather, z = loose.z + (tight.z - loose.z) * gather;
        if (s.ph === 'out') { const k = spread; x = tight.x + Math.cos(f.a) * (3 + f.r) * k; z = tight.z + Math.sin(f.a) * (3 + f.r) * k; y = tight.y + (1.5 + f.h * 0.6) * k; }
        dummy.position.set(x, y, z); dummy.scale.setScalar(0.045 * (0.7 + 0.3 * Math.sin(T * 6 + f.ph)) * (s.ph === 'out' ? Math.max(0.15, 1 - u * 0.85) : 1)); dummy.updateMatrix(); flies.current.setMatrixAt(i, dummy.matrix);
      });
      flies.current.instanceMatrix.needsUpdate = true;
      hub.current.position.set(hx, hy, hz); hub.current.scale.setScalar(0.5 + 0.9 * hubOn + Math.sin(T * 3) * 0.06 * hubOn); (hub.current.material as THREE.MeshBasicMaterial).opacity = 0.55 * hubOn;
      if (s.ph === 'in' && u >= 1) { s.ph = 'sit'; s.t0 = T; s.dur = 9 + Math.random() * 4; }
      else if (s.ph === 'sit' && u >= 1) { s.ph = 'out'; s.t0 = T; s.dur = 3.4; }
      else if (s.ph === 'out' && u >= 1) { s.ph = 'wait'; s.t0 = T; s.dur = 6 + Math.random() * 8; flies.current.visible = false; hub.current.visible = false; }
    }
  });
  const tap = () => { const s = S.current; if (s.ph !== 'wait' && get().world === 'garden' && secretReady() && (s.kind === 'bird' || s.ph === 'sit')) startFountain(); };
  return (<>
    <group ref={root} visible={false}>
      <mesh scale={[0.18, 0.085, 0.1]} material={bodyM}><sphereGeometry args={[1, 10, 8]} /></mesh>
      <mesh position={[-0.02, -0.03, 0]} scale={[0.14, 0.05, 0.08]}><sphereGeometry args={[1, 8, 6]} /><meshStandardMaterial color="#f2ead8" flatShading roughness={0.8} /></mesh>
      <group ref={head}>
        <mesh position={[0.17, 0.05, 0]} scale={[0.07, 0.065, 0.065]} material={bodyM}><sphereGeometry args={[1, 10, 8]} /></mesh>
        <mesh position={[0.25, 0.045, 0]} rotation={[0, 0, -Math.PI / 2]} scale={[0.025, 0.06, 0.025]}><coneGeometry args={[1, 1, 6]} /><meshStandardMaterial color="#ffb13a" flatShading /></mesh>
        <mesh position={[0.2, 0.075, 0.045]} scale={[0.012, 0.012, 0.012]}><sphereGeometry args={[1, 6, 6]} /><meshBasicMaterial color="#111" /></mesh>
        <mesh position={[0.2, 0.075, -0.045]} scale={[0.012, 0.012, 0.012]}><sphereGeometry args={[1, 6, 6]} /><meshBasicMaterial color="#111" /></mesh>
      </group>
      <mesh position={[-0.2, 0.01, 0]} scale={[0.1, 0.012, 0.06]} material={wingM}><sphereGeometry args={[1, 8, 6]} /></mesh>
      <group ref={wl} position={[0, 0.04, 0.07]}><mesh position={[-0.02, 0, 0.16]} scale={[0.11, 0.012, 0.2]} material={wingM}><sphereGeometry args={[1, 10, 6]} /></mesh></group>
      <group ref={wr} position={[0, 0.04, -0.07]}><mesh position={[-0.02, 0, -0.16]} scale={[0.11, 0.012, 0.2]} material={wingM}><sphereGeometry args={[1, 10, 6]} /></mesh></group>
      {[0.04, -0.04].map(z => <mesh key={z} position={[0.02, -0.1, z]}><cylinderGeometry args={[0.006, 0.006, 0.05, 4]} /><meshStandardMaterial color="#e89a3a" /></mesh>)}
      <mesh onClick={e => { e.stopPropagation(); tap(); }}><sphereGeometry args={[0.9, 10, 8]} /><meshBasicMaterial transparent opacity={0} depthWrite={false} /></mesh>
    </group>
    <instancedMesh ref={flies} args={[undefined, undefined, 16]} frustumCulled={false} visible={false}><sphereGeometry args={[1, 6, 5]} /><meshBasicMaterial color="#fff2a0" blending={THREE.AdditiveBlending} transparent depthWrite={false} /></instancedMesh>
    <mesh ref={hub} visible={false} onClick={e => { e.stopPropagation(); tap(); }}><planeGeometry args={[1.4, 1.4]} /><meshBasicMaterial map={radialTex('rgba(255,236,150,1)')} transparent opacity={0} depthWrite={false} blending={THREE.AdditiveBlending} side={THREE.DoubleSide} /></mesh>
  </>);
}
function BedroomSet() { return (<>
    {/* walls + floor */}
    <Box p={[0, 2, -3.05]} s={[9, 4, 0.1]} c="#dcc59c" /><Box p={[-4.5, 2, 0]} s={[0.1, 4, 6.2]} c="#cdb48a" />
    {Array.from({ length: 14 }, (_, k) => <Box key={k} p={[0, -0.02, 3 - k * 0.46]} s={[9, 0.04, 0.45]} c={k % 2 ? '#8b5a3b' : '#7f5035'} />)}
    <Box p={[-4.4, 0.06, 0]} s={[0.1, 0.12, 6.2]} c={W} /><Box p={[0, 0.06, -2.95]} s={[9, 0.12, 0.1]} c={W} />
    {/* rug */}
    <mesh position={[0.2, 0.02, 0.3]} scale={[1, 1, 0.62]} receiveShadow><cylinderGeometry args={[3.1, 3.1, 0.04, 48]} />{mat('#e6dbc6')}</mesh>
    {/* bed */}
    <group position={[-1.0, 0, -1.55]}>
      <Box p={[0, 0.3, 0]} s={[3.6, 0.3, 2.1]} c={W} /><Box p={[0, 0.55, 0]} s={[3.4, 0.22, 1.95]} k={0.09} c="#f0ebe0" />
      <Box p={[-1.85, 0.95, 0]} s={[0.14, 1.3, 2.1]} c={W} /><Box p={[-1.85, 1.62, 0]} s={[0.18, 0.12, 2.2]} c={W2} />
      <Box p={[-1.35, 0.8, -0.5]} s={[0.55, 0.28, 0.85]} k={0.13} r={[0, 0, -0.2]} c="#f6f2ea" /><Box p={[-1.35, 0.8, 0.5]} s={[0.55, 0.28, 0.85]} k={0.13} r={[0, 0, -0.2]} c="#faf6ee" />
      <Box p={[0.55, 0.69, 0.0]} s={[2.4, 0.08, 2.0]} c="#fbf8f1" /><Box p={[1.4, 0.58, 0.97]} s={[0.9, 0.2, 0.1]} c="#ece6d8" /></group>
    {/* wall lamp */}
    <group position={[-2.6, 2.55, -2.95]}><Box p={[0, 0, 0]} s={[0.12, 0.3, 0.12]} c="#2a2220" /><Box p={[0.15, 0.1, 0.1]} s={[0.3, 0.06, 0.06]} c="#2a2220" />
      <mesh position={[0.3, -0.02, 0.14]}><cylinderGeometry args={[0.1, 0.2, 0.28, 24]} /><LampMat /></mesh></group>
    <TableLamp /><Blanket />
    <Clock />
    {/* window + curtains */}
    <Window />
    <SecretFeather /><SecretRose />
    <Box p={[2.9, 3.42, -2.95]} s={[1.7, 0.08, 0.1]} c={W} /><Box p={[2.9, 1.68, -2.93]} s={[1.6, 0.1, 0.16]} c={W} /><Box p={[2.9, 2.55, -2.95]} s={[0.05, 1.7, 0.04]} c={W} />
    <Box p={[2.0, 2.5, -2.85]} s={[0.4, 1.95, 0.14]} c="#d6c7a4" /><Box p={[3.8, 2.5, -2.85]} s={[0.4, 1.95, 0.14]} c="#d6c7a4" />
    {/* shelf, bookcase, desk, chair, dresser */}
    <Box p={[-3.6, 2.0, -2.8]} s={[1.1, 0.07, 0.35]} c={W2} /><Plant p={[-3.95, 2.04, -2.8]} sc={1.1} /><Box p={[-3.3, 2.3, -2.82]} s={[0.4, 0.34, 0.04]} c={W} /><Box p={[-3.3, 2.3, -2.79]} s={[0.3, 0.24, 0.02]} c="#7da07a" />
    <group position={[-3.9, 0, -1.9]}><Box p={[0, 0.9, 0]} s={[0.7, 1.8, 0.4]} c={W} /><Box p={[0, 0.88, 0.12]} s={[0.58, 0.04, 0.2]} c={W2} /><Box p={[0, 1.3, 0.12]} s={[0.58, 0.04, 0.2]} c={W2} />
      {['#3f6a4d', '#8a4a3a', '#a07a4a', '#4a5a7a'].map((c, k) => <Box key={k} p={[-0.2 + k * 0.12, 1.05, 0.15]} s={[0.09, 0.34, 0.2]} c={c} />)}<Plant p={[0, 0.4, 0.1]} sc={0.8} /></group>
    <group position={[3.0, 0, -2.4]}><Box p={[0, 1.0, 0]} s={[2.4, 0.08, 0.9]} c={W2} />{[-1.1, 1.1].map(x => <Box key={x} p={[x, 0.5, 0]} s={[0.08, 1.0, 0.8]} c={W} />)}<Box p={[0, 0.85, 0]} s={[2.2, 0.2, 0.7]} c={W} />
      <Box p={[-0.4, 1.03, 0.0]} s={[0.6, 0.03, 0.4]} c="#505458" /><Box p={[-0.4, 1.26, -0.2]} s={[0.6, 0.4, 0.03]} r={[-0.15, 0, 0]} c="#2a2c30" /><Box p={[0.5, 1.15, 0.0]} s={[0.3, 0.22, 0.03]} c={W} /><Plant p={[0.9, 1.05, -0.05]} sc={1.2} /></group>
    <group position={[2.9, 0, -1.4]}><Box p={[0, 0.5, 0]} s={[0.55, 0.06, 0.55]} c={W} /><Box p={[0, 0.95, -0.25]} s={[0.55, 0.8, 0.06]} c={W} />{[-0.24, 0.24].map(x => <Box key={x} p={[x, 0.25, 0.22]} s={[0.06, 0.5, 0.06]} c={W} />)}</group>
    <group position={[3.7, 0, 0.1]}><Box p={[0, 0.5, 0]} s={[1.3, 1.0, 1.1]} c={W} /><Box p={[0, 1.02, 0]} s={[1.4, 0.07, 1.2]} c={W2} /><Box p={[0, 0.7, 0.56]} s={[1.1, 0.35, 0.03]} c="#4a2f20" /><Box p={[0, 0.3, 0.56]} s={[1.1, 0.35, 0.03]} c="#4a2f20" /></group>
    </>); }
function GardenSet() {
  const cols = ['#e86a8a', '#f5c542', '#ffffff', '#b47cf0', '#ff9ec0', '#f0a030', '#c070e0'];
  return (<>
    <Box p={[0, -0.05, 0]} s={[36, 0.1, 20]} c="#5c9a4a" k={0.04} />
    <Box p={[0, 0.35, -5.5]} s={[20, 0.9, 1.2]} c="#3f7a3a" />
    {/* trees */}
    {[[-4.2, -3.2, 1.15, 2.6], [4.5, -3.6, 1.05, 2.3], [-6.5, -1.5, 0.9, 2.0], [6.2, -2.0, 1.0, 2.4]].map(([tx, tz, sc, h], k) => (
      <group key={k} position={[tx, 0, tz]} scale={sc}>
        <mesh position={[0, h * 0.45, 0]} castShadow><cylinderGeometry args={[0.16, 0.22, h * 0.9, 8]} />{mat('#6b4a32')}</mesh>
        <Ell p={[0, h * 1.05, 0]} s={[1.3, 1.1, 1.3]} c="#3e8a3e" r={0.85} />
        <Ell p={[0.45, h * 0.9, 0.2]} s={[0.9, 0.75, 0.9]} c="#4a9a45" r={0.85} />
        <Ell p={[-0.4, h * 0.95, -0.15]} s={[0.85, 0.7, 0.85]} c="#358a38" r={0.85} />
      </group>
    ))}
    {/* bushes */}
    {[[-2.8, -1.6], [3.2, -1.8], [-3.5, 0.8], [2.6, 1.0]].map(([bx, bz], k) => (
      <group key={k} position={[bx, 0, bz]}>
        <Ell p={[0, 0.35, 0]} s={[0.55, 0.4, 0.5]} c="#4a9a45" r={0.85} />
        <Ell p={[0.2, 0.28, 0.1]} s={[0.35, 0.28, 0.35]} c="#3e8a3e" r={0.85} />
      </group>
    ))}
    {/* stone path */}
    {Array.from({ length: 7 }, (_, k) => (
      <Box key={k} p={[-1.4 + k * 0.55, 0.02, 1.1 - k * 0.08]} s={[0.45, 0.05, 0.35]} c={k % 2 ? '#c8c0b0' : '#b8b0a0'} k={0.02} />
    ))}
    {/* flowers */}
    {Array.from({ length: 40 }, (_, k) => {
      const x = ((k * 47) % 100) / 100 * 10 - 5, z = -2.6 + ((k * 31) % 100) / 100 * 2.4;
      return <group key={k} position={[x, 0, z]}>
        <mesh position={[0, 0.08, 0]}><cylinderGeometry args={[0.01, 0.01, 0.14, 4]} />{mat('#3a7a3a')}</mesh>
        <Ell p={[0, 0.16, 0]} s={[0.05, 0.03, 0.05]} c={cols[k % cols.length]} />
      </group>;
    })}
    {/* pots */}
    <group position={[2.4, 0, 0.6]}>
      <mesh position={[0, 0.2, 0]} castShadow><cylinderGeometry args={[0.28, 0.22, 0.4, 10]} />{mat('#c47a4a')}</mesh>
      <Ell p={[0, 0.5, 0]} s={[0.35, 0.25, 0.35]} c="#4a9a45" />
      <Ell p={[0.05, 0.62, 0.05]} s={[0.05, 0.03, 0.05]} c="#ff8fb0" />
    </group>
    {/* fence */}
    {[-3, -1.5, 0, 1.5, 3].map((x, k) => <Box key={k} p={[x, 0.55, -4.8]} s={[0.08, 1.1, 0.08]} c="#8a6a48" />)}
    <Box p={[0, 0.9, -4.8]} s={[7, 0.06, 0.06]} c="#8a6a48" />
    <Box p={[0, 0.45, -4.8]} s={[7, 0.06, 0.06]} c="#8a6a48" />
    {/* wooden bench at couple seat */}
    <group position={[-0.15, 0, -0.95]}>
      <Box p={[0, 0.42, 0]} s={[2.2, 0.1, 0.7]} c="#8b6a42" />
      <Box p={[0, 0.85, -0.28]} s={[2.2, 0.7, 0.1]} c="#7a5a38" />
      {[-0.95, 0.95].map(sx => <group key={sx}>
        <Box p={[sx, 0.22, 0.25]} s={[0.1, 0.44, 0.1]} c="#6a4a2e" />
        <Box p={[sx, 0.22, -0.25]} s={[0.1, 0.44, 0.1]} c="#6a4a2e" />
        <Box p={[sx, 0.7, -0.05]} s={[0.1, 0.5, 0.12]} c="#7a5a38" />
      </group>)}
      <Box p={[-1.05, 0.62, 0]} s={[0.1, 0.08, 0.65]} c="#8b6a42" />
      <Box p={[1.05, 0.62, 0]} s={[0.1, 0.08, 0.65]} c="#8b6a42" />
    </group>
  </>);
}
/* Rising steam from the pot – only visible while cooking (game.steam) */
function PotSteam() {
  const on = useGame(g => g.steam);
  const g = useRef<THREE.Group>(null!);
  const mats = useRef<THREE.MeshBasicMaterial[]>([]);
  const puffs = useMemo(() => Array.from({ length: 7 }, (_, i) => ({
    x: (i % 3 - 1) * 0.07 + (i > 3 ? 0.02 : 0),
    z: ((i * 0.37) % 1 - 0.5) * 0.1,
    phase: i * 0.85,
    scale: 0.06 + (i % 3) * 0.02,
    speed: 0.35 + (i % 4) * 0.08,
  })), []);
  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    const grp = g.current; if (!grp) return;
    // fade group in/out
    const target = on ? 1 : 0;
    grp.visible = grp.userData.a > 0.02 || on;
    grp.userData.a = THREE.MathUtils.damp(grp.userData.a ?? 0, target, 2.2, 1 / 60);
    const a = grp.userData.a as number;
    puffs.forEach((p, i) => {
      const m = grp.children[i] as THREE.Mesh;
      if (!m) return;
      const cycle = ((t * p.speed + p.phase) % 2.4) / 2.4; // 0→1 loop
      const y = 0.48 + cycle * 0.95;
      const swell = 0.55 + cycle * 1.1;
      m.position.set(p.x + Math.sin(t * 0.7 + p.phase) * 0.03, y, p.z);
      m.scale.setScalar(p.scale * swell);
      const mat = mats.current[i];
      if (mat) mat.opacity = a * (1 - cycle) * 0.45;
    });
  });
  return (
    <group ref={g} userData={{ a: 0 }} visible={false}>
      {puffs.map((p, i) => (
        <mesh key={i} position={[p.x, 0.5, p.z]}>
          <sphereGeometry args={[1, 10, 8]} />
          <meshBasicMaterial
            ref={el => { if (el) mats.current[i] = el; }}
            color="#f8f4ee"
            transparent
            opacity={0}
            depthWrite={false}
          />
        </mesh>
      ))}
    </group>
  );
}
function KitchenSet() { return (<>
  {/* floor + walls */}
  <Box p={[0, -0.02, 0]} s={[14, 0.04, 12]} c="#d9cfbf" />
  <Box p={[0, 2, -3.2]} s={[14, 4.2, 0.12]} c="#f0e6d4" />
  <Box p={[-5.2, 2, 0]} s={[0.12, 4.2, 8]} c="#e8dcc8" />
  <Box p={[5.2, 2, 0]} s={[0.12, 4.2, 8]} c="#e8dcc8" />
  {/* back lower cabinets + counter */}
  <Box p={[1.4, 0.42, -2.75]} s={[7.2, 0.84, 0.85]} c="#c4a882" />
  <Box p={[1.4, 0.88, -2.7]} s={[7.4, 0.08, 0.95]} c="#8b6a48" />
  {/* upper cabinets */}
  <Box p={[-0.6, 2.85, -2.95]} s={[3.6, 0.9, 0.55]} c="#c4a882" />
  <Box p={[3.4, 2.85, -2.95]} s={[3.2, 0.9, 0.55]} c="#c4a882" />
  {/* fridge */}
  <Box p={[-3.6, 1.15, -2.55]} s={[1.15, 2.3, 0.95]} c="#cfd6da" />
  <Box p={[-3.6, 1.7, -2.05]} s={[0.95, 0.06, 0.04]} c="#9aa3a8" />
  <Box p={[-3.6, 0.7, -2.05]} s={[0.95, 0.06, 0.04]} c="#9aa3a8" />
  {/* stove + pot */}
  <Box p={[1.8, 0.95, -2.55]} s={[1.6, 0.08, 0.7]} c="#3a3a3e" />
  <Box p={[1.5, 0.98, -2.45]} s={[0.35, 0.04, 0.35]} c="#2a2a2e" />
  <Box p={[2.1, 0.98, -2.45]} s={[0.35, 0.04, 0.35]} c="#2a2a2e" />
  <group position={[1.8, 1.0, -2.5]}>
    <mesh position={[0, 0.22, 0]} castShadow><cylinderGeometry args={[0.32, 0.28, 0.38, 16]} />{mat('#e8e0d4')}</mesh>
    <mesh position={[0, 0.42, 0]} castShadow><cylinderGeometry args={[0.34, 0.34, 0.06, 16]} />{mat('#d4ccc0')}</mesh>
    <mesh position={[0.28, 0.42, 0]} rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[0.03, 0.03, 0.18, 8]} />{mat('#c8c0b4')}</mesh>
    <mesh position={[-0.28, 0.42, 0]} rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[0.03, 0.03, 0.18, 8]} />{mat('#c8c0b4')}</mesh>
    <PotSteam />
  </group>
  {/* range hood */}
  <Box p={[1.8, 2.55, -2.7]} s={[1.8, 0.12, 0.7]} c="#6a5a4a" />
  <Box p={[1.8, 2.2, -2.85]} s={[0.15, 0.6, 0.15]} c="#5a4a3a" />
  {/* island / prep counter */}
  <Box p={[0.6, 0.42, -0.4]} s={[3.4, 0.84, 1.1]} c="#c4a882" />
  <Box p={[0.6, 0.88, -0.4]} s={[3.55, 0.08, 1.2]} c="#8b6a48" />
  {/* cutting board + tomatoes */}
  <Box p={[1.1, 0.95, -0.25]} s={[0.7, 0.04, 0.45]} c="#b8956a" />
  <Ell p={[0.95, 1.0, -0.2]} s={[0.12, 0.1, 0.12]} c="#e85a4a" />
  <Ell p={[1.15, 1.0, -0.15]} s={[0.1, 0.08, 0.1]} c="#d44a3a" />
  <Ell p={[1.25, 1.0, -0.3]} s={[0.11, 0.09, 0.11]} c="#e85a4a" />
  {/* veggies on island */}
  <Ell p={[-0.4, 0.98, -0.15]} s={[0.14, 0.12, 0.14]} c="#e8a030" />
  <Ell p={[-0.15, 0.98, -0.25]} s={[0.13, 0.11, 0.13]} c="#4a9a45" />
  <Ell p={[-0.55, 0.96, -0.4]} s={[0.08, 0.18, 0.08]} c="#e07040" />
  <Ell p={[-0.25, 0.98, -0.45]} s={[0.16, 0.12, 0.12]} c="#5a9a4a" />
  {/* bowl of tomatoes on side */}
  <mesh position={[3.4, 0.98, -2.4]} castShadow><cylinderGeometry args={[0.22, 0.18, 0.14, 12]} />{mat('#e8dcc4')}</mesh>
  <Ell p={[3.35, 1.08, -2.35]} s={[0.1, 0.09, 0.1]} c="#e85a4a" />
  <Ell p={[3.5, 1.08, -2.42]} s={[0.09, 0.08, 0.09]} c="#d44a3a" />
  <Ell p={[3.42, 1.1, -2.5]} s={[0.08, 0.07, 0.08]} c="#e85a4a" />
  {/* bottle */}
  <mesh position={[3.9, 1.15, -2.45]} castShadow><cylinderGeometry args={[0.06, 0.07, 0.4, 10]} />{mat('#2a5a3a')}</mesh>
  {/* plants */}
  <Plant p={[-4.4, 0.02, -1.8]} sc={1.15} />
  <Plant p={[4.0, 0.92, -2.55]} sc={0.9} />
  <Plant p={[-4.0, 0.02, 1.2]} sc={0.85} />
  {/* window with sky */}
  <mesh position={[-5.1, 2.4, -1.0]} rotation={[0, Math.PI / 2, 0]}><boxGeometry args={[1.4, 1.5, 0.06]} /><meshBasicMaterial color="#9ccbf2" /></mesh>
  <Box p={[-5.05, 2.4, -1.0]} s={[0.08, 1.6, 1.5]} c="#8b6a48" />
  {/* pendant lights */}
  {[0.2, 1.8].map(px => (
    <group key={px} position={[px, 3.35, -1.0]}>
      <Box p={[0, 0.35, 0]} s={[0.02, 0.7, 0.02]} c="#333" />
      <mesh position={[0, 0, 0]}><coneGeometry args={[0.22, 0.28, 16]} /><meshStandardMaterial color="#d98a4a" emissive="#ffb870" emissiveIntensity={0.55} /></mesh>
    </group>
  ))}
  {/* side shelf with jars */}
  <Box p={[-4.6, 2.6, -2.7]} s={[0.9, 0.08, 0.4]} c="#8b6a48" />
  <mesh position={[-4.75, 2.78, -2.65]}><cylinderGeometry args={[0.08, 0.08, 0.22, 10]} />{mat('#4a7a9a')}</mesh>
  <mesh position={[-4.5, 2.78, -2.7]}><cylinderGeometry args={[0.07, 0.07, 0.2, 10]} />{mat('#c45a4a')}</mesh>
  <Bench c="#b08a62" />
</>); }
/* ---------- SHOWER: glass stall, steam, tiled bathroom ---------- */
function ShowerSteam() {
  const on = useGame(g => g.showerOn);
  const g = useRef<THREE.Group>(null!);
  const mats = useRef<THREE.MeshBasicMaterial[]>([]);
  const puffs = useMemo(() => Array.from({ length: 22 }, (_, i) => ({
    x: (i % 6 - 2.5) * 0.18,
    z: ((i * 0.37) % 1 - 0.5) * 0.7,
    phase: i * 0.41,
    scale: 0.22 + (i % 5) * 0.05,
    speed: 0.14 + (i % 4) * 0.03,
  })), []);
  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    const grp = g.current; if (!grp) return;
    const target = on ? 1 : 0;
    grp.visible = (grp.userData.a ?? 0) > 0.02 || on;
    grp.userData.a = THREE.MathUtils.damp(grp.userData.a ?? 0, target, 1.4, 1 / 60);
    const a = grp.userData.a as number;
    puffs.forEach((p, i) => {
      const m = grp.children[i] as THREE.Mesh;
      if (!m) return;
      const cycle = ((t * p.speed + p.phase) % 4.0) / 4.0;
      m.position.set(p.x + Math.sin(t * 0.4 + p.phase) * 0.12, 0.2 + cycle * 2.8, p.z + Math.cos(t * 0.3 + p.phase) * 0.06);
      m.scale.setScalar(p.scale * (0.6 + cycle * 1.6));
      const mat = mats.current[i];
      if (mat) mat.opacity = a * (1 - cycle) * (0.22 + 0.18 * Math.sin(t + p.phase));
    });
  });
  return (
    <group ref={g} userData={{ a: 0 }} position={[0, 0, 0]} visible={false}>
      {puffs.map((p, i) => (
        <mesh key={i} position={[p.x, 0.3, p.z]}>
          <sphereGeometry args={[1, 12, 10]} />
          <meshBasicMaterial ref={el => { if (el) mats.current[i] = el; }} color="#eef2f6" transparent opacity={0} depthWrite={false} />
        </mesh>
      ))}
    </group>
  );
}
function ShowerWater() {
  const on = useGame(g => g.showerOn);
  const g = useRef<THREE.Group>(null!);
  useFrame(({ clock }) => {
    const grp = g.current; if (!grp) return;
    grp.visible = on;
    if (!on) return;
    const t = clock.elapsedTime;
    grp.children.forEach((ch, i) => {
      const m = ch as THREE.Mesh;
      const y = 2.2 - ((t * 2.8 + i * 0.17) % 2.0);
      m.position.y = y;
      const mat = m.material as THREE.MeshBasicMaterial;
      if (mat) mat.opacity = 0.25 + 0.2 * Math.sin(t * 8 + i);
    });
  });
  return (
    <group ref={g} position={[0.15, 0, -0.15]} visible={false}>
      {Array.from({ length: 28 }, (_, i) => (
        <mesh key={i} position={[(i % 5 - 2) * 0.07, 1.5, (Math.floor(i / 5) - 2) * 0.06]}>
          <cylinderGeometry args={[0.006, 0.004, 0.35 + (i % 3) * 0.08, 4]} />
          <meshBasicMaterial color="#c8e4f5" transparent opacity={0.3} depthWrite={false} />
        </mesh>
      ))}
    </group>
  );
}
function ShowerClothes() {
  const naked = useGame(g => g.naked);
  if (!naked) return null;
  // piles of clothes on the floor outside / inside stall
  return (
    <group>
      {/* his trunks */}
      <mesh position={[-0.55, 0.04, 0.85]} rotation={[-0.2, 0.4, 0.3]} castShadow>
        <boxGeometry args={[0.28, 0.04, 0.2]} /><meshStandardMaterial color="#1a1a1e" roughness={0.9} />
      </mesh>
      {/* her bikini top */}
      <mesh position={[0.35, 0.035, 0.9]} rotation={[0.1, -0.5, 0.2]} castShadow>
        <boxGeometry args={[0.16, 0.03, 0.12]} /><meshStandardMaterial color="#ff6b9a" roughness={0.85} />
      </mesh>
      {/* her bikini bottom */}
      <mesh position={[0.5, 0.03, 0.75]} rotation={[-0.15, 0.8, 0]} castShadow>
        <boxGeometry args={[0.14, 0.025, 0.1]} /><meshStandardMaterial color="#ff6b9a" roughness={0.85} />
      </mesh>
      {/* casual bits if any */}
      <mesh position={[-0.2, 0.03, 1.0]} rotation={[0, 0.3, 0.1]}>
        <boxGeometry args={[0.35, 0.02, 0.22]} /><meshStandardMaterial color="#4a6b40" roughness={0.95} />
      </mesh>
    </group>
  );
}

/** Shaped discarded clothes on the pool rim edge (not flat rectangles) */
function PoolClothes() {
  const naked = useGame(g => g.naked);
  const world = useGame(g => g.world);
  if (!naked || world !== 'pool') return null;
  // right rim top ≈ y=0.18, x≈4.15
  return (
    <group>
      {/* his dark trunks – folded capsule shape */}
      <group position={[4.2, 0.2, -1.55]} rotation={[-0.15, 0.6, 0.25]}>
        <mesh castShadow>
          <capsuleGeometry args={[0.07, 0.18, 4, 8]} />
          <meshStandardMaterial color="#1a1a22" roughness={0.85} />
        </mesh>
        <mesh position={[0.04, 0.02, 0.02]} rotation={[0.3, 0.2, 0.4]} castShadow>
          <capsuleGeometry args={[0.055, 0.12, 4, 8]} />
          <meshStandardMaterial color="#22222a" roughness={0.85} />
        </mesh>
      </group>
      {/* her pink bikini top – two cups + strap */}
      <group position={[4.25, 0.21, -0.7]} rotation={[0.1, -0.4, 0.15]}>
        <mesh position={[-0.055, 0, 0]} castShadow>
          <sphereGeometry args={[0.055, 10, 8]} />
          <meshStandardMaterial color="#ff6b9a" roughness={0.8} />
        </mesh>
        <mesh position={[0.055, 0, 0]} castShadow>
          <sphereGeometry args={[0.055, 10, 8]} />
          <meshStandardMaterial color="#ff6b9a" roughness={0.8} />
        </mesh>
        <mesh position={[0, 0.01, -0.01]} rotation={[0, 0, Math.PI / 2]} castShadow>
          <cylinderGeometry args={[0.012, 0.012, 0.14, 6]} />
          <meshStandardMaterial color="#ee5a88" roughness={0.75} />
        </mesh>
      </group>
      {/* her bikini bottom – soft folded shape */}
      <group position={[4.15, 0.195, -0.55]} rotation={[-0.2, 0.9, 0.1]}>
        <mesh castShadow>
          <capsuleGeometry args={[0.06, 0.1, 4, 8]} />
          <meshStandardMaterial color="#ff6b9a" roughness={0.8} />
        </mesh>
        <mesh position={[0.02, 0.01, 0.03]} rotation={[0.4, 0.3, -0.2]} castShadow>
          <capsuleGeometry args={[0.045, 0.08, 4, 8]} />
          <meshStandardMaterial color="#ee5a88" roughness={0.8} />
        </mesh>
      </group>
      {/* his casual green shirt – crumpled */}
      <group position={[4.3, 0.19, -1.7]} rotation={[0.05, 0.35, 0.2]}>
        <mesh castShadow>
          <capsuleGeometry args={[0.09, 0.22, 4, 8]} />
          <meshStandardMaterial color="#4a6b40" roughness={0.92} />
        </mesh>
        <mesh position={[0.05, 0.03, 0.04]} rotation={[-0.3, 0.5, 0.4]} castShadow>
          <capsuleGeometry args={[0.06, 0.14, 4, 8]} />
          <meshStandardMaterial color="#3d5c35" roughness={0.92} />
        </mesh>
      </group>
      {/* her pink top – soft pile */}
      <group position={[4.35, 0.185, -0.9]} rotation={[0.1, -0.25, -0.15]}>
        <mesh castShadow>
          <capsuleGeometry args={[0.08, 0.16, 4, 8]} />
          <meshStandardMaterial color="#d98a96" roughness={0.9} />
        </mesh>
        <mesh position={[-0.04, 0.02, 0.03]} rotation={[0.35, 0.2, 0.5]} castShadow>
          <sphereGeometry args={[0.07, 8, 6]} />
          <meshStandardMaterial color="#c87a88" roughness={0.9} />
        </mesh>
      </group>
    </group>
  );
}
/** Dense foam / soap bubbles covering naked bodies from shoulders to knees in the shower. */
function BodySteamCover() {
  const naked = useGame(g => g.naked);
  const world = useGame(g => g.world);
  const g = useRef<THREE.Group>(null!);
  const mats = useRef<THREE.MeshBasicMaterial[]>([]);
  // per character: layers from y≈1.25 (shoulders) down to y≈0.35 (knees)
  const puffs = useMemo(() => {
    const out: { who: 0 | 1; ox: number; oy: number; oz: number; phase: number; scale: number }[] = [];
    for (let who = 0 as 0 | 1; who < 2; who = (who + 1) as 0 | 1) {
      for (let row = 0; row < 7; row++) {
        for (let col = 0; col < 5; col++) {
          const i = row * 5 + col + who * 35;
          out.push({
            who,
            ox: (col - 2) * 0.11,
            oy: 0.35 + row * 0.14,
            oz: ((col + row) % 3 - 1) * 0.08,
            phase: i * 0.41,
            scale: 0.22 + (i % 5) * 0.04,
          });
        }
      }
    }
    return out;
  }, []);
  useFrame(({ clock }) => {
    const grp = g.current; if (!grp) return;
    const on = naked && world === 'shower';
    grp.visible = on;
    if (!on) return;
    const t = clock.elapsedTime;
    puffs.forEach((p, i) => {
      const m = grp.children[i] as THREE.Mesh;
      if (!m) return;
      const bx = BODY[p.who].x;
      const bz = BODY[p.who].z;
      m.position.set(
        bx + p.ox + Math.sin(t * 0.55 + p.phase) * 0.04,
        p.oy + Math.sin(t * 0.65 + p.phase) * 0.05,
        bz + p.oz + Math.cos(t * 0.4 + p.phase) * 0.03,
      );
      m.scale.setScalar(p.scale * (1 + 0.12 * Math.sin(t * 1.1 + p.phase)));
      const mat = mats.current[i];
      if (mat) mat.opacity = 0.55 + 0.3 * (0.5 + 0.5 * Math.sin(t * 1.3 + p.phase));
    });
  });
  return (
    <group ref={g} visible={false}>
      {puffs.map((_, i) => (
        <mesh key={i}>
          <sphereGeometry args={[1, 10, 8]} />
          <meshBasicMaterial
            ref={el => { if (el) mats.current[i] = el; }}
            color="#f2f6fa"
            transparent
            opacity={0}
            depthWrite={false}
          />
        </mesh>
      ))}
    </group>
  );
}
function ShowerSet() {
  const tile = '#b8c0c6', tile2 = '#a8b2ba', frame = '#3a3e44', glass = '#c5d2dc';
  return (<>
    <Box p={[0, -0.02, 0]} s={[12, 0.04, 10]} c="#d0d6dc" />
    <Box p={[0, 2, -2.9]} s={[12, 4.2, 0.12]} c={tile} />
    <Box p={[-4.5, 2, 0]} s={[0.12, 4.2, 7]} c={tile2} />
    <Box p={[4.5, 2, 0]} s={[0.12, 4.2, 7]} c={tile2} />
    {Array.from({ length: 10 }, (_, k) => (
      <Box key={k} p={[-4.0 + k * 0.9, 2.2, -2.84]} s={[0.7, 0.7, 0.02]} c={k % 2 ? '#c4ccd2' : '#aeb6bc'} />
    ))}
    {/* glass stall — centered so couple stand fully inside */}
    <group position={[0.05, 0, -0.55]}>
      <Box p={[0, 0.06, 0]} s={[2.4, 0.14, 2.0]} c="#9aa3aa" />
      {/* side / back glass */}
      <Box p={[-1.15, 1.55, 0]} s={[0.05, 2.9, 1.95]} c={glass} />
      <Box p={[1.15, 1.55, 0]} s={[0.05, 2.9, 1.95]} c={glass} />
      <Box p={[0, 1.55, -0.95]} s={[2.25, 2.9, 0.05]} c={glass} />
      {/* open front – thin frame only */}
      <Box p={[-1.15, 1.55, 0]} s={[0.04, 3.0, 0.07]} c={frame} />
      <Box p={[1.15, 1.55, 0]} s={[0.04, 3.0, 0.07]} c={frame} />
      <Box p={[0, 3.05, 0]} s={[2.35, 0.06, 2.0]} c={frame} />
      <Box p={[-1.1, 1.4, 0.7]} s={[0.07, 0.3, 0.04]} c="#2a2e32" />
      {/* shower head */}
      <Box p={[0.2, 2.85, -0.55]} s={[0.07, 0.07, 0.45]} c="#6a7078" />
      <mesh position={[0.2, 2.7, -0.3]} rotation={[0.5, 0, 0]}>
        <cylinderGeometry args={[0.2, 0.2, 0.07, 18]} />{mat('#5a6068')}
      </mesh>
      <mesh position={[0.95, 1.55, -0.8]}><cylinderGeometry args={[0.1, 0.1, 0.06, 16]} />{mat('#4a5058')}</mesh>
      <Box p={[0.9, 1.95, -0.85]} s={[0.32, 0.45, 0.1]} c="#8a929a" />
      <mesh position={[0.85, 1.9, -0.8]}><cylinderGeometry args={[0.04, 0.045, 0.2, 8]} />{mat('#2a2a2e')}</mesh>
      <mesh position={[0.98, 1.9, -0.8]}><cylinderGeometry args={[0.04, 0.045, 0.18, 8]} />{mat('#e8a0b8')}</mesh>
      <ShowerWater />
      <ShowerSteam />
    </group>
    {/* vanity */}
    <Box p={[-2.9, 0.55, -1.9]} s={[1.6, 0.12, 0.7]} c="#e8ecf0" />
    <Box p={[-2.9, 0.25, -1.9]} s={[1.5, 0.5, 0.65]} c="#4a5058" />
    <Box p={[-2.9, 0.62, -1.75]} s={[0.7, 0.08, 0.4]} c="#f0f4f8" />
    <mesh position={[-2.6, 0.85, -1.65]}><cylinderGeometry args={[0.03, 0.04, 0.25, 8]} />{mat('#8a9098')}</mesh>
    <Box p={[-2.9, 2.1, -2.25]} s={[0.9, 1.1, 0.04]} c="#2a2e32" />
    <Box p={[-2.9, 2.1, -2.22]} s={[0.75, 0.95, 0.02]} c="#a8c0d0" />
    <Box p={[3.3, 1.6, -1.6]} s={[0.06, 0.06, 0.7]} c="#4a5058" />
    <Box p={[3.3, 1.35, -1.6]} s={[0.12, 0.7, 0.35]} c="#6a7078" />
    <Plant p={[3.1, 0.02, 1.2]} sc={0.7} />
    <ShowerClothes />
    <BodySteamCover />
  </>);
}
const CFG: Record<string, { bg: string; hemi: [string, string, number]; sun: [string, number]; lamp: number; Set: () => JSX.Element }> = {
  bedroom: { bg: '#1a1410', hemi: ['#ffe9c8', '#5a4230', 1], sun: ['#ffe0a8', 1.9], lamp: 5, Set: BedroomSet },
  kitchen: { bg: '#2b211a', hemi: ['#fff1d8', '#6a5a48', 1], sun: ['#ffe8c0', 1.2], lamp: 3, Set: KitchenSet },
  garden: { bg: '#bfe3f5', hemi: ['#fff6e0', '#6a8f4a', 1.15], sun: ['#fff0c8', 2.2], lamp: 0, Set: GardenSet },
  beach: { bg: '#6fc4f6', hemi: ['#f2f8ff', '#d9c28a', 1.25], sun: ['#fff4d8', 2.3], lamp: 0, Set: BeachSet },
  hogwarts: { bg: '#3a2a5e', hemi: ['#c8b0e8', '#2a2438', 1.0], sun: ['#b8a8ff', 0], lamp: 0, Set: HogwartsSet },   // secret world (opened from the bedroom, never listed)
  fountain: { bg: '#0a1230', hemi: ['#9fb0e8', '#232844', 0.9], sun: ['#a8b8ff', 0], lamp: 0, Set: FountainSet },   // secret world (never listed)
  proposal: { bg: '#050a1c', hemi: ['#8fa0d8', '#232844', 0.9], sun: ['#a8b8ff', 0], lamp: 0, Set: ProposalSet },   // secret world (never listed in the world picker)
  pool: { bg: '#c8b8a0', hemi: ['#fff0e0', '#8a7a68', 1.05], sun: ['#ffe8c8', 0.6], lamp: 2.2, Set: PoolSet },
  shower: { bg: '#2a3038', hemi: ['#e8f0f6', '#6a7888', 1.1], sun: ['#d8e4f0', 1.3], lamp: 2, Set: ShowerSet },
};
let propFov = 46;
const RAIN_BG = new THREE.Color('#6f7d8a');
const _tint = new THREE.Color(), _warm = new THREE.Color('#ffbf70');
const NIGHT_BG = new THREE.Color('#0d1226'), DISCO_BG = new THREE.Color('#120a24');
const _v = new THREE.Vector3();
const proj = (cam: THREE.Camera, size: { width: number; height: number }, x: number, y: number, z: number) => { _v.set(x, y, z).project(cam); return { x: (_v.x + 1) / 2 * size.width, y: (1 - _v.y) / 2 * size.height }; };
function Scene({ ctl }: { ctl: Ctl }) {
  const [, tick] = useState(0);
  useEffect(() => subscribe(() => tick(n => n + 1)), []);
  const g0 = get();
  const tod = g0.tod, world = g0.world, cfg = CFG[world] ?? CFG.bedroom;
  const lampOn = g0.lamp, pose = g0.pose;
  const amb = useRef<THREE.AmbientLight>(null!), moon = useRef<THREE.DirectionalLight>(null!), tbl = useRef<THREE.PointLight>(null!);
  const rg = useRef({ bw: 0, sw: 0, hw: 0 }), fog = useRef(new THREE.Fog('#6fc4f6', 28, 80)), pfog = useRef(new THREE.Fog('#0a1230', 45, 150)), ffog = useRef(new THREE.Fog('#0a1230', 40, 150)), hfog = useRef(new THREE.Fog('#3a2a5e', 60, 260)), hemi = useRef<THREE.HemisphereLight>(null!), lamp = useRef<THREE.PointLight>(null!), sun = useRef<THREE.DirectionalLight>(null!), st = useRef({ x: 1.9, lx: 0.6 }), bg = useRef(new THREE.Color());

  // hard-snap lighting colors when world changes (args only apply on first mount)
  useEffect(() => {
    if (hemi.current) {
      hemi.current.color.set(cfg.hemi[0]);
      hemi.current.groundColor.set(cfg.hemi[1]);
      hemi.current.intensity = cfg.hemi[2];
    }
    if (sun.current) {
      sun.current.color.set(cfg.sun[0]);
      sun.current.intensity = cfg.sun[1];
    }
    if (lamp.current) lamp.current.intensity = cfg.lamp;
    // reset damp state so outdoor zoom engages immediately
    rg.current.bw = world === 'beach' ? 1 : 0;
    rg.current.sw = world === 'pool' ? 1 : 0;
  }, [world, cfg]);

  useFrame(({ camera, clock, size, scene }, dt) => {
    // lights may be null for a frame after Canvas remount — never crash (black screen)
    if (!hemi.current || !lamp.current || !sun.current || !moon.current || !tbl.current) return;
    const T = clock.elapsedTime, L = THREE.MathUtils.lerp, D = THREE.MathUtils.damp;
    // always read live state (R3F can keep stale closures)
    const g = get();
    const worldNow = g.world;
    const todNow = g.tod;
    const poseNow = g.pose;
    const lampOnNow = g.lamp;
    const cfgNow = CFG[worldNow] ?? CFG.bedroom;
    const inBed = worldNow === 'bedroom';
    tk.v = D(tk.v, todNow === 'night' ? 1 : todNow === 'evening' ? 0.55 : 0, 1.4, dt);
    tk.l = D(tk.l, inBed && !lampOnNow ? 0 : 1, 3.2, dt);
    tk.b = D(tk.b, poseNow === 'bed' ? 1 : 0, 1.7, dt);
    const dim = 1 - (1 - tk.l) * (0.62 + 0.3 * tk.v);
    hemi.current.intensity = L(cfgNow.hemi[2], cfgNow.hemi[2] * 0.6, tk.v) * dim;
    lamp.current.intensity = L(cfgNow.lamp, cfgNow.lamp * 3.2, tk.v) * tk.l;
    sun.current.intensity = L(cfgNow.sun[1], 0, tk.v) * (1 - (1 - tk.l) * 0.7);
    moon.current.intensity = inBed ? 0.6 * tk.v * (1 - 0.5 * tk.l) : 0;
    tbl.current.intensity = inBed ? (3 + 15 * tk.v) * tk.l : 0;
    const onB = worldNow === 'beach', onP = worldNow === 'pool', onSh = worldNow === 'shower', onOut = onB || onP, pz = poseNow, R2 = rg.current;
    tkx.d = D(tkx.d, onB && (todNow === 'evening' || todNow === 'night') ? (todNow === 'night' ? 1 : 0.7) : 0, 0.7, dt);
    const liveAct = !!ctl.current.act && T - ctl.current.t0 < ACTS[ctl.current.act].dur;
    tkx.ba = D(tkx.ba, onOut && pz === 'rest' && !liveAct ? 1.05 : 0.55, 2.5, dt);
    if (onB) { bg.current.copy(SKY.day).lerp(SKY.dusk, tkx.d).lerp(NIGHT_BG, tk.v); scene.background = bg.current; fog.current.color.copy(bg.current); scene.fog = fog.current; sun.current.color.set('#fff4d8').lerp(new THREE.Color('#ff9a55'), tkx.d); sun.current.intensity *= 1 - 0.45 * tkx.d; hemi.current.intensity *= 1 - 0.25 * tkx.d; }
    else if (worldNow === 'hogwarts') { scene.background = bg.current.copy(hp.bg); scene.fog = hfog.current; hfog.current.color.copy(hp.bg); hfog.current.near = hp.near; hfog.current.far = hp.far; }
    else if (worldNow === 'fountain') { scene.background = bg.current.copy(fx.bg); scene.fog = ffog.current; ffog.current.color.copy(fx.bg); ffog.current.near = fx.near; ffog.current.far = fx.far; }
    else if (worldNow === 'proposal') { scene.background = bg.current.set('#050a1c'); scene.fog = pfog.current; }
    else { scene.fog = null; scene.background = bg.current.set(cfgNow.bg).lerp(NIGHT_BG, tk.v); }
    // bedroom mood light: tint the lamps + room light with the chosen colour
    mood.w = D(mood.w, worldNow === 'bedroom' && g.tint ? 1 : 0, 3, dt);
    if (g.tint) mood.c.lerp(_tint.set(g.tint), 1 - Math.exp(-6 * dt));
    if (mood.w > 0.002) {
      lamp.current.color.copy(_warm).lerp(mood.c, mood.w); tbl.current.color.copy(_warm).lerp(mood.c, mood.w);
      lamp.current.intensity *= 1 + 0.6 * mood.w; tbl.current.intensity *= 1 + 0.6 * mood.w;
      hemi.current.color.set(cfgNow.hemi[0]).lerp(mood.c, 0.5 * mood.w);
    } else { lamp.current.color.copy(_warm); tbl.current.color.copy(_warm); hemi.current.color.set(cfgNow.hemi[0]); }
    // rainy weather outside: dim + grey
    wet.v = D(wet.v, (worldNow === 'garden' || worldNow === 'beach') && g.rain ? 1 : 0, 1.5, dt);
    if (wet.v > 0.001) {
      hemi.current.intensity *= 1 - 0.3 * wet.v; sun.current.intensity *= 1 - 0.75 * wet.v;
      bg.current.lerp(RAIN_BG, 0.65 * wet.v);
      if (worldNow === 'beach' && scene.fog) (scene.fog as THREE.Fog).color.copy(bg.current);
    }
    if (worldNow === 'hogwarts') { hemi.current.color.copy(hp.hemi); hemi.current.intensity *= hp.light; }
    if (worldNow === 'fountain') { hemi.current.color.copy(fx.hemi); hemi.current.intensity *= fx.light; }   // wish fountain: the light follows the wish
    // pool disco mode: dim the room so the coloured lights stand out
    dsc.v = D(dsc.v, worldNow === 'pool' && g.disco ? 1 : 0, 4, dt);
    hemi.current.intensity *= 1 - 0.8 * dsc.v; sun.current.intensity *= 1 - 0.85 * dsc.v; lamp.current.intensity *= 1 - 0.8 * dsc.v;
    if (amb.current) amb.current.intensity = 0.45 * (1 - 0.75 * dsc.v);
    if (dsc.v > 0.001) bg.current.lerp(DISCO_BG, 0.9 * dsc.v);
    const c = ctl.current; if (c.act && c.t0 < 0) c.t0 = T;
    const z = c.act && T - c.t0 < ACTS[c.act].dur ? c.zoom : 1, asp = size.width / size.height, cam = camera as THREE.PerspectiveCamera;
    // pool: frame the BACK edge where they sit (against the back wall, facing the camera)
    const zoomOut = onP ? 1.32 : 1;
    st.current.x = D(st.current.x, (z < 1 ? 0.9 : 1.9) + Math.sin(T * 0.2) * 0.08, 3, dt);
    st.current.lx = D(st.current.lx, (z < 1 ? -0.1 : 0.6) + (onP ? -0.6 : 0), 3, dt); const bb = tk.b;
    cam.fov = D(cam.fov, (asp >= 1.6 ? 36 : Math.min(60, 36 * 1.6 / asp)) * z * zoomOut * (1 - 0.42 * bb) * (1 - 0.3 * rg.current.sw), 3, dt); const sw = onB && (pz === 'wade' || pz === 'swim'); R2.bw = D(R2.bw, onB ? 1 : 0, 2.5, dt); R2.sw = D(R2.sw, sw ? 1 : 0, 2.2, dt);
    const camZ = onP ? 6.8 : 6.2;
    // beach water: frame the RIGHT-side ocean spots (x≈1.5, z≈-4) so both are fully visible
    const beachLookX = onB ? L(0.2, 1.45, R2.sw) : L(L(st.current.lx, -0.95, bb), 2.4, R2.sw);
    const beachLookZ = onB ? L(L(-0.6, -1.5, bb), -3.6, R2.sw) : L(L(onP ? -2.9 : -0.6, -1.5, bb), -3.8, R2.sw);
    const beachCamX = onB ? L(L(st.current.x, -0.5, bb), 2.6, R2.sw) : L(L(st.current.x, -0.5, bb), 3.4, R2.sw);
    cam.position.set(beachCamX, L(L(onP ? 2.6 : 2.6, 5.0, bb) - 0.3 * R2.bw, 2.5, R2.sw), L(camZ, 3.8, R2.sw));
    cam.lookAt(beachLookX, L(L(1.2, 1.15, bb) + 0.5 * R2.bw, 1.05, R2.sw), beachLookZ);
    if (worldNow === 'hogwarts' && CINE.on) {   // the opening film / broom flight: the director drives the camera
      const f0 = CINE.cam.fov; propFov = asp >= 1.6 ? f0 : Math.min(86, f0 * 1.6 / asp);
      cam.fov = propFov; cam.far = 3000; cam.position.copy(CINE.cam.pos); cam.lookAt(CINE.cam.look);
    } else if (worldNow === 'hogwarts') {   // secret magic-school world: every area has its own camera
      cam.far = 1000;
      const [cx, cy, cz, lx, ly, lz, fv] = HP_CAM[g.hpArea] || HP_CAM.grounds;
      propFov = D(propFov, (asp >= 1.6 ? fv : Math.min(76, fv * 1.6 / asp)) * z, 3, dt);
      cam.fov = propFov; cam.position.set(cx + Math.sin(T * 0.1) * 0.5, cy, cz); cam.lookAt(lx, ly, lz);
    }
    if (worldNow === 'fountain') {   // secret wish fountain: the plaza in front, the wish scenery far behind
      propFov = D(propFov, (asp >= 1.6 ? 46 : Math.min(74, 46 * 1.6 / asp)) * z, 3, dt);
      cam.fov = propFov;
      cam.position.set(Math.sin(T * 0.1) * 0.7, 1.7, 7.4);
      cam.lookAt(0, 2.6, -6);
    }
    if (worldNow === 'proposal') {   // secret proposal: wide, slightly low stage view so the stage, crowd, mountains and fireworks all fit
      const kn = pz === 'kneel';
      propFov = D(propFov, (asp >= 1.6 ? 46 : Math.min(74, 46 * 1.6 / asp)) * z * (kn ? 0.82 : 1), 3, dt);
      cam.fov = propFov;
      cam.position.set(Math.sin(T * 0.12) * 0.6, kn ? 1.5 : 1.9, 8.4);
      cam.lookAt(0, kn ? 1.7 : 2.6, -2);
    }
    cam.updateProjectionMatrix(); cam.updateMatrixWorld();
    // always follow real head positions (sit on shower bench, stand, wade…) except pure bed-lie uses fixed anchors
    const walkAbout = pz === 'stand' || pz === 'wade' || pz === 'swim' || pz === 'sit' || worldNow !== 'bedroom';
    R2.hw = D(R2.hw, poseNow === 'bed' ? 0 : 1, 6, dt);
    const headScreen = (k: 0 | 1) => proj(cam, size, HEADW[k].x, HEADW[k].y + 0.55, HEADW[k].z);
    const baseHim = proj(cam, size, L(-0.5, -2.1, bb), L(1.95, 2.05, bb), L(-0.7, -1.8, bb));
    const baseHer = proj(cam, size, L(0.25, -2.1, bb), L(1.95, 1.8, bb), L(-0.7, -1.3, bb));
    // HEADW is 0,0,0 before first character frame — never use that (puts bubble on legs).
    // In water they sink (head y can be ~0.5–1.2) so threshold is lower than dry land.
    const headOk = (k: 0 | 1) => HEADW[k].y > 0.25 && Math.abs(HEADW[k].x) < 20 && !(HEADW[k].x === 0 && HEADW[k].y === 0 && HEADW[k].z === 0);
    const h0 = headOk(0) ? headScreen(0) : baseHim;
    const h1 = headOk(1) ? headScreen(1) : baseHer;
    const useH = headOk(0) ? R2.hw : 0;
    anch.him = { x: L(baseHim.x, h0.x, useH), y: L(baseHim.y, h0.y, useH) };
    anch.her = { x: L(baseHer.x, h1.x, headOk(1) ? R2.hw : 0), y: L(baseHer.y, h1.y, headOk(1) ? R2.hw : 0) };
    anch.mid = { x: (anch.him.x + anch.her.x) / 2, y: Math.min(anch.him.y, anch.her.y) + 30 };
  });
  return (<>
    <ambientLight ref={amb} intensity={0.45} />
    <hemisphereLight ref={hemi} args={[cfg.hemi[0], cfg.hemi[1], 1]} />
    <pointLight ref={lamp} position={[-2.2, 2.6, -1.8]} intensity={cfg.lamp} distance={9} color="#ffbf70" castShadow shadow-mapSize={[512, 512]} />
    <directionalLight ref={sun} position={[4, 5, -1]} intensity={cfg.sun[1]} color={cfg.sun[0]} castShadow shadow-mapSize={[1024, 1024]} shadow-camera-left={-6} shadow-camera-right={6} shadow-camera-top={6} shadow-camera-bottom={-6} />
    <pointLight ref={tbl} position={[1.3, 1.05, -2.15]} intensity={0} distance={8} color="#ffbf70" />
    <directionalLight ref={moon} position={[3.2, 3.2, -1.5]} intensity={0} color="#8fa8ff" />
    <group key={`world-${world}`}>
      {world === 'bedroom' && <BedroomSet />}
      {world === 'kitchen' && <><KitchenSet /><BubbleBurst /></>}
      {world === 'garden' && <><GardenSet /><PetalRain /><Birds kind="garden" /><SecretBird /><Fireflies area="garden" /><Rain /></>}
      {world === 'beach' && <><BeachSet /><Birds kind="gull" /><Scorpions /><BeachBall /><Fireflies area="beach" /><Rain /></>}
      {world === 'pool' && <><PoolSet /><DiscoLights /></>}
      {world === 'proposal' && <ProposalSet />}
      {world === 'fountain' && <FountainSet />}
      {world === 'hogwarts' && <HogwartsSet />}
      {world === 'shower' && <ShowerSet />}
    </group>
    <PoolClothes />
    <Person i={0} ctl={ctl} x={-0.55} skin="#e3b48c" hair="#2a2220" top="#4a6b40" pants="#2e2e32" />
    <Person i={1} ctl={ctl} x={0.25} skin="#edc3a0" hair="#7a4a34" top="#d98a96" pants="#2e2e32" long clip />
  </>);
}

const hearts = () => { for (let i = 0; i < 8; i++) setTimeout(() => {
  const h = document.createElement('span'); h.className = 'heart'; h.textContent = '\u2665'; h.style.left = `${anch.mid.x + (Math.random() - 0.5) * 80}px`; h.style.top = `${anch.mid.y + Math.random() * 20}px`;
  h.style.fontSize = `${14 + Math.random() * 12}px`; h.style.setProperty('--d', `${1.6 + Math.random()}s`); h.style.setProperty('--dx', `${(Math.random() - 0.5) * 50}px`);
  document.body.appendChild(h); h.addEventListener('animationend', () => h.remove()); }, i * 120); };
export default function Bedroom() {
  const world = useGame(g => g.world);
  const ctl: Ctl = useRef({ act: null, t0: 0, zoom: 1 });
  useEffect(() => { registerActRunner(a => new Promise<void>(res => {
    const def = ACTS[a]; ctl.current = { act: a, t0: -1, zoom: def.zoom };
    // pool or ocean hug: her heavy breathing only while they're touching
    const waterHug = a === 'hug' && (get().world === 'pool' || get().world === 'beach');
    if (waterHug) startHeavyBreath(def.dur * 1000);
    def.ev.forEach(([at, e]) => setTimeout(() => { if (e === 'hearts') hearts(); else { sfx(e); if (e === 'kiss' || e === 'slap') navigator.vibrate?.(30); } }, at * 1000));
    setTimeout(() => {
      if (waterHug) stopHeavyBreath();
      ctl.current.act = null;
      res();
    }, def.dur * 1000 + 300);
  })); }, []);
  // keep ONE WebGL context — only swap world sets inside Scene (remounting Canvas goes black)
  const bg =
    world === 'beach' ? '#6fc4f6' :
    world === 'pool' ? '#7ec8f0' :
    world === 'shower' ? '#2a3038' :
    world === 'garden' ? '#bfe3f5' :
    world === 'kitchen' ? '#2b211a' : '#1a1410';
  // pause 3D when the tab/app is hidden — no quality loss while playing, less heat in background
  const [visible, setVisible] = useState(() => typeof document === 'undefined' || document.visibilityState === 'visible');
  useEffect(() => {
    const onVis = () => setVisible(document.visibilityState === 'visible');
    document.addEventListener('visibilitychange', onVis);
    return () => document.removeEventListener('visibilitychange', onVis);
  }, []);

  return (
    <div className="bedroom" style={{ background: bg }}>
      <Canvas
        shadows
        dpr={[1, 1.5]}
        frameloop={visible ? 'always' : 'never'}
        gl={{ antialias: true, powerPreference: 'default', alpha: false }}
        camera={{ position: [0, 2, 5.6], fov: 50 }}
        onCreated={({ gl, scene }) => {
          gl.setClearColor(bg);
          scene.background = null; // Scene useFrame sets per-world color
        }}
      >
        <Scene ctl={ctl} />
      </Canvas>
    </div>
  );
}
