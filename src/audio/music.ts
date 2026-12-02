import { get, set } from '../state/store';
import { setMusicPlaying, setAmbientWorld } from './ambient';
import { unlockAudio } from './audio';
import { mediaUrl, mediaFallbackUrl } from './media';
import { preload, cachedUrl, hold, unhold } from './preload';

/**
 * Songs per world.
 * - `name` = what she sees in the song picker
 * - `file` = path under public/ (drop the mp3 there)
 *
 * Tip: you can name the file the same as the song, e.g.
 *   public/music/bedroom/Perfect.mp3
 * and set file: '/music/bedroom/Perfect.mp3'
 * Empty file string = slot unused (hidden in the picker).
 */
export type Song = { name: string; file: string };

/** ===== THE BIRTHDAY THEMES — the background music of each place. They are AMBIENT, not songs: they never appear in the song picker (top right) and never light the ♪ button.
 *  scene → mp3 in public/music/birthday/ (empty '' = that scene has no theme of its own → `default` → otherwise the built-in romantic music).
 *  Scenes: bedroom (inside the house) · outside (house → drive → valley → up to the palace: ONE theme that keeps playing) · hall · r1 … r10 (the ten reason worlds) · sakura · night · home */
export const BDAY_THEMES: Record<string, string> = {
  default: '',
  bedroom: '/music/birthday/bedroom.mp3', outside: '/music/birthday/outside.mp3', hall: '/music/birthday/hall.mp3',
  r1: '/music/birthday/r1.mp3', r2: '/music/birthday/r2.mp3', r3: '/music/birthday/r3.mp3', r4: '/music/birthday/r4.mp3', r5: '/music/birthday/r5.mp3',
  r6: '/music/birthday/r6.mp3', r7: '/music/birthday/r7.mp3', r8: '/music/birthday/r8.mp3', r9: '/music/birthday/r9.mp3', r10: '/music/birthday/r10.mp3',
  sakura: '/music/birthday/sakura.mp3', night: '', home: '',
};
/** ===== VOLUME of every birthday theme: 0 (silent) … 1 (full). Kept LOW to start with — raise a scene's number if its theme is too quiet. ===== */
export const BDAY_THEME_VOLUME: Record<string, number> = {
  default: 0.05,
  sakura: 0.06,   // the sakura ending theme (sakura.mp3); the song Die With A Smile plays on top of it (see audio/bdayAudio.ts → SAKURA_SONG_*)
  bedroom: 0.06, outside: 0.06, hall: 0.07,
  r1: 0.1, r2: 0.09, r3: 0.07, r4: 0.09, r5: 0.06, r6: 0.06, r7: 0.06, r8: 0.09, r9: 0.06, r10: 0.06,
};
/** the mp3 of a theme scene (its own, else the shared `default`, else none) */
export const themeFile = (key: string) => BDAY_THEMES[key] || BDAY_THEMES.default || '';
const themeVol = (key: string) => BDAY_THEME_VOLUME[key] ?? BDAY_THEME_VOLUME.default;
/** volume of a SONG she picked (every world) */
const volFor = (_world: string) => 0.05;
const slots4 = (): Song[] => [{ name: 'Track 1', file: '' }, { name: 'Track 2', file: '' }, { name: 'Track 3', file: '' }, { name: 'Track 4', file: '' }];
export const WORLD_SONGS: Record<string, Song[]> = {
  /* songs she can pick from the ♪ picker while she is inside the birthday scenes (empty = the bedroom songs are offered). The scene THEMES are not songs: see BDAY_THEMES above. */
  bday: slots4(),
  // Secret magic-school world — add your own tracks: put the mp3 files in public/music/hogwarts/ and fill in `name` + `file`
  // (slot 1 starts automatically when she enters; empty `file` = slot hidden).
  hogwarts: [
    { name: 'Track 1', file: '' },
    { name: 'Track 2', file: '' },
    { name: 'Track 3', file: '' },
    { name: 'Track 4', file: '' },
  ],
  bedroom: [],   // the old bedroom songs were removed: the birthday has only its own themes (BDAY_THEMES)
  kitchen: [
     { name: 'Night Changes', file: '/music/car/Night_Changes.mp3' },
  { name: 'When You Love Someone',  file: '/music/car/When You Love Someone.mp3' },
  { name: 'At My Worst',  file: '/music/car/At My Worst.mp3' },
  { name: 'Dear Future Husband',file: '/music/car/Dear Future Husband.mp3' },
  { name: 'Haan Ke Haan', file: '/music/car/Haan Ke Haan.mp3' },
  { name: 'Cant Help falling in Love',  file: '/music/car/Cant Help Falling In Love.mp3' },
  ],
  beach: [
    { name: 'Night Changes', file: '/music/car/Night_Changes.mp3' },
  { name: 'When You Love Someone',  file: '/music/car/When You Love Someone.mp3' },
  { name: 'At My Worst',  file: '/music/car/At My Worst.mp3' },
  { name: 'Dear Future Husband',file: '/music/car/Dear Future Husband.mp3' },
  { name: 'Haan Ke Haan', file: '/music/car/Haan Ke Haan.mp3' },
  { name: 'Cant Help falling in Love',  file: '/music/car/Cant Help Falling In Love.mp3' },
  ],
  pool: [
     { name: 'Night Changes', file: '/music/car/Night_Changes.mp3' },
  { name: 'When You Love Someone',  file: '/music/car/When You Love Someone.mp3' },
  { name: 'At My Worst',  file: '/music/car/At My Worst.mp3' },
  { name: 'Dear Future Husband',file: '/music/car/Dear Future Husband.mp3' },
  { name: 'Haan Ke Haan', file: '/music/car/Haan Ke Haan.mp3' },
  { name: 'Cant Help falling in Love',  file: '/music/car/Cant Help Falling In Love.mp3' },
  ],
  garden: [
    { name: 'Night Changes', file: '/music/car/Night_Changes.mp3' },
  { name: 'When You Love Someone',  file: '/music/car/When You Love Someone.mp3' },
  { name: 'At My Worst',  file: '/music/car/At My Worst.mp3' },
  { name: 'Dear Future Husband',file: '/music/car/Dear Future Husband.mp3' },
  { name: 'Haan Ke Haan', file: '/music/car/Haan Ke Haan.mp3' },
  { name: 'Cant Help falling in Love',  file: '/music/car/Cant Help Falling In Love.mp3' },
  ],
  shower: [
    { name: 'Night Changes', file: '/music/car/Night_Changes.mp3' },
  { name: 'When You Love Someone',  file: '/music/car/When You Love Someone.mp3' },
  { name: 'At My Worst',  file: '/music/car/At My Worst.mp3' },
  { name: 'Dear Future Husband',file: '/music/car/Dear Future Husband.mp3' },
  { name: 'Haan Ke Haan', file: '/music/car/Haan Ke Haan.mp3' },
  { name: 'Cant Help falling in Love',  file: '/music/car/Cant Help Falling In Love.mp3' },
  ],
};

