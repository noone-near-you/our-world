import { get, set, type Game } from '../state/store';
import { CINE } from '../worlds/anchors';
import { sfx } from '../audio/audio';
import { setAmbientWorld } from '../audio/ambient';
import { HP_THEME, hasHpTheme, playHpTheme, setHpThemeVolume } from '../audio/hpTheme';
import { HP_CLIPS, playHpClip, stopHpClip } from '../audio/hpClips';   // HP-CLIP
import { startHpScore, setHpScore as setHpScoreRaw, stopHpScore, hpWhistle, hpSteam, hpTrainSpeed, hpOwl, hpWind, hpSparkle, hpWandChoose, hpWhoosh, hpShopBell, hpPortal, hpHallOn, hpHallOff, hpCheer, hpSay, hpSpeechBusy, hpStopSpeak, hpPrimeVoice, hpPreloadVoices, hpPreloadScore } from '../audio/hpAudio';

/* ================= the opening film of the magic-school world =================
 * Chapter order, subtitles and sound cues. Where everybody stands and where the camera goes is in worlds/hpFilm.tsx (same chapter ids). */
type Sub = [number, string, string];        // seconds, speaker ('him' | 'her' | npc id), line
type Cue = [number, () => void];            // seconds, what happens
interface Chapter { id: string; area: Game['hpArea']; sec: number; subs: Sub[]; cues?: Cue[]; cut?: boolean; mood?: number }
/** the built-in score follows the mood of each chapter; your own theme (audio/hpTheme.ts) just plays */
const setHpScore = (i: number, v = 0.9) => { curMood = i; if (!hasHpTheme()) setHpScoreRaw(i, v); };
/** HP-CLIP: play a short theme clip and tone the background score down while it sounds */
let curMood = 0.3;
const clip = (file: string, vol: number, loop = false) => { clipDuck(); playHpClip(file, vol, {
  loop,
  onEnd: () => { if (!running) return; if (hasHpTheme()) setHpThemeVolume(HP_THEME.volume, 1200); else setHpScoreRaw(curMood, 0.9); },
}); };
const clipDuck = () => { if (hasHpTheme()) setHpThemeVolume(0, 300); else setHpScoreRaw(curMood, 0.0001); };
const flash = () => set({ flash: Date.now() });
const NAME: Record<string, string> = { hagrid: 'Hagrid', ollivander: 'Mr Ollivander', dumbledore: 'Professor Dumbledore', mcgonagall: 'Professor McGonagall', snape: 'Professor Snape', harry: 'Harry', ron: 'Ron', hermione: 'Hermione', nick: 'Nearly Headless Nick' };

