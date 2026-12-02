/* =====================================================================================================
 *  PHONE VIBRATION — fireworks and firecrackers shake the phone in sync with their sound.
 *
 *  Works in Chrome / Edge / Firefox on Android (after she has tapped the screen once, which the game needs anyway).
 *  iPhones (Safari) do not allow web pages to vibrate — nothing happens there, and nothing breaks.
 *
 *  To switch it off:  set HAPTICS_ON to false,  or in the browser console:  localStorage.setItem('ow_haptics', '0')
 * ===================================================================================================== */
export const HAPTICS_ON = false;   // OFF — the phone no longer vibrates with the fireworks / crackers (nothing calls it any more)

const can = () => HAPTICS_ON && typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function' && (() => { try { return localStorage.getItem('ow_haptics') !== '0'; } catch { return true; } })();
const go = (p: number | number[]) => { try { navigator.vibrate(p); } catch { /* not supported */ } };

/** a firework: a firm thump (the launch burst), then a little crackle that fades away. `delay` in seconds, like the sound. */
export function fireworkBuzz(delay = 0, vol = 1) {
  if (!can()) return;
  const strong = vol > 0.7, pattern = strong ? [60, 35, 22, 30, 16, 28, 10, 30, 8] : [34, 30, 16, 26, 10, 26, 8];
  if (delay > 0.02) window.setTimeout(() => go(pattern), delay * 1000); else go(pattern);
}

/** firecrackers: lots of quick sharp pops for `ms` milliseconds (the pattern follows the same rough rhythm as the cracks you hear) */
export function crackerBuzz(ms = 6000) {
  if (!can()) return;
  const pattern: number[] = []; let t = 0;
  while (t < ms) { const on = 12 + Math.floor(Math.random() * 22), off = Math.random() < 0.35 ? 18 + Math.floor(Math.random() * 30) : 45 + Math.floor(Math.random() * 120); pattern.push(on, off); t += on + off; }
  go(pattern);
}

/** stop any vibration right now (leaving a world, muting…) */
export function stopBuzz() { if (!can()) return; go(0); }
