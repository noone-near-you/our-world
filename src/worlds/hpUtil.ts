import * as THREE from 'three';

/* shared helpers for the Hogwarts-inspired world (a fan-made gift: all models and textures are drawn in code) */
export const rnd = (a: number, b: number) => a + Math.random() * (b - a);
export const pickOf = <T,>(a: T[]) => a[Math.floor(Math.random() * a.length)];
export const house = { red: '#a81c1c', gold: '#e8b820', green: '#1a6a3a', silver: '#c8d0d8', blue: '#1a4aa0', bronze: '#a8783a', yellow: '#e8c020', black: '#1a1a1a' };

const cache: Record<string, THREE.CanvasTexture> = {};
const make = (key: string, w: number, h: number, draw: (x: CanvasRenderingContext2D) => void, repeat?: [number, number]) => {
  if (cache[key]) return cache[key];
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h; draw(cv.getContext('2d')!);
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(repeat[0], repeat[1]); }
  return (cache[key] = t);
};
export const radialTex = (inner: string, outer = 'rgba(0,0,0,0)') => make(`rad:${inner}:${outer}`, 128, 128, x => { const g = x.createRadialGradient(64, 64, 0, 64, 64, 64); g.addColorStop(0, inner); g.addColorStop(1, outer); x.fillStyle = g; x.fillRect(0, 0, 128, 128); });
/** big flagstones */
export const stoneTex = (a = '#5a554e', b = '#4a463f', rep: [number, number] = [20, 20]) => make(`stone:${a}:${b}:${rep}`, 256, 256, x => {
  x.fillStyle = a; x.fillRect(0, 0, 256, 256);
  for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) { x.fillStyle = (r + c) % 2 ? b : a; x.fillRect(c * 64 + 2, r * 64 + 2, 60, 60); x.fillStyle = `rgba(0,0,0,${0.05 + Math.random() * 0.08})`; x.fillRect(c * 64 + 2, r * 64 + 2, 60, 60); }
  x.strokeStyle = 'rgba(20,18,14,.55)'; x.lineWidth = 3; for (let i = 0; i <= 4; i++) { x.beginPath(); x.moveTo(i * 64, 0); x.lineTo(i * 64, 256); x.stroke(); x.beginPath(); x.moveTo(0, i * 64); x.lineTo(256, i * 64); x.stroke(); }
}, rep);
export const brickTex = (rep: [number, number] = [6, 3]) => make(`brick:${rep}`, 256, 256, x => {
  x.fillStyle = '#4a2a22'; x.fillRect(0, 0, 256, 256);
  for (let r = 0; r < 8; r++) for (let c = -1; c < 5; c++) { const ox = r % 2 ? 32 : 0; x.fillStyle = `rgb(${120 + Math.random() * 40},${52 + Math.random() * 24},${40 + Math.random() * 18})`; x.fillRect(c * 64 + ox + 2, r * 32 + 2, 60, 28); }
}, rep);
export const woodTex = (rep: [number, number] = [6, 6]) => make(`wood:${rep}`, 256, 256, x => {
  x.fillStyle = '#6a4630'; x.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 8; i++) { x.fillStyle = `rgba(${40 + Math.random() * 30},${20 + Math.random() * 14},10,${0.25 + Math.random() * 0.25})`; x.fillRect(0, i * 32 + 1, 256, 30); x.fillStyle = 'rgba(0,0,0,.4)'; x.fillRect(0, i * 32, 256, 2); }
}, rep);
export const grassTex = (rep: [number, number] = [14, 14]) => make(`grass:${rep}`, 128, 128, x => { x.fillStyle = '#2e5a2a'; x.fillRect(0, 0, 128, 128); for (let i = 0; i < 900; i++) { x.fillStyle = `rgba(${30 + Math.random() * 40},${80 + Math.random() * 60},${30 + Math.random() * 30},${0.35 + Math.random() * 0.4})`; x.fillRect(Math.random() * 128, Math.random() * 128, 1.5, 3 + Math.random() * 4); } }, rep);
/** enchanted ceiling: night sky with stars and thin clouds */
export const ceilingTex = () => make('ceiling', 1024, 512, x => {
  const g = x.createLinearGradient(0, 0, 0, 512); g.addColorStop(0, '#02030c'); g.addColorStop(1, '#101a3e'); x.fillStyle = g; x.fillRect(0, 0, 1024, 512);
  for (let i = 0; i < 700; i++) { x.fillStyle = `rgba(255,255,${210 + Math.random() * 45},${0.3 + Math.random() * 0.7})`; const s = Math.random() < 0.06 ? 2.4 : 1.2; x.fillRect(Math.random() * 1024, Math.random() * 512, s, s); }
  for (let i = 0; i < 18; i++) { const cx = Math.random() * 1024, cy = 150 + Math.random() * 320, gr = x.createRadialGradient(cx, cy, 0, cx, cy, 90 + Math.random() * 80); gr.addColorStop(0, 'rgba(150,170,255,.12)'); gr.addColorStop(1, 'rgba(150,170,255,0)'); x.fillStyle = gr; x.fillRect(cx - 200, cy - 200, 400, 400); }
});
export const starWindowTex = () => make('starwin', 128, 256, x => { const g = x.createLinearGradient(0, 0, 0, 256); g.addColorStop(0, '#0a1440'); g.addColorStop(1, '#2a3a8a'); x.fillStyle = g; x.fillRect(0, 0, 128, 256); for (let i = 0; i < 70; i++) { x.fillStyle = `rgba(255,255,255,${0.4 + Math.random() * 0.6})`; x.fillRect(Math.random() * 128, Math.random() * 256, 1.4, 1.4); } x.fillStyle = 'rgba(255,255,240,.95)'; x.beginPath(); x.arc(86, 56, 16, 0, 6.3); x.fill(); });
export const signTex = (text: string, bg = '#8a1a1a', fg = '#f4e6b8') => make(`sign:${text}:${bg}`, 256, 128, x => { x.fillStyle = bg; x.fillRect(0, 0, 256, 128); x.strokeStyle = fg; x.lineWidth = 6; x.strokeRect(8, 8, 240, 112); x.fillStyle = fg; x.font = 'bold 74px Georgia, serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(text, 128, 68); });


/** an enamel sign / banner: big serif line + optional small line, with a double border */
export const boardTex = (line1: string, line2 = '', bg = '#10241c', fg = '#f1e4b4') => make(`board:${line1}:${line2}:${bg}`, 1024, 384, x => {
  x.fillStyle = bg; x.fillRect(0, 0, 1024, 384);
  const g = x.createLinearGradient(0, 0, 0, 384); g.addColorStop(0, 'rgba(255,255,255,.10)'); g.addColorStop(1, 'rgba(0,0,0,.25)'); x.fillStyle = g; x.fillRect(0, 0, 1024, 384);
  x.strokeStyle = fg; x.lineWidth = 12; x.strokeRect(18, 18, 988, 348); x.lineWidth = 4; x.strokeRect(40, 40, 944, 304);
  x.fillStyle = fg; x.textAlign = 'center'; x.textBaseline = 'middle';
  if (line2) { x.font = 'bold 150px Georgia, serif'; x.fillText(line1, 512, 160); x.font = 'italic 60px Georgia, serif'; x.fillText(line2, 512, 285); }
  else { x.font = 'bold 190px Georgia, serif'; x.fillText(line1, 512, 195); }
});
/** a soft vertical sky gradient (top colour -> horizon colour) */
export const skyGradTex = (top: string, mid: string, bot: string) => make(`skygrad:${top}:${mid}:${bot}`, 8, 256, x => { const g = x.createLinearGradient(0, 0, 0, 256); g.addColorStop(0, top); g.addColorStop(0.55, mid); g.addColorStop(1, bot); x.fillStyle = g; x.fillRect(0, 0, 8, 256); });
