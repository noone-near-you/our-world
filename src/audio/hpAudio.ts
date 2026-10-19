import { get } from '../state/store';
import { getAudioCtx } from './audio';
import { startCrowd, stopCrowd, crowdCheer } from './proposalAudio';
import { stopHpTheme } from './hpTheme';
import { stopHpClip, hpClipActive } from './hpClips';   // HP-CLIP

/* ================= MAGIC-SCHOOL WORLD: audio =================
 * Everything is synthesized (no files needed): an original magical waltz (celesta, harp, strings, horns, timpani),
 * a steam-train whistle + chuffing wheels, owl hoots, wind, wand sparkles, a shop bell, and optional browser text-to-speech
 * voices for Hagrid, the wand-maker, the Headmaster… (the subtitles are always shown, the voices are a bonus). */
const mtof = (m: number) => 440 * Math.pow(2, (m - 69) / 12);
let noiseBuf: AudioBuffer | null = null;
const noise = (c: AudioContext) => {
  if (!noiseBuf) { noiseBuf = c.createBuffer(1, c.sampleRate * 2, c.sampleRate); const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
  return noiseBuf;
};
const on = () => get().soundOn;

/* ---------- shared buses ---------- */
let out: GainNode | null = null, verb: ConvolverNode | null = null;
function bus(c: AudioContext) {
  if (out) return out;
  out = c.createGain(); out.gain.value = 1; out.connect(c.destination);
  verb = c.createConvolver();
  const len = c.sampleRate * 2.6, ir = c.createBuffer(2, len, c.sampleRate);
  for (let ch = 0; ch < 2; ch++) { const d = ir.getChannelData(ch); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2.4); }
  verb.buffer = ir; const w = c.createGain(); w.gain.value = 0.5; verb.connect(w).connect(out);
  return out;
}
function nburst(c: AudioContext, o: AudioNode, t: number, dur: number, vol: number, freq: number, type: BiquadFilterType = 'bandpass', q = 0.8, attack = 0.004) {
  const s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
  s.buffer = noise(c); s.loop = true; f.type = type; f.frequency.value = freq; f.Q.value = q;
  g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + attack); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  s.connect(f).connect(g).connect(o); s.start(t, Math.random()); s.stop(t + dur + 0.05);
}
function tone(c: AudioContext, o: AudioNode, t: number, f0: number, f1: number, dur: number, vol: number, type: OscillatorType = 'sine', lp = 0, attack = 0.01) {
  const os = c.createOscillator(), g = c.createGain();
  os.type = type; os.frequency.setValueAtTime(f0, t); if (f1 !== f0) os.frequency.exponentialRampToValueAtTime(f1, t + dur);
  g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + attack); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  if (lp) { const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = lp; os.connect(f).connect(g); } else os.connect(g);
  g.connect(o); os.start(t); os.stop(t + dur + 0.05);
}