let audio: HTMLAudioElement | null = null;
let currentWorld = '';
let currentSlot = 0;
let currentId = '', currentTheme: string | null = null;   // currentId = what is loaded (a song: "world#slot", a theme: "theme:key")
let muted = false;
let started = false;

/** Preloaded Audio elements keyed by resolved URL — cuts CDN start delay */
let playingSrc = '', heldFile: string | null = null, playTok = 0, fadeTok = 0;   // playingSrc: the url of what is loaded (so the same theme in the next scene simply keeps going)

/** ONE spare audio element, already pointed at the NEXT theme (its memory copy, no extra download): when that theme is wanted it swaps in and starts at once, with no load wait */
let spare: HTMLAudioElement | null = null, spareSrc = '';
export function primeTheme(key: string) {
  const file = themeFile(key); if (!file) return;
  void preload(file, 6).then(u => {
    if (!u) return; try {
      if (!spare) { spare = new Audio(); spare.loop = true; spare.preload = 'auto'; spare.crossOrigin = 'anonymous'; spare.volume = 0; }
      if (spareSrc !== mediaUrl(file)) { spare.src = u; spareSrc = mediaUrl(file); spare.load(); }
    } catch { /* */ }
  });
}
/** the theme plays softly UNDER something else (the car radio) */
let duck = false;
export function setThemeDuck(on: boolean) {
  duck = on; const a = audio; if (!a || !currentTheme || a.paused) return; const to = themeVol(currentTheme) * (on ? 0.3 : 1), v0 = a.volume, t0 = Date.now(); fadeTok++;
  const iv = window.setInterval(() => { const u = Math.min(1, (Date.now() - t0) / 700); try { a.volume = v0 + (to - v0) * u; } catch { /* */ } if (u >= 1) clearInterval(iv); }, 40);
}
function ensure() {
  if (!audio) {
    audio = new Audio();
    audio.loop = true;
    audio.volume = 0.05;
    audio.preload = 'auto';
    audio.crossOrigin = 'anonymous'; // needed when loading from CDN
  }
  return audio;
}

