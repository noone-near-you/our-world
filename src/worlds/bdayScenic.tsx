import { useFrame } from '@react-three/fiber';
import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { rnd, pickOf, radialTex } from './hpUtil';
import { PI, Butterflies3D, Sparkles } from './bdayKit';

/* ================= extra scenery: the romantic road, a richer Glowing Sea and a richer Glowing Forest ================= */
const ADD = THREE.AdditiveBlending;
const wrap = (v: number, b: number) => ((v % b) + b) % b;
function canvasTex(w: number, h: number, draw: (x: CanvasRenderingContext2D) => void, rep?: [number, number]) {
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h; draw(cv.getContext('2d')!);
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; if (rep) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rep[0], rep[1]); } t.anisotropy = 4; return t;
}
const glow = (p: [number, number, number], s: number, c: string, o = 1) => <mesh position={p}><planeGeometry args={[s, s]} /><meshBasicMaterial map={radialTex(c)} transparent opacity={o} depthWrite={false} blending={ADD} fog={false} /></mesh>;

/** static glowing points (lamps, bulbs, glowing buds) */
export function Glints({ pts, size, color, tex = 'rgba(255,255,255,1)', pulse = 0 }: { pts: THREE.Vector3[]; size: number; color: string; tex?: string; pulse?: number }) {
  const geo = useMemo(() => { const a = new Float32Array(pts.length * 3); pts.forEach((p, i) => { a[i * 3] = p.x; a[i * 3 + 1] = p.y; a[i * 3 + 2] = p.z; }); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(a, 3)); return g; }, [pts]);
  const m = useRef<THREE.PointsMaterial>(null!);
  useFrame(({ clock }) => { if (pulse && m.current) m.current.size = size * (1 + pulse * Math.sin(clock.elapsedTime * 1.7)); });
  return <points geometry={geo} frustumCulled={false}><pointsMaterial ref={m} map={radialTex(tex)} size={size} color={color} transparent depthWrite={false} blending={ADD} sizeAttenuation fog={false} /></points>;
}

/** a real five-petal flower (white so each instance can be tinted), seen from above */
function flowerTex() {
  return canvasTex(128, 128, g => {
    g.translate(64, 64);
    for (let i = 0; i < 5; i++) {
      g.save(); g.rotate((i / 5) * PI * 2);
      const gr = g.createRadialGradient(0, -30, 4, 0, -30, 34); gr.addColorStop(0, '#ffffff'); gr.addColorStop(1, '#dcdcdc');
      g.fillStyle = gr; g.beginPath(); g.moveTo(0, -4); g.bezierCurveTo(-26, -14, -22, -56, 0, -60); g.bezierCurveTo(22, -56, 26, -14, 0, -4); g.fill();
      g.strokeStyle = 'rgba(150,150,150,.55)'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(0, -10); g.lineTo(0, -48); g.stroke();
      g.restore();
    }
    g.fillStyle = '#ffe27a'; g.beginPath(); g.arc(0, 0, 9, 0, PI * 2); g.fill();
    g.fillStyle = '#d99a2b'; for (let i = 0; i < 7; i++) { const a = (i / 7) * PI * 2; g.beginPath(); g.arc(Math.cos(a) * 5, Math.sin(a) * 5, 1.6, 0, PI * 2); g.fill(); }
  });
}
/** a tuft of real pointed leaves / grass blades fanning out from the ground (white, tinted per instance) */
function leafTuft() {
  return canvasTex(128, 128, g => {
    const blade = (x: number, lean: number, h: number, w: number, shade: string) => {
      g.fillStyle = shade; g.beginPath(); g.moveTo(x - w, 126); g.quadraticCurveTo(x - w * 0.6 + lean * 0.4, 126 - h * 0.55, x + lean, 126 - h); g.quadraticCurveTo(x + w * 0.6 + lean * 0.4, 126 - h * 0.55, x + w, 126); g.closePath(); g.fill();
      g.strokeStyle = 'rgba(120,120,120,.6)'; g.lineWidth = 1; g.beginPath(); g.moveTo(x, 126); g.quadraticCurveTo(x + lean * 0.4, 126 - h * 0.55, x + lean, 126 - h * 0.96); g.stroke();
    };
    blade(40, -26, 82, 9, '#d4d4d4'); blade(88, 28, 86, 9, '#d4d4d4'); blade(64, -6, 118, 11, '#ffffff'); blade(52, -14, 100, 9, '#f0f0f0'); blade(76, 12, 104, 9, '#f0f0f0'); blade(28, -34, 56, 7, '#cfcfcf'); blade(100, 34, 60, 7, '#cfcfcf');
  });
}
/** a field of drifting particles that stays around `follow` (petals, golden dust) */
export function Drift({ n, follow, box, color, size, fall, sway = 1, op = 1, tex = 'rgba(255,255,255,1)' }: { n: number; follow: THREE.Vector3; box: [number, number, number]; color: string; size: number; fall: number; sway?: number; op?: number; tex?: string }) {
  const ref = useRef<THREE.Points>(null!);
  const S = useMemo(() => ({ pos: new Float32Array(n * 3), q: Array.from({ length: n }, () => ({ x: Math.random() * box[0], y: Math.random(), z: Math.random() * box[2], a: rnd(0, 6.3), v: rnd(0.6, 1.4) })) }), [n, box]);
  useFrame(({ clock }) => {
    const p = ref.current; if (!p) return; const T = clock.elapsedTime, f = follow;
    S.q.forEach((q, i) => {
      const lx = wrap(q.x - f.x, box[0]) - box[0] / 2, lz = wrap(q.z - f.z, box[2]) - box[2] / 2, y = wrap(q.y - T * fall * q.v / box[1], 1);
      S.pos[i * 3] = f.x + lx + Math.sin(T * 0.7 * q.v + q.a) * sway; S.pos[i * 3 + 1] = f.y - 1 + y * box[1]; S.pos[i * 3 + 2] = f.z + lz + Math.cos(T * 0.6 * q.v + q.a) * sway;
    });
    (p.geometry.attributes.position as THREE.BufferAttribute).needsUpdate = true;
  });
  return <points ref={ref} frustumCulled={false}><bufferGeometry><bufferAttribute attach="attributes-position" count={n} array={S.pos} itemSize={3} /></bufferGeometry><pointsMaterial map={radialTex(tex)} size={size} color={color} transparent opacity={op} depthWrite={false} blending={ADD} sizeAttenuation fog={false} /></points>;
}

