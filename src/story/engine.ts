import { get, set, type Opt, type Game } from '../state/store';
import { nodes, exchanges, lampPool, ride, rideReset, type Act } from './script';
import { bdayPending, bdayInProgress, bdayReplayDue } from './reasons';
import { sfx, setSfxMuted, startMoanLoop, stopMoanLoop } from '../audio/audio';
import { playSoftMusic, onWorldChange, onSongUserPicked, getSongName } from '../audio/music';
import { hpPreloadScore } from '../audio/hpAudio';
import { setAmbientWorld, startAmbientIfNeeded, setShowerWater, setIntimateAudio, stopAllAmbient } from '../audio/ambient';
import { pauseMusic, resumeMusic, stopMusic, playSlot, WORLD_SONGS } from '../audio/music';
import { BODY, FX } from '../worlds/anchors';
import { runHpCinema } from './hpCinema';
import { bdayStep, bdayAbort } from './bday';
import { stopHpAudio } from '../audio/hpAudio';
import { HP_CLIPS, playHpClip, stopHpClip } from '../audio/hpClips';
import { setHpScore } from '../audio/hpAudio';
import { HP_THEME, hasHpTheme, setHpThemeVolume } from '../audio/hpTheme';   // HP-CLIP
import { startProposalMusic, startCrowd, crowdCheer, crowdAww, fireworkSfx, endProposalAudio, startFountainAudio, setFountainTheme } from '../audio/proposalAudio';
export { startAmbientIfNeeded };
const sleep = (ms: number) => new Promise<void>(r => setTimeout(r, ms));
let runAct: (a: Act) => Promise<void> = async () => {};
export const registerActRunner = (f: (a: Act) => Promise<void>) => { runAct = f; };   // the 3D scene registers itself here

let release: (() => void) | null = null;
let sideRel: (() => void) | null = null;              // the little side-exchange (after a side button) takes taps first
export const tap = () => (sideRel ?? release)?.();                         // called when she taps his bubble (after it finished typing)
const waitTap = async (ms = 0) => {
  while (get().paused) await sleep(150);
  await new Promise<void>(r => {
    const t = ms ? window.setTimeout(() => { if (!get().paused) finish(); }, ms) : 0;
    function finish() { clearTimeout(t); release = null; r(); }
    release = finish;
  });
  while (get().paused) await sleep(150);
};
let token = 0;
let ringRes: (() => void) | null = null;
/** she taps the ring box on screen */
export function ringTap() {
  if (get().ringBox !== 'closed') return;
  set({ ringBox: 'open', ringOpen: true, confetti: Date.now() });
  try { sfx('chime'); } catch { /* */ }
  ringRes?.();
}

const READY = ['bedroom', 'kitchen', 'garden', 'beach', 'pool', 'shower'];

/** Map local clock hour → time-of-day for sky + dialogue */
export function hourToTod(h: number): 'morning' | 'afternoon' | 'evening' | 'night' {
  if (h >= 5 && h < 12) return 'morning';
  if (h >= 12 && h < 17) return 'afternoon';
  if (h >= 17 && h < 21) return 'evening';
  return 'night';
}
export function syncRealTime() {
  if (get().world === 'proposal' || get().world === 'fountain' || get().world === 'hogwarts') return 'night';   // the secret worlds are always night
  const tod = hourToTod(new Date().getHours());
  if (get().tod !== tod) set({ tod });
  return tod;
}


/** Default clothes + pose when switching world (picker or travel). Fresh random clothSeed every entry. */
function worldDefaults(id: string) {
  const clothSeed = Math.floor(Math.random() * 1e9);
  const rain = (id === 'garden' || id === 'beach') && Math.random() < 0.25;   // sometimes it rains outside
  if (id === 'beach') return { outfit: 'beach' as const, pose: 'stand' as const, steam: false, showerOn: false, naked: false, clothSeed, disco: false, tint: '', rain };
  if (id === 'pool') return { outfit: 'swim' as const, pose: 'stand' as const, steam: false, showerOn: false, naked: false, clothSeed, disco: false, tint: '', rain };
  if (id === 'shower') return { outfit: 'swim' as const, pose: 'stand' as const, steam: false, showerOn: false, naked: false, clothSeed, disco: false, tint: '', rain };
  return {
    outfit: 'casual' as const,
    pose: 'sit' as const,
    steam: false,
    showerOn: false,
    naked: false,
    clothSeed,
    disco: false, tint: '', rain,
  };
}