/** Warm the cache for every song in a world so the next pick starts instantly */
/** these birthday scenes all use the ONE outside theme */
const OUTSIDE = ['house', 'drive', 'loop', 'lavender', 'cliff', 'village', 'wisteria', 'meadow', 'home'];
export const themeKey = (bd: string) => (OUTSIDE.includes(bd) ? 'outside' : bd || 'bedroom');
export function preloadWorldSongs(world: string) {
  if (world === 'bday' || world === 'bedroomTheme') return;   // the themes are fetched by the birthday's own memory plan; her songs only when she picks one
  // only the first two songs of a world are fetched ahead (as memory copies, see preload.ts) — never the whole list
  getSongsFor(world).filter(x => x?.file).slice(0, 2).forEach((x, i) => { void preload(x.file, 2 - i * 0.1); });
}
/** the first things the birthday needs, fetched while the intro screens are showing: the bedroom theme (plays at once), then the outside and hall themes */
export function warmBirthdayStart() {
  for (const [k, pr] of [['bedroom', 9], ['outside', 5], ['hall', 3]] as [string, number][]) { const f = themeFile(k); if (f) void preload(f, pr); }
}

/** Wait until enough data is buffered (or timeout) before play */
export function waitReady(el: HTMLAudioElement, ms = 2500): Promise<void> {
  if (el.readyState >= 2) return Promise.resolve(); // HAVE_CURRENT_DATA+ (a memory copy is ready at once)
  return new Promise(resolve => {
    let done = false;
    const finish = () => { if (done) return; done = true; clearTimeout(t); el.removeEventListener('canplaythrough', finish); el.removeEventListener('canplay', finish); resolve(); };
    const t = window.setTimeout(finish, ms);
    el.addEventListener('canplaythrough', finish);
    el.addEventListener('canplay', finish);
  });
}

export function isMusicMuted() { return muted; }
export function getMusicSlot() { return currentSlot; }
export function getMusicWorld() { return currentWorld; }

/** the SONGS of a world — what the picker shows. (Never the birthday themes: those are ambient, see BDAY_THEMES.) */
export function getSongsFor(world: string): Song[] {
  if (world === 'bday') return WORLD_SONGS.bday?.some(x => x.file) ? WORLD_SONGS.bday : [];
  return WORLD_SONGS[world] ?? WORLD_SONGS.bedroom;
}
/** does this birthday scene have a theme (its own file, or the shared default)? */
export function bdayHasTheme(): boolean { return !!themeFile(themeKey(get().bd)); }

export function getSongName(world: string, slot: number): string {
  if (slot < 0) return '';
  const list = getSongsFor(world);
  return list[slot]?.name ?? `Song ${slot + 1}`;
}

export function setMusicMuted(m: boolean) {
  muted = m;
  set({ musicMuted: m });
  if (!audio) { setMusicPlaying(false); return; }
  if (m) { audio.pause(); setMusicPlaying(false); }
  else if (started && currentTheme) playTheme(currentTheme, false);
  else if (started && currentWorld) playSlot(currentWorld, currentSlot, false);
}

