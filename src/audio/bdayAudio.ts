import { get } from '../state/store';
import { getAudioCtx, sfxOut } from './audio';
import { preload, cachedUrl, hold, unhold, drop } from './preload';

/* tiny synthesized sounds for the birthday drive: a soft engine hum and mountain wind (no files needed) */
let eng: { g: GainNode; o1: OscillatorNode; o2: OscillatorNode; lfo: OscillatorNode } | null = null;
export function engineHum(level = 0.5) {
  if (!get().soundOn) return; const c = getAudioCtx();
  if (eng) { eng.g.gain.setTargetAtTime(0.11 * level, c.currentTime, 0.4); eng.o1.frequency.setTargetAtTime(52 + level * 40, c.currentTime, 0.8); return; }
  const g = c.createGain(), lp = c.createBiquadFilter(), o1 = c.createOscillator(), o2 = c.createOscillator(), lfo = c.createOscillator(), lg = c.createGain();
  lp.type = 'lowpass'; lp.frequency.value = 200; g.gain.value = 0.0001; o1.type = 'triangle'; o2.type = 'triangle'; o1.frequency.value = 52 + level * 40; o2.frequency.value = 26 + level * 20; lfo.frequency.value = 9; lg.gain.value = 1;
  lfo.connect(lg).connect(o1.frequency); o1.connect(lp); o2.connect(lp); lp.connect(g).connect(c.destination); o1.start(); o2.start(); lfo.start(); g.gain.setTargetAtTime(0.11 * level, c.currentTime, 0.6);
  eng = { g, o1, o2, lfo };
}
export function engineStop() {
  if (!eng) return; const c = getAudioCtx(), e = eng; eng = null; try { e.g.gain.setTargetAtTime(0.0001, c.currentTime, 0.4); } catch { /* */ }
  setTimeout(() => { try { e.o1.stop(); e.o2.stop(); e.lfo.stop(); e.g.disconnect(); } catch { /* */ } }, 1800);
}
/** the wind / hiss noise is REMOVED (it sounded like a radio fault): kept as an empty function so every caller still works */
export function driveWind(_level: number) { /* removed */ }