/* ---------- instruments ---------- */
function celesta(c: AudioContext, o: AudioNode, t: number, midi: number, dur: number, vol: number) {
  const f = mtof(midi), g = c.createGain();
  g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + 0.004); g.gain.exponentialRampToValueAtTime(0.0001, t + Math.max(0.5, dur * 1.4));
  for (const [m, a] of [[1, 1], [2.76, 0.22], [5.4, 0.08], [4, 0.18]] as [number, number][]) { const os = c.createOscillator(), og = c.createGain(); os.type = 'sine'; os.frequency.value = f * m; og.gain.value = a; os.connect(og).connect(g); os.start(t); os.stop(t + dur * 1.4 + 0.6); }
  g.connect(o);
  if (verb) g.connect(verb);
}
function harp(c: AudioContext, o: AudioNode, t: number, midi: number, vol: number) {
  const f = mtof(midi), g = c.createGain(), lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = Math.min(5000, f * 6);
  g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + 0.004); g.gain.exponentialRampToValueAtTime(0.0001, t + 1.1);
  for (const [m, a, ty] of [[1, 1, 'triangle'], [2, 0.25, 'sine'], [3, 0.08, 'sine']] as [number, number, OscillatorType][]) { const os = c.createOscillator(), og = c.createGain(); os.type = ty; os.frequency.value = f * m; og.gain.value = a; os.connect(og).connect(lp); os.start(t); os.stop(t + 1.2); }
  lp.connect(g).connect(o); if (verb) g.connect(verb);
}
function strings(c: AudioContext, o: AudioNode, t: number, midi: number, dur: number, vol: number, bright = 1500) {
  const g = c.createGain(), lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = bright;
  g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + dur * 0.4); g.gain.setValueAtTime(vol, t + dur * 0.75); g.gain.linearRampToValueAtTime(0.0001, t + dur + 0.5);
  for (const det of [-8, 8]) { const os = c.createOscillator(); os.type = 'sawtooth'; os.frequency.value = mtof(midi); os.detune.value = det; os.connect(lp); os.start(t); os.stop(t + dur + 0.6); }
  lp.connect(g).connect(o); if (verb) g.connect(verb);
}
function horn(c: AudioContext, o: AudioNode, t: number, midi: number, dur: number, vol: number) {
  const g = c.createGain(), lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.setValueAtTime(500, t); lp.frequency.linearRampToValueAtTime(1800, t + dur * 0.5);
  g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + 0.35); g.gain.setValueAtTime(vol, t + dur * 0.7); g.gain.linearRampToValueAtTime(0.0001, t + dur + 0.3);
  const os = c.createOscillator(); os.type = 'sawtooth'; os.frequency.value = mtof(midi); os.connect(lp); os.start(t); os.stop(t + dur + 0.4);
  lp.connect(g).connect(o); if (verb) g.connect(verb);
}
function timpani(c: AudioContext, o: AudioNode, t: number, vol: number) {
  tone(c, o, t, 120, 55, 0.7, vol, 'sine', 400, 0.003); nburst(c, o, t, 0.12, vol * 0.5, 300, 'lowpass', 0.7);
}

