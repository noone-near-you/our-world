/**
 * GLOBAL FREEZE
 * -------------
 * freezeAll()   -> everything stops exactly where it is: timers, animation frames, Date.now / performance.now,
 *                  Web Audio, <audio>/<video>, speech, CSS animations & transitions.
 * unfreezeAll() -> everything carries on from the very same moment (nothing is skipped, nothing is missed).
 *
 * This file MUST be the first import in main.tsx so every library (three, react, ...) sees the patched globals.
 * `realSetTimeout` is exported for UI that has to keep running while the game is frozen (the 3-2-1 countdown).
 */

const w = window as any;

// ---------- originals ----------
const rSetTimeout = window.setTimeout.bind(window);
const rClearTimeout = window.clearTimeout.bind(window);
const rRAF = window.requestAnimationFrame.bind(window);
const rCAF = window.cancelAnimationFrame.bind(window);
const rDateNow = Date.now.bind(Date);
const rPerfNow = performance.now.bind(performance);

export const realSetTimeout = rSetTimeout;
export const realClearTimeout = rClearTimeout;

// ---------- virtual clock ----------
let frozen = false;
let frozeAtDate = 0;
let frozeAtPerf = 0;
let pausedDate = 0;   // total ms spent frozen (Date.now timeline)
let pausedPerf = 0;   // total ms spent frozen (performance.now timeline)

const vDate = () => (frozen ? frozeAtDate : rDateNow()) - pausedDate;
const vPerf = () => (frozen ? frozeAtPerf : rPerfNow()) - pausedPerf;

Date.now = vDate;
try { performance.now = vPerf; } catch { /* */ }

export const isFrozen = () => frozen;

// ---------- pausable timers ----------
interface T { fn: (...a: any[]) => void; args: any[]; delay: number; repeat: boolean; due: number; rem: number; real: number }
const timers = new Map<number, T>();
let nextTimerId = 1_000_000;

function arm(id: number, t: T, ms: number) {
  t.due = vPerf() + ms;
  t.real = rSetTimeout(() => fire(id), ms) as unknown as number;
}
function fire(id: number) {
  const t = timers.get(id);
  if (!t) return;
  t.real = 0;
  if (t.repeat) arm(id, t, t.delay); else timers.delete(id);
  t.fn(...t.args);
}
function addTimer(fn: any, delay: any, args: any[], repeat: boolean) {
  if (typeof fn !== 'function') return 0;
  const d = Math.max(0, Number(delay) || 0);
  const id = ++nextTimerId;
  const t: T = { fn, args, delay: repeat ? Math.max(4, d) : d, repeat, due: 0, rem: d, real: 0 };
  timers.set(id, t);
  if (frozen) t.rem = d; else arm(id, t, d);
  return id;
}
function clearTimer(id: any) {
  const t = timers.get(id as number);
  if (!t) return;
  if (t.real) rClearTimeout(t.real);
  timers.delete(id as number);
}
w.setTimeout = (fn: any, delay?: number, ...args: any[]) => addTimer(fn, delay, args, false);
w.setInterval = (fn: any, delay?: number, ...args: any[]) => addTimer(fn, delay, args, true);
w.clearTimeout = clearTimer;
w.clearInterval = clearTimer;

// ---------- pausable animation frames ----------
interface R { cb: FrameRequestCallback; real: number }
const rafs = new Map<number, R>();
let nextRafId = 0;
function scheduleRaf(id: number, e: R) {
  e.real = rRAF(ts => {
    e.real = 0;
    if (frozen) return;                 // stay in the map; re-scheduled on resume
    rafs.delete(id);
    e.cb(ts - pausedPerf);
  });
}
w.requestAnimationFrame = (cb: FrameRequestCallback) => {
  const id = ++nextRafId;
  const e: R = { cb, real: 0 };
  rafs.set(id, e);
  scheduleRaf(id, e);
  return id;
};
w.cancelAnimationFrame = (id: number) => {
  const e = rafs.get(id);
  if (!e) return;
  if (e.real) rCAF(e.real);
  rafs.delete(id);
};