/** the one loader behind songs AND themes. `asSong`: a song lights the ♪ button and lowers the ambient sounds; a theme (ambient) does neither. */
function startFile(id: string, file: string, target: number, force: boolean, asSong: boolean, warm?: () => void) {
  if (muted) { setMusicPlaying(false); return; }
  unlockAudio();
  const src = mediaUrl(file);
  if (spare && spareSrc === src && audio !== spare) { const old = audio; audio = spare; spare = old; spareSrc = ''; if (spare) { try { spare.pause(); spare.removeAttribute('src'); spare.load(); } catch { /* */ } } }   // the primed element (already loaded) takes over
  const a = ensure();
  started = true;
  const same = playingSrc === src;
  if (same && !a.paused && !force) return;   // the same theme in the next scene: it simply keeps playing
  warm?.();
  try {
    const flag = (v: boolean) => setMusicPlaying(v, asSong);   // a theme makes the ambient sounds step back like a song does, but is not shown as a song
    flag(false);
    a.onplaying = () => flag(true);
    a.onpause = () => flag(false);
    a.onended = () => flag(false);
    a.onerror = () => {   // the CDN refused / lost the file (403, 404 …): try the same file on the fallback host (src/audio/media.ts) before giving up
      const alt = mediaFallbackUrl(a.src);
      if (alt && currentId === id) { a.src = alt; void a.play().catch(() => flag(false)); return; }
      flag(false);
    };
    a.pause();
    const my = ++playTok, stale = () => my !== playTok || currentId !== id;   // a newer pick cancels this one
    const begin = (url: string) => {
      if (stale()) return;
      try { if (!a.src || a.src !== url) a.src = url; a.currentTime = 0; } catch { /* */ }
      playingSrc = src; if (heldFile !== file) { if (heldFile) unhold(heldFile); hold(file); heldFile = file; }   // while it plays, its memory copy is never thrown away
      a.volume = 0;
      const go = () => { if (stale()) return; const p = a.play(); if (p && typeof p.catch === 'function') p.catch(() => { flag(false); }); fadeIn(a, asSong ? target : target * (duck ? 0.3 : 1), asSong ? 900 : 450); };   // play() at once (it begins the instant data is there) — no extra waiting
      go();
    };
    const hit = cachedUrl(file);
    if (hit) begin(hit);   // already in memory: instant
    else {                 // not yet: give the download up to 0.7 s, otherwise just stream it (and keep the download for next time)
      let gone = false; const stream = () => { if (!gone) { gone = true; begin(src); } }, tm = window.setTimeout(stream, 700);
      void preload(file, 9).then(u => { if (gone) return; gone = true; window.clearTimeout(tm); begin(u ?? src); });
    }
  } catch { setMusicPlaying(false); }
}

/** a SONG from the picker */
export function playSlot(world: string, slot: number, force = true) {
  const list = getSongsFor(world);
  const idx = Math.max(0, Math.min(slot, list.length - 1));
  const song = list[idx];
  if (!song?.file) return;
  currentWorld = world; currentSlot = idx; currentTheme = null; currentId = `${world}#${idx}`;
  set({ musicSlot: idx, musicWorld: world });
  startFile(currentId, song.file, volFor(world), force, true, () => preloadWorldSongs(world));
}
/** a birthday THEME (ambient): its own file, volume and channel rules — it never shows up in the song picker */
export function playTheme(key: string, force = false): boolean {
  const file = themeFile(key); if (!file) return false;
  currentTheme = key; currentId = `theme:${key}`;
  set({ musicSlot: -1 });   // no song of the picker is highlighted
  startFile(currentId, file, themeVol(key), force, false);
  return true;
}
/** fade the volume up from 0 (a newer fade, or fadeOutMusic, cancels it) */
function fadeIn(a: HTMLAudioElement, to: number, ms: number) {
  const my = ++fadeTok, t0 = Date.now();
  const step = () => { if (my !== fadeTok) return; const u = Math.min(1, (Date.now() - t0) / ms); try { a.volume = to * (0.3 + 0.7 * u); } catch { /* */ } if (u < 1) window.setTimeout(step, 40); };
  step();
}