/** lots of noisy firecrackers: a rattle of sharp cracks and pops */
let crkBus: GainNode | null = null, crkIv = 0, crkEnd = 0, crkGate: (() => boolean) | null = null;
/** the crackers are only heard while the sky is showing fireworks: the gate (set from story/bday.ts) says whether they are on; otherwise they fade out and return when the sky lights up again */
export function setCrackerGate(fn: () => boolean) { crkGate = fn; }
export function stopCrackers(ms = 500) { crkEnd = 0; if (!crkBus) return; try { const c = getAudioCtx(); crkBus.gain.cancelScheduledValues(c.currentTime); crkBus.gain.setTargetAtTime(0, c.currentTime, ms / 3000); } catch { /* */ } }
export function crackers(ms = 6000) {
  if (!get().soundOn) return; const c = getAudioCtx(), t0 = c.currentTime;
  if (!crkBus) { crkBus = c.createGain(); crkBus.connect(sfxOut()); }
  const bus = crkBus; bus.gain.cancelScheduledValues(t0); bus.gain.setTargetAtTime(!crkGate || crkGate() ? 1 : 0, t0, 0.05); crkEnd = Math.max(crkEnd, Date.now() + ms);
  clearInterval(crkIv); crkIv = window.setInterval(() => {   // follows the sky while the crackers play
    if (Date.now() > crkEnd + 400) { clearInterval(crkIv); return; }
    try { bus.gain.setTargetAtTime(!crkGate || crkGate() ? 1 : 0, c.currentTime, 0.25); } catch { /* */ }
  }, 150);
  const buf = c.createBuffer(1, c.sampleRate, c.sampleRate), d = buf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  let t = 0.02;
  while (t < ms / 1000) {
    const s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(), v = 0.12 + Math.random() * 0.22, at = t0 + t;
    s.buffer = buf; f.type = Math.random() < 0.5 ? 'highpass' : 'bandpass'; f.frequency.value = 1200 + Math.random() * 4200; f.Q.value = 0.8;
    g.gain.setValueAtTime(v, at); g.gain.exponentialRampToValueAtTime(0.0001, at + 0.05 + Math.random() * 0.12); s.connect(f).connect(g).connect(bus); s.start(at, Math.random() * 0.5); s.stop(at + 0.25);
    t += Math.random() < 0.3 ? 0.012 + Math.random() * 0.03 : 0.05 + Math.random() * 0.16;
  }
}
/** the golden gate swinging open: a deep rumble and a shimmering chord */
export function gateSfx() {
  if (!get().soundOn) return; const c = getAudioCtx(), t = c.currentTime;
  const o = c.createOscillator(), g = c.createGain(); o.type = 'sawtooth'; o.frequency.setValueAtTime(48, t); o.frequency.linearRampToValueAtTime(34, t + 4); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.09, t + 0.8); g.gain.linearRampToValueAtTime(0.0001, t + 4.5);
  const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 220; o.connect(lp).connect(g).connect(sfxOut()); o.start(t); o.stop(t + 4.6);
  [523, 659, 784, 1047, 1319].forEach((f, i) => { const q = c.createOscillator(), h = c.createGain(); q.type = 'sine'; q.frequency.value = f; const at = t + 1.6 + i * 0.16; h.gain.setValueAtTime(0.0001, at); h.gain.linearRampToValueAtTime(0.07, at + 0.05); h.gain.exponentialRampToValueAtTime(0.0001, at + 2.4); q.connect(h).connect(sfxOut()); q.start(at); q.stop(at + 2.5); });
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
  ng.gain.setValueAtTime(0.0001, t); ng.gain.linearRampToValueAtTime(0.1, t + 1.6); ng.gain.exponentialRampToValueAtTime(0.0001, t + 3); ns.connect(bp).connect(ng).connect(sfxOut()); ns.start(t); ns.stop(t + 3.1);
  const bell = (f: number, at: number, v: number, len: number) => { const o = c.createOscillator(), o2 = c.createOscillator(), g = c.createGain(); o.type = 'sine'; o2.type = 'triangle'; o.frequency.value = f; o2.frequency.value = f * 2; g.gain.setValueAtTime(0.0001, at); g.gain.linearRampToValueAtTime(v, at + 0.03); g.gain.exponentialRampToValueAtTime(0.0001, at + len); o.connect(g); o2.connect(g); g.connect(sfxOut()); o.start(at); o2.start(at); o.stop(at + len + 0.1); o2.stop(at + len + 0.1); };
  [523, 659, 784, 988, 1175, 1319, 1568, 1976].forEach((f, i) => bell(f, t + 0.5 + i * 0.3, 0.055, 2.2));
  [392, 494, 587, 784].forEach((f, i) => bell(f, t + 4 + i * 0.5, 0.04, 3));
  [130.8, 196, 261.6].forEach(f => { const o = c.createOscillator(), g = c.createGain(); o.type = 'sine'; o.frequency.value = f; g.gain.setValueAtTime(0.0001, t + 1); g.gain.linearRampToValueAtTime(0.045, t + 5); g.gain.linearRampToValueAtTime(0.0001, t + 11.5); o.connect(g).connect(sfxOut()); o.start(t + 1); o.stop(t + 11.6); });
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
/** fetch the song into memory ahead of time (called when they arrive at the hall) */
export function warmCelebrationSong() { void preload(CELEBRATION_SONG_FILE, 9, true); }
export function playCelebrationSong() {
  halt(); if (!get().soundOn) return;
  try {
    hold(CELEBRATION_SONG_FILE, true);
    const el = new Audio(cachedUrl(CELEBRATION_SONG_FILE, true) ?? CELEBRATION_SONG_FILE); songEl = el; el.volume = 0; el.loop = false;
    const p = el.play(); if (p && typeof p.catch === 'function') p.catch(() => { if (songEl === el) songEl = null; });
    fade(el, CELEBRATION_SONG_VOLUME, 700);   // a short fade-in, so a late start never begins with a jolt
    setTimeout(() => { if (songEl === el) fade(el, 0, 1800); }, Math.max(0, CELEBRATION_SECONDS * 1000 - 2000));   // a soft fade-out at the very end
  } catch { /* */ }
}
function halt() { const el = songEl; songEl = null; unhold(CELEBRATION_SONG_FILE, true); if (!el) return; try { el.pause(); el.src = ''; } catch { /* */ } }
/** stop it and throw its memory copy away (it has been used) */
export function stopCelebrationSong() { halt(); drop(CELEBRATION_SONG_FILE, true); }

