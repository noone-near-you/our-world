import { get } from '../state/store';
import { unlockAudio } from './audio';
import { mediaUrl } from './media';
import { hpClipActive } from './hpClips';

/* =====================================================================================================
 *  YOUR OWN HARRY POTTER THEME  —  edit the three lines below
 *
 *  1. Put your mp3 in  public/music/hogwarts/   (e.g. public/music/hogwarts/theme.mp3)
 *     (or upload it to your media CDN under  music/hogwarts/  — see audio/media.ts)
 *  2. Write its path here:     film: '/music/hogwarts/theme.mp3'
 *
 *  film     plays during the whole opening film (King's Cross → train → castle tour).
 *           While it is set, the built-in generated score is switched off; the train, owl, wind and magic sounds stay.
 *  explore  optional: a different track for the free-roam part afterwards. Leave '' to keep the film track going, softer.
 *  volume   0 … 1   (the film track)       exploreVolume   0 … 1   (the free-roam part)
 *
 *  Leave `film` as '' to keep the built-in magical waltz.
 * ===================================================================================================== */
export const HP_THEME = {
  film: '',
  explore: '',
  volume: 0.85,
  exploreVolume: 0.45,
};

let el: HTMLAudioElement | null = null, fadeId: number | null = null;
export const hasHpTheme = () => !!HP_THEME.film;

function fadeTo(v: number, ms: number, then?: () => void) {
  if (fadeId !== null) clearInterval(fadeId);
  if (!el) return;
  const a = el, from = a.volume, t0 = Date.now();
  fadeId = window.setInterval(() => {
    const u = Math.min(1, (Date.now() - t0) / Math.max(1, ms));
    try { a.volume = Math.max(0, Math.min(1, from + (v - from) * u)); } catch { /* */ }
    if (u >= 1) { if (fadeId !== null) clearInterval(fadeId); fadeId = null; then?.(); }
  }, 40);
}
/** start a track (loops). Fades in. */
export function playHpTheme(file: string, volume = HP_THEME.volume) {
  if (!file || !get().soundOn) return;
  try {
    unlockAudio();
    if (!el) el = new Audio();
    el.loop = true; el.volume = 0; el.src = mediaUrl(file);
    void el.play().catch(() => { /* blocked until the next tap — harmless */ });
    fadeTo(hpClipActive() ? 0 : volume, 2200);   // a short theme clip is playing: stay silent until it ends
  } catch { /* no audio on this device */ }
}
export function setHpThemeVolume(v: number, ms = 1500) { fadeTo(v, ms); }
export function stopHpTheme(ms = 1200) {
  if (!el) return; const a = el;
  fadeTo(0, ms, () => { try { a.pause(); a.src = ''; } catch { /* */ } });
}