/* ---------- the score: an original waltz in E minor, 3 beats to the bar ---------- */
type Bar = { bass: number; pad: number[]; arp: number[]; mel: [number, number, number][] };
const BARS: Bar[] = [
  { bass: 40, pad: [52, 59, 64], arp: [52, 59, 64, 71], mel: [[0, 71, 1], [1, 76, 1], [2, 79, 1]] },
  { bass: 40, pad: [52, 59, 64], arp: [52, 59, 64, 71], mel: [[0, 78, 1.5], [1.5, 76, 0.5], [2, 74, 1]] },
  { bass: 36, pad: [55, 60, 64], arp: [48, 55, 60, 64], mel: [[0, 72, 1], [1, 76, 1], [2, 79, 1]] },
  { bass: 45, pad: [57, 60, 64], arp: [45, 52, 57, 60], mel: [[0, 81, 1.5], [1.5, 79, 0.5], [2, 76, 1]] },
  { bass: 47, pad: [51, 59, 63], arp: [47, 54, 59, 63], mel: [[0, 78, 1], [1, 75, 1], [2, 71, 1]] },
  { bass: 40, pad: [52, 59, 64], arp: [52, 59, 64, 71], mel: [[0, 76, 1.5], [1.5, 79, 0.5], [2, 83, 1]] },
  { bass: 45, pad: [57, 60, 64], arp: [45, 52, 57, 60], mel: [[0, 84, 1], [1, 83, 1], [2, 81, 1]] },
  { bass: 47, pad: [51, 59, 63], arp: [47, 54, 59, 63], mel: [[0, 83, 1.5], [1.5, 81, 0.5], [2, 76, 1]] },
];
const BEAT = 60 / 92;
let mTimer: number | null = null, mBus: GainNode | null = null, mBar = 0, mNext = 0, mInt = 0.35;
function scheduleBar(c: AudioContext, o: AudioNode, n: number, t: number) {
  const b = BARS[n % BARS.length], I = mInt;
  strings(c, o, t, b.bass + 12, BEAT * 3, 0.05 + I * 0.04); b.pad.forEach(m => strings(c, o, t, m, BEAT * 3, 0.03 + I * 0.035, 1300 + I * 1400));
  tone(c, o, t, mtof(b.bass), mtof(b.bass), BEAT * 2.6, 0.16 + I * 0.08, 'triangle', 380, 0.03);
  for (let k = 0; k < 6; k++) harp(c, o, t + k * BEAT * 0.5, b.arp[[0, 1, 2, 3, 2, 1][k]] + 12, 0.07);
  b.mel.forEach(([at, m, len]) => { celesta(c, o, t + at * BEAT, m + (n >= 8 ? 0 : 0), len * BEAT, 0.12); if (I > 0.5) horn(c, o, t + at * BEAT, m - 12, len * BEAT * 0.95, 0.045 * I); });
  if (I > 0.45) { timpani(c, o, t, 0.2 * I); if (I > 0.7) { timpani(c, o, t + BEAT * 2, 0.12 * I); } }
}
/** start (or retune) the film score. intensity: 0 soft … 1 big adventure */
export function startHpScore(intensity = 0.35, volume = 0.9) {
  mInt = intensity; if (hpClipActive()) volume = 0.0001;   // a theme clip is playing: stay silent
  if (mTimer !== null) { if (mBus) { const c = getAudioCtx(); mBus.gain.cancelScheduledValues(c.currentTime); mBus.gain.linearRampToValueAtTime(volume, c.currentTime + 1.2); } return; }
  const c = getAudioCtx(), o = bus(c), m = c.createGain();
  m.gain.value = 0.0001; m.gain.linearRampToValueAtTime(volume, c.currentTime + 2.5); m.connect(o); if (verb) m.connect(verb); mBus = m;
  mBar = 0; mNext = c.currentTime + 0.3;
  const tick = () => { while (mNext < c.currentTime + 0.5) { if (on()) scheduleBar(c, m, mBar, mNext); mBar++; mNext += BEAT * 3; } };
  tick(); mTimer = window.setInterval(tick, 120);
}
export function setHpScore(intensity: number, volume = 0.9) { mInt = intensity; if (hpClipActive()) volume = 0.0001; if (mBus) { const c = getAudioCtx(); mBus.gain.cancelScheduledValues(c.currentTime); mBus.gain.setValueAtTime(mBus.gain.value, c.currentTime); mBus.gain.linearRampToValueAtTime(volume, c.currentTime + 1.5); } }
export function stopHpScore(fade = 1.8) {
  if (mTimer === null) return;
  clearInterval(mTimer); mTimer = null;
  const m = mBus, c = getAudioCtx();
  if (m) { try { m.gain.cancelScheduledValues(c.currentTime); m.gain.setValueAtTime(m.gain.value, c.currentTime); m.gain.linearRampToValueAtTime(0.0001, c.currentTime + fade); } catch { /* */ } window.setTimeout(() => { try { m.disconnect(); } catch { /* */ } }, fade * 1000 + 600); }
  mBus = null;
}