async function forceWorld(id: string) {
  if (!READY.includes(id) || get().world === id) return;
  set({ line: '', options: [], fade: 1 });
  await sleep(500);
  set({ world: id, lamp: true, ...worldDefaults(id) });
  setAmbientWorld(id);
  setShowerWater(id === 'shower' && !!get().showerOn);
  onWorldChange(id);
  await sleep(450);
  set({ fade: 0 });
  await sleep(400);
}

export async function play(id: string): Promise<void> {
  syncRealTime();
  const my = ++token, n = nodes[id]; release?.(); if (!n) return;
  // if this is an arrive_* node, make sure the 3D world matches first
  const arr = /^arrive_(.+)$/.exec(id);
  if (arr && READY.includes(arr[1]) && get().world !== arr[1]) {
    await forceWorld(arr[1]);
    if (my !== token) return;
  }
  const via = n.route?.(get()); if (via && nodes[via]) return play(via);
  set({ options: [] });
  for (const s of n.steps) {
    if (my !== token) return;
    if (typeof s === 'string') { set({ line: s, kind: 'say', lineKey: get().lineKey + 1 }); await waitTap(); }
    else if ('thought' in s) { set({ line: s.thought, kind: 'thought', lineKey: get().lineKey + 1 }); await waitTap(1200 + s.thought.length * 55); }
    else if ('act' in s) {
      set({ busy: true, line: '' }); await runAct(s.act);  // sfx timed to contact in ACTS.ev
      if (s.act === 'flower') set({ flowerInHair: true });
      set({ busy: false });
    }
    else if ('wishes' in s) { await fountainWishes(my); if (my !== token) return; }
    else if ('hogwarts' in s) { await startHogwarts(); return; }
    else if ('bday' in s) { void bdayStep(s.bday); return; }
    else if ('ring' in s) {
      set({ line: '', options: [], ringBox: 'closed' });
      await new Promise<void>(r => { ringRes = r; });
      ringRes = null;
      await sleep(5200);   // the ring floats out, flowers fall…
      set({ ringBox: '' });
      if (my !== token) return;
    }
    else if ('sfx' in s) {
      if (s.sfx === 'song') playSoftMusic();
      else if (s.sfx === 'cheer') { crowdCheer(); set({ cheer: Date.now(), confetti: Date.now() }); }
      else if (s.sfx === 'aww_crowd') { crowdAww(); set({ cheer: Date.now() }); }
      else if (s.sfx === 'firework') fireworkSfx();
      else sfx(s.sfx);
    }
    else if ('tod' in s) set({ tod: s.tod });
    else if ('gf' in s) { set({ gfHere: true }); const t0 = Date.now(); while (!get().gfSeated && Date.now() - t0 < 9000) await sleep(100); await sleep(400); }
    else if ('wait' in s) await sleep(s.wait);
    else if ('lamp' in s) { set({ line: '', lamp: s.lamp }); sfx('click'); await sleep(1000); }
    else if ('pose' in s && !('dress' in s)) {
      const w = get().world;
      // beach / pool / shower walks are longer (around obstacles, into water)
      const longWalk = ['wade', 'swim', 'rest'].includes(s.pose)
        || (s.pose === 'sit' && (w === 'beach' || w === 'pool'))
        || (s.pose === 'stand' && (w === 'beach' || w === 'shower' || w === 'pool' || w === 'proposal' || w === 'fountain' || w === 'hogwarts'));
      set({ line: '', pose: s.pose });
      await sleep(s.pose === 'bed' ? 2800 : longWalk ? 4200 : 2400);
    }
    else if ('set' in s) {
      // outfit/caption change: soft fade + new random palette so colors never feel stuck
      if (s.set.caption || ('outfit' in s.set && s.set.outfit !== get().outfit)) {
        set({ line: '', fade: 1 });
        await sleep(500);
        const patch = { ...s.set } as Partial<import('../state/store').Game>;
        if ('outfit' in s.set) patch.clothSeed = Math.floor(Math.random() * 1e9);
        set(patch);
        await sleep(s.set.caption ? 2200 : 700);
        set({ caption: '', fade: 0 });
        await sleep(400);
      } else {
        set(s.set);
      }
      if ('showerOn' in s.set) setShowerWater(!!s.set.showerOn);
      if (s.set.splash) {
        // burst of water drops near both of them + splash sound aligned to the animation
        for (const b of BODY) {
          FX.q.push([b.x, 0.35, b.z, 2.2]);
          FX.q.push([b.x + 0.2, 0.45, b.z - 0.15, 1.6]);
        }
        try { sfx('splash'); } catch { /* */ }
        set({ splash: false });
      }
    }
    else if ('sleepy' in s) set({ sleepy: s.sleepy });
    else if ('scene' in s) set({ scene: s.scene });
    else if ('tone' in s) set({ tone: s.tone });
    else if ('dress' in s) {
      // clothes only change in the bedroom — come home first if needed
      set({ line: '', fade: 1 });
      await sleep(700);
      if (get().world !== 'bedroom') {
        set({ world: 'bedroom', lamp: true, ...worldDefaults('bedroom'), pose: 'stand' as const, naked: false, steam: false, showerOn: false });
        setAmbientWorld('bedroom');
        setShowerWater(false);
        onWorldChange('bedroom');
        await sleep(450);
      }
      set({
        outfit: s.dress,
        clothSeed: Math.floor(Math.random() * 1e9),
        caption: s.caption ?? (get().world === 'bedroom' ? 'a few minutes later…' : ''),
        pose: s.pose ?? 'stand',
        naked: false,
        steam: false,
        showerOn: false,
      });
      await sleep(s.caption || get().world === 'bedroom' ? 2400 : 900);
      set({ caption: '' });
      await sleep(250);
      set({ fade: 0 });
      await sleep(900);
    }
    else if ('go' in s) {
      const fadeSafety = window.setTimeout(() => set({ fade: 0 }), 2500);
      try {
        set({ line: '', fade: 1, busy: false }); await sleep(500);
        const defs = worldDefaults(s.go);
        set({ ...defs, world: s.go, lamp: true, line: '', options: [], naked: false, steam: false, showerOn: false });
        if (get().world !== s.go) set({ world: s.go });
        setAmbientWorld(s.go); setShowerWater(false); onWorldChange(s.go);
        await sleep(400);
        set({ fade: 0 }); await sleep(500);
      } finally {
        clearTimeout(fadeSafety);
        set({ fade: 0 });
      }
    }   // travel without playing the arrive_ node
    else if ('skip' in s) {
      const text = typeof s.skip === 'string' ? s.skip : (s as any).skip;
      const ms = (s as any).ms ?? (text && String(text).includes('sweet time') ? 30000 : 2800);
      const intimate = !!(s as any).intimate || ms >= 15000;
      set({ line: '', fade: 1 }); await sleep(800);
      if (intimate) {
        pauseMusic();
        stopAllAmbient();
        setIntimateAudio(true);
        setSfxMuted(true);
        startMoanLoop();          // ← start repeating
      }
      set({ caption: text });
      await sleep(ms);
      if (intimate) {
        stopMoanLoop();           // ← stop when black screen ends
        setIntimateAudio(false);
        setSfxMuted(false);
        setAmbientWorld(get().world);
        resumeMusic();
      }
      set({ fade: 0 });
      await sleep(900);
      set({ caption: '' });
      await sleep(400);
    }
      }
  if (my !== token) return;
  if (n.then === '@ride') {
    if (ride.restore) { const r = ride.restore; ride.restore = null; ride.resume = ''; set({ busy: false, options: r.options, line: r.line, kind: r.kind, lineKey: get().lineKey + 1 }); return; }   // asked at a pause between side chats: give back what was on screen
    const back = ride.resume && nodes[ride.resume] ? ride.resume : 'where'; ride.resume = ''; return play(back);
  }
  if (n.then) return play(n.then);
  set({ options: n.options ?? [] });
  // in the secret worlds his last line doesn't hang there forever: after a few moments it fades into a quiet "....."
  // (his buttons, e.g. "Take me home", stay where they are)
  const wd = get().world;
  if ((wd === 'hogwarts' || wd === 'fountain') && get().line && get().line !== '.....') {
    const k = get().lineKey; await sleep(2800);
    if (my === token && get().lineKey === k && get().line) set({ line: '.....', kind: 'thought', lineKey: k + 1 });
  }
}

