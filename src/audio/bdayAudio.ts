import { get } from '../state/store';
import { getAudioCtx } from './audio';
import { crackerBuzz } from './haptics';

/* tiny synthesized sounds for the birthday drive: a soft engine hum and mountain wind (no files needed) */
let eng: { g: GainNode; o1: OscillatorNode; o2: OscillatorNode; lfo: OscillatorNode } | null = null;
export function engineHum(level = 0.5) {
  if (!get().soundOn) return; const c = getAudioCtx();
  if (eng) { eng.g.gain.setTargetAtTime(0.03 * level, c.currentTime, 0.4); eng.o1.frequency.setTargetAtTime(52 + level * 40, c.currentTime, 0.8); return; }
  const g = c.createGain(), lp = c.createBiquadFilter(), o1 = c.createOscillator(), o2 = c.createOscillator(), lfo = c.createOscillator(), lg = c.createGain();
  lp.type = 'lowpass'; lp.frequency.value = 260; g.gain.value = 0.0001; o1.type = 'sawtooth'; o2.type = 'triangle'; o1.frequency.value = 52 + level * 40; o2.frequency.value = 26 + level * 20; lfo.frequency.value = 9; lg.gain.value = 3;
  lfo.connect(lg).connect(o1.frequency); o1.connect(lp); o2.connect(lp); lp.connect(g).connect(c.destination); o1.start(); o2.start(); lfo.start(); g.gain.setTargetAtTime(0.03 * level, c.currentTime, 0.6);
  eng = { g, o1, o2, lfo };
}
export function engineStop() {
  if (!eng) return; const c = getAudioCtx(), e = eng; eng = null; try { e.g.gain.setTargetAtTime(0.0001, c.currentTime, 0.4); } catch { /* */ }
  setTimeout(() => { try { e.o1.stop(); e.o2.stop(); e.lfo.stop(); e.g.disconnect(); } catch { /* */ } }, 1800);
}
let wind: { g: GainNode; src: AudioBufferSourceNode; f: BiquadFilterNode } | null = null;
export function driveWind(level: number) {
  const c = getAudioCtx();
  if (wind) { wind.g.gain.setTargetAtTime(Math.max(0.0001, level * 0.1), c.currentTime, 0.6); if (level <= 0) { const w = wind; wind = null; setTimeout(() => { try { w.src.stop(); w.g.disconnect(); } catch { /* */ } }, 1800); } return; }
  if (!get().soundOn || level <= 0) return;
  const buf = c.createBuffer(1, c.sampleRate * 2, c.sampleRate), d = buf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  const src = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(), lfo = c.createOscillator(), lg = c.createGain();
  src.buffer = buf; src.loop = true; f.type = 'bandpass'; f.frequency.value = 700; f.Q.value = 0.5; g.gain.value = 0.0001; lfo.frequency.value = 0.2; lg.gain.value = 260; lfo.connect(lg).connect(f.frequency);
  src.connect(f).connect(g).connect(c.destination); src.start(); lfo.start(); g.gain.setTargetAtTime(level * 0.1, c.currentTime, 0.8); wind = { g, src, f };
}

