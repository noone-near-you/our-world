import { get } from '../state/store';
import { getAudioCtx } from './audio';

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
