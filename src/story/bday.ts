import { get, set } from '../state/store';
import { REASONS, loadProg, saveProg, resetProg, bdayPending, bdayInProgress } from './reasons';
import { sfx } from '../audio/audio';
import { startProposalMusic, endProposalAudio, crowdCheer, crowdAww, fireworkSfx, startCrowd } from '../audio/proposalAudio';
import { stopMusic, resumeMusic, onWorldChange } from '../audio/music';
import { setAmbientWorld, stopAllAmbient } from '../audio/ambient';
import { BDS, RW } from '../worlds/bdayFilm';
import { BD, BDFX } from '../worlds/anchors';
import { engineHum, engineStop, driveWind } from '../audio/bdayAudio';
import { play } from './engine';

/* ================= THE BIRTHDAY JOURNEY (flow) =================
 * invitation (script.ts: bday_* nodes) → new clothes → house → mountain drive → flower valley → golden palace → hall: surprise,
 * sudden sky + fireworks, the talk, the grand celebration → "100 reasons": ten worlds, ten reasons each (saved in the browser)
 * → happy birthday, the long kiss under the sakura tree → back home.
 * Scene lengths here must match the timelines in worlds/bdayFilm.tsx. */
const sleep = (ms: number) => new Promise<void>(r => setTimeout(r, ms));
let running = false, closedTotal = 0, closeWait: (() => void) | null = null, voiceA: HTMLAudioElement | null = null;
const now = () => Date.now();
const sub = (text: string, ms = 4200) => { set({ bdSub: text }); setTimeout(() => { if (get().bdSub === text) set({ bdSub: '' }); }, ms); };
/** a line from him in the speech bubble, without tapping (the cinematic parts) */
const say = async (text: string, ms = 3400) => { set({ line: text, kind: 'say', lineKey: get().lineKey + 1, options: [] }); await sleep(ms); };
const clearLine = () => set({ line: '', options: [] });

/** fade out → switch the birthday scene → fade in */
async function cut(id: string) { set({ fade: 1 }); await sleep(750); set({ bd: id, bdAt: now() }); await sleep(250); set({ fade: 0 }); }
/** the magic transition between the reason worlds: a flash, the old world dissolves into the new one */
async function morph(id: string) { set({ flash: now(), bdItems: [] }); try { sfx('chime'); } catch { /* */ } await sleep(500); set({ bd: id, bdAt: now() }); BDFX.fw = 0; }

function enterWorldState(first: string) {
  set({ world: 'bday', tod: 'afternoon', outfit: 'maxi', pose: 'stand', naked: false, steam: false, showerOn: false, disco: false, rain: false, tint: '', lamp: true,
    gfHere: true, gfSeated: true, wish: '', wishUi: '', ringBox: '', ringOpen: false, fireworks: false, scene: false, caption: '', hpArea: 'grounds',
    bd: first, bdAt: now(), bdItems: [], bdChit: null, bdVoice: null, bdSub: '', busy: true, line: '', options: [] });
  BDFX.fw = 0; BDFX.petals = 0; BDFX.confetti = 0; BDFX.dome = 0; BDFX.sakura = 0; BDS.hall = 'enter'; BDS.hallT0 = 0; BDS.kissEnd = false;
}
const hush = () => { try { stopMusic(); stopAllAmbient(); } catch { /* */ } };

/** called by the dialogue (a `{ bday: '…' }` step at the end of a node) */
export async function bdayStep(name: string) {
  if (running) return;
  running = true;
  try {
    if (name === 'journey') await runJourney();
    else if (name === 'resume') await runResume();
    else if (name === 'celebrate') await runCelebrate();
    else if (name === 'reasons') await runReasonsStart();
    else if (name === 'finale') await runFinale();
    else if (name === 'home') await runHome();
  } finally { running = false; }
}