/* ---------- steam train ---------- */
let trainTimer: number | null = null, trainSpeed = 0;
/** the steam whistle. long = the big "all aboard" blast, short = a quick toot */
export function hpWhistle(long = true) {
  if (!on()) return; const c = getAudioCtx(), o = bus(c), t = c.currentTime;
  const blast = (at: number, dur: number, vol: number) => {
    [233, 294, 349, 466].forEach((f, i) => {
      const g = c.createGain(), lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 1500;
      g.gain.setValueAtTime(0.0001, t + at); g.gain.linearRampToValueAtTime(vol * (i === 3 ? 0.5 : 1), t + at + 0.12); g.gain.setValueAtTime(vol * (i === 3 ? 0.5 : 1), t + at + dur * 0.8); g.gain.exponentialRampToValueAtTime(0.0001, t + at + dur);
      const os = c.createOscillator(); os.type = i % 2 ? 'square' : 'sawtooth'; os.frequency.setValueAtTime(f * 0.97, t + at); os.frequency.linearRampToValueAtTime(f, t + at + 0.15); os.connect(lp).connect(g).connect(o); if (verb) g.connect(verb); os.start(t + at); os.stop(t + at + dur + 0.05);
    });
    nburst(c, o, t + at, dur, vol * 0.5, 2400, 'highpass', 0.5, 0.1);
  };
  if (long) { blast(0, 1.9, 0.07); blast(2.15, 1.3, 0.06); } else blast(0, 0.55, 0.06);
}
export function hpSteam(dur = 2.4, vol = 0.12) { if (!on()) return; const c = getAudioCtx(), o = bus(c); nburst(c, o, c.currentTime, dur, vol, 3200, 'highpass', 0.4, 0.15); nburst(c, o, c.currentTime, dur, vol * 0.5, 1200, 'bandpass', 0.5, 0.2); }
/** wheels + chuffing, speed 0..1 (0 stops it) */
export function hpTrainSpeed(v: number) {
  trainSpeed = v;
  if (v <= 0.02) { if (trainTimer !== null) { clearTimeout(trainTimer); trainTimer = null; } return; }
  if (trainTimer !== null) return;
  const step = () => {
    if (trainSpeed <= 0.02) { trainTimer = null; return; }
    if (on()) {
      const c = getAudioCtx(), o = bus(c), t = c.currentTime, vol = 0.05 + trainSpeed * 0.07;
      nburst(c, o, t, 0.16, vol * 1.6, 700, 'bandpass', 0.6, 0.012); tone(c, o, t, 90, 50, 0.14, vol * 1.2, 'sine', 300, 0.004);   // chuff
      if (trainSpeed > 0.25) { nburst(c, o, t + 0.05, 0.03, vol * 0.7, 3000, 'bandpass', 3); nburst(c, o, t + 0.12, 0.03, vol * 0.6, 2600, 'bandpass', 3); }   // clickety-clack
    }
    trainTimer = window.setTimeout(step, (0.95 - 0.78 * Math.min(1, trainSpeed)) * 1000);
  };
  step();
}

/* ---------- owl ---------- */
export function hpOwl(kind: 'hoot' | 'screech' | 'flap' = 'hoot') {
  if (!on()) return; const c = getAudioCtx(), o = bus(c), t = c.currentTime;
  if (kind === 'hoot') { [0, 0.42].forEach((d, i) => { tone(c, o, t + d, 420 - i * 30, 330 - i * 30, 0.34, 0.16, 'sine', 900, 0.05); tone(c, o, t + d, 840 - i * 60, 660 - i * 60, 0.3, 0.04, 'sine', 1400, 0.05); }); }
  else if (kind === 'screech') { tone(c, o, t, 1500, 2700, 0.5, 0.07, 'sawtooth', 3200, 0.04); tone(c, o, t + 0.05, 1480, 2600, 0.45, 0.04, 'square', 3000, 0.04); }
  else { for (let k = 0; k < 4; k++) nburst(c, o, t + k * 0.14, 0.12, 0.05, 500, 'lowpass', 0.8, 0.02); }
}

/* ---------- wind (flying, high bridge) ---------- */
let windSrc: { g: GainNode; f: BiquadFilterNode; lfo: OscillatorNode } | null = null;
export function hpWind(level: number) {
  if (level <= 0.01) { if (windSrc) { const w = windSrc, c = getAudioCtx(); w.g.gain.linearRampToValueAtTime(0.0001, c.currentTime + 1); window.setTimeout(() => { try { w.lfo.stop(); w.g.disconnect(); } catch { /* */ } }, 1200); windSrc = null; } return; }
  if (!on()) return; const c = getAudioCtx();
  if (!windSrc) {
    const s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(), lfo = c.createOscillator(), lg = c.createGain();
    s.buffer = noise(c); s.loop = true; f.type = 'bandpass'; f.frequency.value = 520; f.Q.value = 0.7; g.gain.value = 0.0001; lfo.frequency.value = 0.18; lg.gain.value = 260; lfo.connect(lg).connect(f.frequency);
    s.connect(f).connect(g).connect(bus(c)); s.start(); lfo.start(); windSrc = { g, f, lfo };
  }
  windSrc.g.gain.cancelScheduledValues(c.currentTime); windSrc.g.gain.linearRampToValueAtTime(0.02 + 0.1 * level, c.currentTime + 1.2);
}