/** the garden's little hints about the secret: shown once per appearance, only when he isn't in the middle of talking */
const HINTS = {
  bird: [
    "Look… a tiny bird just landed in the grass. They say one touch from it can fulfil every wish.",
    "Do you know there’s a bird that can grant any wish with just a touch? I think that’s it, right there.",
  ],
  flies: [
    "The fireflies are drifting down… they’re gathering into a little cluster. Every light in it is a wish. Pick one, if you want.",
    "Look at the fireflies gathering together. They say that cluster is made of wishes — you only have to touch it.",
  ],
};
let hintAt = 0;
export function secretHint(kind: 'bird' | 'flies') {
  const g = get(); if (g.world !== 'garden' || g.busy || g.scene || g.line || g.options.length || g.paused || Date.now() - hintAt < 25000) return;
  hintAt = Date.now();
  const pool = HINTS[kind], line = pool[Math.floor(Math.random() * pool.length)], key = g.lineKey + 1;
  set({ line, kind: 'thought', lineKey: key });
  window.setTimeout(() => { if (get().lineKey === key && get().line === line) set({ line: '' }); }, 6500);
}

/** Same-world pick (not bedroom) → "again?" dialogue → that world's replay node. */
const WORLD_REPLAY: Record<string, string> = {
  kitchen: 'k_replay',
  garden: 'gd_replay',
  beach: 'bc_replay',
  pool: 'pl_replay',
  shower: 'sh_replay',
};
function leaveProposal() {
  endProposalAudio(); set({ fireworks: false, ringBox: '', ringOpen: false, wish: '', wishUi: '' });
  if (get().world === 'bday') { bdayAbort(); stopMusic(); }
  if (get().world === 'hogwarts') { stopMusic(); stopHpAudio(); set({ cine: false, cineCh: '', cineText: '', cineWho: '' }); } else resumeMusic();   // the magic-school soundtrack ends when she leaves
}
export async function goWorld(id: string, _opts?: { silent?: boolean }) {
  if ((get().world === 'proposal' || get().world === 'fountain' || get().world === 'hogwarts' || get().world === 'bday') && id !== get().world) leaveProposal();
    // same world (not bedroom) → again + replay instead of re-arriving
  if (get().world === id && id !== 'bedroom' && WORLD_REPLAY[id] && get().gfHere) {
    token++; release?.();
    await play(`again_${id}`);
    return;
  }
  if (!READY.includes(id)) return;
  token++; release?.();
  const fadeSafety = window.setTimeout(() => set({ fade: 0 }), 2500);
  try {
    set({ options: [], line: '', fade: 1, busy: false });
    await sleep(500);
    const defs = worldDefaults(id);
    set({
      ...defs,
      world: id,
      lamp: true,
      line: '',
      options: [],
      naked: false,
      steam: false,
      showerOn: false,
      busy: false,
      fade: 1,
    });
    if (get().world !== id) set({ world: id });
    rideReset();   // a new meeting: after 2-3 ordinary exchanges he will offer the long ride again
    setAmbientWorld(id);
    setShowerWater(false);
    onWorldChange(id);
    await sleep(400);
    set({ fade: 0 });
    await sleep(250);
    set({ fade: 0 });

    // she hasn't met him yet — lonely thoughts, or random surprise appearance
    if (!get().gfHere) {
      if (id === 'bedroom') {
        play('solo_back_bedroom');
        return;
      }
      // ~38% chance she walks into this world first (random)
      const sheAppears = Math.random() < 0.38;
      if (sheAppears) {
        play(`solo_found_${id}`);
      } else {
        play(`solo_alone_${id}`);
      }
      return;
    }
    play(`arrive_${id}`);
  } finally {
    clearTimeout(fadeSafety);
    set({ fade: 0 });
  }
}
// ---- the secret proposal world: never listed anywhere. Opens after the hidden sequence  hold hands → hug → kiss → hold hands  (each within 2 min). ----
const SECRETS: { seq: Act[]; start: () => void }[] = [
  { seq: ['hold', 'hug', 'kiss', 'hold'], start: () => { startProposal(); } },   // the proposal
  { seq: ['kiss', 'tease', 'hug', 'hold'], start: () => { startFountain(); } },   // the wish fountain
];
let seq: Act[] = [], seqAt = 0;
/** true while a secret world is being entered (the black screen etc.) so a second tap can't start it twice */
let entering = false;
export async function startProposal() {
  if (entering || get().world === 'proposal') return;
  entering = true;
  try { await startProposalInner(); } finally { entering = false; }
}
async function startProposalInner() {
  token++; release?.(); sideOn = false; sideRel = null;
  set({ options: [], line: '', busy: true, fade: 1 });
  await sleep(900);
  pauseMusic(); stopAllAmbient(); setSfxMuted(false);
  startProposalMusic();   // the romantic music begins under the black screen
  set({ caption: 'Let’s enter our marriage ceremony, my princess' });
  await sleep(4800);
  set({ caption: '' });
  await sleep(700);
  set({ world: 'proposal', tod: 'night', outfit: 'wedding', pose: 'stand', naked: false, steam: false, showerOn: false, disco: false, rain: false, tint: '', lamp: true,
    gfHere: true, gfSeated: true, ringBox: '', ringOpen: false, fireworks: false, scene: false, caption: '', clothSeed: Math.floor(Math.random() * 1e9) });
  setShowerWater(false);
  startCrowd();
  await sleep(900);
  set({ fade: 0, busy: false });
  await sleep(800);
  play('prop_1');
}