/* ---------------- 1 · clothes, house, drive, valley, palace, hall ---------------- */
async function runJourney() {
  set({ options: [], line: '', busy: true, fade: 1 }); await sleep(800);
  hush(); try { startProposalMusic(); } catch { /* */ }
  // new clothes (still in the bedroom, in the dark): she in a new maxi dress, he in his best
  set({ outfit: 'maxi', pose: 'stand', clothSeed: Math.floor(Math.random() * 1e9), caption: 'A little later…' }); await sleep(2400); set({ caption: '' });
  set({ fade: 0 }); await sleep(1300);
  await say('Wow… look at you.', 3000); await say('That dress… I’ll never forget this moment.', 3400); clearLine(); await sleep(500);
  // → their house
  set({ fade: 1 }); await sleep(800);
  enterWorldState('house'); await sleep(450); set({ fade: 0 });
  try { engineHum(0.4); } catch { /* */ }
  sub('The road is waiting…', 3600);
  await sleep(17600);
  // → the mountain drive
  await cut('drive'); try { engineHum(0.7); driveWind(0.3); } catch { /* */ }
  sub('Mountains, and a road that doesn’t want to end…', 5200); setTimeout(() => sub('Wherever this goes… I’m with you.', 4600), 24000); setTimeout(() => sub('Just a little further…', 4200), 52000);
  await sleep(75600);
  // → the valley of flowers
  await cut('meadow'); try { engineStop(); driveWind(0.12); } catch { /* */ }
  sub('And then… a valley of flowers.', 4600); setTimeout(() => sub('Butterflies of every colour…', 4400), 22000); setTimeout(() => sub('And on the hill — a golden palace.', 4800), 50000);
  setTimeout(() => { try { sfx('chime'); } catch { /* */ } }, 61000);
  await sleep(71600);
  // → inside the palace
  await cut('hall'); try { driveWind(0); startCrowd(); } catch { /* */ }
  setTimeout(() => { try { crowdAww(); sfx('chime'); } catch { /* */ } }, 1500);
  setTimeout(() => { try { sfx('smile'); } catch { /* */ } }, 9500);
  setTimeout(() => { set({ flash: now() }); try { fireworkSfx(); crowdCheer(); sfx('chime'); } catch { /* */ } set({ cheer: now(), confetti: now() }); }, 19800);
  setTimeout(() => { try { fireworkSfx(); } catch { /* */ } }, 21300);
  await sleep(34200);
  BDS.hall = 'talk'; BDS.hallT0 = (now() - get().bdAt) / 1000;
  set({ busy: false, bdSub: '' });
  await sleep(600);
  play('bday_talk');
}

/* ---------------- 2 · the grand celebration → the 100 reasons ---------------- */
async function runCelebrate() {
  set({ busy: true, line: '', options: [] });
  BDS.hall = 'celebrate'; BDS.hallT0 = (now() - get().bdAt) / 1000;
  try { crowdCheer(); fireworkSfx(); sfx('chime'); } catch { /* */ } set({ cheer: now(), confetti: now(), flash: now() });
  setTimeout(() => { try { crowdCheer(); } catch { /* */ } set({ cheer: now(), confetti: now() }); }, 5000);
  setTimeout(() => { try { crowdCheer(); fireworkSfx(); } catch { /* */ } set({ cheer: now(), confetti: now() }); }, 10000);
  sub('Happy Birthday!', 5200);
  await sleep(15500);
  BDS.hall = 'talk'; BDS.hallT0 = (now() - get().bdAt) / 1000; BDFX.fw = 1;
  set({ busy: false }); await sleep(500);
  play('bday_reasons1');
}
async function runReasonsStart() {
  set({ busy: true, line: '', options: [], bdShow: true, bdCount: 0 });
  saveProg({ stage: 'reasons', opened: 0 });
  await runReasons();
}