/* ---------- magic ---------- */
export function hpSparkle(n = 8) {
  if (!on()) return; const c = getAudioCtx(), o = bus(c), t = c.currentTime;
  for (let k = 0; k < n; k++) celesta(c, o, t + k * 0.07 + Math.random() * 0.05, 84 + [0, 2, 4, 7, 9, 12][Math.floor(Math.random() * 6)] + (k % 2) * 3, 0.3, 0.05);
}
export function hpWandChoose() {
  if (!on()) return; const c = getAudioCtx(), o = bus(c), t = c.currentTime;
  [64, 68, 71, 76].forEach((m, i) => strings(c, o, t + i * 0.06, m, 2.2, 0.05, 2600));
  tone(c, o, t, 300, 1800, 1.2, 0.05, 'sine', 3000, 0.4); nburst(c, o, t, 1.4, 0.05, 5000, 'highpass', 0.5, 0.6); hpSparkle(14);
}
export function hpWhoosh() { if (!on()) return; const c = getAudioCtx(), o = bus(c), t = c.currentTime; nburst(c, o, t, 0.9, 0.08, 900, 'bandpass', 0.6, 0.35); }
export function hpShopBell() { if (!on()) return; const c = getAudioCtx(), o = bus(c), t = c.currentTime; [2093, 2637, 3136].forEach((f, i) => tone(c, o, t + i * 0.09, f, f, 0.9, 0.05, 'sine', 0, 0.002)); }
export function hpPortal() { if (!on()) return; const c = getAudioCtx(), o = bus(c), t = c.currentTime; tone(c, o, t, 120, 900, 1.4, 0.08, 'sine', 2000, 0.3); nburst(c, o, t + 0.2, 1.2, 0.07, 2500, 'bandpass', 0.7, 0.5); hpSparkle(10); }
export function hpHallOn() { if (on()) startCrowd(); }
export function hpHallOff() { stopCrowd(); }
export function hpCheer() { if (on()) crowdCheer(); }
export function hpBroomLoop(level: number) { hpWind(level); }

/* ---------- voices (browser text-to-speech; silent if the device has none) ----------
 * - every character gets its own voice: men and women are told apart by the voice name, and each character takes a different voice of
 *   its gender when the device has several. Where the browser gives no gender hint at all, pitch alone keeps men deep and women high.
 * - lines are queued, never cut off: the next line waits until the current one has finished.
 * - the spoken text is re-spelled so the voice says "Hogwarts" and "Hermione" properly (the on-screen subtitle stays as written). */