// ---- the secret wish fountain ----
let wishRes: ((v: string) => void) | null = null, coinRes: (() => void) | null = null;
/** the wish menu: she picked a wish card, typed her own, or finished ('@done') */
export function chooseWish(v: string) { wishRes?.(v); }
/** she tapped the coin to throw it into the fountain */
export function coinTapped() { coinRes?.(); }
const WISHES: Record<string, { label: string; lines: string[] }> = {
  castle: { label: 'Take us to a fairytale kingdom', lines: ['Wait… is that a castle?! And a ferris wheel… a carousel…', 'This is your fairytale, my princess. Look up — those fireworks are for you.'] },
  snow: { label: 'A snowy winter night', lines: ['It’s snowing… I can almost feel the cold.', 'Come here. I’ll keep you warm — that’s my job.'] },
  blossom: { label: 'Cherry blossoms in bloom', lines: ['Cherry blossoms… look how they’re falling around you.', 'I think spring just fell in love with you too.'] },
  city: { label: 'A city of lights', lines: ['A whole city of lights… just for us.', 'Dinner at midnight, a walk under that tower… you wished it, so it’s ours.'] },
  lanterns: { label: 'A sky full of lanterns', lines: ['Look at the sky… hundreds of lanterns, all carrying wishes.', 'Mine already came true — she’s standing right next to me.'] },
  glowsea: { label: 'A glowing sea at night', lines: ['The waves are glowing… like the sea is full of tiny stars.', 'See how the water lights up when it moves? Just like your eyes do.'] },
  forest: { label: 'An enchanted glowing forest', lines: ['The whole forest is glowing… every tree, every flower.', 'It feels like we walked into a dream — and you fit right in.'] },
  balloons: { label: 'Hot-air balloons at sunrise', lines: ['Hot-air balloons at sunrise… look at that golden sky.', 'One day let’s fly in one. Just you, me, and all that light.'] },
  rainstreet: { label: 'A rainy night, one umbrella', lines: ['It’s pouring… and I couldn’t be happier. Come under here.', 'One umbrella, two people, and the whole sleepy city to ourselves.'] },
  venice: { label: 'Canals and a gondola ride', lines: ['Canals, lanterns, a little gondola… it’s like another century.', 'A boat ride for two? I’ll even pretend I can sing.'] },
  rainbow: { label: 'A rainbow waterfall', lines: ['A waterfall… and a rainbow right behind it. Look at all those colours.', 'I’d climb any mountain just to see this with you.'] },
  galaxy: { label: 'Dancing among the stars', lines: ['We’re standing among the stars…', 'Planets, galaxies, all of it — and nothing shines like you.'] },
};
const WISH_KEYS: [string, RegExp][] = [
  ['castle', /disney|castle|princess|park|fairy|kingdom|ferris|carousel|roller|magic|fantasy|prince|amusement|fair\b/i],
  ['snow', /snow|winter|cold|ice|frozen|shimla|manali|kashmir|christmas|aurora|north|mountain/i],
  ['blossom', /sakura|cherry|blossom|japan|spring|flower|petal|pink|garden/i],
  ['city', /paris|eiffel|city|france|europe|london|lights|dinner|romantic|date|tower|night out|new york|dubai/i],
  ['rainbow', /rainbow|waterfall|butterfl|meadow|colou?r|falls\b/i],
  ['rainstreet', /\brain\b|umbrella|monsoon|drizzle|storm|puddle/i],
  ['venice', /venice|canal|gondola|boat|italy|river|bridge|cruise/i],
  ['glowsea', /glow|bioluminescent|sea\b|ocean|beach|wave|water|island|maldives|goa|shore/i],
  ['forest', /forest|jungle|enchant|mushroom|woods|elf|elves|nature|tree|avatar|pandora/i],
  ['balloons', /balloon|hot air|sunrise|dawn|morning|sunset|golden|cappadocia|fly|paraglid/i],
  ['galaxy', /galaxy|space|planet|universe|cosmos|moon|astronaut|milky|star|nebula|dance/i],
  ['lanterns', /lantern|sky|diwali|lamp|float|candle|festival/i],
];
function resolveWish(v: string): { theme: string; exact: boolean } {
  if (WISHES[v]) return { theme: v, exact: true };
  for (const [k, re] of WISH_KEYS) if (re.test(v)) return { theme: k, exact: true };
  const keys = Object.keys(WISHES); return { theme: keys[Math.floor(Math.random() * keys.length)], exact: false };
}
async function fountainWishes(my: number) {
  for (;;) {
    set({ line: '', options: [], wishUi: 'pick' });
    const choice = await new Promise<string>(r => { wishRes = r; });
    wishRes = null; set({ wishUi: '' });
    if (my !== token || choice === '@done') { set({ wishUi: '' }); return; }
    const { theme, exact } = resolveWish(choice);
    set({ wishLabel: WISHES[choice] ? WISHES[choice].label : choice, wishUi: 'coin' });
    await new Promise<void>(r => { coinRes = r; });
    coinRes = null; set({ wishUi: '', coinAt: Date.now() });
    try { sfx('splash'); } catch { /* */ }
    await sleep(1500);   // the coin flies and lands in the water
    if (my !== token) return;
    set({ flash: Date.now(), wishFx: Date.now() }); try { sfx('chime'); } catch { /* */ }
    await sleep(450);
    set({ wish: theme as Game['wish'] }); setFountainTheme(theme);
    if (theme === 'castle') { try { sfx('giggle'); } catch { /* */ } }
    await sleep(3200);   // let her take it all in
    const lines = exact ? WISHES[theme].lines : ['…The fountain didn’t quite understand that one, so it gave you its closest wish.', ...WISHES[theme].lines];
    for (const l of lines) { set({ line: l, kind: 'say', lineKey: get().lineKey + 1 }); await waitTap(); if (my !== token) return; }
    set({ line: '' });
  }
}
export async function startFountain() {
  if (get().world === 'fountain') return;
  token++; release?.(); sideOn = false; sideRel = null; wishRes = null; coinRes = null;
  set({ options: [], line: '', busy: true, fade: 1 });
  await sleep(900);
  pauseMusic(); stopAllAmbient(); setSfxMuted(false);
  startFountainAudio();
  set({ caption: 'Come with me… I know a place where wishes come true' });
  await sleep(4400);
  set({ caption: '' });
  await sleep(600);
  set({ world: 'fountain', tod: 'night', outfit: 'casual', pose: 'stand', naked: false, steam: false, showerOn: false, disco: false, rain: false, tint: '', lamp: true,
    gfHere: true, gfSeated: true, wish: '', wishUi: '', ringBox: '', ringOpen: false, fireworks: false, scene: false, caption: '', clothSeed: Math.floor(Math.random() * 1e9) });
  setShowerWater(false);
  await sleep(900);
  set({ fade: 0, busy: false });
  await sleep(800);
  play('fountain_1');
}