/** lots of noisy firecrackers: a rattle of sharp cracks and pops */
export function crackers(ms = 6000) {
  crackerBuzz(ms);   // …and the phone rattles with them (haptics.ts)
  if (!get().soundOn) return; const c = getAudioCtx(), t0 = c.currentTime;
  const buf = c.createBuffer(1, c.sampleRate, c.sampleRate), d = buf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  let t = 0.02;
  while (t < ms / 1000) {
    const s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(), v = 0.12 + Math.random() * 0.22, at = t0 + t;
    s.buffer = buf; f.type = Math.random() < 0.5 ? 'highpass' : 'bandpass'; f.frequency.value = 1200 + Math.random() * 4200; f.Q.value = 0.8;
    g.gain.setValueAtTime(v, at); g.gain.exponentialRampToValueAtTime(0.0001, at + 0.05 + Math.random() * 0.12); s.connect(f).connect(g).connect(c.destination); s.start(at, Math.random() * 0.5); s.stop(at + 0.25);
    t += Math.random() < 0.3 ? 0.012 + Math.random() * 0.03 : 0.05 + Math.random() * 0.16;
  }
}
/** the golden gate swinging open: a deep rumble and a shimmering chord */
export function gateSfx() {
  if (!get().soundOn) return; const c = getAudioCtx(), t = c.currentTime;
  const o = c.createOscillator(), g = c.createGain(); o.type = 'sawtooth'; o.frequency.setValueAtTime(48, t); o.frequency.linearRampToValueAtTime(34, t + 4); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.09, t + 0.8); g.gain.linearRampToValueAtTime(0.0001, t + 4.5);
  const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 220; o.connect(lp).connect(g).connect(c.destination); o.start(t); o.stop(t + 4.6);
  [523, 659, 784, 1047, 1319].forEach((f, i) => { const q = c.createOscillator(), h = c.createGain(); q.type = 'sine'; q.frequency.value = f; const at = t + 1.6 + i * 0.16; h.gain.setValueAtTime(0.0001, at); h.gain.linearRampToValueAtTime(0.07, at + 0.05); h.gain.exponentialRampToValueAtTime(0.0001, at + 2.4); q.connect(h).connect(c.destination); q.start(at); q.stop(at + 2.5); });
}

/* ================= SOUND SLOT: little birds (tulip world "Little birds" button) =================
 * Drop your own bird sound into  public/sfx/  and name it  birds.mp3   (or change BIRDS_FILE below).
 * Pressing the button plays it (fades in, fades out when the birds leave). If the file is missing, the built-in garden birdsong is used instead. */
export const BIRDS_FILE = 'birds.mp3';
export const BIRDS_VOLUME = 0.8;   // 0..1
let birdsEl: HTMLAudioElement | null = null;
/** returns a promise: true if your file started playing, false if it is missing (so the caller can use the built-in sound) */
export function playBirdsFile(ms: number): Promise<boolean> {
  return new Promise(resolve => {
    if (!get().soundOn) { resolve(true); return; }
    stopBirdsFile();
    try {
      const el = new Audio(`/sfx/${BIRDS_FILE}`); birdsEl = el; el.loop = true; el.volume = 0;
      let done = false; const fail = () => { if (!done) { done = true; if (birdsEl === el) birdsEl = null; resolve(false); } };
      el.addEventListener('error', fail);
      el.addEventListener('playing', () => { if (done) return; done = true; resolve(true); fade(el, BIRDS_VOLUME, 1200); setTimeout(() => { if (birdsEl === el) { fade(el, 0, 2200); setTimeout(() => { if (birdsEl === el) stopBirdsFile(); }, 2300); } }, Math.max(1500, ms - 2200)); });
      const p = el.play(); if (p && typeof p.catch === 'function') p.catch(fail);
      setTimeout(fail, 1500);
    } catch { resolve(false); }
  });
}
export function stopBirdsFile() { const el = birdsEl; birdsEl = null; if (!el) return; try { el.pause(); el.src = ''; } catch { /* */ } }
function fade(el: HTMLAudioElement, to: number, ms: number) {
  const from = el.volume, t0 = performance.now();
  const step = () => { const u = Math.min(1, (performance.now() - t0) / ms); try { el.volume = Math.max(0, Math.min(1, from + (to - from) * u)); } catch { /* */ } if (u < 1 && el.src) requestAnimationFrame(step); };
  step();
}