/* =====================  THE ROMANTIC ROAD (used by the mountain drive and the bike's great loop)  ===================== */
const BLOSSOM = ['#ffb3cf', '#ffc6dc', '#ff9cc0', '#ffe0ec', '#f7a8d8', '#ffd1b8', '#d9b3ff'];
const BLOOM = ['#ff7aa8', '#ffffff', '#ffe27a', '#c9a0ff', '#ff5a6e', '#ffb3d0', '#9ad8ff', '#ffa86a'];
function roadFrame(curve: THREE.CatmullRomCurve3, u: number, side: number, off: number) {
  const p = curve.getPointAt(Math.min(1, Math.max(0, u))), t = curve.getTangentAt(Math.min(1, Math.max(0, u))), l = Math.hypot(t.x, t.z) || 1;
  return new THREE.Vector3(p.x + (t.z / l) * off * side, p.y, p.z - (t.x / l) * off * side);
}
export function RomanticRoad({ curve, hAt, follow, trees = 420, rainbow, from = 0 }: { curve: THREE.CatmullRomCurve3; hAt: (x: number, z: number) => number; follow: THREE.Vector3; trees?: number; rainbow?: [number, number, number, number]; from?: number }) {
  const trunk = useRef<THREE.InstancedMesh>(null!), crownA = useRef<THREE.InstancedMesh>(null!), crownB = useRef<THREE.InstancedMesh>(null!), fl = useRef<THREE.InstancedMesh>(null!), gr = useRef<THREE.InstancedMesh>(null!), post = useRef<THREE.InstancedMesh>(null!), bfly = useRef<THREE.Group>(null!);
  const NF = 2800, NG = 1500, NL = 70, flowTex = useMemo(flowerTex, []), tuftTex = useMemo(leafTuft, []);
  const lamps = useMemo(() => Array.from({ length: NL }, (_, i) => { const q = roadFrame(curve, from + ((i + 0.5) / NL) * (1 - from), i % 2 ? 1 : -1, 5.2); q.y = hAt(q.x, q.z); return q; }), [curve, hAt, from]);
  const bulbs = useMemo(() => lamps.flatMap(p => [new THREE.Vector3(p.x, p.y + 3.1, p.z), new THREE.Vector3(p.x, p.y + 2.35, p.z)]), [lamps]);
  useEffect(() => {
    const d = new THREE.Object3D(), c = new THREE.Color();
    for (let k = 0; k < trees; k++) {
      const side = k % 2 ? 1 : -1, q = roadFrame(curve, from + ((k + rnd(0.1, 0.9)) / trees) * (1 - from), side, 5.4 + Math.pow(Math.random(), 1.3) * 10), y = hAt(q.x, q.z), h = rnd(3.2, 6.4), r = rnd(2.2, 3.7);
      d.rotation.set(0, rnd(0, 6), 0); d.position.set(q.x, y + h * 0.5, q.z); d.scale.set(0.34 + h * 0.03, h, 0.34 + h * 0.03); d.updateMatrix(); trunk.current.setMatrixAt(k, d.matrix);
      d.position.set(q.x, y + h + r * 0.35, q.z); d.scale.set(r, r * 0.82, r); d.updateMatrix(); crownA.current.setMatrixAt(k, d.matrix);
      d.position.set(q.x + rnd(-1.3, 1.3), y + h + r * 0.1, q.z + rnd(-1.3, 1.3)); d.scale.set(r * 0.72, r * 0.6, r * 0.72); d.updateMatrix(); crownB.current.setMatrixAt(k, d.matrix);
      c.set(pickOf(BLOSSOM)); crownA.current.setColorAt(k, c); c.offsetHSL(rnd(-0.02, 0.02), 0, rnd(-0.05, 0.05)); crownB.current.setColorAt(k, c);
    }
    for (let k = trees; k < 600; k++) { d.scale.setScalar(0.0001); d.position.set(0, -999, 0); d.updateMatrix(); trunk.current.setMatrixAt(k, d.matrix); crownA.current.setMatrixAt(k, d.matrix); crownB.current.setMatrixAt(k, d.matrix); }
    [trunk, crownA, crownB].forEach(r => { r.current.instanceMatrix.needsUpdate = true; if (r.current.instanceColor) r.current.instanceColor.needsUpdate = true; });
    for (let k = 0; k < NF; k++) {   // wildflowers in drifts
      const side = Math.random() < 0.5 ? 1 : -1, q = roadFrame(curve, from + Math.random() * (1 - from), side, 4 + Math.pow(Math.random(), 1.4) * 26), s = rnd(0.18, 0.34);
      d.rotation.set(-PI / 2 + rnd(-0.25, 0.25), rnd(-0.25, 0.25), rnd(0, 6.3)); d.position.set(q.x, hAt(q.x, q.z) + 0.1 + rnd(0, 0.18), q.z); d.scale.setScalar(s * 1.9); d.updateMatrix(); fl.current.setMatrixAt(k, d.matrix); fl.current.setColorAt(k, c.set(pickOf(BLOOM)));
    }
    fl.current.instanceMatrix.needsUpdate = true; if (fl.current.instanceColor) fl.current.instanceColor.needsUpdate = true;
    for (let k = 0; k < NG; k++) {   // long grass tufts
      const side = Math.random() < 0.5 ? 1 : -1, q = roadFrame(curve, from + Math.random() * (1 - from), side, 3.9 + Math.pow(Math.random(), 1.2) * 24), s = rnd(0.5, 1.15);
      d.rotation.set(rnd(-0.15, 0.15), rnd(0, 6), rnd(-0.15, 0.15)); d.position.set(q.x, hAt(q.x, q.z) + s * 0.4, q.z); d.scale.set(s * 0.9, s * 0.8, 1); d.updateMatrix(); gr.current.setMatrixAt(k, d.matrix); gr.current.setColorAt(k, c.setHSL(rnd(0.22, 0.3), 0.5, rnd(0.3, 0.46)));
    }
    gr.current.instanceMatrix.needsUpdate = true; if (gr.current.instanceColor) gr.current.instanceColor.needsUpdate = true;
    lamps.forEach((p, k) => { d.rotation.set(0, 0, 0); d.position.set(p.x, p.y + 1.6, p.z); d.scale.set(0.06, 3.2, 0.06); d.updateMatrix(); post.current.setMatrixAt(k, d.matrix); });
    post.current.instanceMatrix.needsUpdate = true;
  }, [curve, hAt, trees, lamps, from]);
  useFrame(() => { if (bfly.current) bfly.current.position.set(follow.x, follow.y, follow.z); });
  return (<>
    <instancedMesh ref={trunk} args={[undefined, undefined, 600]} frustumCulled={false}><cylinderGeometry args={[0.6, 1, 1, 6]} /><meshStandardMaterial color="#6b4a3a" roughness={1} /></instancedMesh>
    <instancedMesh ref={crownA} args={[undefined, undefined, 600]} frustumCulled={false}><icosahedronGeometry args={[1, 1]} /><meshStandardMaterial roughness={1} flatShading emissive="#ff7fb0" emissiveIntensity={0.16} /></instancedMesh>
    <instancedMesh ref={crownB} args={[undefined, undefined, 600]} frustumCulled={false}><icosahedronGeometry args={[1, 1]} /><meshStandardMaterial roughness={1} flatShading emissive="#ff7fb0" emissiveIntensity={0.12} /></instancedMesh>
    <instancedMesh ref={fl} args={[undefined, undefined, NF]} frustumCulled={false}><planeGeometry args={[1, 1]} /><meshBasicMaterial map={flowTex} alphaTest={0.5} side={THREE.DoubleSide} /></instancedMesh>
    <instancedMesh ref={gr} args={[undefined, undefined, NG]} frustumCulled={false}><planeGeometry args={[1, 1]} /><meshStandardMaterial map={tuftTex} alphaTest={0.5} side={THREE.DoubleSide} roughness={1} /></instancedMesh>
    <instancedMesh ref={post} args={[undefined, undefined, NL]} frustumCulled={false}><cylinderGeometry args={[1, 1, 1, 5]} /><meshStandardMaterial color="#4a3a30" roughness={0.8} /></instancedMesh>
    <Glints pts={bulbs} size={2.6} color="#ffd59a" pulse={0.12} />
    <Glints pts={bulbs} size={0.7} color="#fff6dc" />
    <Drift n={380} follow={follow} box={[46, 16, 46]} color="#ffb6d2" size={0.34} fall={0.9} sway={1.2} op={0.95} />
    <Drift n={260} follow={follow} box={[60, 12, 60]} color="#ffe3a0" size={0.3} fall={-0.25} sway={2} op={0.9} />
    <group ref={bfly}><Butterflies3D n={22} center={[0, 2.6, -12]} spread={[26, 2.5, 30]} palette={['#ff6fa5', '#ffd23f', '#ffffff', '#b07cff', '#ffa86a']} size={0.75} ambient={1} /></group>
    {rainbow && <SoftRainbow at={[rainbow[0], rainbow[1], rainbow[2]]} r={rainbow[3]} />}
  </>);
}
/** a faint rainbow arching over the valley */
function SoftRainbow({ at, r }: { at: [number, number, number]; r: number }) {
  return <group position={at}>{[0xff5a5a, 0xff9a3c, 0xffe23f, 0x5ee07a, 0x5ec8ff, 0x7a6aff, 0xc86aff].map((c, i) => <mesh key={i}><torusGeometry args={[r - i * r * 0.04, r * 0.02, 6, 72, PI]} /><meshBasicMaterial color={c} transparent opacity={0.3} depthWrite={false} fog={false} blending={ADD} /></mesh>)}</group>;
}

