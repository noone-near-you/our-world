import { get, set } from '../state/store';
import { setMusicPlaying, setAmbientWorld } from './ambient';
import { unlockAudio } from './audio';
import { mediaUrl } from './media';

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

/** ===== VOLUME of every birthday theme: 0 (silent) … 1 (full). Kept LOW to start with — raise a world's number if its song is too quiet. =====
 *  Reason worlds:  r1 … r10      (the other scenes use `default`) */
export const BDAY_THEME_VOLUME: Record<string, number> = {
  default: 0.05,
  sakura: 0.06,   // the sakura ending
  bedroom: 0.06, outside: 0.06, hall: 0.06,   // inside the house · outside (house → drive → valley → palace) · the palace hall
  r1: 0.06, r2: 0.06, r3: 0.06, r4: 0.06, r5: 0.06, r6: 0.06, r7: 0.06, r8: 0.06, r9: 0.06, r10: 0.06,
};
const bdTheme = (id: string): Song[] => [{ name: 'Theme', file: `/music/birthday/${id}.mp3` }, { name: 'Track 2', file: '' }, { name: 'Track 3', file: '' }, { name: 'Track 4', file: '' }];
/** volume for whatever is playing now (a birthday scene → BDAY_THEME_VOLUME, every other world → 0.05) */
const volFor = (world: string) => world === 'bday' ? (BDAY_THEME_VOLUME[themeKey(get().bd)] ?? BDAY_THEME_VOLUME.default) : 0.05;
const slots4 = (): Song[] => [{ name: 'Track 1', file: '' }, { name: 'Track 2', file: '' }, { name: 'Track 3', file: '' }, { name: 'Track 4', file: '' }];
export const WORLD_SONGS: Record<string, Song[]> = {
  /* ===== BIRTHDAY JOURNEY — one theme list per scene: put your mp3 in public/music/birthday/ and fill `name` + `file` (empty file = slot hidden).
   *  Slot 1 of a scene starts by itself when the scene begins. A scene with no file falls back to the `bday` list below, then to the built-in romantic music.
   *  Scenes: house · drive · meadow · hall · r1 … r10 (the ten reason worlds, in order) · sakura · night · home */
  bday: slots4(),
  /* the way out — TWO themes: INSIDE the house (the bedroom, while she changes) and OUTSIDE (the house → the drive → the valley → up to the palace: ONE theme that keeps playing,
   * it does not restart at every scene). The palace hall has its own. Files in public/music/birthday/ : bedroom.mp3 · outside.mp3 · hall.mp3 */
  bday_bedroom: bdTheme('bedroom'), bday_outside: bdTheme('outside'), bday_hall: bdTheme('hall'),
  /* the ten REASON WORLDS — one theme each. Drop the mp3 in public/music/birthday/ with exactly these names (or change `file`).
   * (empty `file: ''` = that world uses the built-in romantic music instead; a listed file that is missing = silence in that world) */
  bday_r1: bdTheme('r1'), bday_r2: bdTheme('r2'), bday_r3: bdTheme('r3'), bday_r4: bdTheme('r4'), bday_r5: bdTheme('r5'),
  bday_r6: bdTheme('r6'), bday_r7: bdTheme('r7'), bday_r8: bdTheme('r8'), bday_r9: bdTheme('r9'), bday_r10: bdTheme('r10'),
  bday_sakura: bdTheme('sakura'), bday_night: slots4(), bday_home: slots4(),
  // Secret magic-school world — add your own tracks: put the mp3 files in public/music/hogwarts/ and fill in `name` + `file`
  // (slot 1 starts automatically when she enters; empty `file` = slot hidden).
  hogwarts: [
    { name: 'Track 1', file: '' },
    { name: 'Track 2', file: '' },
    { name: 'Track 3', file: '' },
    { name: 'Track 4', file: '' },
  ],
  bedroom: [
    { name: 'Adore You', file: '/music/bedroom/Adore You.mp3' },
    { name: 'Best Part', file: '/music/bedroom/Best Part.mp3' },
    { name: "Can't Help Falling in Love", file: "/music/bedroom/Can't Help Falling in Love.mp3" },
    { name: 'Kiss Me', file: '/music/bedroom/Kiss Me.mp3' },
    { name: 'Until I found You', file: '/music/bedroom/Until I found You.mp3' },
  ],
  kitchen: [
    { name: 'Banana Pancakes', file: '/music/kitchen/Banana Pancakes.mp3' },
    { name: 'Better Together', file: '/music/kitchen/Better Together.mp3' },
    { name: 'L-O-V-E', file: '/music/kitchen/L-O-V-E.mp3' },
    { name: 'Put your Records On', file: '/music/kitchen/Put your Records On.mp3' },
    { name: 'Sunday Morning', file: '/music/kitchen/Sunday Morning.mp3' },
  ],
  beach: [
    { name: 'Golden', file: '/music/beach/Golden.mp3' },
    { name: 'Island in the Sun', file: '/music/beach/Island in the Sun.mp3' },
    { name: 'Riptide', file: '/music/beach/Riptide.mp3' },
    { name: 'Walking on a Dream', file: '/music/beach/Walking on a Dream.mp3' },
  ],
  pool: [
    { name: 'Cake by the Ocean', file: '/music/pool/Cake by the Ocean.mp3' },
    { name: 'Electric Love', file: '/music/pool/Electric Love.mp3' },
    { name: 'I Like Me Better', file: '/music/pool/I Like Me Better.mp3' },
    { name: 'Levitating', file: '/music/pool/Levitating.mp3' },
    { name: 'Watermelon Sugar', file: '/music/pool/Watermelon Sugar.mp3' },
  ],
  garden: [
    { name: 'Bloom', file: '/music/garden/Bloom.mp3' },
    { name: 'Dream a Little Dream of Me', file: '/music/garden/Dream a Little Dream of Me.mp3' },
    { name: 'La Vie En Rose', file: '/music/garden/La Vie En Rose.mp3' },
    { name: 'Lover', file: '/music/garden/Lover.mp3' },
    { name: 'Sweet Creature', file: '/music/garden/Sweet Creature.mp3' },
  ],
  shower: [
    { name: 'Adore', file: '/music/shower/Adore.mp3' },
    { name: 'Earned It', file: '/music/shower/Earned It.mp3' },
    { name: 'Slow Dancing in the Dark', file: '/music/shower/Slow Dancing in the Dark.mp3' },
    { name: 'Wicked Games', file: '/music/shower/Wicked Games.mp3' },
  ],
};