/* ================= SOUND SLOT: the sakura ending song =================
 * Die With A Smile plays over the whole sakura ending (the kiss under the tree, the night sky and fireworks), on top of the sakura theme (BDAY_THEMES.sakura in music.ts).
 * File: public/music/birthday/die_with_a_smile.mp3 (or the same path in the media repo). Missing file = just the theme. */
export const SAKURA_SONG_FILE = '/music/birthday/die_with_a_smile.mp3';
export const SAKURA_SONG_VOLUME = 0.8;
let sakEl: HTMLAudioElement | null = null;
export function warmSakuraSong() { void preload(SAKURA_SONG_FILE, 9, true); }
export function playSakuraSong() {
  stopSakuraSong(0); if (!get().soundOn) return;
  try {
    hold(SAKURA_SONG_FILE, true);
    const el = new Audio(cachedUrl(SAKURA_SONG_FILE, true) ?? SAKURA_SONG_FILE); sakEl = el; el.volume = 0; el.loop = false;
    const p = el.play(); if (p && typeof p.catch === 'function') p.catch(() => { if (sakEl === el) sakEl = null; });
    fade(el, SAKURA_SONG_VOLUME, 1800);
  } catch { /* */ }
}
/** fade it out (ms) and let it go */
export function stopSakuraSong(ms = 2500) {
  const el = sakEl; sakEl = null; if (!el) return; unhold(SAKURA_SONG_FILE, true);
  if (ms <= 0) { try { el.pause(); el.src = ''; } catch { /* */ } return; }
  fade(el, 0, ms); setTimeout(() => { try { el.pause(); el.src = ''; } catch { /* */ } }, ms + 100);
}

/* ================= SOUND SLOTS: the horn buttons (car "drive" and bike "ride") =================
 * Put your own horn sounds in  public/sfx/  with these names (or change the names / volumes below):
 *     car_horn.mp3    → the CAR horn   (one honk or a double "beep-beep", up to ~2 s)
 *     bike_horn.mp3   → the BIKE horn  (one short "peep", up to ~1.5 s)
 * If a file is missing, a small built-in horn sound is played instead, so the button is never silent. */
export const HORN_FILES = { car: 'car_horn.mp3', bike: 'bike_horn.mp3' };
export const HORN_VOLUME = { car: 0.9, bike: 0.9 };    // 0..1
export const HORN_MAX_SECONDS = { car: 2.2, bike: 1.6 };   // each press is cut after this long
let hornEl: HTMLAudioElement | null = null, hornCut = 0;
function hornSynth(kind: 'car' | 'bike') {
  const c = getAudioCtx(), t = c.currentTime, out = c.destination;
  const beep = (at: number, len: number, f: number) => { for (const [mult, v] of [[1, 0.16], [1.26, 0.12], [2, 0.05]] as [number, number][]) { const o = c.createOscillator(), g = c.createGain(); o.type = 'sawtooth'; o.frequency.value = f * mult; g.gain.setValueAtTime(0.0001, at); g.gain.linearRampToValueAtTime(v, at + 0.02); g.gain.setValueAtTime(v, at + len - 0.04); g.gain.linearRampToValueAtTime(0.0001, at + len); const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 2400; o.connect(lp).connect(g).connect(out); o.start(at); o.stop(at + len + 0.05); } };
  if (kind === 'car') { beep(t, 0.28, 420); beep(t + 0.36, 0.5, 420); } else { beep(t, 0.2, 780); }
}
/** the horn button: your file if it exists, the built-in sound if not */
export function playHorn(kind: 'car' | 'bike') {
  if (!get().soundOn) return;
  try { if (hornEl) { hornEl.pause(); hornEl.src = ''; hornEl = null; } window.clearTimeout(hornCut); } catch { /* */ }
  let fell = false; const fallback = () => { if (fell) return; fell = true; if (hornEl === el) hornEl = null; try { hornSynth(kind); } catch { /* */ } };
  const el = new Audio(`/sfx/${HORN_FILES[kind]}`); hornEl = el; el.volume = HORN_VOLUME[kind];
  el.addEventListener('error', fallback);
  el.addEventListener('playing', () => { hornCut = window.setTimeout(() => { if (hornEl === el) { fade(el, 0, 160); window.setTimeout(() => { if (hornEl === el) { try { el.pause(); } catch { /* */ } hornEl = null; } }, 200); } }, HORN_MAX_SECONDS[kind] * 1000); });
  const p = el.play(); if (p && typeof p.catch === 'function') p.catch(fallback);
}