/* =====================  THE GLOWING SEA  ===================== */
const WATER_V = `varying vec3 vW; void main(){ vec4 w = modelMatrix*vec4(position,1.); vW = w.xyz; gl_Position = projectionMatrix*viewMatrix*w; }`;
const WATER_F = `
uniform float uT; varying vec3 vW;
float hh(vec2 p){ return sin(p.x*.8+uT*.9)*sin(p.y*.7-uT*.7) + .5*sin(p.x*1.9-uT*1.3+p.y*.6)*sin(p.y*1.7+uT*.8); }
float hash(vec2 p){ return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453); }
void main(){
  vec2 p = vW.xz; float d = clamp((-vW.z-4.)/160.,0.,1.);
  vec3 deep = vec3(.006,.04,.13), shallow = vec3(.02,.34,.42);
  vec3 col = mix(shallow, deep, smoothstep(0.,.55,d));
  float w = hh(p*.5), crest = smoothstep(.5,1.,w);
  float near = (1.-smoothstep(0.,.5,d));
  vec3 gc = mix(vec3(.2,.95,1.), vec3(.95,.45,1.), .5+.5*sin(p.x*.06+uT*.25+p.y*.02));
  col += gc * crest * (.25 + .85*near);
  float ring = smoothstep(.93,1.,sin(length(p-vec2(-9.,-30.))*1.4 - uT*1.6)); col += vec3(.4,1.,1.)*ring*.12*(1.-smoothstep(0.,18.,length(p-vec2(-9.,-30.))));
  float mx = 0.185*(-vW.z), sx = (vW.x-mx)/(2.+(-vW.z)*.07), streak = exp(-sx*sx);
  float tw = .5+.5*sin(uT*2.5+hash(floor(p*2.5))*6.28); col += vec3(.75,.9,1.)*streak*(.25+.9*step(.82,hash(floor(p*2.5)))*tw);
  float spark = step(.985, hash(floor(p*1.8))) * (.5+.5*sin(uT*3.+hash(floor(p*1.8)+3.)*6.28)); col += gc*spark*.7;
  gl_FragColor = vec4(col,1.);
}`;
function GlowWater() {
  const mat = useRef<THREE.ShaderMaterial>(null!);
  useFrame(({ clock }) => { if (mat.current) mat.current.uniforms.uT.value = clock.elapsedTime; });
  return <mesh rotation={[-PI / 2, 0, 0]} position={[0, -0.05, -90]}><planeGeometry args={[900, 220]} /><shaderMaterial ref={mat} vertexShader={WATER_V} fragmentShader={WATER_F} uniforms={{ uT: { value: 0 } }} fog={false} /></mesh>;
}
const AUR_F = `
uniform float uT; varying vec2 vU;
void main(){
  float x = vU.x*6.2832, a = 0.;
  for(int i=0;i<3;i++){ float f = float(i);
    float y = .45 + .18*sin(x*(1.+f*.6)+uT*(.18+f*.07)+f*2.) + .06*sin(x*5.+uT*.5);
    float band = exp(-pow((vU.y-y)*(5.+f*2.),2.)); a += band*(.55-.12*f); }
  vec3 c = mix(vec3(.1,1.,.7), vec3(.9,.35,1.), smoothstep(.2,.9,vU.y+.25*sin(x*2.+uT*.2)));
  float fade = smoothstep(0.,.25,vU.y)*(1.-smoothstep(.7,1.,vU.y));
  gl_FragColor = vec4(c*a*fade*.6, 1.);
}`;
function Aurora({ z = -330, y = 120, w = 700, h = 150 }: { z?: number; y?: number; w?: number; h?: number }) {
  const mat = useRef<THREE.ShaderMaterial>(null!);
  useFrame(({ clock }) => { if (mat.current) mat.current.uniforms.uT.value = clock.elapsedTime; });
  return <mesh position={[0, y, z]}><planeGeometry args={[w, h]} /><shaderMaterial ref={mat} vertexShader={`varying vec2 vU; void main(){ vU = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }`} fragmentShader={AUR_F} uniforms={{ uT: { value: 0 } }} transparent depthWrite={false} blending={ADD} fog={false} /></mesh>;
}
const sandTex = () => canvasTex(512, 512, x => {
  x.fillStyle = '#16283a'; x.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 900; i++) { const px = Math.random() * 512, py = Math.random() * 512, r = rnd(6, 26), g = x.createRadialGradient(px, py, 0, px, py, r); g.addColorStop(0, Math.random() < 0.5 ? 'rgba(60,110,140,.18)' : 'rgba(10,20,34,.22)'); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(px - r, py - r, r * 2, r * 2); }
  for (let i = 0; i < 260; i++) { x.fillStyle = `rgba(${pickOf(['150,255,255', '255,170,255', '170,200,255'])},${rnd(0.35, 0.9)})`; x.fillRect(Math.random() * 512, Math.random() * 512, 2, 2); }
}, [14, 3]);
function Rock({ p, s, coral }: { p: [number, number, number]; s: number; coral: string[] }) {
  const C = useMemo(() => Array.from({ length: 9 }, () => ({ a: rnd(0, 6.3), r: rnd(0.2, 0.9), h: rnd(0.5, 1.6), c: pickOf(coral) })), [coral]);
  return (<group position={p}>
    <mesh scale={[s * 1.4, s * 0.8, s]} position={[0, s * 0.3, 0]}><icosahedronGeometry args={[1, 1]} /><meshStandardMaterial color="#0c1a2c" roughness={0.9} flatShading emissive="#0a3a5a" emissiveIntensity={0.25} /></mesh>
    {C.map((c, i) => <mesh key={i} position={[Math.cos(c.a) * c.r * s * 1.2, s * 0.45 + c.h * 0.4, Math.sin(c.a) * c.r * s * 0.9]}><coneGeometry args={[0.12 * s, c.h * s * 0.6, 5]} /><meshBasicMaterial color={c.c} toneMapped={false} /></mesh>)}
    {glow([0, s * 0.8, 0.4], s * 5, 'rgba(120,255,240,.45)', 0.8)}
  </group>);
}
function Sailboat() {
  const g = useRef<THREE.Group>(null!);
  const sail = useMemo(() => { const s = new THREE.Shape(); s.moveTo(0, 0); s.lineTo(1.7, 0); s.lineTo(0, 3.1); s.closePath(); return new THREE.ShapeGeometry(s); }, []);
  useFrame(({ clock }) => { const T = clock.elapsedTime; if (g.current) { g.current.position.y = Math.sin(T * 0.8) * 0.12; g.current.rotation.z = Math.sin(T * 0.7) * 0.05; g.current.rotation.x = Math.sin(T * 0.55) * 0.03; } });
  return (<group position={[17, 0, -34]} rotation={[0, -0.5, 0]}><group ref={g}>
    <mesh position={[0, 0.35, 0]}><boxGeometry args={[3.4, 0.6, 1.2]} /><meshStandardMaterial color="#5a3a24" roughness={0.8} emissive="#2a1408" emissiveIntensity={0.4} /></mesh>
    <mesh position={[1.9, 0.5, 0]} rotation={[0, 0, -0.5]}><boxGeometry args={[0.9, 0.35, 0.8]} /><meshStandardMaterial color="#5a3a24" roughness={0.8} /></mesh>
    <mesh position={[0, 2.3, 0]}><cylinderGeometry args={[0.05, 0.06, 3.9, 6]} /><meshStandardMaterial color="#6a4a30" /></mesh>
    <mesh geometry={sail} position={[0.12, 1.0, 0]}><meshBasicMaterial color="#ffe9c8" side={THREE.DoubleSide} toneMapped={false} /></mesh>
    <mesh position={[-1.5, 1.0, 0]}><sphereGeometry args={[0.16, 8, 8]} /><meshBasicMaterial color="#ffc27a" toneMapped={false} /></mesh>
    {glow([-1.5, 1.0, 0.2], 3.6, 'rgba(255,190,120,.9)')}{glow([0, 2.2, 0.1], 7, 'rgba(255,220,170,.28)')}
  </group></group>);
}
/** a heart drawn in light, floating over the water */
function LightHeart({ at, s }: { at: [number, number, number]; s: number }) {
  const pts = useMemo(() => Array.from({ length: 90 }, (_, i) => { const t = (i / 90) * PI * 2; return new THREE.Vector3(at[0] + 16 * Math.pow(Math.sin(t), 3) * s * 0.05, at[1] + (13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)) * s * 0.05, at[2]); }), [at, s]);
  return <><Glints pts={pts} size={1.2} color="#ff9fd8" pulse={0.25} /><Glints pts={pts} size={0.35} color="#ffffff" /></>;
}
export function SeaMagic() {
  const shells = useRef<THREE.InstancedMesh>(null!);
  useEffect(() => { const d = new THREE.Object3D(), c = new THREE.Color(); for (let i = 0; i < 70; i++) { const x = rnd(-26, 26); if (Math.abs(x) < 2.5) { d.scale.setScalar(0.0001); } else { d.position.set(x, 0.07, rnd(-4.5, 7)); d.scale.setScalar(rnd(0.04, 0.09)); } d.updateMatrix(); shells.current.setMatrixAt(i, d.matrix); shells.current.setColorAt(i, c.set(pickOf(['#ffb3e8', '#9affff', '#c8b0ff', '#fff0b0']))); } shells.current.instanceMatrix.needsUpdate = true; if (shells.current.instanceColor) shells.current.instanceColor.needsUpdate = true; }, []);
  const coral = useMemo(() => ['#ff6fd0', '#6fffe8', '#b08cff', '#ffa8e8'], []);
  return (<>
    <GlowWater /><Aurora />
    <mesh rotation={[-PI / 2, 0, 0]} position={[0, 0.005, 9]}><planeGeometry args={[220, 30]} /><meshStandardMaterial map={sandTex()} roughness={1} emissive="#0a2a44" emissiveIntensity={0.35} /></mesh>
    <mesh rotation={[-PI / 2, 0, 0]} position={[0, 0.04, -4.6]}><planeGeometry args={[220, 2.4]} /><meshBasicMaterial map={radialTex('rgba(120,255,255,.9)')} transparent opacity={0.55} depthWrite={false} blending={ADD} fog={false} /></mesh>
    <instancedMesh ref={shells} args={[undefined, undefined, 70]} frustumCulled={false}><sphereGeometry args={[1, 8, 6]} /><meshBasicMaterial toneMapped={false} /></instancedMesh>
    <Rock p={[-26, 0, -26]} s={3.2} coral={coral} /><Rock p={[30, 0, -52]} s={4.6} coral={coral} /><Rock p={[-52, 0, -70]} s={6} coral={coral} /><Rock p={[8, 0, -90]} s={5} coral={coral} /><Rock p={[-12, 0, -14]} s={1.4} coral={coral} />
    <Sailboat />
    <LightHeart at={[-8, 5.2, -27]} s={1.25} />
    <Sparkles n={420} center={[0, 0.5, -28]} box={[110, 1.4, 70]} size={0.34} color="#7affff" rise={0.025} />
    <Sparkles n={28} center={[0, 12, -34]} box={[90, 24, 60]} size={1.5} color="#ffb98a" rise={0.55} />
    <Sparkles n={60} center={[0, 8, -40]} box={[110, 18, 80]} size={0.6} color="#f0b8ff" rise={0.12} />
  </>);
}