type Gender = 'male' | 'female';
const VOICES: Record<string, { pitch: number; rate: number; gender: Gender }> = {
  hagrid:     { gender: 'male',   pitch: 0.1,  rate: 0.88 },   // huge, gruff
  snape:      { gender: 'male',   pitch: 0.3,  rate: 0.82 },   // slow, low, silky
  ollivander: { gender: 'male',   pitch: 0.5,  rate: 0.85 },   // old, soft, deep
  dumbledore: { gender: 'male',   pitch: 0.65, rate: 0.88 },   // warm, calm, deep
  nick:       { gender: 'male',   pitch: 0.85, rate: 0.92 },
  ron:        { gender: 'male',   pitch: 1.0,  rate: 1.05 },
  harry:      { gender: 'male',   pitch: 1.1,  rate: 1.0 },
  mcgonagall: { gender: 'female', pitch: 0.95, rate: 0.95 },   // stern, lower woman
  hermione:   { gender: 'female', pitch: 1.4,  rate: 1.08 },   // bright, quick
};
const FEMALE_RE = /female|woman|girl|zira|hazel|susan|samantha|karen|moira|tessa|fiona|victoria|serena|kate|allison|ava\b|joanna|salli|kendra|kimberly|ivy|amy|emma|libby|sonia|maisie|natasha|clara|heera|neerja|catherine|linda|heather|aria|jenny|michelle|nicole|olivia|google us english|x-(sfg|tpc|tpf|iob|iog|ena|enb)/i;
const MALE_RE = /(^|[^a-z])male([^a-z]|$)|david|mark\b|james|george|daniel|alex\b|fred|ryan|\bguy\b|thomas|oliver|arthur|rishi|gordon|ralph|matthew|aaron|bruce|eric|christopher|roger|brian|andrew|liam|connor|prabhat|ravi|hemant|davis|jason|tony|\bsam\b|x-(iol|iom|tpd|rjs|gba)/i;
const genderOf = (v: SpeechSynthesisVoice): Gender | '' => FEMALE_RE.test(v.name) ? 'female' : MALE_RE.test(v.name) ? 'male' : '';
const accentScore = (v: SpeechSynthesisVoice) => /en[-_]GB/i.test(v.lang) ? 3 : /en[-_](AU|IE|NZ|ZA|IN)/i.test(v.lang) ? 2 : /en[-_]US/i.test(v.lang) ? 1 : 0;

let voiceCache: { n: number; map: Record<string, { voice?: SpeechSynthesisVoice; sure: boolean }> } | null = null;
function voiceFor(who: string): { voice?: SpeechSynthesisVoice; sure: boolean } {
  const syn = window.speechSynthesis, all = syn.getVoices().filter(x => /^en/i.test(x.lang));
  if (!voiceCache || voiceCache.n !== all.length) {
    const sorted = [...all].sort((x, y) => accentScore(y) - accentScore(x) || Number(y.localService) - Number(x.localService) || x.name.localeCompare(y.name));
    const men = sorted.filter(x => genderOf(x) === 'male'), women = sorted.filter(x => genderOf(x) === 'female'), unknown = sorted.filter(x => !genderOf(x));
    const map: Record<string, { voice?: SpeechSynthesisVoice; sure: boolean }> = {};
    const seen = { male: 0, female: 0 };
    Object.keys(VOICES).forEach(k => {
      const g = VOICES[k].gender, known = g === 'male' ? men : women;
      // no voice of that gender known? borrow from the unnamed ones: women from the odd positions, men from the even ones, so they still differ
      const pool = known.length ? known : unknown.filter((_, i) => (g === 'female') === (i % 2 === 1));
      const fallback = pool.length ? pool : (known.length ? known : sorted);
      map[k] = { voice: fallback.length ? fallback[seen[g]++ % fallback.length] : undefined, sure: known.length > 0 };
    });
    voiceCache = { n: all.length, map };
  }
  return voiceCache.map[who] ?? { sure: false };
}
const canSpeak = () => typeof window !== 'undefined' && 'speechSynthesis' in window;
if (canSpeak()) { try { window.speechSynthesis.getVoices(); window.speechSynthesis.addEventListener?.('voiceschanged', () => { voiceCache = null; }); } catch { /* */ } }