/* ---------------- 3 · the 100 reasons ---------------- */
const INTRO: string[][] = [
  ['Look… a butterfly is coming for you.', 'Every shiny one that lands on you holds a reason why I love you.', 'Tap it. Take your time — there are a hundred.'],
  ['A new place… and the same promise.', 'More butterflies are on their way to you.'],
  ['Hedwig is bringing ten little scrolls…', 'Tap each one.'],
  ['Angels are flying tonight.', 'One of them has something for you.'],
  ['Sunshine, a quiet lake… and a little bird with news.'],
  ['Look at the sea… something is floating toward you.'],
  ['Make a wish — the stars are falling for you.'],
  ['Balloons at sunrise… one is coming down with a letter.'],
  ['The whole forest is blooming for you.'],
  ['The last stretch… the sky itself is carrying them to you.'],
];
const ICON = ['butterfly', 'butterfly', 'scroll', 'note', 'note', 'bottle', 'star', 'note', 'bloom', 'note'];
async function runResume() {
  const p = loadProg(); set({ options: [], line: '', busy: true, fade: 1 }); await sleep(800); hush(); try { startProposalMusic(); } catch { /* */ }
  set({ outfit: 'maxi', clothSeed: Math.floor(Math.random() * 1e9) });
  if (p.opened >= 100) { enterWorldState('hall'); set({ bdShow: true, bdCount: 100 }); BDS.hall = 'talk'; BDS.hallT0 = 0; await sleep(500); set({ fade: 0 }); await sleep(800); await runFinale(true); return; }
  const w = Math.floor(p.opened / 10);
  enterWorldState(`r${w + 1}`); set({ bdShow: true, bdCount: p.opened }); await sleep(500); set({ fade: 0 });
  sub(`Reasons ${w * 10 + 1}–${w * 10 + 10}  ·  ${RW[w].name}`, 4200); await sleep(1800);
  await say(p.opened === 0 ? 'Come… let’s begin.' : 'Welcome back. Let’s continue where we stopped.', 3200); clearLine();
  await runReasons(true);
}
async function runReasons(resumed = false) {
  const startW = Math.floor(loadProg().opened / 10);
  for (let w = startW; w < 10; w++) {
    if (!(resumed && w === startW)) { await morph(`r${w + 1}`); sub(`Reasons ${w * 10 + 1}–${w * 10 + 10}  ·  ${RW[w].name}`, 4800); await sleep(2600); }
    if (!(resumed && w === startW)) { for (const l of INTRO[w]) await say(l, 3700); clearLine(); }
    await collectWorld(w);
    if (get().world !== 'bday') return;
    if (w < 9) { await sleep(900); await say(`That’s ${w * 10 + 10} reasons…`, 2600); clearLine(); }
  }
  await sleep(700);
  play('bday_final');
}
const untilClosed = (target: number) => new Promise<void>(r => { const chk = () => { if (closedTotal >= target) r(); else closeWait = chk; }; chk(); });
async function collectWorld(w: number) {
  const kind = RW[w].kind, icon = ICON[w];
  for (;;) {
    const opened = loadProg().opened, inWorld = opened - w * 10; if (inWorld >= 10 || opened >= 100) return;
    if (kind === 'scroll') {
      await sleep(6500);   // Hedwig flies in and lands on the rod
      const need = 10 - inWorld, target = closedTotal + need, born = now();
      set({ bdItems: Array.from({ length: need }, (_, s) => ({ slot: s, kind: icon, n: opened + s, hue: (s * 37 + 20) % 360, born })) }); try { sfx('chime'); } catch { /* */ }
      await untilClosed(target); await sleep(1200); continue;
    }
    const target = closedTotal + 1;
    await sleep(1100);
    set({ bdItems: [{ slot: 0, kind: icon, n: opened, hue: Math.floor(Math.random() * 360), born: now() }] });
    await untilClosed(target); await sleep(1700);
  }
}
/** she taps an item (called by the HUD) */
export function openReason(slot: number) {
  const g = get(); if (g.bdChit || !BD.r[slot]) return;
  const p = loadProg(), n = p.opened; if (n >= 100) return;
  const r = REASONS[n];
  set({ bdChit: { n: n + 1, text: r.text, voice: r.voice }, bdCount: n + 1, bdItems: g.bdItems.filter(i => i.slot !== slot) });
  saveProg({ stage: 'reasons', opened: n + 1 });
  try { sfx('chime'); } catch { /* */ }
  if (r.voice) startVoice(r.voice, n + 1);
}
/** she is done reading → her smile, and the next one comes */
export function closeChit() {
  if (!get().bdChit) return;
  set({ bdChit: null }); closedTotal++;
  try { sfx(Math.random() < 0.5 ? 'giggle' : 'smile'); } catch { /* */ }
  const w = closeWait; closeWait = null; w?.();
}