/* =====================  THE GLOWING FOREST  ===================== */
const mossTex = () => canvasTex(512, 512, x => {
  x.fillStyle = '#0a2a22'; x.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 1100; i++) { const px = Math.random() * 512, py = Math.random() * 512, r = rnd(5, 28), g = x.createRadialGradient(px, py, 0, px, py, r); g.addColorStop(0, pickOf(['rgba(30,110,70,.3)', 'rgba(14,70,52,.35)', 'rgba(8,30,28,.35)', 'rgba(40,130,120,.2)'])); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(px - r, py - r, r * 2, r * 2); }
  for (let i = 0; i < 200; i++) { x.fillStyle = `rgba(${pickOf(['150,255,220', '255,170,240', '255,240,150'])},${rnd(0.3, 0.85)})`; x.fillRect(Math.random() * 512, Math.random() * 512, 2, 2); }
}, [22, 18]);
const barkTex = () => canvasTex(128, 256, x => {
  x.fillStyle = '#1b1712'; x.fillRect(0, 0, 128, 256);
  for (let i = 0; i < 90; i++) { x.fillStyle = `rgba(${pickOf(['60,50,38', '10,8,6', '30,60,50'])},${rnd(0.25, 0.6)})`; x.fillRect(Math.random() * 128, Math.random() * 256, rnd(2, 6), rnd(30, 120)); }
  for (let i = 0; i < 24; i++) { x.fillStyle = 'rgba(120,255,210,.55)'; x.fillRect(Math.random() * 128, Math.random() * 256, 1.5, rnd(6, 26)); }
}, [1, 2]);
const beamTex = () => canvasTex(64, 256, x => {
  const g = x.createLinearGradient(0, 0, 0, 256); g.addColorStop(0, 'rgba(255,255,255,.95)'); g.addColorStop(0.7, 'rgba(255,255,255,.25)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 256);
  x.globalCompositeOperation = 'destination-in'; const h = x.createLinearGradient(0, 0, 64, 0); h.addColorStop(0, 'rgba(0,0,0,0)'); h.addColorStop(0.5, 'rgba(0,0,0,1)'); h.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = h; x.fillRect(0, 0, 64, 256);
});
function MoonBeams() {
  const ms = useRef<THREE.MeshBasicMaterial[]>([]);
  const B = useMemo(() => Array.from({ length: 9 }, (_, i) => ({ x: -22 + i * 5.5 + rnd(-2, 2), z: rnd(-46, -12), w: rnd(3, 6.5), ph: rnd(0, 6.3), tilt: rnd(-0.22, -0.05) })), []);
  const tex = useMemo(() => beamTex(), []);
  useFrame(({ clock }) => { const T = clock.elapsedTime; ms.current.forEach((m, i) => { if (m) m.opacity = 0.14 + 0.08 * Math.sin(T * 0.5 + B[i].ph); }); });
  return <>{B.map((b, i) => <mesh key={i} position={[b.x, 13, b.z]} rotation={[0, 0, b.tilt]}><planeGeometry args={[b.w, 28]} /><meshBasicMaterial ref={m => { if (m) ms.current[i] = m; }} map={tex} color="#bff6ff" transparent opacity={0.16} depthWrite={false} blending={ADD} side={THREE.DoubleSide} fog={false} /></mesh>)}</>;
}
export function ForestScenery({ bloomRef }: { bloomRef?: unknown }) {
  void bloomRef;
  const tr = useRef<THREE.InstancedMesh>(null!), ca = useRef<THREE.InstancedMesh>(null!), cb = useRef<THREE.InstancedMesh>(null!), vn = useRef<THREE.InstancedMesh>(null!), fr = useRef<THREE.InstancedMesh>(null!), st = useRef<THREE.InstancedMesh>(null!), hd = useRef<THREE.InstancedMesh>(null!), pa = useRef<THREE.InstancedMesh>(null!), pad = useRef<THREE.InstancedMesh>(null!);
  const NT = 56, NV = 90, NFR = 560, NFL = 150, NP = 34;
  const L = useMemo(() => {
    const trees = Array.from({ length: NT }, (_, i) => ({ x: (i % 2 ? 1 : -1) * rnd(8, 44), z: rnd(-86, 5), h: rnd(15, 29), r: rnd(0.8, 1.5) }));
    const vines = Array.from({ length: NV }, () => { const t = pickOf(trees); return { x: t.x + rnd(-4, 4), z: t.z + rnd(-3, 3), y: t.h - rnd(2, 6), len: rnd(2.5, 7) }; });
    const lanterns = Array.from({ length: 16 }, () => ({ x: rnd(-16, 16), z: rnd(-42, -9), y: rnd(3.2, 8.5) })).filter(l => Math.abs(l.x) > 2.6 || l.z < -14);
    return { trees, vines, lanterns };
  }, []);
  const lanternPts = useMemo(() => L.lanterns.map(l => new THREE.Vector3(l.x, l.y, l.z)), [L]);
  const vinePts = useMemo(() => L.vines.map(v => new THREE.Vector3(v.x, v.y - v.len, v.z)), [L]);
  const budPts = useRef<THREE.Vector3[]>([]); const buds = useMemo(() => { const a = Array.from({ length: NFL }, () => new THREE.Vector3(rnd(-34, 34), rnd(0.45, 0.95), rnd(-56, 4))); a.forEach(p => { if (Math.abs(p.x) < 3.2 && p.z > -10) p.x += 6 * Math.sign(p.x || 1); }); budPts.current = a; return a; }, []);
  const path = useMemo(() => Array.from({ length: NP }, (_, i) => { const z = -4 - i * 1.7; return { x: Math.sin(i * 0.33) * (2.2 + i * 0.09), z, s: rnd(0.28, 0.5), c: i % 3 === 0 ? '#ff9ae0' : i % 3 === 1 ? '#8affe8' : '#fff0a0' }; }), []);
  useEffect(() => {
    const d = new THREE.Object3D(), c = new THREE.Color();
    L.trees.forEach((t, i) => {
      d.rotation.set(0, rnd(0, 6), 0); d.position.set(t.x, t.h / 2, t.z); d.scale.set(t.r, t.h, t.r); d.updateMatrix(); tr.current.setMatrixAt(i, d.matrix);
      const R = rnd(5, 8); d.position.set(t.x, t.h + 0.5, t.z); d.scale.set(R, R * 0.75, R); d.updateMatrix(); ca.current.setMatrixAt(i, d.matrix); ca.current.setColorAt(i, c.set(pickOf(['#0e4a3a', '#115a48', '#164e5a', '#243a6a', '#2c2a6a', '#0f5a3a'])));
      d.position.set(t.x + rnd(-3, 3), t.h - 2, t.z + rnd(-3, 3)); d.scale.set(R * 0.7, R * 0.5, R * 0.7); d.updateMatrix(); cb.current.setMatrixAt(i, d.matrix); cb.current.setColorAt(i, c.set(pickOf(['#157a5a', '#1a6a6a', '#3a3a8a', '#126a4a'])));
    });
    [tr, ca, cb].forEach(r => { r.current.instanceMatrix.needsUpdate = true; if (r.current.instanceColor) r.current.instanceColor.needsUpdate = true; });
    L.vines.forEach((v, i) => { d.rotation.set(0, 0, 0); d.position.set(v.x, v.y - v.len / 2, v.z); d.scale.set(0.04, v.len, 0.04); d.updateMatrix(); vn.current.setMatrixAt(i, d.matrix); });
    vn.current.instanceMatrix.needsUpdate = true;
    for (let i = 0; i < NFR; i++) {   // glowing ferns
      const x = rnd(-38, 38), z = rnd(-64, 6); if (Math.abs(x) < 2.6 && z > -9) { d.scale.setScalar(0.0001); d.position.set(0, -99, 0); } else { const s = rnd(0.5, 1.2); d.rotation.set(rnd(-0.4, 0.4), rnd(0, 6), rnd(-0.4, 0.4)); d.position.set(x, s * 0.22, z); d.scale.set(0.1 * s, 0.5 * s, 0.1 * s); }
      d.updateMatrix(); fr.current.setMatrixAt(i, d.matrix); fr.current.setColorAt(i, c.set(pickOf(['#2affb0', '#1ad0c0', '#7aff8a', '#3ab0ff'])));
    }
    fr.current.instanceMatrix.needsUpdate = true; if (fr.current.instanceColor) fr.current.instanceColor.needsUpdate = true;
    buds.forEach((p, i) => {   // glowing bell flowers: a thin stem and a lit bud
      d.rotation.set(0, 0, 0); d.position.set(p.x, p.y / 2, p.z); d.scale.set(0.025, p.y, 0.025); d.updateMatrix(); st.current.setMatrixAt(i, d.matrix);
      d.position.set(p.x, p.y, p.z); d.scale.set(0.11, 0.15, 0.11); d.updateMatrix(); hd.current.setMatrixAt(i, d.matrix); hd.current.setColorAt(i, c.set(pickOf(['#ff7ad8', '#7ae8ff', '#c090ff', '#ffe27a', '#7affc8'])));
    });
    st.current.instanceMatrix.needsUpdate = true; hd.current.instanceMatrix.needsUpdate = true; if (hd.current.instanceColor) hd.current.instanceColor.needsUpdate = true;
    path.forEach((p, i) => { d.rotation.set(-PI / 2, 0, 0); d.position.set(p.x, 0.04, p.z); d.scale.setScalar(p.s); d.updateMatrix(); pa.current.setMatrixAt(i, d.matrix); pa.current.setColorAt(i, c.set(p.c)); d.position.set(p.x, 0.05, p.z); d.scale.setScalar(p.s * 3.4); d.updateMatrix(); pad.current.setMatrixAt(i, d.matrix); pad.current.setColorAt(i, c.set(p.c)); });
    pa.current.instanceMatrix.needsUpdate = true; pad.current.instanceMatrix.needsUpdate = true; if (pa.current.instanceColor) pa.current.instanceColor.needsUpdate = true; if (pad.current.instanceColor) pad.current.instanceColor.needsUpdate = true;
  }, [L, buds, path]);
  const bark = useMemo(() => barkTex(), []), moss = useMemo(() => mossTex(), []), glowTex = useMemo(() => radialTex('rgba(255,255,255,.55)'), []);
  return (<>
    <mesh rotation={[-PI / 2, 0, 0]} position={[0, 0, -30]}><planeGeometry args={[220, 170]} /><meshStandardMaterial map={moss} roughness={1} emissive="#0a5a44" emissiveIntensity={0.55} emissiveMap={moss} /></mesh>
    <instancedMesh ref={tr} args={[undefined, undefined, NT]} frustumCulled={false}><cylinderGeometry args={[0.55, 1, 1, 9]} /><meshStandardMaterial map={bark} roughness={1} emissive="#0a4a40" emissiveIntensity={0.35} emissiveMap={bark} /></instancedMesh>
    <instancedMesh ref={ca} args={[undefined, undefined, NT]} frustumCulled={false}><icosahedronGeometry args={[1, 1]} /><meshStandardMaterial roughness={1} flatShading emissive="#0a6a50" emissiveIntensity={0.4} /></instancedMesh>
    <instancedMesh ref={cb} args={[undefined, undefined, NT]} frustumCulled={false}><icosahedronGeometry args={[1, 1]} /><meshStandardMaterial roughness={1} flatShading emissive="#0a6a60" emissiveIntensity={0.4} /></instancedMesh>
    <instancedMesh ref={vn} args={[undefined, undefined, NV]} frustumCulled={false}><cylinderGeometry args={[1, 1, 1, 4]} /><meshBasicMaterial color="#3affc0" transparent opacity={0.7} /></instancedMesh>
    <instancedMesh ref={fr} args={[undefined, undefined, NFR]} frustumCulled={false}><coneGeometry args={[1, 1, 4]} /><meshBasicMaterial toneMapped={false} /></instancedMesh>
    <instancedMesh ref={st} args={[undefined, undefined, NFL]} frustumCulled={false}><cylinderGeometry args={[1, 1, 1, 4]} /><meshBasicMaterial color="#2a8a5a" /></instancedMesh>
    <instancedMesh ref={hd} args={[undefined, undefined, NFL]} frustumCulled={false}><sphereGeometry args={[1, 10, 8]} /><meshBasicMaterial toneMapped={false} /></instancedMesh>
    <instancedMesh ref={pad} args={[undefined, undefined, NP]} frustumCulled={false}><planeGeometry args={[1, 1]} /><meshBasicMaterial map={glowTex} transparent opacity={0.8} depthWrite={false} blending={ADD} /></instancedMesh>
    <instancedMesh ref={pa} args={[undefined, undefined, NP]} frustumCulled={false}><circleGeometry args={[1, 14]} /><meshBasicMaterial toneMapped={false} transparent opacity={0.9} /></instancedMesh>
    {L.lanterns.map((l, i) => <group key={i}><mesh position={[l.x, l.y + 1.6, l.z]}><cylinderGeometry args={[0.012, 0.012, 3.2, 3]} /><meshBasicMaterial color="#7a6a50" /></mesh><mesh position={[l.x, l.y, l.z]}><sphereGeometry args={[0.28, 10, 8]} /><meshBasicMaterial color="#ffd99a" toneMapped={false} /></mesh></group>)}
    <Glints pts={lanternPts} size={5.5} color="#ffc98a" pulse={0.1} />
    <Glints pts={vinePts} size={1.2} color="#7affd8" pulse={0.3} />
    <Glints pts={buds} size={1.35} color="#ffb8ee" pulse={0.2} />
    <MoonBeams />
    <Sparkles n={14} center={[0, 3.5, -22]} box={[40, 6, 34]} size={2.6} color="#9affea" rise={0.1} />
    <Sparkles n={12} center={[0, 4.5, -26]} box={[44, 7, 38]} size={2.4} color="#ff9ae0" rise={0.08} />
    <Sparkles n={10} center={[0, 4, -18]} box={[34, 6, 26]} size={2.2} color="#ffe9a0" rise={0.1} />
    <Sparkles n={34} center={[0, 7, -60]} box={[100, 14, 40]} size={5} color="#5affc8" rise={0.03} />
  </>);
}