let audio: HTMLAudioElement | null = null;
let currentWorld = '';
let currentSlot = 0;
let muted = false;
let started = false;

/** Preloaded Audio elements keyed by resolved URL — cuts CDN start delay */
const preloadCache = new Map<string, HTMLAudioElement>();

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
const OUTSIDE = ['house', 'drive', 'loop', 'meadow'];
export const themeKey = (bd: string) => (OUTSIDE.includes(bd) ? 'outside' : bd || 'bedroom');
export function preloadWorldSongs(world: string) {
  const list = getSongsFor(world);
  for (const song of list) {
    if (!song?.file) continue;
    const src = mediaUrl(song.file);
    if (preloadCache.has(src)) continue;
    try {
      const el = new Audio();
      el.preload = 'auto';
      el.crossOrigin = 'anonymous';
      el.src = src;
      // kick off network fetch without playing
      el.load();
      preloadCache.set(src, el);
    } catch { /* */ }
  }
}

/** Wait until enough data is buffered (or timeout) before play */
function waitReady(el: HTMLAudioElement, ms = 2500): Promise<void> {
  if (el.readyState >= 3) return Promise.resolve(); // HAVE_FUTURE_DATA+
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

export function getSongsFor(world: string): Song[] {
  if (world === 'bday') { const own = WORLD_SONGS['bday_' + themeKey(get().bd)]; if (own?.some(x => x.file)) return own; return WORLD_SONGS.bday?.some(x => x.file) ? WORLD_SONGS.bday : WORLD_SONGS.bedroom; }
  return WORLD_SONGS[world] ?? WORLD_SONGS.bedroom;
}
/** does this birthday scene have a theme of your own (its own list, or the shared `bday` list)? */
export function bdayHasTheme(): boolean { const own = WORLD_SONGS['bday_' + themeKey(get().bd)]; return !!(own?.some(x => x.file) || WORLD_SONGS.bday?.some(x => x.file)); }

export function getSongName(world: string, slot: number): string {
  const list = getSongsFor(world);
  return list[slot]?.name ?? `Song ${slot + 1}`;
}

export function setMusicMuted(m: boolean) {
  muted = m;
  set({ musicMuted: m });
  if (!audio) { setMusicPlaying(false); return; }
  if (m) { audio.pause(); setMusicPlaying(false); }
  else if (started && currentWorld) playSlot(currentWorld, currentSlot, false);
}

export function playSlot(world: string, slot: number, force = true) {
  const list = getSongsFor(world);
  const idx = Math.max(0, Math.min(slot, list.length - 1));
  const song = list[idx];
  if (!song?.file) return;
  currentWorld = world;
  currentSlot = idx;
  set({ musicSlot: idx, musicWorld: world });
  if (muted) { setMusicPlaying(false); return; }
  unlockAudio();
  const a = ensure();
  started = true;
  const src = mediaUrl(song.file);
  const same = a.src === src || a.src.endsWith(encodeURI(song.file)) || a.src.includes(encodeURIComponent(song.file.split('/').pop() || ''));
  if (same && !a.paused && !force) return;
  // warm the rest of this world's tracks in the background
  preloadWorldSongs(world);
  try {
    a.onplaying = () => setMusicPlaying(true);
    a.onpause = () => setMusicPlaying(false);
    a.onended = () => setMusicPlaying(false);
    a.onerror = () => setMusicPlaying(false);
    a.pause();
    // reuse preloaded element data if available (same URL already buffering)
    const cached = preloadCache.get(src);
    if (cached && cached.readyState >= 2 && a.src !== src) {
      a.src = src;
    } else {
      a.src = src;
    }
    a.currentTime = 0;
    a.volume = volFor(world);
    // wait briefly for CDN buffer so play doesn't start silent / delayed
    waitReady(a, 1800).then(() => {
      if (currentSlot !== idx || currentWorld !== world) return; // user already switched
      const p = a.play();
      if (p && typeof p.catch === 'function') p.catch(() => { setMusicPlaying(false); });
    });
  } catch { setMusicPlaying(false); }
}

export function onWorldChange(world: string) {
  // ambient always follows the world
  setAmbientWorld(world);
  // preload this world's songs so the first pick isn't laggy on CDN
  preloadWorldSongs(world);
  // keep the current song playing across world changes —
  // only change when the player picks a song or conversation starts one
  if (started && audio && !audio.paused && !muted) return;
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
  setMusicPlaying(true);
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
    const v0 = a.volume, t0 = Date.now();
    const iv = window.setInterval(() => {
      const u = Math.min(1, (Date.now() - t0) / ms);
      try { a.volume = Math.max(0, v0 * (1 - u)); } catch { /* */ }
      if (u >= 1) { clearInterval(iv); try { a.pause(); } catch { /* */ } try { a.volume = v0; } catch { /* */ } stopMusic(); resolve(); }
    }, 50);
  });
}
