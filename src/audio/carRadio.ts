import { useSyncExternalStore } from 'react';
import { get } from '../state/store';
import { mediaUrl, mediaFallbackUrl } from './media';
import { preload, cachedUrl, hold, unhold, drop } from './preload';
import { isMusicMuted, setThemeDuck } from './music';

/* ================= THE CAR RADIO (birthday drive) =================
 * Like the radio in a GTA car: the moment they get in, a playlist starts, a "Now playing" card slides in at every new track, and she can
 * skip to the next/previous song, pause, or switch it off. It plays only while they travel (house → mountain road → the great loop) and melts away
 * when they reach the valley of flowers.
 *
 * ADD YOUR SONGS HERE — put the mp3 files in  public/music/car/  (or in the same media repo/CDN folder `music/car/` that your other songs use,
 * see src/audio/media.ts) and list them below:
 *     { name: 'Golden Hour', artist: 'JVKE', file: '/music/car/Golden Hour.mp3' },
 * No songs listed = no radio (the built-in romantic music plays instead, as before). */
export type RadioTrack = { name: string; artist?: string; file: string };
export const CAR_SONGS: RadioTrack[] = [
  { name: 'Night Changes', artist: 'One Direction', file: '/music/car/Night_Changes.mp3' },
  { name: 'When You Love Someone', artist: 'Bryan Adams', file: '/music/car/When You Love Someone.mp3' },
  { name: 'At My Worst', artist: 'Pink Sweats', file: '/music/car/At My Worst.mp3' },
  { name: 'Dear Future Husband', artist: 'Meghan Trainor', file: '/music/car/Dear Future Husband.mp3' },
  { name: 'Haan Ke Haan', artist: 'Monali Thakur', file: '/music/car/Haan Ke Haan.mp3' },
  { name: 'Cant Help falling in Love', artist: 'Elvis Presley', file: '/music/car/Cant Help Falling In Love.mp3' },
];
export const CAR_RADIO_VOLUME = 0.15;   // 0..1
/** the scenes in which they are travelling (the radio is on and its buttons show) */
export const TRAVEL_SCENES = ['house', 'drive', 'loop', 'lavender', 'cliff', 'village', 'wisteria'];

type RS = { on: boolean; playing: boolean; idx: number; toast: number };
let st: RS = { on: false, playing: false, idx: 0, toast: 0 };
const subs = new Set<() => void>();
const push = (p: Partial<RS>) => { st = { ...st, ...p }; subs.forEach(f => f()); };
export const useRadio = () => useSyncExternalStore(f => { subs.add(f); return () => { subs.delete(f); }; }, () => st);

const list = () => CAR_SONGS.filter(s => s.file);
export const radioAvailable = () => list().length > 0;
/** fetch the first radio songs into memory ahead of the drive */
export function warmRadio(n = 2) { list().slice(0, n).forEach((t, i) => { void preload(t.file, 6 - i * 0.1); }); }
export const radioTrack = (i = st.idx) => list()[i];

let heldSong: string | null = null, el: HTMLAudioElement | null = null, fadeIv = 0, watch = 0, tok = 0, paused = false;
const fadeTo = (a: HTMLAudioElement, to: number, ms: number, done?: () => void) => {
  clearInterval(fadeIv); const v0 = a.volume, t0 = Date.now();
  fadeIv = window.setInterval(() => { const u = Math.min(1, (Date.now() - t0) / ms); try { a.volume = Math.max(0, Math.min(1, v0 + (to - v0) * u)); } catch { /* */ } if (u >= 1) { clearInterval(fadeIv); done?.(); } }, 40);
};
function load(i: number, announce = true) {
  const L = list(); if (!L.length) return; const my = ++tok;
  const idx = ((i % L.length) + L.length) % L.length; push({ idx, toast: announce ? Date.now() : st.toast });
  if (!el) { el = new Audio(); el.preload = 'auto'; el.crossOrigin = 'anonymous'; el.volume = 0; }
  const a = el; a.onended = () => { if (my === tok) load(st.idx + 1); }; a.onplaying = () => push({ playing: true }); a.onpause = () => push({ playing: false });
  a.onerror = () => { const alt = mediaFallbackUrl(a.src); if (my === tok && alt) { a.src = alt; void a.play().catch(() => { /* */ }); return; } if (my === tok && L.length > 1) setTimeout(() => { if (my === tok) load(idx + 1, false); }, 400); };   // a missing file: skip to the next one
  const file = L[idx].file;
  if (heldSong && heldSong !== file) { unhold(heldSong); drop(heldSong); }   // the song that has been played is thrown out of memory
  try { a.pause(); a.src = cachedUrl(file) ?? mediaUrl(file); a.currentTime = 0; a.volume = 0; } catch { /* */ }
  if (heldSong !== file) { hold(file); heldSong = file; }
  void preload(file, 7); if (L.length > 1) window.setTimeout(() => { if (my === tok) void preload(L[(idx + 1) % L.length].file, 5); }, 25000);   // this one (if it is not in memory yet); the NEXT one is read in only 25 s later, never at the moment the song changes (that is when the road needs every frame)
  if (isMusicMuted() || !get().soundOn) return;
  const p = a.play(); if (p && typeof p.catch === 'function') p.catch(() => { /* blocked: stays paused, the button starts it */ });
  fadeTo(a, CAR_RADIO_VOLUME, 1400);
}
/** switch the radio on (called when they get in the car) */
export function startRadio() {
  if (st.on) return false;
  push({ on: true }); if (!radioAvailable()) return true;   // (no songs listed yet: the panel still shows, with a hint)
  setThemeDuck(true); load(0);   // outside.mp3 keeps playing, softly, under the songs
  clearInterval(watch); watch = window.setInterval(() => {   // follows the mute button / sound switch
    if (!el || !st.on) return; const quiet = isMusicMuted() || !get().soundOn;
    if (quiet && !el.paused) { try { el.pause(); } catch { /* */ } }
    else if (!quiet && el.paused && !paused && el.src) { const p = el.play(); if (p && typeof p.catch === 'function') p.catch(() => { /* */ }); fadeTo(el, CAR_RADIO_VOLUME, 800); }
  }, 500);
  return true;
}
export function radioNext(d = 1) { if (!st.on) return; paused = false; load(st.idx + d); }
export function radioToggle() {
  if (!st.on || !el) return;
  if (el.paused) { paused = false; const p = el.play(); if (p && typeof p.catch === 'function') p.catch(() => { /* */ }); fadeTo(el, CAR_RADIO_VOLUME, 600); }
  else { paused = true; fadeTo(el, 0, 400, () => { try { el?.pause(); } catch { /* */ } }); }
}
/** switch the radio off (leaving the road, skipping, or the button) */
export function stopRadio(ms = 1400) {
  clearInterval(watch); tok++; setThemeDuck(false);
  if (st.on) { if (heldSong) { unhold(heldSong); heldSong = null; } for (const t of list()) drop(t.file); }   // the drive is over: all the radio songs leave memory
  const a = el; if (!st.on && !a) return; paused = false; push({ on: false, playing: false });
  if (!a) return; if (a.paused) { try { a.src = ''; } catch { /* */ } return; }
  fadeTo(a, 0, ms, () => { try { a.pause(); a.src = ''; } catch { /* */ } });
}
export const radioIsOn = () => st.on && radioAvailable();