const CHAPTERS: Chapter[] = [
  { id: 'kings', area: 'kings', sec: 14, mood: 0.3, subs: [
    [0.6, 'him', 'Platform nine… platform ten.'], [3.2, 'her', 'But where’s nine and three-quarters? That’s just a wall.'],
    [6.0, 'him', 'Trust me. Run straight at it. Together.'], [8.6, 'her', 'Together. Always.'] ],
    cues: [[0.2, () => hpOwl('hoot')], [8.4, () => hpPortal()], [9.6, flash]] },
  { id: 'board', area: 'platform', sec: 18, cut: true, mood: 0.4, subs: [
    [1.2, 'her', 'We… we actually did it.'], [4.2, 'him', 'Look at that sign. It’s real. It’s really, truly real.'],
    [8.2, 'her', 'And listen — the whole platform is breathing steam.'], [12.0, 'him', 'Our carriage is just down there. Come on!'] ],
    cues: [[0.3, () => hpSteam(3, 0.1)], [1.5, () => hpOwl('hoot')], [15.5, () => hpWhistle(false)]] },
  { id: 'carriage', area: 'carriage', sec: 18, cut: true, mood: 0.3, subs: [
    [1.0, 'him', 'A compartment all to ourselves. And Hedwig’s already settled in.'], [5.2, 'her', 'Do you think we’ll be in the same house?'],
    [9.0, 'him', 'Wherever they put us… I’m sitting next to you.'], [13.0, 'her', 'Did you hear that? The whistle —'] ],
    cues: [[2, () => hpOwl('hoot')], [14.6, () => { hpWhistle(true); hpSteam(3.5, 0.12); }], [15.8, () => hpTrainSpeed(0.12)]] },
  { id: 'leaving', area: 'journey', sec: 26, cut: true, mood: 0.6, subs: [], cues: [[0, () => { hpSteam(2.5, 0.14); setHpScore(0.7); }], [1.5, () => hpWhistle(false)], [14, () => hpWhistle(false)]] },
  { id: 'journey', area: 'journey', sec: 30, mood: 0.9, subs: [
    [2.0, 'her', 'The whole world is rolling past the window…'], [9.0, 'him', 'Fields, forests, a lake the colour of tea.'],
    [17.0, 'her', 'The sky keeps changing. Is this even our world anymore?'], [24.0, 'him', 'Keep your eyes ahead — something’s coming.'] ],
    cues: [[20, () => hpWind(0.4)]] },
  { id: 'viaduct', area: 'journey', sec: 34, cut: true, mood: 1, subs: [
    [3.0, 'him', 'We’re riding on top of the sky…'], [13.0, 'her', 'Look how far down the valley goes.'], [27.0, 'her', 'And there — across the lake. Hogwarts.'] ],
    cues: [[1, () => hpWhistle(true)], [6, () => hpWind(0.6)], [26.5, () => hpSparkle(8)],
      ...(HP_CLIPS.potterAtTrain ? [[HP_CLIPS.trainStartSec, () => clip(HP_CLIPS.potter.file, HP_CLIPS.potter.volume)] as Cue] : [])] },   // HP-CLIP: 18 s over the zoomed-out train
  { id: 'arrive', area: 'platform', sec: 16, cut: true, mood: 0.35, subs: [
    [2.0, 'hagrid', 'Firs’ years! Firs’ years over here!'], [6.0, 'him', 'That voice… is that —'],
    [7.8, 'hagrid', 'Hagrid’s the name. Keeper o’ Keys an’ Grounds. Yeh two must be the ones I was sent fer.'], [11.8, 'her', 'We’re so happy to meet you, Hagrid.'],
    [13.4, 'hagrid', 'Righ’ then. Wands first — follow me.'] ],
    cues: [[0.2, () => { hpWind(0); hpTrainSpeed(0); hpSteam(3, 0.1); hpWhistle(false); }], [9.5, () => hpOwl('hoot')]] },
  { id: 'shop', area: 'shop', sec: 28, cut: true, mood: 0.3, subs: [
    [1.0, 'ollivander', 'Ah… I wondered when the two of you would come.'], [4.4, 'ollivander', 'The wand chooses the wizard. It has never been the other way round.'],
    [8.4, 'ollivander', 'Try this one. Holly and phoenix feather. Give it a wave.'], [12.4, 'ollivander', 'Curious… very curious. It seems it has chosen you.'],
    [16.0, 'ollivander', 'And for you, my dear… willow and unicorn hair.'], [21.0, 'her', 'It’s warm. It feels… alive.'], [23.0, 'ollivander', 'Splendid. Be good to each other — wands and wizards alike.'], [26.0, 'hagrid', 'Brooms nex’! The castle’s a fair way off.'] ],
    cues: [[0.5, () => hpShopBell()], [11.9, () => { hpWandChoose(); flash(); }], [19.9, () => { hpWandChoose(); flash(); }]] },
  { id: 'fly', area: 'sky', sec: 17, cut: true, mood: 1, subs: [   // HP-CLIP: 17 s long = the length of hedwigs_theme.mp3
    [1.0, 'him', 'I’m flying! Are you seeing this?!'], [4.0, 'her', 'Don’t look down! …Okay, look down. It’s gorgeous.'],
    [7.4, 'him', 'The whole lake is glowing!'], [10.4, 'her', 'Race you to the castle!'], [13.8, 'him', 'Easy on the landing…'] ],
    cues: [[0.0, () => { clip(HP_CLIPS.hedwig.file, HP_CLIPS.hedwig.volume); hpWind(0.8); hpWhoosh(); }], [4.6, () => hpOwl('screech')], [10.4, () => hpWhoosh()], [15, () => hpWind(0.2)]] },
  { id: 'grounds', area: 'grounds', sec: 18, cut: true, mood: 0.45, subs: [
    [1.5, 'mcgonagall', 'Ah, there you are. We have been expecting you.'], [5.0, 'mcgonagall', 'Welcome to Hogwarts. The feast is about to begin.'],
    [9.4, 'hagrid', 'Tol’ yeh, didn’ I? Best school in the world.'], [12.6, 'him', 'Hedwig! You found us!'], [15.4, 'her', 'Let’s go in.'] ],
    cues: [[0.2, () => hpWind(0)], [11.2, () => { set({ hedwigAt: Date.now() }); hpOwl('hoot'); }]] },
  { id: 'hall', area: 'hall', sec: 22, cut: true, mood: 0.5, subs: [
    [1.6, 'dumbledore', 'Welcome… to a new year at Hogwarts.'], [5.6, 'dumbledore', 'We have two very special guests tonight. May their stay be full of wonder.'],
    [11.0, 'nick', 'Do try the treacle tart! I can’t, sadly.'], [15.0, 'her', 'It’s like the whole sky is on the ceiling.'], [18.4, 'him', 'Come on — there’s so much more to see.'] ],
    cues: [[0.3, () => hpHallOn()], [9.6, () => hpCheer()], [20.5, () => hpHallOff()]] },
  { id: 'pitch', area: 'pitch', sec: 14, cut: true, mood: 0.75, subs: [
    [1.0, 'harry', 'That’s the match up there! Someone’s chasing the Snitch.'], [4.8, 'ron', 'Bet you can’t spot it. It’s tiny and mad fast.'],
    [8.2, 'her', 'There! A flash of gold!'], [10.8, 'harry', 'Good eyes! You’d make a brilliant Seeker.'] ],
    cues: [[0.2, () => hpWind(0.25)], [8.2, () => hpSparkle(6)], [12.8, () => hpWind(0)]] },
  { id: 'common', area: 'common', sec: 14, cut: true, mood: 0.3, subs: [
    [1.0, 'hermione', 'Oh, you must be the new ones. The fire’s lit — sit anywhere.'], [4.8, 'ron', 'Don’t let Hermione quiz you on spells. She never stops.'],
    [8.0, 'hermione', 'I do not… well. Maybe a little.'], [10.8, 'him', 'Honestly? This might be the comfiest place in the world.'] ] },
  { id: 'chamber', area: 'chamber', sec: 10, cut: true, mood: 0.25, subs: [
    [1.2, 'snape', 'Wandering the dungeons… after dark?'], [3.8, 'her', 'We were only exploring.'], [5.8, 'snape', 'Mind the dripping. And the snake.'], [8.0, 'him', '…Snake?!'] ] },
];