/** what the voice actually reads: fixes names and Hagrid's accent, keeps pauses sensible */
const SAY: [RegExp, string][] = [
  [/[’‘]/g, "'"],
  [/\bHogwarts\b/gi, 'Hog warts'], [/\bHogsmeade\b/gi, 'Hogs meed'], [/\bHermione\b/gi, 'Her-my-oh-nee'], [/\bMcGonagall\b/gi, 'Mick-Gonnagal'],
  [/\bDumbledore\b/gi, 'Dumbledor'], [/\bOllivander\b/gi, 'Olivander'], [/\bGryffindor\b/gi, 'Griffin-dor'], [/\bSlytherin\b/gi, 'Slitherin'],
  [/\bQuidditch\b/gi, 'Kwidditch'], [/\bVoldemort\b/gi, 'Vol-de-mor'], [/\bWeasley\b/gi, 'Weezly'], [/\bDiagon\b/gi, 'Die-agon'], [/\bPatronus\b/gi, 'Pa-tro-nus'],
  [/\bFirs' years\b/gi, 'First years'], [/\bFirs'\b/gi, 'First'], [/\bKeeper o' Keys an' Grounds\b/gi, 'Keeper of Keys and Grounds'],
  [/\bYeh\b/gi, 'You'], [/\bfer\b/gi, 'for'], [/\bRigh'/gi, 'Right'], [/\bnex'/gi, 'next'], [/\bTol'/gi, 'Told'], [/\bdidn'(?!t)/gi, "didn't"], [/\ban'\b/gi, 'and'], [/\bo'\b/gi, 'of'],
  [/\s*[…]+\s*/g, ', '], [/\.{2,}/g, ', '], [/\s*[—–]+\s*/g, ', '], [/,\s*,/g, ','], [/,\s*([.!?])/g, '$1'], [/\s+/g, ' '],
];
const spoken = (t: string) => SAY.reduce((a, [re, to]) => a.replace(re, to), t).trim();

interface SayJob { who: string; text: string; holdMs: number; onStart?: () => void; onEnd?: () => void }
let queue: SayJob[] = [], talking = false, gen = 0, keep: SpeechSynthesisUtterance | null = null;
function pump() {
  if (talking) return; const job = queue.shift(); if (!job) return;
  talking = true; const my = gen; let over = false, guard = 0;
  const finish = () => { if (over) return; over = true; clearTimeout(guard); if (my !== gen) return; talking = false; keep = null; try { job.onEnd?.(); } catch { /* */ } window.setTimeout(() => { if (my === gen) pump(); }, 220); };
  try { job.onStart?.(); } catch { /* */ }
  const v = VOICES[job.who];
  if (!v || !on() || !canSpeak() || !job.text) { guard = window.setTimeout(finish, job.holdMs); return; }   // no voice (or sound off): just hold the subtitle
  try {
    const syn = window.speechSynthesis, u = new SpeechSynthesisUtterance(spoken(job.text)), pick = voiceFor(job.who);
    if (pick.voice) { u.voice = pick.voice; u.lang = pick.voice.lang; } else u.lang = 'en-GB';
    // when the device can't tell us a voice's gender, pitch has to carry it
    u.pitch = pick.sure ? v.pitch : v.gender === 'male' ? Math.min(v.pitch, 0.8) : Math.max(v.pitch, 1.3);
    u.rate = v.rate; u.volume = 1;
    u.onend = finish; u.onerror = finish; keep = u;                        // keep a reference, or Chrome may drop the "end" event
    guard = window.setTimeout(() => { try { syn.cancel(); } catch { /* */ } finish(); }, 3500 + job.text.length * 140 / v.rate);   // safety net if the voice stalls
    if (syn.paused) syn.resume();
    syn.speak(u);
  } catch { guard = window.setTimeout(finish, job.holdMs); }
}
/** queue one spoken line; onStart fires when its turn begins, onEnd when it has been said (holdMs = how long a silent line lasts) */
export function hpSay(who: string, text: string, holdMs = 2600, onStart?: () => void, onEnd?: () => void) { queue.push({ who, text, holdMs, onStart, onEnd }); pump(); }
export const hpSpeechBusy = () => talking || queue.length > 0;
export function hpSpeak(who: string, text: string) { hpSay(who, text); }
export function hpStopSpeak() { gen++; queue = []; talking = false; keep = null; try { if (canSpeak()) window.speechSynthesis.cancel(); } catch { /* */ } }

export function stopHpAudio() {
  stopHpClip(900); stopHpScore(1.2); stopHpTheme(1.2); hpTrainSpeed(0); hpWind(0); hpHallOff(); hpStopSpeak();
}