/** the spell (Hogwarts world): a rising whoosh, a shimmering run of bell notes, a soft choir-like swell, and a bright chime when the heart bursts (~12 s) */
export function spellSfx() {
  if (!get().soundOn) return; const c = getAudioCtx(), t = c.currentTime;
  const buf = c.createBuffer(1, c.sampleRate * 2, c.sampleRate), dd = buf.getChannelData(0); for (let i = 0; i < dd.length; i++) dd[i] = Math.random() * 2 - 1;
  const ns = c.createBufferSource(), bp = c.createBiquadFilter(), ng = c.createGain(); ns.buffer = buf; ns.loop = true; bp.type = 'bandpass'; bp.Q.value = 1.2; bp.frequency.setValueAtTime(300, t); bp.frequency.exponentialRampToValueAtTime(3400, t + 2.4);
  ng.gain.setValueAtTime(0.0001, t); ng.gain.linearRampToValueAtTime(0.1, t + 1.6); ng.gain.exponentialRampToValueAtTime(0.0001, t + 3); ns.connect(bp).connect(ng).connect(c.destination); ns.start(t); ns.stop(t + 3.1);
  const bell = (f: number, at: number, v: number, len: number) => { const o = c.createOscillator(), o2 = c.createOscillator(), g = c.createGain(); o.type = 'sine'; o2.type = 'triangle'; o.frequency.value = f; o2.frequency.value = f * 2; g.gain.setValueAtTime(0.0001, at); g.gain.linearRampToValueAtTime(v, at + 0.03); g.gain.exponentialRampToValueAtTime(0.0001, at + len); o.connect(g); o2.connect(g); g.connect(c.destination); o.start(at); o2.start(at); o.stop(at + len + 0.1); o2.stop(at + len + 0.1); };
  [523, 659, 784, 988, 1175, 1319, 1568, 1976].forEach((f, i) => bell(f, t + 0.5 + i * 0.3, 0.055, 2.2));
  [392, 494, 587, 784].forEach((f, i) => bell(f, t + 4 + i * 0.5, 0.04, 3));
  [130.8, 196, 261.6].forEach(f => { const o = c.createOscillator(), g = c.createGain(); o.type = 'sine'; o.frequency.value = f; g.gain.setValueAtTime(0.0001, t + 1); g.gain.linearRampToValueAtTime(0.045, t + 5); g.gain.linearRampToValueAtTime(0.0001, t + 11.5); o.connect(g).connect(c.destination); o.start(t + 1); o.stop(t + 11.6); });
  [784, 988, 1175, 1568, 2093].forEach((f, i) => bell(f, t + 9.4 + i * 0.07, 0.06, 2.6));
}

/* ================= SOUND SLOT: the birthday celebration song (44 s) =================
 * Put your song at  public/music/birthday/birthday_song.mp3  (or change CELEBRATION_SONG_FILE).
 * It starts when he says "Let's celebrate you. Properly." inside the ceremony hall, the background theme is paused for it and comes back afterwards.
 * The whole show (camera, fireworks, balloons, waltz, text in the sky …) is timed to CELEBRATION_SECONDS — keep it equal to the song's length.
 * Volume: CELEBRATION_SONG_VOLUME (0..1). If the file is missing the show still runs, just without the song. */
export const CELEBRATION_SONG_FILE = '/music/birthday/birthday_song.mp3';
export const CELEBRATION_SECONDS = 44;
export const CELEBRATION_SONG_VOLUME = 0.55;
let songEl: HTMLAudioElement | null = null;
export function playCelebrationSong() {
  stopCelebrationSong(); if (!get().soundOn) return;
  try {
    const el = new Audio(CELEBRATION_SONG_FILE); songEl = el; el.volume = CELEBRATION_SONG_VOLUME; el.loop = false;
    const p = el.play(); if (p && typeof p.catch === 'function') p.catch(() => { if (songEl === el) songEl = null; });
    setTimeout(() => { if (songEl === el) fade(el, 0, 1800); }, Math.max(0, CELEBRATION_SECONDS * 1000 - 2000));   // a soft fade-out at the very end
  } catch { /* */ }
}
export function stopCelebrationSong() { const el = songEl; songEl = null; if (!el) return; try { el.pause(); el.src = ''; } catch { /* */ } }