/** she tapped the owl's letter on the bedroom floor: a little side question — "wanna go to Hogwarts again?". Yes → the magic-school world;
 *  no → he lets it go and the conversation carries on exactly where it was. (Nothing at all is said when the letter merely lands.) */
export function owlLetterTapped() {
  const g = get(); if (entering || g.world !== 'bedroom' || g.busy || sideOn || g.scene || g.paused || g.intro !== 'done' || !g.started) return;
  keep = { options: g.options, line: g.line, kind: g.kind }; sideOn = true; set({ busy: true, options: [], line: '' });
  try { sfx('chime'); } catch { /* */ }
  void side('owl_ask');
}

// ---- the secret magic-school world: opened by tapping the Hogwarts letter the white owl drops in the bedroom (see Bedroom.tsx) ----
export async function startHogwarts() {
  const g = get(); if (entering || g.world !== 'bedroom' || g.intro !== 'done' || !g.started) return;   // works even mid-conversation / mid-hug
  entering = true;
  try { await startHogwartsInner(); } finally { entering = false; }
}
async function startHogwartsInner() {
  token++; release?.(); sideOn = false; sideRel = null;
  set({ options: [], line: '', busy: true, fade: 1 });
  await sleep(900);
  stopMusic(); stopAllAmbient(); setSfxMuted(false);
  hpPreloadScore();   // the 4 MB of music downloads during the black caption screen
  set({ caption: 'Let’s visit to Hogwarts.' });
  await sleep(4400);
  set({ caption: '' });
  await sleep(600);
  set({ world: 'hogwarts', tod: 'night', outfit: 'hogwarts', pose: 'stand', naked: false, steam: false, showerOn: false, disco: false, rain: false, tint: '', lamp: true,
    gfHere: true, gfSeated: true, hpArea: 'kings', cine: true, cineCh: 'kings', hedwigAt: Date.now(), wish: '', wishUi: '', ringBox: '', ringOpen: false, fireworks: false, scene: false, caption: '', clothSeed: Math.floor(Math.random() * 1e9) });
  setShowerWater(false);
  const film = runHpCinema();      // the whole opening film: King's Cross → platform 9¾ → the train → the viaduct → Hagrid → wands → brooms → the castle
  await sleep(700);
  set({ fade: 0 });
  await film;
  if (get().world !== 'hogwarts') return;
  if (WORLD_SONGS.hogwarts?.[0]?.file) { set({ musicWanted: true }); playSlot('hogwarts', 0, true); }
  await sleep(800);
  set({ busy: false });
  play('hp_after');
}
/** jump to another area of the magic-school world (the bar at the bottom of the screen) */
export async function goHpArea(area: Game['hpArea']) {
  const g = get(); if (g.world !== 'hogwarts' || g.hpArea === area || g.busy) return;
  token++; release?.(); sideOn = false; sideRel = null;
  set({ options: [], line: '', fade: 1, busy: true });
  await sleep(450);
  set({ hpArea: area, hedwigAt: Date.now() });
  // HP-CLIP: the broom area plays hedwigs_theme.mp3 on a loop (one lap of the flight = 17 s = the clip); any other area stops it
  if (area === 'sky') {
    pauseMusic(); if (hasHpTheme()) setHpThemeVolume(0, 300);
    playHpClip(HP_CLIPS.hedwig.file, HP_CLIPS.hedwig.volume, { loop: true, onEnd: () => {   // clip over (file missing, or she left the broom): the usual music comes back
      if (get().world !== 'hogwarts') return;
      if (hasHpTheme()) setHpThemeVolume(HP_THEME.exploreVolume, 1200); else setHpScore(0.22, 0.5);
      if (get().musicWanted) resumeMusic();
    } });
    setHpScore(0.22, 0.5);   // (silent while the clip is active)
  }
  else stopHpClip(500);
  await sleep(550);
  set({ fade: 0, busy: false });
  await sleep(350);
  play(`hp_${area}`);
}
/** autumn ⇄ winter (snow, frozen lake, scarves) */
export function toggleSeason() {
  const w = !get().hpWinter; set({ hpWinter: w });
  try { sfx('chime'); } catch { /* */ }
  const line = w ? 'Brr… good thing we brought our scarves.' : 'Autumn again. I like it — the air smells like woodsmoke.';
  set({ line, kind: 'say', lineKey: get().lineKey + 1, options: [] });
  window.setTimeout(() => { if (get().line === line) set({ line: '' }); }, 3600);
}
// ---- side exchanges: he reacts, she answers, he replies, then the story resumes exactly where it was ----
let sideOn = false, keep: { options: Opt[]; line: string; kind: 'say' | 'thought' } = { options: [], line: '', kind: 'say' };
const counts: Record<Act, number> = { hug: 0, kiss: 0, tease: 0, slap: 0, flower: 0, feed: 0, hold: 0 };
const sideTap = () => new Promise<void>(r => { sideRel = () => { sideRel = null; r(); }; });
function resume() {
  sideOn = false; sideRel = null; set({ busy: false, options: keep.options, line: keep.line, kind: keep.kind, lineKey: get().lineKey + 1 });
  // a hug / kiss / lamp / song chat is part of their talk too. If the ride is due, he asks now — at this natural pause (before this, only
  // button answers were counted, so someone who mostly used the side buttons could wait a very long time to be asked)
  ride.chats++;
  if (keep.options.length && rideDue()) { ride.asked = true; ride.resume = '@keep'; ride.restore = { options: keep.options, line: keep.line, kind: keep.kind }; void play('bday_ask'); }
}
async function side(id: string) {
  if (id === '@resume' || !nodes[id]) return resume();
  const n = nodes[id]; set({ options: [] });
  for (const s of n.steps) {
    if (!sideOn) return;
    if (typeof s === 'string') { set({ line: s, kind: 'say', lineKey: get().lineKey + 1 }); await sideTap(); if (!sideOn) return; }
    else if ('sfx' in s) sfx(s.sfx);
    else if ('hogwarts' in s) { sideOn = false; sideRel = null; await startHogwarts(); return; }
  }
  if (id === 'music_no') set({ openSongPanel: true });
  if (n.then) return side(n.then);
  set({ options: n.options ?? [] });
}