let skipped = false, timers: number[] = [], ticker: number | null = null, running = false;
const wait = (ms: number) => new Promise<void>(r => { const t0 = Date.now(), id = window.setInterval(() => { if (skipped || Date.now() - t0 >= ms) { clearInterval(id); r(); } }, 50); });
const at = (ms: number, f: () => void) => { timers.push(window.setTimeout(f, ms)); };
const clearTimers = () => { timers.forEach(clearTimeout); timers = []; };

/** the Skip button */
export function skipHpCinema() { if (running) skipped = true; }

/** every line goes through one queue: a line starts when the one before it has been said completely, and its subtitle follows its voice */
function say(who: string, text: string) {
  let key = 0;
  hpSay(who, text, Math.max(2600, text.length * 68),
    () => { key = get().cineKey + 1; set({ cineWho: NAME[who] ?? '', cineText: text, cineKey: key }); CINE.speaker = who; },
    () => window.setTimeout(() => { if (get().cineKey === key) { set({ cineText: '', cineWho: '' }); CINE.speaker = ''; } }, 700));
}
/** let the last spoken line finish before the film moves on (never longer than 15 s) */
async function drainSpeech() { const t0 = Date.now(); while (hpSpeechBusy() && !skipped && Date.now() - t0 < 15000) await wait(100); }

/** plays the whole film. Resolves when it has finished (or been skipped). */
export async function runHpCinema() {
  skipped = false; running = true; CINE.speaker = ''; hpStopSpeak(); hpPrimeVoice(); hpPreloadScore(); hpPreloadVoices(CHAPTERS.flatMap(ch => ch.subs.map(([, w, t]) => [w, t] as [string, string])));
  set({ cine: true, cineText: '', cineWho: '', hpArea: CHAPTERS[0].area, cineCh: CHAPTERS[0].id });
  if (HP_CLIPS.potterAtOpening) clip(HP_CLIPS.potter.file, HP_CLIPS.potter.volume);   // HP-CLIP: first, so the old music starts silent
  if (hasHpTheme()) playHpTheme(HP_THEME.film, HP_THEME.volume); else startHpScore(0.3, 0.9);
  ticker = window.setInterval(() => hpTrainSpeed(Math.min(1, CINE.speed / 22)), 250);
  for (let i = 0; i < CHAPTERS.length && !skipped; i++) {
    const ch = CHAPTERS[i], first = i === 0;
    if (!first && ch.cut) { set({ fade: 1, cineText: '', cineWho: '' }); CINE.speaker = ''; await wait(520); if (skipped) break; }
    CINE.t0 = performance.now(); CINE.speed = ch.id === 'carriage' ? 0 : CINE.speed;
    set({ hpArea: ch.area, cineCh: ch.id });
    if (ch.mood !== undefined) setHpScore(ch.mood, 0.9);
    if (!first && ch.cut) { await wait(260); set({ fade: 0 }); }
    ch.subs.forEach(([s, who, text]) => at(s * 1000, () => say(who, text)));
    ch.cues?.forEach(([s, f]) => at(s * 1000, f));
    await wait(ch.sec * 1000);
    await drainSpeech();
    clearTimers();
  }
  clearTimers(); if (ticker !== null) { clearInterval(ticker); ticker = null; }
  stopHpClip(900);   // HP-CLIP
  hpTrainSpeed(0); hpWind(0); hpHallOff(); hpStopSpeak(); CINE.speaker = ''; CINE.speed = 0;
  const wasSkipped = skipped;
  set({ fade: 1, cineText: '', cineWho: '' }); await new Promise<void>(r => setTimeout(r, 650));
  set({ cine: false, cineCh: '', hpArea: 'grounds', hedwigAt: Date.now(), busy: false });
  CINE.on = false; running = false; skipped = false;
  if (hasHpTheme()) { if (HP_THEME.explore) playHpTheme(HP_THEME.explore, HP_THEME.exploreVolume); else setHpThemeVolume(HP_THEME.exploreVolume); } else setHpScoreRaw(0.22, 0.5);
  await new Promise<void>(r => setTimeout(r, 450)); set({ fade: 0 });
  void wasSkipped; void stopHpScore; void sfx; void setAmbientWorld;
}