/** THE BEDROOM THEME (public/music/birthday/bedroom.mp3): plays all the time she is in the bedroom — from the first tap on, and again whenever she comes back to it.
 *  It never takes over from a song she picked herself (`force` is only for the very first tap and the walk back home). Her ♪ button / song picker still replaces it. */
export function startBedroomTheme(force = false) {
  if (!themeFile('bedroom') || !get().soundOn) return;
  if (!force && started && audio && !audio.paused && !muted) return;   // something is already playing
  playTheme('bedroom', false);
}

export function onWorldChange(world: string) {
  // ambient always follows the world
  setAmbientWorld(world);
  // preload this world's songs so the first pick isn't laggy on CDN
  preloadWorldSongs(world);
  // keep the current song playing across world changes —
  // only change when the player picks a song or conversation starts one
  if (started && audio && !audio.paused && !muted) return;
  if (world === 'bedroom') startBedroomTheme();
}

export function pauseMusic() {
  if (!audio) return;
  try { audio.pause(); } catch { /* */ }
  setMusicPlaying(false);
}

export function resumeMusic() {
  if (muted || !audio || !started) return;
  const p = audio.play();
  if (p && typeof p.catch === 'function') p.catch(() => {});
  setMusicPlaying(true, !currentTheme);   // (a theme is ambient: it does not light the ♪ button)
}

export function playSoftMusic() {
  set({ musicWanted: true });
  const w = get().world || 'bedroom';
  playSlot(w, get().musicSlotByWorld?.[w] ?? currentSlot ?? 0, true);
}

let songPickHook: (() => void) | null = null;
export function onSongUserPicked(fn: () => void) { songPickHook = fn; }
function notifySongPicked() {
  try { songPickHook?.(); } catch { /* */ }
}

/** called the moment SHE picks a song from the music panel (the birthday world uses it to switch its own background theme off) */
const chooseHooks: ((world: string) => void)[] = [];
export function onUserChoseSong(fn: (world: string) => void) { chooseHooks.push(fn); }

export function chooseSong(slot: number) {
  const w = get().world || 'bedroom';
  for (const h of chooseHooks) { try { h(w); } catch { /* */ } }
  const by = { ...(get().musicSlotByWorld ?? {}), [w]: slot };
  set({ musicSlotByWorld: by, musicWanted: true });
  playSlot(w, slot, true);
  // slightly longer delay so CDN-buffered track has started before the song comment
  setTimeout(() => notifySongPicked(), 900);
}

/** Stop the song and let ambient fill the room again. */
export function stopMusic() {
  fadeTok++; playTok++; playingSrc = ''; currentTheme = null; currentId = ''; if (heldFile) { unhold(heldFile); heldFile = null; }
  if (audio) {
    try { audio.pause(); audio.src = ''; } catch { /* */ }
  }
  started = false;
  setMusicPlaying(false);
  // ambient comes back at full presence
  setAmbientWorld(get().world || 'bedroom');
}

/** True while a song is actively playing (for UI animation). */
export function isMusicActivelyPlaying(): boolean {
  return !!(started && audio && !audio.paused && !muted);
}

/** fade the current song out gently, then stop it (used when a scene's short theme should melt away) */
export function fadeOutMusic(ms = 1800): Promise<void> {
  return new Promise<void>(resolve => {
    const a = audio;
    if (!a || a.paused) { resolve(); return; }
    fadeTok++; const v0 = a.volume, t0 = Date.now();
    const iv = window.setInterval(() => {
      const u = Math.min(1, (Date.now() - t0) / ms);
      try { a.volume = Math.max(0, v0 * (1 - u)); } catch { /* */ }
      if (u >= 1) { clearInterval(iv); try { a.pause(); } catch { /* */ } try { a.volume = v0; } catch { /* */ } stopMusic(); resolve(); }
    }, 50);
  });
}