/** When she picks a song: he names it and asks if she likes it.
 *  Only interrupt at a natural pause (options on screen). Mid-dialogue song changes
 *  just switch the track — never freeze the conversation. */
export async function commentOnSong() {
  const g = get();
  if (g.busy || sideOn || g.paused || g.intro !== 'done' || !g.started) return;
  // mid-line / mid-steps: changing music must not steal the story
  if (!g.options.length) return;
  const name = getSongName(g.world, g.musicSlot) || 'this one';
  keep = { options: g.options, line: g.line, kind: g.kind };
  sideOn = true;
  set({ busy: true, options: [], line: '', kind: 'say' });
  set({ line: `Oh… is this “${name}”?`, lineKey: get().lineKey + 1 });
  await sideTap();
  if (!sideOn) return;
  set({ line: 'Do you like it?', lineKey: get().lineKey + 1 });
  await sideTap();
  if (!sideOn) return;
  set({
    busy: false,
    options: [
      { label: '“Yes… I like this.”', next: 'music_yes' },
      { label: '“Not really…”', next: 'music_no' },
    ],
  });
}

// register once
onSongUserPicked(() => { commentOnSong(); });

/** is it time for the long ride? (once per meeting, after 2-3 ordinary exchanges, never inside the secret worlds or in the middle of an intimate moment) */
function rideDue(next?: string) {
  const g = get();
  if (ride.asked || ride.chats < ride.need || !g.gfHere || g.scene || g.naked || g.showerOn || g.pose === 'bed' || g.paused) return false;
  if (['hogwarts', 'fountain', 'proposal', 'bday'].includes(g.world)) return false;
  if (next && /^bday_/.test(next)) return false;
  return bdayInProgress() || bdayPending() || bdayReplayDue();
}
export async function pick(o: Opt) {
  if (o.fn) { set({ options: [] }); o.fn(); return; }   // a custom answer (the magic-button chat) handles itself
  if (sideOn) { set({ options: [] }); return side(o.next ?? '@resume'); }
  set({ options: [] });
  if (!o.world) ride.chats++;
  if (!o.world && rideDue(o.next)) { ride.asked = true; ride.resume = o.next ?? 'where'; return play('bday_ask'); }
  if (o.world === 'beach' && get().outfit !== 'beach' && get().outfit !== 'swim') return play('out_ask');
  if (o.world) {
    if (READY.includes(o.world)) {
      // already in this world (not bedroom) → tease + replay path
      if (get().world === o.world && o.world !== 'bedroom' && WORLD_REPLAY[o.world]) {
        await play(`again_${o.world}`);
        return;
      }
      await goWorld(o.world);
    } else await play(`world_${o.world}`);
    return;
  }
  await play(o.next ?? 'hub');
}
/** play ONE action (hug / kiss …) without a side conversation — for when a chat line talks about it and it has to really happen (the birthday magic buttons) */
export async function doAct(a: Act): Promise<boolean> {
  const g = get(); if (g.busy || sideOn || g.scene || !g.gfSeated || g.bdChit) return false;
  set({ busy: true, options: [], line: '' });
  try { await runAct(a); } finally { set({ busy: false }); }
  return true;
}
// The permanent side buttons work any time she is seated.
export async function rail(a: Act) {
  const g = get(), hog = g.world === 'hogwarts' || g.world === 'bday';   // in the magic-school world a lingering thought bubble must not block the buttons
  if (g.busy || sideOn || g.scene || (g.pose !== 'sit' && !(hog && g.pose === 'stand')) || !g.gfSeated || (g.kind === 'thought' && g.line && !hog)) return;
  keep = hog && g.kind === 'thought' ? { options: g.options, line: '', kind: 'say' } : { options: g.options, line: g.line, kind: g.kind }; sideOn = true; set({ busy: true, options: [], line: '' });
  await runAct(a);  // sfx from ACTS.ev at contact time
  const now = Date.now(); if (now - seqAt > 120000) seq = [];
  seqAt = now; seq = [...seq, a].slice(-4);
  const hit = SECRETS.find(x => seq.length === x.seq.length && seq.every((v, k) => v === x.seq[k]));
  if (hit && get().world !== 'proposal' && get().world !== 'fountain' && get().world !== 'bday') { seq = []; sideOn = false; sideRel = null; set({ busy: false }); hit.start(); return; }
  const c = ++counts[a], ex = exchanges[a], id = c >= 4 && c % 2 === 0 ? ex.many : ex.pool[(c - 1) % ex.pool.length];
  side(id);
}
// The lamp button (bedroom only). Off -> he says the power is out and they talk; on -> he says the power is back. Then the story resumes where it was.
const lampCount = { on: 0, off: 0 };
export async function toggleLamp() {
  const g = get(); if (g.busy || sideOn || g.scene || g.pose !== 'sit' || !g.gfSeated || g.world !== 'bedroom' || (g.kind === 'thought' && g.line)) return;
  const on = !g.lamp, pool = on ? lampPool.on : lampPool.off;
  keep = { options: g.options, line: g.line, kind: g.kind }; sideOn = true; set({ lamp: on, busy: true, options: [], line: '' });
  sfx(on ? 'click' : 'power'); await sleep(on ? 700 : 1100);
  side(pool[lampCount[on ? 'on' : 'off']++ % pool.length]);
}