/* ---------------- voice notes: the Instagram-style player at the bottom ---------------- */
const voiceUrl = (u: string) => `${(import.meta as unknown as { env: { BASE_URL: string } }).env.BASE_URL || '/'}${u}`;
function startVoice(src: string, n: number) {
  stopVoice(); set({ bdVoice: { n, src } });
  try { const a = new Audio(voiceUrl(src)); voiceA = a; a.preload = 'auto'; a.onended = () => { setTimeout(() => { if (voiceA === a) { set({ bdVoice: null }); voiceA = null; } }, 900); }; a.onerror = () => { /* the file is not there yet: the player shows "not found" */ }; void a.play().catch(() => { /* */ }); } catch { /* */ }
}
export const getVoice = () => voiceA;
export function stopVoice() { try { voiceA?.pause(); } catch { /* */ } voiceA = null; set({ bdVoice: null }); }
export function toggleVoice() { const a = voiceA; if (!a) return; if (a.paused) void a.play().catch(() => { /* */ }); else a.pause(); }
export function seekVoice(f: number) { const a = voiceA; if (a && isFinite(a.duration)) a.currentTime = Math.max(0, Math.min(a.duration, a.duration * f)); }

/* ---------------- 4 · happy birthday, the kiss under the sakura tree, home ---------------- */
async function runFinale(fromResume = false) {
  set({ busy: true, options: [], line: '' });
  if (!fromResume) { await say('That’s all one hundred…', 3000); await say('And I’d still have so many more.', 3400); await say('Happy birthday, my love.', 3600); clearLine(); }
  stopVoice(); saveProg({ stage: 'finale', opened: 100 });
  BDS.kissEnd = false; set({ flash: now(), bdItems: [] }); try { sfx('chime'); crowdCheer(); } catch { /* */ } await sleep(550);
  set({ bd: 'sakura', bdAt: now(), bdShow: false, fade: 0 }); sub('Happy Birthday…', 4400);
  setTimeout(() => { try { sfx('kiss'); } catch { /* */ } }, 12600);
  setTimeout(() => { try { sfx('chime'); crowdAww(); } catch { /* */ } }, 13200);
  setTimeout(() => { set({ flash: now() }); try { fireworkSfx(); } catch { /* */ } }, 21000);
  await sleep(40000); BDS.kissEnd = true;
  setTimeout(() => { try { sfx('sigh'); } catch { /* */ } }, 1800);
  await sleep(4200);
  set({ busy: false }); await sleep(400);
  play('bday_end');
}
async function runHome() {
  set({ busy: true, line: '', options: [] }); await sleep(300);
  await cut('home'); BDFX.fw = 0; BDFX.sakura = 0; BDFX.petals = 0; try { endProposalAudio(); startProposalMusic(); } catch { /* */ }
  sub('Home…', 4000); await sleep(21500);
  set({ fade: 1 }); await sleep(900);
  try { endProposalAudio(); } catch { /* */ }
  saveProg({ stage: 'done', opened: 100 });
  set({ world: 'bedroom', bd: '', bdShow: false, bdItems: [], bdChit: null, bdVoice: null, bdSub: '', outfit: 'casual', pose: 'sit', clothSeed: Math.floor(Math.random() * 1e9), tod: 'night', lamp: true, caption: '', busy: false, line: '', options: [] });
  try { setAmbientWorld('bedroom'); onWorldChange('bedroom'); resumeMusic(); } catch { /* */ }
  await sleep(500); set({ fade: 0 }); await sleep(1500);
  play('bday_after');
}

export { resetProg, bdayPending, bdayInProgress };
/** stop everything (leaving the world by any other way) */
export function bdayAbort() { stopVoice(); try { engineStop(); driveWind(0); } catch { /* */ } running = false; set({ bd: '', bdShow: false, bdItems: [], bdChit: null, bdSub: '' }); }