// ---------- Web Audio ----------
const ctxs = new Set<AudioContext>();
const ctxWasRunning = new Set<AudioContext>();
const Orig: typeof AudioContext | undefined = w.AudioContext || w.webkitAudioContext;
if (Orig) {
  const origResume = Orig.prototype.resume;
  Orig.prototype.resume = function (this: AudioContext) {
    if (frozen) { ctxWasRunning.add(this); return Promise.resolve(); }   // nobody may restart sound while frozen
    return origResume.call(this);
  };
  class Tracked extends (Orig as any) {
    constructor(...a: any[]) { super(...a); ctxs.add(this as any); }
  }
  w.AudioContext = Tracked;
  if (w.webkitAudioContext) w.webkitAudioContext = Tracked;
}

// ---------- <audio> / <video> ----------
const mediaPaused = new Set<HTMLMediaElement>();
const origPlay = HTMLMediaElement.prototype.play;
HTMLMediaElement.prototype.play = function (this: HTMLMediaElement) {
  if (frozen) { mediaPaused.add(this); return Promise.resolve(); }      // wants to play while frozen: start on resume
  return origPlay.call(this);
};
const origPause = HTMLMediaElement.prototype.pause;
function allMedia() { return Array.from(document.querySelectorAll('audio,video')) as HTMLMediaElement[]; }
// `new Audio()` elements are not in the DOM, so track them too
const tracked = new Set<HTMLMediaElement>();
const OrigAudio = w.Audio;
w.Audio = function (this: any, src?: string) {
  const el: HTMLAudioElement = new OrigAudio(src);
  tracked.add(el);
  return el;
} as any;
w.Audio.prototype = OrigAudio.prototype;

// ---------- CSS / Web animations ----------
const animPaused = new Set<Animation>();
const inDialog = (a: Animation) => {
  const t = (a.effect as KeyframeEffect | null)?.target as Element | null;
  return !!t?.closest?.('.exit-overlay');
};

// ---------- freeze / unfreeze ----------
export function freezeAll() {
  if (frozen) return;
  const nowP = rPerfNow(), nowD = rDateNow();

  // timers: remember how long each had left
  timers.forEach(t => {
    if (t.real) { rClearTimeout(t.real); t.real = 0; }
    t.rem = Math.max(0, t.due - (nowP - pausedPerf));
  });
  frozen = true;
  frozeAtPerf = nowP;
  frozeAtDate = nowD;
  document.documentElement.setAttribute('data-frozen', '');

  // audio
  ctxs.forEach(c => {
    if (c.state === 'running') { ctxWasRunning.add(c); try { void c.suspend(); } catch { /* */ } }
  });
  const media = new Set<HTMLMediaElement>([...allMedia(), ...tracked]);
  media.forEach(m => { if (!m.paused && !m.ended) { mediaPaused.add(m); try { origPause.call(m); } catch { /* */ } } });
  try { if (window.speechSynthesis?.speaking) window.speechSynthesis.pause(); } catch { /* */ }

  // animations
  try {
    document.getAnimations().forEach(a => {
      if (a.playState === 'running' && !inDialog(a)) { animPaused.add(a); a.pause(); }
    });
  } catch { /* */ }
}

export function unfreezeAll() {
  if (!frozen) return;
  const nowP = rPerfNow(), nowD = rDateNow();
  pausedPerf += nowP - frozeAtPerf;
  pausedDate += nowD - frozeAtDate;
  frozen = false;
  document.documentElement.removeAttribute('data-frozen');

  // animations
  animPaused.forEach(a => { try { a.play(); } catch { /* */ } });
  animPaused.clear();

  // audio
  ctxWasRunning.forEach(c => { try { void Orig!.prototype.resume.call(c); } catch { /* */ } });
  ctxWasRunning.clear();
  mediaPaused.forEach(m => { try { void origPlay.call(m).catch(() => { /* */ }); } catch { /* */ } });
  mediaPaused.clear();
  try { if (window.speechSynthesis?.paused) window.speechSynthesis.resume(); } catch { /* */ }

  // timers: continue with exactly the time they had left
  timers.forEach((t, id) => { if (!t.real) arm(id, t, t.rem); });
  // animation frames
  rafs.forEach((e, id) => { if (!e.real) scheduleRaf(id, e); });
}
