import { get } from '../state/store';
import { unlockAudio } from './audio';

/* =====================================================================================================
 *  SHORT THEME CLIPS for the magic-school world (HP-CLIP)
 *
 *  Put the mp3 files in   public/music/hogwarts/   (they are loaded from your own site, NOT from the CDN in media.ts)
 *    hedwigs_theme.mp3        ~17 s   → broom flight (film chapter "fly" is cut to exactly 17 s, and the free broom area loops one lap per 17 s)
 *    harry_potter_theme.mp3   ~18 s   → (a) right after the black "Let's visit the world of Harry Potter" screen, when the film opens
 *                                         (b) over the zoomed-out train / viaduct shot, ending as they reach Hogwarts station
 *  Set an `at…` flag to false to switch that spot off. Missing file = silently nothing happens.
 * ===================================================================================================== */
export const HP_CLIPS = {
  hedwig: { file: 'hogwarts/hedwigs_theme.mp3', volume: 0.9, seconds: 17 },
  potter: { file: 'hogwarts/harry_potter_theme.mp3', volume: 0.9, seconds: 18 },
  potterAtOpening: true,    // the film's first shot (King's Cross), straight after the black screen
  potterAtTrain: true,      // the very zoomed-out train / viaduct shot just before arriving at Hogwarts station
  trainStartSec: 16,        // seconds into the viaduct chapter (34 s long) when the 18 s theme starts → it ends with the chapter
};

const url = (f: string) => `${(import.meta.env.BASE_URL || '/').replace(/\/?$/, '/')}${f}`;
let el: HTMLAudioElement | null = null, fade: number | null = null, endCb: (() => void) | null = null, active = false;
/** true while a theme clip is playing: all the other Hogwarts music (generated score, your film theme) must stay silent */
export const hpClipActive = () => active;

const finish = () => { active = false; const f = endCb; endCb = null; f?.(); };
const ramp = (v: number, ms: number, then?: () => void) => {
  if (fade !== null) clearInterval(fade);
  if (!el) return then?.();
  const a = el, from = a.volume, t0 = Date.now();
  fade = window.setInterval(() => {
    const u = Math.min(1, (Date.now() - t0) / Math.max(1, ms));
    try { a.volume = Math.max(0, Math.min(1, from + (v - from) * u)); } catch { /* */ }
    if (u >= 1) { if (fade !== null) clearInterval(fade); fade = null; then?.(); }
  }, 40);
};

/** play a clip once (or looping). onStart fires when sound really begins, onEnd when it ends / fails / is stopped (use them to duck other music). */
export function playHpClip(file: string, volume: number, o: { loop?: boolean; onStart?: () => void; onEnd?: () => void } = {}) {
  stopHpClip(0);
  if (!get().soundOn) return;
  try {
    unlockAudio();
    const a = el = new Audio(url(file));
    active = true; a.loop = !!o.loop; a.volume = Math.max(0, Math.min(1, volume)); endCb = o.onEnd ?? null;
    a.onplaying = () => { if (el === a) o.onStart?.(); };
    a.onpause = () => { if (el === a && !a.ended && active) void a.play().catch(() => { /* */ }); };   // the phone paused it (audio focus): carry on
    a.onended = () => { if (el === a) { el = null; finish(); } };
    a.onerror = () => { if (el === a) { el = null; finish(); } };
    void a.play().catch(() => { if (el === a) { el = null; finish(); } });
  } catch { finish(); }
}
/** stop whatever clip is playing (fades out) */
export function stopHpClip(ms = 600) {
  const a = el; if (!a) { finish(); return; }
  el = null;
  const done = () => { try { a.pause(); a.src = ''; } catch { /* */ } finish(); };
  if (ms <= 0) { if (fade !== null) clearInterval(fade); fade = null; done(); return; }
  el = a; ramp(0, ms, () => { if (el === a) el = null; done(); });
}
