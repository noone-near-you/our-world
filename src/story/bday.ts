import { get, set, type Opt } from '../state/store';
import { REASONS, introsGiven, introGiven, loadProg, saveProg, resetProg, resetReplay, bdayPending, bdayInProgress } from './reasons';
import { sfx } from '../audio/audio';
import { startProposalMusic, stopProposalMusic, endProposalAudio, crowdCheer, crowdAww, fireworkSfx, startCrowd, FW, warmFirework, stopFireworkSfx } from '../audio/proposalAudio';
import { pauseMusic, stopMusic, resumeMusic, onWorldChange, playTheme, primeTheme, startBedroomTheme, bdayHasTheme, themeKey, onUserChoseSong, isMusicActivelyPlaying, fadeOutMusic, themeFile } from '../audio/music';
import { setAmbientWorld, stopAllAmbient, stopAmbient, setRainSound } from '../audio/ambient';
import { BDS, RW } from '../worlds/bdayFilm';
import { VEH, resetVctl, honkFlash } from '../worlds/bdayJourney';
import { BD, BDFX, CINE } from '../worlds/anchors';
import { setCrackerGate, engineHum, engineStop, driveWind, crackers, gateSfx, playBirdsFile, stopBirdsFile, spellSfx, playHorn, playCelebrationSong, stopCelebrationSong, warmCelebrationSong, CELEBRATION_SECONDS, playSakuraSong, stopSakuraSong, warmSakuraSong } from '../audio/bdayAudio';
import { fxStart, fxStopAll, FXD, cycleSky, cycleKSky, resetSky, FAIRY, fairyReset, RIDE, RIDE_LEN, rideReset, type Magic } from '../worlds/bdayFx';
import { startRadio, stopRadio, radioAvailable, radioIsOn, warmRadio } from '../audio/carRadio';
import { play, doAct } from './engine';
import { ride as chatRide } from './script';
import { LETTER_VOICE } from './letter';
import { vaultFile, vaultCached, vaultKeep, vaultUse } from '../vault';
import { preload, drop, dropAll } from '../audio/preload';
import { endSfx } from '../audio/audio';

/* ================= THE BIRTHDAY JOURNEY (flow) =================
 * invitation (script.ts: bday_* nodes) → new clothes → house → mountain drive → flower valley → golden palace → hall: surprise,
 * sudden sky + fireworks, the talk, the grand celebration → "100 reasons": ten worlds, ten reasons each (saved in the browser)
 * → happy birthday, the long kiss under the sakura tree → back home.
 * Scene lengths here must match the timelines in worlds/bdayFilm.tsx. */
const sleep = (ms: number) => new Promise<void>(r => setTimeout(r, ms));
/** a sleep that a world-jump / skip can cut short */
const wakers: (() => void)[] = [];
const isleep = (ms: number) => new Promise<void>(r => { const done = () => { clearTimeout(t); const i = wakers.indexOf(done); if (i >= 0) wakers.splice(i, 1); r(); }; const t = window.setTimeout(done, ms); wakers.push(done); });
const wakeAll = () => { for (const f of wakers.splice(0)) f(); closeWait?.(); };
let skipReq = false, jumpTo: number | null = null;
const jt: number[] = [];   // pending timers of the journey (cleared when she skips it)
const later = (fn: () => void, ms: number) => { jt.push(window.setTimeout(fn, ms)); };
let running = false, closedTotal = 0, closeWait: (() => void) | null = null, voiceA: HTMLAudioElement | null = null;
const now = () => Date.now();
const sub = (text: string, ms = 4200) => { set({ bdSub: text }); setTimeout(() => { if (get().bdSub === text) set({ bdSub: '' }); }, ms); };
/** a line from him in the speech bubble, without tapping (the cinematic parts) */
const say = async (text: string, ms = 3400) => { if (skipAllReq) return; set({ line: text, kind: 'say', lineKey: get().lineKey + 1, options: [] }); await isleep(ms); };
const clearLine = () => set({ line: '', options: [] });
/** what they wear in each world (summer dress by default, a winter coat in the snow, robes at Hogwarts …) */
const OUTFIT: ('maxi' | 'beach' | 'wedding' | 'hogwarts' | 'winter')[] = ['maxi', 'maxi', 'hogwarts', 'wedding', 'beach', 'maxi', 'winter', 'maxi', 'maxi', 'maxi'];
const dress = (o: string) => set({ outfit: o as 'maxi', clothSeed: Math.floor(Math.random() * 1e9) });
/** the birds of the garden world sing in the sunny scenes */
const BIRD_SCENES = ['meadow', 'r2', 'r5', 'r10'];
/** no ambient sounds in the birthday scenes: only the scene's own theme (the birds / rain buttons still work when she presses them) */
function ambienceFor(_id: string) { try { stopAmbient(); setRainSound(false); } catch { /* */ } }
/** your own song for this scene (src/audio/music.ts → BDAY_THEMES.<scene>), otherwise the built-in romantic music keeps playing */
let fileTheme = false, userSong = false;
/** she picked her own song from the music panel: the birthday world's background theme (built-in or file) stops and does not come back while her song plays */
onUserChoseSong(w => { if (w !== 'bday') return; userSong = true; fileTheme = false; themeHeld = false; try { endProposalAudio(); } catch { /* */ } });
/** the built-in romantic background music — but never on top of a song she chose herself */
/** the old built-in synthesized romantic music is GONE from the birthday: scenes without a theme file are simply silent */
const bgMusic = () => { /* removed on purpose */ };
function theme() { try { if (radioIsOn()) return; if (userSong) { if (isMusicActivelyPlaying()) return; userSong = false; } if (bdayHasTheme()) { endProposalAudio(); set({ musicWanted: true }); playTheme(themeKey(get().bd), false); fileTheme = true; } else { if (fileTheme || isMusicActivelyPlaying()) stopMusic(); endProposalAudio(); fileTheme = false; } } catch { /* */ } }
/** the buttons on the left: rain, birds, lanterns … */
/** Glowing Forest 🧚: a little fairy flies in, circles her, casts a spell — and she becomes a princess (gown + crown) while the fairy tells her how beautiful she is */
let fairyBusy = false;
async function fairyMagic() {
  if (fairyBusy || FAIRY.t >= 0) return; fairyBusy = true;
  const here = () => get().bd === 'r9';
  try {
    fairyReset(); FAIRY.t = 0; try { sfx('chime'); } catch { /* */ }
    await isleep(3800); if (!here()) return;
    sub('🧚  Oh… there you are, my lady!', 2800); await isleep(2900); if (!here()) return;
    FAIRY.cast = true; try { spellSfx(); } catch { /* */ }
    await isleep(2600); if (!here()) return;
    set({ flash: now() }); FAIRY.burst = 1; if (get().outfit !== 'princess') dress('princess'); try { sfx('chime'); } catch { /* */ }
    await isleep(1100); if (!here()) return; FAIRY.cast = false;
    sub('🧚  Look at you… how beautiful you are, my lady!', 4200); await isleep(4400); if (!here()) return;
    sub('🧚  A real princess. Happy birthday! 👑', 3600); await isleep(3800);
  } finally { if (FAIRY.t >= 0) { FAIRY.cast = false; FAIRY.leave = 0; } fairyBusy = false; }
}
/** every magic button: he says something flirty in his speech bubble, and SHE chooses how to answer (shy / teasing / naughty) from the answer buttons — then he reacts */
type Talk = [string, string, string, string];   // [his line, her shy answer, her teasing answer, her naughty answer]
const TALK1: Record<string, Talk> = {
  lanterns: ['Make a wish, love… I already know mine is standing right next to me.', 'Stop… I’m blushing in front of the lanterns 🙈', 'My wish? You, a blanket, and no plans 😏', 'I wish you’d take me home and unwrap me slowly…'],
  glow: ['The glow looks beautiful on you… but I’d rather see you in nothing but moonlight.', 'You can’t just say that out loud…', 'Careful, you’re staring again 😉', 'Then take me somewhere the light can’t find us…'],
  rain: ['Come here, let me keep you warm… I don’t mind you soaking my shirt.', 'I’m already shivering… from you, actually.', 'You just want a reason to hold me, admit it 😌', 'Soaked clothes are so annoying… maybe we should take them off.'],
  birds: ['Even the birds are jealous I get to hold you.', 'They’re just singing because I’m yours 💗', 'Don’t make me blush in front of an audience!', 'Let them watch… but I’d rather have you all to myself.'],
  candles: ['Candlelight, you, and me… I don’t want this night to end.', 'It doesn’t have to… 🙈', 'You planned this, didn’t you? 😏', 'Blow out every candle, and come closer…'],
  spell: ['I don’t need magic… you already put me under your spell.', 'Maybe I cast it a long time ago 💫', 'Abracadabra… now you have to kiss me 😋', 'Then let me cast a spell that makes your hands wander…'],
  jelly: ['They glow like you do when you laugh… I can’t stop staring.', 'You’re supposed to look at the jellyfish, silly 🙈', 'Eyes on the sea, mister… or I’ll make you.', 'I’d rather you stare at me… without anything in the way 😈'],
  wave: ['Hold my hand, love, I won’t let any wave take you away.', 'Only if you hold me tighter…', 'And what if I’d rather get swept off by you? 😏', 'Take me into the water… and warm me up after 🔥'],
  feathers: ['Soft, like your skin… I’m trying so hard to behave.', 'Please don’t… behave. Just a little 🙈', 'An angel dropped these, you know… and she’s standing right here 😇', 'Run one along my neck… and see how long you behave.'],
  snow: ['Cold? Come into my arms. That’s an order.', 'Yes sir… only because it’s freezing 🥶', 'Hmm… make me, snowman.', 'We could warm up properly… skin to skin 😏'],
  stars: ['Make a wish… though you’re already the best thing I ever got.', 'Then I’ll wish for you again, every time 💗', 'I wished… but I’m not telling you, you’ll just smirk.', 'I wished for your hands… and your lips… and a very long night.'],
  balloons: ['Every heart in the sky is for you… but the real one is right here.', 'That was so cute… I’m not saying it twice 🙈', 'You’re so cheesy… and I’m smiling like an idiot 😄', 'Hold me close… my heart’s racing for a different reason 😈'],
  party: ['This party’s for you, birthday girl… and so am I.', 'You’re my favourite gift too 💗', 'Dance with me, then… and don’t step on my toes 😜', 'Dance close… very close. I’ll make it a private party later 😏'],
  fireflies: ['They’re making a heart around you… even the forest is in love with you.', 'They’re making it around us, silly 💗', 'Mmm… jealous of fireflies yet?', 'Let them glow… you’ve got me burning already 🔥'],
  sky: ['Whatever the sky decides to be… you’re still my favourite view.', 'You’re such a flirt… keep looking 🙈', 'Poetic today, aren’t we? I like it 😉', 'Keep staring at me like that and we won’t make it home tonight…'],
  ride: ['That was the whole sky, just for us… and I still can’t take my eyes off you, love.', 'Take me back up… but hold me tighter this time 🙈', 'You clung to me the whole way, admit it 😏', 'Next time we land somewhere with no one around… and a very big blanket.'],
  fairies: ['A real princess… and the fairy barely had to try. You were already magic.', 'Stop… you’ll make me cry in this dress 🙈', 'So, princess… what do I get for being so good? 😏', 'Then take me home, my lady… and I’ll help you out of that dress. Slowly 😈'],
  rainbow: ['A rainbow… because even the sky wanted to smile at you.', 'Then it’s smiling at you too 💗', 'Cheesiest thing ever… say it again 😆', 'Look past the rainbow… the real treasure’s what I’m about to do to you 😏'],
};
/** MORE romantic / intimate exchanges for every button (a different one each press). Words that ask for a hug ("come here", "hold me", "closer", "in your arms")
 *  or a kiss really make them hug / kiss right after his reaction (see actsFor). */
const MORE: Record<string, Talk[]> = {
  lanterns: [
    ['Every lantern carries a wish… and mine is just to hold you right here.', 'Then hold me… I’m not going anywhere 🙈', 'Only one wish? You’re easy to please 😏', 'Then stop wishing… and kiss me under all this light.'],
    ['Look how they rise… like my heart every time you look at me.', 'Mine’s been up in the sky since the day I met you 💗', 'Okay, poet… keep going 😌', 'Come here… let me show you how fast it’s beating.'] ],
  glow: [
    ['In this glow you look like a dream I’m scared to wake up from.', 'Then don’t wake up… stay with me 🥺', 'Dreamy and cheesy? Impressive 😉', 'Pull me into your arms… and let the glow watch us.'],
    ['I could stay in this light with you for a thousand years.', 'A thousand? I’d want a thousand and one 💗', 'You’d be bored of me by year two 😜', 'Closer… I want your forehead against mine.'] ],
  rain: [
    ['Rain on your hair, on your lashes… I’d kiss every drop off your face.', 'Then do it… slowly 🙈', 'Careful, you’ll catch a cold… and I’ll have to nurse you 😏', 'Start with my lips… the rain can have the rest.'],
    ['Dance with me in the rain… no music, just us.', 'Okay… but you lead 💃', 'You’ll step on my feet and blame the puddles 😆', 'Hold me close, and don’t you dare let go.'] ],
  birds: [
    ['Listen… even the little birds are singing about you.', 'Then I’m singing back, silently 💗', 'They’re singing about us, you mean 😌', 'Let them sing… come here, I need a kiss first.'],
    ['Tiny wings, tiny songs… and my whole world standing right next to me.', 'Stop… my heart is a mess today 🙈', 'You’re being too sweet. Suspicious 😏', 'Hold me while they fly around us.'] ],
  candles: [
    ['Candles flicker, but what I feel for you never does.', 'That… was beautiful 🥺', 'Practising that line, were you? 😏', 'Lean in… I’ll kiss you by candlelight.'],
    ['Your face in candlelight… I’m memorising every inch.', 'Every inch? 🙈', 'Don’t miss any, I’ll test you later 😉', 'Memorise slowly… and hold me while you do it.'] ],
  spell: [
    ['One word and the whole garden glows… but I only ever needed one look from you.', 'Which look? 🙈', 'The one where I roll my eyes? 😜', 'Cast it again… but this time with a kiss.'],
    ['Magic is just love that learned how to sparkle.', 'Then we’re the most magical people alive 💗', 'Cheesy wizard! Keep going 😄', 'Hold me, wizard… the spell works better that way.'] ],
  feathers: [
    ['They fall so softly… like your head on my shoulder.', 'Then I’ll lean in… 🙈', 'Jealous of feathers? Cute 😉', 'Rest on me, love… and let me kiss your hair.'],
    ['Heavenly light, soft feathers… and you’re still the most beautiful thing up here.', 'Stop, I’ll float away 🥺', 'Flatterer… keep going 😌', 'Come here… and tell me with a kiss.'] ],
  jelly: [
    ['They drift without a care… that’s how I feel when I’m in your arms.', 'Then stay in them a little longer 🥺', 'You’re such a softie, you know 😌', 'Come here… let me float in your arms for a while.'],
    ['The whole sea is glowing, but your eyes win.', 'Even tonight? 🙈', 'Say it without looking at the jellyfish 😏', 'Kiss me with the sea watching, then.'] ],
  wave: [
    ['Every wave is trying to pull me closer to you.', 'Let it… I’ll catch you 🙈', 'Waves are lazy, I’d have walked 😆', 'Hold me tight, the water’s cold… and I love your warmth.'],
    ['Barefoot in the glowing water with you… this is what I call a perfect night.', 'It really is 💗', 'Don’t splash me! …or do 😏', 'Come here, let’s warm up together.'] ],
  snow: [
    ['Snowflakes on your eyelashes… I want to kiss every one.', 'They’re melting… hurry 🙈', 'Your nose is bright red, you know 😆', 'Warm me up, then… my lips are freezing.'],
    ['Come here, my love — let’s share this warmth, all of it.', 'Only if I get the warm side 🥶', 'Bossy as always 😏', 'Closer… keep me warm all night.'] ],
  stars: [
    ['A shooting star! Make a wish, but keep it a secret.', 'Okay… done. It’s about us 🙈', 'My wish is already on its way to you 😏', 'My wish needs you closer… come here and I’ll whisper it.'],
    ['Under all these stars, you’re still the brightest thing I see.', 'Smooth… 🥺', 'Is that the best line you have? 😜', 'Hold me and let the stars watch us.'] ],
  balloons: [
    ['Each balloon is a promise… and I’m promising you forever.', 'I’ll keep every one of them 💗', 'Forever is long, mister 😏', 'Seal it with a kiss, then.'],
    ['Look at them float up… that’s how light you make my heart.', 'You’re too sweet 🙈', 'Is this you being romantic on purpose? 😄', 'Pull me close and let the balloons be our witnesses.'] ],
  party: [
    ['Everyone’s celebrating you… but my favourite part is when it’s only us.', 'Then let’s sneak away 💗', 'Birthday girl, you’ve stolen my whole night 😉', 'Dance with me… close… and let me kiss you at the end.'],
    ['Confetti in your hair… I’d brush it off, but I love it.', 'Leave it… make it ours 🙈', 'You look like a sparkly mess, and I adore it 😆', 'Come here… let me hold you while it falls.'] ],
  fireflies: [
    ['They gather around you like they know exactly where the light is.', 'They’re just following you 🥺', 'Stealing my line? 😏', 'Let them glow… and kiss me in the dark.'],
    ['Make a wish on one of them… I’ll make mine on you.', 'Okay… I wished for a long hug 🙈', 'Greedy! Only one wish 😜', 'Hold me, and let every firefly see how much I love you.'] ],
  sky: [
    ['Whatever colour the sky turns… I’ll still remember how your hand felt in mine.', 'You’re making my heart ache, in a good way 🥺', 'Is that why you keep holding my hand? 😌', 'Come here… the sky’s changing, but I’m not letting go.'],
    ['Look at that light on your face… I could stare at you forever.', 'Then stare 🙈', 'You’re going to burn a hole through me 😏', 'Kiss me before the colours change again.'] ],
  ride: [
    ['Up in the sky with you… I never want my feet to touch the ground.', 'Then don’t let go of my hand 💗', 'Scared of heights, mister? 😏', 'Hold me, higher… closer.'],
    ['The whole world is small from up here… except you.', 'Aww… I’m blushing 🙈', 'Everything’s small to you from up there 😆', 'Come here… kiss me above the clouds.'] ],
  fairies: [
    ['She casts the spell, but you’re the one who makes it real.', 'You always know what to say 🙈', 'Flattery gets you everywhere… 😏', 'Take me in your arms, my prince… the princess insists.'],
    ['A real crown on a real princess… I’ll kneel for you anytime.', 'Stand up, silly 💗', 'Kneel? Good. Stay there a while 😈', 'Then rise and kiss your princess.'] ],
  rainbow: [
    ['A rainbow over us… I’d walk to the end of it just to stay beside you.', 'The end is right here 💗', 'There’s no gold there, you know 😆', 'Kiss me under it… and make a wish out of it.'],
    ['Every colour reminds me of a moment with you.', 'Tell me which 🙈', 'Even the grumpy ones? 😜', 'Come here… let me add a new colour: us, kissing.'] ],
};
/** every button has several conversations (his first, then hers, rotating so a repeated press never says the same thing twice in a row) */
const TALKS: Record<string, Talk[]> = Object.fromEntries(Object.keys({ ...TALK1, ...MORE }).map(k => [k, [...(TALK1[k] ? [TALK1[k]] : []), ...(MORE[k] ?? [])]]));
const talkIdx: Record<string, number> = {};
const pickTalk = (key: string): Talk => { const V = TALKS[key]; talkIdx[key] = ((talkIdx[key] ?? Math.floor(Math.random() * V.length)) + 1) % V.length; return V[talkIdx[key]]; };
const REACT: Record<'shy' | 'tease' | 'naughty', string[]> = {
  shy: ['Mmm… you’re adorable when you blush. Come here.', 'That shy little smile… it undoes me every time.', 'I love it when you go all soft like that, love.'],
  tease: ['Oh, is that how it is? You’ll pay for that later 😏', 'You and that mouth… I’m going to have to kiss it quiet.', 'Keep teasing me, beautiful… I’m keeping count.'],
  naughty: ['Careful, love… say things like that and I won’t be able to wait till tonight.', 'God… you can’t say that to me and expect me to behave.', 'Hmm… hold that thought. I’m taking you up on it later.'],
};
/** What do the words ask for?  hugging: "come here", "come closer", "hold me", "in my arms", "keep you warm"…  kissing: "kiss", "lips", "make you hot"…  (she may say it or he may) */
const HUG_RE = /\b(hugs?|hugging|hold (me|you|her|him|each other)|holding (me|you)|come (here|closer|over)|closer|in my arms|into my arms|keep you warm|warm (you|me) up|cuddle|skin to skin|close\b)/i;
const KISS_RE = /(kiss|lips|make you (hot|burn|melt|shiver)|make me (hot|burn|melt)|heat you up|make out|taste you)/i;
const actsFor = (t: string): ('hug' | 'kiss')[] => KISS_RE.test(t) ? (HUG_RE.test(t) ? ['hug', 'kiss'] : ['kiss']) : HUG_RE.test(t) ? ['hug'] : [];
let chatTok = 0, chatKey = -1, talkTok = 0;   // chatKey = the lineKey of the line that belongs to a magic chat (so we never touch someone else's line)
const owned = () => get().lineKey === chatKey;
/** WHEN the magic buttons talk: only presses that COULD start a chat are counted (not the ones made while he is telling the story / a letter is open),
 *  and the count is per world, over ALL the buttons of that world: the 2nd press talks, then every 3rd press, never closer than 14 s apart. */
const MAGIC_TALK = { first: 2, every: 3, gapMs: 14000 };
let worldPresses = 0, lastChatAt = 0;
const resetTalkCount = () => { worldPresses = 0; lastChatAt = 0; talkTok++; };
const chatAllowed = () => { const g = get(); return !(fairyBusy || g.busy || g.bdChit || (g.line && !owned())); };
const talkDue = () => {
  if (!chatAllowed()) return false;   // this press does not count
  worldPresses++;
  const due = worldPresses === MAGIC_TALK.first || (worldPresses > MAGIC_TALK.first && (worldPresses - MAGIC_TALK.first) % MAGIC_TALK.every === 0);
  if (!due || Date.now() - lastChatAt < MAGIC_TALK.gapMs) return false;
  lastChatAt = Date.now(); return true;
};
function chat(key: string) {
  const g = get(); if (!TALKS[key] || fairyBusy || g.busy || g.bdChit) return;
  if (g.line && !owned()) return;   // he is in the middle of telling the story: never talk over him
  const T = pickTalk(key), tok = ++chatTok, bd = g.bd, same = () => tok === chatTok && get().bd === bd && owned();
  const show = (text: string, options: Opt[] = []) => { chatKey = get().lineKey + 1; set({ line: text, kind: 'say', lineKey: chatKey, options }); };
  const answer = (tone: 'shy' | 'tease' | 'naughty', label: string) => () => {
    if (!same()) return; const r = REACT[tone], text = r[Math.floor(Math.random() * r.length)]; show(text);
    const mine = chatKey, acts = actsFor(`${T[0]} ${label} ${text}`);   // whatever was SAID (by him or by her) about hugging / kissing really happens, right after his reaction
    if (acts.length) {
      setTimeout(async () => {
        for (const a of acts) { if (tok !== chatTok || get().bd !== bd) return; await doAct(a); await new Promise(r => setTimeout(r, 500)); }
      }, Math.round(text.length * 32 * 1.15) + 800);
    } else setTimeout(() => { if (tok === chatTok && get().lineKey === mine) set({ line: '', options: [] }); }, 4200);
  };
  // 1) his sentence streams into his bubble (30 ms a letter in the HUD)…
  show(T[0]); const mine = chatKey;
  // 2) …and only when it has finished — and he has had a moment — her three answers appear UNDER it while the bubble stays
  setTimeout(() => {
    if (tok !== chatTok || get().lineKey !== mine || get().bd !== bd) return;
    set({ options: [{ label: T[1], fn: answer('shy', T[1]) }, { label: T[2], fn: answer('tease', T[2]) }, { label: T[3], fn: answer('naughty', T[3]) }] });
    setTimeout(() => { if (tok === chatTok && get().lineKey === mine && get().options.length) set({ line: '', options: [] }); }, 16000);   // she didn't answer: the bubble fades by itself
  }, Math.round(T[0].length * 32 * 1.15) + 900);
}
/** Balloon Sunrise 🌄: they ride the balloon up (cinematic camera, their view of the land) and come back down. Pressing the button again while riding cancels it all. */
let rideTok = 0;
function balloonRide() {
  if (RIDE.t >= 0) {   // already up there: cancel everything, back to normal
    rideTok++; rideReset(); set({ bdSub: '', flash: now() }); try { sfx('chime'); } catch { /* */ } return;
  }
  const tok = ++rideTok, bd = get().bd, ok = () => tok === rideTok && get().bd === bd && RIDE.t >= 0;
  if (owned()) set({ line: '', options: [] }); set({ flash: now() }); RIDE.t = 0; try { sfx('chime'); } catch { /* */ }
  const say2 = (at: number, text: string, ms: number) => setTimeout(() => { if (ok()) sub(text, ms); }, at * 1000);
  say2(0.8, 'Hold on tight, my love… we’re flying 🎈', 4200); say2(11, 'Look at that sky… the whole morning is ours.', 4800); say2(24, 'That’s the world down there… so tiny, and still not as beautiful as you.', 6200);
  say2(38, 'Don’t let me come down… not yet.', 4200); say2(50, 'Easy… home again. But we can always fly back up.', 5200);
}
/** he talks on EVERY press, and his bubble starts right as the effect starts (a breath later: the rain is falling, the lanterns are rising…).
 *  Only the two scripted sequences that talk by themselves — the balloon ride and the fairy — get his chat once they are over. */
function talkNow(key: string) {
  if (!TALKS[key]) return;
  const bd = get().bd, t0 = Date.now(), tok = ++talkTok, r0 = rideTok;
  if (key === 'ride' || (key === 'fairies' && bd === 'r9')) {
    const over = () => key === 'ride' ? RIDE.t < 0 : !fairyBusy;
    const poll = () => {
      if (tok !== talkTok || get().bd !== bd || Date.now() - t0 > 120000) return;
      if (key === 'ride' && rideTok !== r0) return;                                     // she cancelled the ride herself
      if (!over()) { setTimeout(poll, 400); return; }
      if (chatAllowed()) setTimeout(() => { if (tok === talkTok && get().bd === bd && chatAllowed()) chat(key); }, 600);
    };
    setTimeout(poll, 1500); return;
  }
  setTimeout(() => { if (tok === talkTok && get().bd === bd && chatAllowed()) chat(key); }, 800);
}
export function playMagic(m: Magic) {
  const cancelling = m.key === 'ride' && RIDE.t >= 0;
  const can = !cancelling && chatAllowed();   // not while he is telling the story / a letter is open (decided now, before an effect makes him "busy")
  magicEffect(m);
  if (can) talkNow(m.key);
}
function magicEffect(m: Magic) {
  if (m.key === 'ride') { balloonRide(); return; }
  if (m.key === 'fairies' && get().bd === 'r9') { void fairyMagic(); return; }
  if (m.sfx === 'sky' && get().bd === 'r10') { cycleKSky(); try { sfx('chime'); } catch { /* */ } return; }   // Cloud Kingdom: dawn → blue day → sunset → night → aurora → space
  if (m.sfx === 'sky') {   // Sunny Lake: each press moves to the next time of day / weather
    const mode = cycleSky(); try { sfx('chime'); setRainSound(mode === 2); if (mode === 2) stopAmbient(); else if (BIRD_SCENES.includes(get().bd)) setAmbientWorld('garden'); } catch { /* */ }
    return;
  }
  fxStart(m.key); try { sfx('chime'); } catch { /* */ }
  const ms = (FXD[m.key] ?? 10) * 1000;
  try {
    if (m.sfx === 'rain') { setRainSound(true); setTimeout(() => setRainSound(false), ms); }
    else if (m.sfx === 'birds') { playBirdsFile(ms).then(ok => { if (ok) return; setAmbientWorld('garden'); setTimeout(() => { if (!BIRD_SCENES.includes(get().bd)) stopAmbient(); }, ms); }); }   // your own public/sfx/birds.mp3 first, built-in birdsong if it is missing
    else if (m.sfx === 'splash') { sfx('splash'); setTimeout(() => sfx('splash'), 2600); setTimeout(() => sfx('splash'), 5200); }
    else if (m.sfx === 'cheer') { crowdCheer(); crackers(2500); }
    else if (m.sfx === 'spell') { spellSfx(); }
  } catch { /* */ }
}

setCrackerGate(() => BDFX.fw > 0 || get().bd === 'meadow');   // the crackers are only heard while fireworks show in the sky
/** fade out → switch the birthday scene → fade in */
async function cut(id: string) { set({ fade: 1 }); await sleep(750); endSfx(300); set({ bd: id, bdAt: now() }); theme(); ambienceFor(id); await sleep(250); set({ fade: 0 }); }
/** the magic transition between the reason worlds: a flash, the old world dissolves into the new one */
async function morph(id: string, outfit?: string) { try { stopRadio(300); endSfx(300); } catch { /* */ } chatTok++; resetTalkCount(); if (owned()) set({ line: '', options: [] }); set({ flash: now(), bdItems: [], busy: true }); fxStopAll(); fairyReset(); rideReset(); rideTok++; stopBirdsFile(); resetSky(); try { sfx('chime'); setRainSound(false); } catch { /* */ } await sleep(500); set({ bd: id, bdAt: now() }); if (outfit) dress(outfit); theme(); ambienceFor(id); BDFX.fw = 0; }

function enterWorldState(first: string) {
  resetTalkCount(); if (!TRAVEL.includes(first)) { try { stopRadio(300); } catch { /* */ } }
  set({ world: 'bday', tod: 'afternoon', outfit: 'maxi', pose: 'stand', naked: false, steam: false, showerOn: false, disco: false, rain: false, tint: '', lamp: true,
    gfHere: true, gfSeated: true, wish: '', wishUi: '', ringBox: '', ringOpen: false, fireworks: false, scene: false, caption: '', hpArea: 'grounds',
    bd: first, bdAt: now(), bdItems: [], bdChit: null, bdVoice: null, bdSub: '', busy: true, line: '', options: [] });
  resetSky(); fairyReset(); rideReset(); rideTok++; BDFX.fw = 0; BDFX.petals = 0; BDFX.confetti = 0; BDFX.dome = 0; BDFX.sakura = 0; BDFX.shower = 0; BDFX.night = 0; BDFX.angels = 0; BDS.hall = 'enter'; BDS.hallT0 = 0; BDS.kissEnd = false;
}
const hush = () => { try { stopRadio(300); stopMusic(); stopAllAmbient(); } catch { /* */ } };

const TRAVEL = ['house', 'drive', 'loop', 'lavender', 'cliff', 'village', 'wisteria'];
/** she switched the car radio off with its ✕ button: the built-in romantic music takes over */
export function radioOff() { try { stopRadio(900); } catch { /* */ } }
/** called by the dialogue (a `{ bday: '…' }` step at the end of a node) */
export async function bdayStep(name: string) {
  if (running) return;
  running = true; if (name === 'journey' || name === 'journey_bike' || name === 'resume') userSong = false; if (name === 'journey' || name === 'journey_bike') { resetVctl(); skipReq = false; resetTalkCount(); }
  if (name === 'journey' || name === 'journey_bike') setVehicle(name === 'journey_bike');
  try {
    if (name === 'journey' || name === 'journey_bike') await runJourney();
    else if (name === 'resume') await runResume();
    else if (name === 'celebrate') await runCelebrate();
    else if (name === 'reasons') await runReasonsStart();
    else if (name === 'finale') await runFinale();
    else if (name === 'finale_replay') await runFinaleReplay();
    else if (name === 'home') await runHome();
    else if (name === 'letter_now') await runLetterNow();
    else if (name === 'letter_later') await runLetterLater();
  } finally { running = false; }
  if (skipReq) { skipReq = false; await bdayStep('resume'); }   // she pressed SKIP: straight to the reason worlds
}

/** THE THEME STEPS ASIDE while any voice is speaking (a reason's voice note, the voice reading the letter): it pauses, and continues afterwards.
 *  (a song she chose herself, or the car radio, is not touched here — they already replace the theme completely) */
const speaking = new Set<HTMLAudioElement>(); let themeHeld = false, heldFile = false;
function holdTheme() { if (themeHeld || userSong || radioIsOn()) return; themeHeld = true; heldFile = isMusicActivelyPlaying(); try { if (heldFile) pauseMusic(); else stopProposalMusic(); } catch { /* */ } }
function releaseTheme() { setTimeout(() => { if (!themeHeld || speaking.size) return; themeHeld = false; try { if (userSong || radioIsOn() || FW.celebrate) return; if (heldFile) resumeMusic(); else if (get().world === 'bday') bgMusic(); } catch { /* */ } }, 350); }   // (a short delay: going straight from one voice note to the next must not make the theme blip back)
/** hook a voice element: theme pauses while it plays, returns when it pauses / ends / fails / is dropped */
function watchVoice(a: HTMLAudioElement) {
  const on = () => { speaking.add(a); holdTheme(); }, off = () => { speaking.delete(a); if (!speaking.size) releaseTheme(); };
  a.addEventListener('playing', on); a.addEventListener('pause', off); a.addEventListener('ended', off); a.addEventListener('error', off);
}
/* ---------------- the love letter (back home): read now as cards with his voice, or take it away to read later ---------------- */
let letterA: HTMLAudioElement | null = null, letterDone: (() => void) | null = null;
const baseUrl = () => (import.meta as unknown as { env: { BASE_URL: string } }).env.BASE_URL || '/';
export const letterUrl = (p: string) => `${baseUrl()}${p}`;
function startLetterVoice() {
  stopLetterVoice();
  try {
    const a = new Audio(); letterA = a; a.preload = 'auto'; watchVoice(a);
    a.onplay = () => set({ bdLetterVoice: 'playing' }); a.onpause = () => { if (letterA === a) set({ bdLetterVoice: 'paused' }); };
    a.onended = () => { if (letterA === a) set({ bdLetterVoice: 'paused' }); }; a.onerror = () => { if (letterA === a) set({ bdLetterVoice: 'none' }); };
    const go = (url: string) => { if (letterA !== a) return; a.src = url; void a.play().catch(() => { if (letterA === a) set({ bdLetterVoice: 'paused' }); }); };   // blocked by the browser → the icon lets her start it
    vaultUse('letter-voice', true); const hit = vaultCached('letter-voice'); if (hit) go(hit.url); else void vaultFile('letter-voice').then(f => go(f ? f.url : letterUrl(LETTER_VOICE)));   // your sealed voice letter first (src/vault.ts), else public/letter/
  } catch { /* */ }
}
export function stopLetterVoice() { const a = letterA; letterA = null; if (a) { try { a.pause(); a.src = ''; } catch { /* */ } speaking.delete(a); if (!speaking.size) releaseTheme(); } vaultUse('letter-voice', false); set({ bdLetterVoice: 'none' }); }
/** the round icon, top right of the letter: stop / play his voice */
export function toggleLetterVoice() {
  const a = letterA; if (!a) { startLetterVoice(); return; }
  if (a.paused) { void a.play().catch(() => { /* */ }); } else a.pause();
}
/** THE END OF THE JOURNEY: the letter has been read (or downloaded) → nothing is remembered any more. Her saved progress, the car / bike choice and the
 *  "ride already offered" flag are wiped, so the next time the game is opened everything starts completely fresh (first meeting, first ride, first reason).
 *  If she leaves BEFORE this point, the saved stage stays 'finale' and the next visit starts again from the sakura ending. */
function forgetJourney() {
  resetProg(); resetReplay(); skipFresh = false; chatRide.asked = true;   // (not offered again in this same sitting)
  try { localStorage.removeItem('bdVeh'); } catch { /* */ }
  VEH.bike = false; BDS.vehicle = 'car';
  set({ bdBike: false, bdPer: Array(10).fill(0), bdCount: 0 });
}
/** she tapped "Download" on one of the two pop-ups: she has the letter, so the journey is complete */
export function letterDownloaded() { forgetJourney(); }
/** she is done reading (the last card's "I've read it", or the ✕ to leave early): his voice stops and the two download pop-ups follow — the letter first, then the voice note — and only then the letter is over */
export function closeLetter(_early = false) {
  if (get().bdLetter !== 'read') return;
  stopLetterVoice(); set({ bdLetter: 'dl1' });
  if (!_early) forgetJourney();   // she read it to the last card → the journey is complete (leaving with the ✕ does not count as reading)
}
/** the download pop-ups: letter first, then the voice note */
export function letterNext() { const st = get().bdLetter; if (st === 'dl1') set({ bdLetter: 'dl2' }); else if (st === 'dl2') { set({ bdLetter: 'off' }); vaultKeep([]); const d = letterDone; letterDone = null; d?.(); } }
async function runLetterNow() {
  set({ busy: true, line: '', options: [] }); await sleep(500);
  try { pauseMusic(); } catch { /* */ }
  set({ bdLetter: 'read' }); startLetterVoice();   // opening the letter starts his voice reading it
  await new Promise<void>(r => { letterDone = r; });
  stopLetterVoice(); try { resumeMusic(); } catch { /* */ }
  set({ busy: false }); await sleep(500);
  play('bday_lt_after');
}
async function runLetterLater() {
  set({ busy: true, line: '', options: [] }); await sleep(500);
  set({ bdLetter: 'dl1' });
  await new Promise<void>(r => { letterDone = r; });
  set({ busy: false }); await sleep(400);
  play('bday_lt_later_after');
}

/** car or bike: remembered (also for the walk home at the very end) */
/** the journey scenes in which the top-right button swaps car ⇄ bike on the spot */
export const SWAP_SCENES = ['drive', 'loop', 'lavender', 'cliff', 'village', 'wisteria'];
let swapAt = 0;
/** tap: the car becomes the bike (or the bike becomes the car again) exactly where they are, in a little burst of magic */
export function swapVehicle() {
  const g = get(); if (g.world !== 'bday' || !SWAP_SCENES.includes(g.bd) || skipReq || Date.now() - swapAt < 700) return;
  swapAt = Date.now(); setVehicle(!VEH.bike); set({ flash: now() });
  try { sfx('chime'); engineHum(VEH.bike ? 0.9 : 0.7); } catch { /* */ }
  sub(VEH.bike ? 'Hold on to me — bike time! 🏍️' : 'Back to the car — cosy and warm 🚗', 2600);
}
function setVehicle(bike: boolean) { VEH.bike = bike; BDS.vehicle = bike ? 'bike' : 'car'; set({ bdBike: bike }); try { localStorage.setItem('bdVeh', bike ? 'bike' : 'car'); } catch { /* */ } }
try { if (localStorage.getItem('bdVeh') === 'bike') { VEH.bike = true; BDS.vehicle = 'bike'; set({ bdBike: true }); } } catch { /* */ }
/* ---------------- MEMORY PLAN (see audio/preload.ts): what is fetched ahead, and what is thrown away once it has been used ---------------- */
const themeOf = (k: string) => themeFile(k);
const warmT = (keys: string[], prio: number) => keys.forEach((k, i) => { const f = themeOf(k); if (f) void preload(f, prio - i * 0.1); });
const dropT = (keys: string[]) => keys.forEach(k => { const f = themeOf(k); if (f) drop(f); });
const RK = Array.from({ length: 10 }, (_, i) => `r${i + 1}`);
const voicesOf = (w: number) => REASONS.slice(w * 10, w * 10 + 10).filter(r => r.voice).map(r => { const m = /voice\/(\d+)\./.exec(r.voice); return m ? `vn${Number(m[1])}` : ''; }).filter(Boolean);
/** she is in reason world `w`: its theme + the next world's theme + the voice notes of this world and the next are ready; every theme from further away and everything from the journey is freed */
function planWorld(w: number) {
  primeTheme(w < 9 ? `r${w + 2}` : 'sakura');   // the next theme sits ready in a spare player: it starts the instant it is needed
  warmT([`r${w + 1}`], 9); if (w < 9) warmT([`r${w + 2}`], 5); if (w >= 8) warmT(['sakura'], 4);
  dropT(['outside', 'hall', 'bedroom']); dropT(RK.filter((_, i) => Math.abs(i - w) > 1));
  vaultKeep([...voicesOf(w), ...(w < 9 ? voicesOf(w + 1) : [])]);
}
/* ---------------- 1 · clothes, house, drive, valley, palace, hall ---------------- */
async function runJourney() {
  warmT(['outside'], 6); primeTheme('outside'); warmRadio(2); warmT(['hall'], 4);   // the drive's audio is fetched ahead while she changes
  set({ options: [], line: '', busy: true, fade: 1 }); await isleep(800); if (skipReq) return;
  try { if (bdayHasTheme() && isMusicActivelyPlaying()) { stopRadio(300); stopAllAmbient(); } else hush(); if (bdayHasTheme()) theme(); else bgMusic(); } catch { /* */ }   // the bedroom theme (bedroom.mp3) simply keeps playing while she changes — it does not restart
  // new clothes (still in the bedroom, in the dark): she in a new maxi dress, he in his best
  set({ outfit: 'maxi', pose: 'stand', clothSeed: Math.floor(Math.random() * 1e9), caption: 'A little later…' }); await isleep(2400); if (skipReq) return; set({ caption: '' });
  set({ fade: 0 }); await isleep(1300); if (skipReq) return;
  await say('Wow… look at you.', 3000); if (skipReq) return; await say('That dress… I’ll never forget this moment.', 3400); if (skipReq) return; clearLine(); await isleep(500); if (skipReq) return;
  // → their house
  set({ fade: 1 }); await isleep(800); if (skipReq) return;
  enterWorldState('house'); await isleep(450); if (skipReq) return; set({ fade: 0 });
  theme();   // the outside theme while they walk to the car …
  later(() => { if (!skipReq) { try { engineHum(0.6); driveWind(0.12); } catch { /* */ } } }, 10900);   // the engine starts the moment the car / bike starts (scene t ≈ 11.4 s) …
  later(async () => {   // … and the radio (src/audio/carRadio.ts) a heartbeat after it, never before: the panel appears only now
    if (skipReq) return;
    try { if (!skipReq) startRadio(); } catch { /* */ }   // outside.mp3 simply carries on, ducked, under the songs
  }, 11700);
  sub('The road is waiting…', 3600);
  palaceReq = false;
  travel: {   // (the SKIP button during the journey jumps out of this block straight to the valley and the palace gate)
  await isleep(17600); if (skipReq) return; if (palaceReq) break travel;
  // → the mountain drive
  await cut('drive'); if (skipReq) return; try { engineHum(0.7); driveWind(0.3); } catch { /* */ }
  // the mountain road. She may swap between car and bike at any moment (top-right button), so the sequence follows what she is riding when this part ends
  sub(VEH.bike ? 'Hold on tight, my love…' : 'Mountains, and a road that doesn’t want to end…', 4600);
  later(() => { if (get().bd === 'drive') sub(VEH.bike ? 'Mountains, and a road that doesn’t want to end…' : 'Wherever this goes… I’m with you.', 4600); }, 14000);
  later(() => { if (get().bd === 'drive') sub('Wherever this goes… I’m with you.', 4400); }, 30000);
  later(() => { if (get().bd === 'drive' && !VEH.bike) sub('Just a little further…', 4200); }, 52000);
  await isleep(49800); if (skipReq) return; if (palaceReq) break travel;
  if (VEH.bike) {   // on the bike: the great rounded ride high round the mountain
    await cut('loop'); if (skipReq) return; try { engineHum(0.9); driveWind(0.5); } catch { /* */ }
    sub('Look at the world from up here…', 4600); later(() => { if (get().bd === 'loop') sub('All the way round the mountain — just you, me, and the wind.', 5400); }, 11000); later(() => { if (get().bd === 'loop') sub('Almost there…', 3800); }, 28000);
    await isleep(34500); if (skipReq) return;
  } else { await isleep(25800); if (skipReq) return; }   // in the car: the long zoom-out over the whole mountain valley
  if (palaceReq) break travel;
  // → four more places on the long road to the palace (~36 s each)
  const STOPS: { id: string; subs: [number, string, number][] }[] = [
    { id: 'lavender', subs: [[1000, 'A mirror of a lake… and the whole sky inside it.', 4600], [12000, 'Look — the sun is melting into the water… I could drive through this forever.', 5200], [25000, 'Even the heart in the sky knows… it’s all for you.', 4600]] },
    { id: 'cliff', subs: [[1000, 'The sea at night… and a lighthouse watching over us.', 4800], [13000, 'Look — the moon is following us across the water.', 4800], [25000, 'If I could stop time, I’d stop it right here.', 4600]] },
    { id: 'village', subs: [[1000, 'A tiny village, wrapped in fairy lights…', 4600], [13000, 'Lanterns floating down the river… make a wish, my love.', 5000], [26000, 'Every window is warm… but none as warm as you.', 4600]] },
    { id: 'wisteria', subs: [[1000, 'Snow, and the northern lights… the whole sky is dancing for us.', 5400], [14000, 'Look at the cabin light… that little warm window — that’s us, one day.', 4800], [26000, 'And beyond these mountains… the palace is waiting for us.', 4800]] },
  ];
  for (const st of STOPS) {
    await cut(st.id); if (skipReq) return; try { engineHum(0.7); driveWind(0.3); } catch { /* */ }
    st.subs.forEach(([at, txt, ms]) => later(() => { if (get().bd === st.id) sub(txt, ms); }, at));
    await isleep(36000); if (skipReq) return; if (palaceReq) break;
  }
  }   // end of the travel block
  const OFF = palaceReq ? 13000 : 0;   // SKIP pressed on the road: the valley scene starts the moment the car / bike has arrived in front of the palace (they step off and walk in)
  palaceReq = false;
  // → the valley of flowers
  try { stopRadio(1800); } catch { /* */ }   // the radio fades out as they arrive in the valley
  primeTheme('hall'); await cut('meadow'); if (skipReq) return; try { engineStop(); driveWind(0.12); } catch { /* */ }
  if (OFF) set({ bdAt: now() - OFF });
  if (!OFF) sub('And then… a valley of flowers.', 4600); if (!OFF) later(() => sub('Butterflies of every colour…', 4400), 22000); later(() => sub('And on the hill — a golden palace, waiting for you.', 4800), 46000 - OFF); later(() => sub('Go on, my love… open the gate.', 4200), 57000 - OFF);
  later(() => { try { gateSfx(); } catch { /* */ } }, 55500 - OFF);
  later(() => { try { crackers(9000); crowdCheer(); sfx('chime'); } catch { /* */ } set({ cheer: now(), confetti: now() }); }, 58000 - OFF);
  later(() => { try { crowdCheer(); } catch { /* */ } set({ cheer: now() }); }, 63000 - OFF);
  await isleep(62800 - OFF); if (skipReq) return;
  // → inside the palace: NO fade. The gate finishes opening (scene t ≈ 63 s) and at that very moment we are inside, fireworks and all
  set({ bd: 'hall', bdAt: now() }); dropT(['outside']); warmCelebrationSong(); theme(); ambienceFor('hall'); try { driveWind(0); crowdAww(); fireworkSfx(); crowdCheer(); sfx('chime'); } catch { /* */ } set({ cheer: now(), confetti: now() });
  // hall.mp3 plays the whole time they are in the hall: only the birthday song replaces it, and it returns when the song has finished (runCelebrate)
  later(() => { try { sfx('smile'); } catch { /* */ } }, 9500);
  later(() => { try { fireworkSfx(); crowdCheer(); sfx('chime'); } catch { /* */ } set({ cheer: now(), confetti: now() }); }, 19800);
  later(() => { try { fireworkSfx(); } catch { /* */ } }, 21300);
  await isleep(34200); if (skipReq) return;
  BDS.hall = 'talk'; BDS.hallT0 = (now() - get().bdAt) / 1000;
  set({ busy: false, bdSub: '' });
  await isleep(600); if (skipReq) return;
  play('bday_talk');
}

/* ---------------- 2 · the grand celebration → the 100 reasons ---------------- */
async function runCelebrate() {
  set({ busy: true, line: '', options: [] });
  BDS.hall = 'celebrate'; BDS.hallT0 = (now() - get().bdAt) / 1000;
  warmT(['r1', 'r2'], 6); primeTheme('r1'); FW.celebrate = true; try { warmFirework(); endProposalAudio(); fadeOutMusic(900); fileTheme = false; setTimeout(playCelebrationSong, 900); } catch { /* */ }   // the background theme steps aside for her birthday song
  const C = CELEBRATION_SECONDS * 1000;
  try {
    try { crowdCheer(); fireworkSfx(); sfx('chime'); } catch { /* */ } set({ cheer: now(), confetti: now(), flash: now() });
    for (const t of [5, 10, 16, 22, 28, 34, 40]) later(() => { try { crowdCheer(); if (t % 2 === 0 || t === 5) fireworkSfx(); } catch { /* */ } set({ cheer: now(), confetti: now() }); }, t * 1000);
    later(() => { try { sfx('chime'); } catch { /* */ } set({ flash: now() }); }, 11000); later(() => { try { sfx('chime'); } catch { /* */ } set({ flash: now() }); }, 24000); later(() => { try { crackers(5000); sfx('chime'); } catch { /* */ } set({ flash: now() }); }, 36000);
    sub('Happy Birthday!', 5200);
    later(() => sub('Today is all about you, Ishu', 5000), 12500); later(() => sub('Every light up there is for you…', 5000), 22000); later(() => sub('Thank you for being born, my love', 5200), 30000); later(() => sub('I love you. Happy Birthday!', 6000), 37500);
    await isleep(C + 1500); if (skipReq) return;
  } finally { FW.celebrate = false; stopCelebrationSong(); endSfx(700); if (!skipReq) theme(); }
  BDS.hall = 'talk'; BDS.hallT0 = (now() - get().bdAt) / 1000; BDFX.fw = 1;
  set({ busy: false }); await isleep(500); if (skipReq) return;
  play('bday_reasons1');
}
async function runReasonsStart() {
  try { warmFirework(); } catch { /* */ }
  set({ busy: true, line: '', options: [], bdShow: true, bdCount: 0 });
  saveProg({ stage: 'reasons', opened: 0, per: Array(10).fill(0), cur: 0 }); set({ bdPer: Array(10).fill(0) });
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
let skipFresh = false;   // set by the SKIP button on the road / palace story
async function runResume() {
  // SKIP on the ride must lead to the START of the reasons, never to the finale: if the whole journey was already completed (or skipped to the end) earlier, the reasons begin again
  if (skipFresh) { skipFresh = false; const q = loadProg(); if (q.opened >= 100 || q.stage === 'done' || q.stage === 'finale') saveProg({ stage: 'reasons', per: Array.from({ length: 10 }, () => 0), cur: 0 }); }
  const p = loadProg(); set({ options: [], line: '', busy: true, fade: 1, bdSub: '' }); await sleep(800); hush(); try { engineStop(); driveWind(0); endProposalAudio(); bgMusic(); } catch { /* */ }
  set({ outfit: 'maxi', clothSeed: Math.floor(Math.random() * 1e9) });
  if (p.stage === 'new') saveProg({ stage: 'reasons' });
  if (p.opened >= 100) { enterWorldState('hall'); set({ bdShow: true, bdCount: 100, bdPer: p.per }); BDS.hall = 'talk'; BDS.hallT0 = 0; await sleep(500); set({ fade: 0 }); await sleep(800); await runFinale(true); return; }
  const w = p.per[p.cur] < 10 ? p.cur : firstUndone(p.per, p.cur);
  enterWorldState(`r${w + 1}`); dress(OUTFIT[w]); theme(); ambienceFor(`r${w + 1}`); set({ bdShow: true, bdCount: p.opened, bdPer: p.per }); saveProg({ cur: w }); await sleep(500); set({ fade: 0 });
  sub(`Reasons ${w * 10 + 1}–${w * 10 + 10}  ·  ${RW[w].name}`, 4200); await sleep(1800);
  await say(p.opened === 0 ? 'Come… let’s begin.' : 'Welcome back, my love. Let’s continue where we stopped.', 3200); clearLine(); set({ busy: false });
  await runReasons(true, w);
}
const firstUndone = (per: number[], from = 0) => { for (let k = 0; k < 10; k++) { const w = (from + k) % 10; if (per[w] < 10) return w; } return -1; };
/** she taps one of the ten world icons: go there (any time she is not in the middle of a letter or a transition) */
export function bdayJump(w: number) {
  const g = get(), m = /^r(\d+)$/.exec(g.bd);
  if (g.world !== 'bday' || !m || (g.busy && !g.bdIntro) || g.bdChit || w < 0 || w > 9 || w === Number(m[1]) - 1) return;
  jumpTo = w; wakeAll();
}
/** the SKIP button (top-left): leave the road / palace story and go straight to the reason worlds */
let palaceReq = false;
export function bdaySkip() {
  const g0 = get();
  if (running && g0.world === 'bday' && TRAVEL.includes(g0.bd) && !skipReq && !palaceReq) {   // still travelling: skip the journey and arrive at the valley / palace right away
    palaceReq = true; for (const t of jt.splice(0)) clearTimeout(t); set({ bdSub: '' }); wakeAll(); return;
  }
  const g = get(); if (g.world !== 'bday' || !['house', 'drive', 'loop', 'lavender', 'cliff', 'village', 'wisteria', 'meadow', 'hall'].includes(g.bd) || skipReq) return;
  skipFresh = true; for (const t of jt.splice(0)) clearTimeout(t); set({ bdSub: '' });
  if (running) { skipReq = true; wakeAll(); } else play('bday_skip');   // (a running journey notices and hands over; in the palace talk we interrupt the dialogue)
}
let skipAllReq = false;
/** the SKIP-ALL button (top right, beside the mute button): mark all 100 reasons as read and go straight to the finale animation */
export function bdaySkipAll() {
  const g = get(); if (g.world !== 'bday' || !/^r\d+$/.test(g.bd) || skipAllReq) return;
  skipAllReq = true; stopVoice(); try { stopBirdsFile(); } catch { /* */ }
  saveProg({ per: Array.from({ length: 10 }, () => 10), stage: 'reasons' });
  set({ bdChit: null, bdVoice: null, bdItems: [], bdCount: 100, options: [], line: '', busy: true }); jumpTo = null; wakeAll();
}
async function runReasons(resumed = false, startW?: number) {
  let w = startW ?? firstUndone(loadProg().per), fresh = !resumed;
  while (w >= 0) {
    planWorld(w);
    if (fresh) {
      await morph(`r${w + 1}`, OUTFIT[w]); if (skipAllReq) break; saveProg({ cur: w });
      sub(`Reasons ${w * 10 + 1}–${w * 10 + 10}  ·  ${RW[w].name}`, 4800);
      if (loadProg().per[w] === 0 && introsGiven() < 2) {   // the spoken instructions: only the first two times she enters a world; the world icons stay usable meanwhile
        introGiven(); set({ bdIntro: true });
        await isleep(2600); for (const l of INTRO[w]) { if (leave()) break; await say(l, 3700); } clearLine(); set({ bdIntro: false });
      } else await isleep(1400);
      if (skipAllReq) break;
    }
    fresh = true; set({ busy: false });   // now the hug / kiss buttons, the magic buttons and the world icons work while she wanders
    const revisit = loadProg().per[w] >= 10;
    if (revisit) await new Promise<void>(r => wakers.push(r));   // a world she already finished: stay and play until she picks another
    else await collectWorld(w);
    if (get().world !== 'bday') return;
    if (skipAllReq) break;   // SKIP ALL: out of the loop → the sakura finale below
    if (jumpTo !== null) { w = jumpTo; jumpTo = null; continue; }
    const per = loadProg().per, total = per.reduce((a, b) => a + b, 0);
    if (total >= 100) break;
    set({ busy: true });
    await sleep(900); await say(`That’s ${total} reasons… and I’m not done loving you.`, 3000); clearLine();
    w = firstUndone(per, w + 1);
  }
  await sleep(700);
  if (skipAllReq) { skipAllReq = false; await runFinale(true); return; }   // skipped: straight to the animation
  play('bday_final');
}
/** she wants out of this world: jumped to another one, or pressed SKIP ALL */
const leave = () => jumpTo !== null || skipAllReq;
const BATCH = 5;
const untilClosed = (target: number) => new Promise<void>(r => { const chk = () => { if (closedTotal >= target || leave()) r(); else closeWait = chk; }; chk(); });
async function collectWorld(w: number) {
  const kind = RW[w].kind, icon = ICON[w], mine = () => loadProg().per[w];
  for (;;) {
    if (leave() || get().world !== 'bday') return;
    const inWorld = mine(); if (inWorld >= 10 || loadProg().opened >= 100) return;
    const need = BATCH - (inWorld % BATCH);   // reasons still to give in this batch of five (a new world / a half-finished batch)
    if (kind === 'scroll') {
      await isleep(inWorld % BATCH === 0 && inWorld > 0 ? 2600 : 6500); if (leave()) return;   // Hedwig flies in and lands on the rod
      const target = closedTotal + need, born = now(), off = Math.floor((BATCH - need) / 2);
      set({ bdItems: Array.from({ length: need }, (_, s) => ({ slot: s + off, kind: icon, n: w * 10 + mine() + s, hue: (s * 37 + 20) % 360, born })) }); try { sfx('chime'); } catch { /* */ }
      await untilClosed(target); if (leave()) return; await isleep(1200); continue;
    }
    // ONE carrier (butterfly / angel / bird / balloon…) arrives and STAYS by her until all five reasons of the batch have been tapped,
    // then it flies away and comes back with the next five
    const target = closedTotal + need;
    await isleep(1100); if (leave()) return;
    set({ bdItems: [{ slot: 0, kind: icon, n: w * 10 + inWorld, hue: Math.floor(Math.random() * 360), born: now(), left: need, total: BATCH }] });
    await untilClosed(target); if (leave()) return;
    if (['butterfly', 'bottle', 'star', 'flower', 'kite'].includes(kind)) { set({ bdItems: get().bdItems.map(i => ({ ...i, left: -1 })) }); await isleep(3300); if (leave()) return; }   // it flutters / drifts away…
    set({ bdItems: [] });                     // the batch is done: the carrier is gone (couriers fly off by themselves)
    await isleep(3200);                       // …and after a moment it returns with five more
  }
}
/** she taps an item (called by the HUD) */
export function openReason(slot: number) {
  const g = get(); if (g.bdChit || !BD.r[slot]) return;
  const m = /^r(\d+)$/.exec(g.bd); if (!m) return;
  const w = Number(m[1]) - 1, p = loadProg(); if (p.per[w] >= 10 || p.opened >= 100) return;
  const n = w * 10 + p.per[w], r = REASONS[n], per = p.per.slice(); per[w]++;
  const opened = per.reduce((a, b) => a + b, 0);
  const stays = RW[w].kind !== 'scroll';   // a single carrier stays (its reasons-left counter goes down); scroll papers are used up one by one
  set({ bdChit: { n: n + 1, text: r.text, voice: r.voice }, bdCount: opened, bdPer: per, bdItems: stays ? g.bdItems.map(i => i.slot === slot ? { ...i, n: i.n + 1, left: Math.max(0, (i.left ?? 1) - 1) } : i) : g.bdItems.filter(i => i.slot !== slot) });
  saveProg({ stage: 'reasons', opened, per, cur: w });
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
  try {
    const a = new Audio(); voiceA = a; a.preload = 'auto'; watchVoice(a); a.onended = () => { if (voiceVn) { vaultUse(voiceVn, false); voiceVn = ''; } setTimeout(() => { if (voiceA === a) { set({ bdVoice: null }); voiceA = null; } }, 900); }; a.onerror = () => { /* the file is not there yet: the player shows "not found" */ };
    const go = (url: string) => { if (voiceA !== a) return; a.src = url; void a.play().catch(() => { /* */ }); };
    const m = /voice\/(\d+)\./.exec(src), vn = m ? `vn${Number(m[1])}` : '', hit = vn ? vaultCached(vn) : undefined; if (vn) { voiceVn = vn; vaultUse(vn, true); }   // reasons/voice/07.mp3 → your sealed vn7 (src/vault.ts)
    if (hit) go(hit.url); else if (vn) void vaultFile(vn).then(f => go(f ? f.url : voiceUrl(src))); else go(voiceUrl(src));
  } catch { /* */ }
}
export const getVoice = () => voiceA;
let voiceVn = '';
export function stopVoice() { if (voiceVn) { vaultUse(voiceVn, false); voiceVn = ''; } const a = voiceA; try { a?.pause(); } catch { /* */ } voiceA = null; if (a) { speaking.delete(a); if (!speaking.size) releaseTheme(); } set({ bdVoice: null }); }
export function toggleVoice() { const a = voiceA; if (!a) return; if (a.paused) void a.play().catch(() => { /* */ }); else a.pause(); }
export function seekVoice(f: number) { const a = voiceA; if (a && isFinite(a.duration)) a.currentTime = Math.max(0, Math.min(a.duration, a.duration * f)); }

/* ---------------- 4 · happy birthday, the kiss under the sakura tree, home ---------------- */
async function runFinale(fromResume = false) {
  set({ busy: true, options: [], line: '' }); fxStopAll();
  if (!fromResume) { await say('That’s all one hundred…', 3000); await say('And I’d still have so many more.', 3400); await say('Happy birthday, my love.', 3600); clearLine(); }
  stopVoice(); saveProg({ stage: 'finale', opened: 100 });
  warmT(['sakura'], 9); warmT(['outside'], 5); try { warmSakuraSong(); warmFirework(); } catch { /* */ } warmT(['bedroom'], 4); dropT(RK); vaultKeep(['letter', 'letter-voice', 'pdf']);   // the sakura theme + the letter's files are ready; every reason world's theme and voice note is freed
  BDS.kissEnd = false; BDS.kissT = 0; set({ flash: now(), bdItems: [] }); try { sfx('chime'); crowdCheer(); } catch { /* */ } await sleep(550);
  dress('maxi'); set({ bd: 'sakura', bdAt: now(), bdShow: false, fade: 0 }); theme(); try { playSakuraSong(); } catch { /* */ } ambienceFor('sakura'); sub('Happy Birthday, my love…', 4600);
  // the one long scene (see bdayFilm.tsx → sakura): the tree grows · the kiss · petals, leaves and blossoms · the camera circles them · the sky turns to night · angels · fireworks
  later(() => { try { sfx('chime'); } catch { /* */ } sub('Every blossom is a wish for you…', 4200); }, 9800);
  later(() => { try { sfx('kiss'); } catch { /* */ } }, 12800);
  later(() => { try { sfx('chime'); crowdAww(); } catch { /* */ } }, 13400);
  later(() => { try { crackers(14000); crowdCheer(); fireworkSfx(); sfx('chime'); } catch { /* */ } set({ cheer: now(), confetti: now() }); sub('Look at the sky, my love…', 4200); }, 25000);
  later(() => { sub('I love you, Ishu 💗', 5200); try { crowdCheer(); } catch { /* */ } set({ cheer: now() }); }, 30000);
  later(() => { try { crowdCheer(); fireworkSfx(0.2, 0.6); } catch { /* */ } set({ cheer: now() }); }, 37000);
  later(() => { try { crackers(8000); crowdCheer(); fireworkSfx(0.2, 0.35); sfx('chime'); } catch { /* */ } set({ cheer: now(), confetti: now() }); sub('Happy Birthday!', 5200); }, 42500);
  later(() => { try { crowdCheer(); } catch { /* */ } set({ cheer: now() }); }, 50000);
  later(() => { try { sfx('sigh'); } catch { /* */ } }, 58500);
  for (let t = 26000; t < 52000; t += 1700 + (t % 3) * 400) later(() => { try { fireworkSfx(0.1, t < 40000 ? 0.8 : Math.max(0.1, 0.8 - ((t - 40000) / 12000) * 0.7)); } catch { /* */ } }, t);   // …and they die down well before the camera comes round in front of them   // the fireworks of the night sky have their sound (fireworks.mp3) for as long as they last
  later(() => { try { stopFireworkSfx(); } catch { /* */ } }, 53000);
  await isleep(65500); if (skipAllReq) { /* nothing to skip here */ }
  BDS.kissEnd = true; BDS.kissT = (now() - get().bdAt) / 1000; sub('', 10); try { stopSakuraSong(3500); stopFireworkSfx(); } catch { /* */ }
  set({ busy: false }); await sleep(900);
  play('bday_end');
}
/** "show me the sakura again": the whole sakura ending plays once more, then the same three choices come back */
async function runFinaleReplay() {
  set({ busy: true, options: [], line: '', flash: now() }); fxStopAll();
  for (const k of Object.keys(BDFX)) BDFX[k] = 0;
  set({ bd: '' }); await sleep(180);   // the scene restarts from nothing (tree growing, kiss, night, fireworks)
  await runFinale(true);
}
/** the film director (CINE) must let go of the characters, the camera and the lights when the birthday world ends, or the bedroom shows nobody */
export function releaseDirector() { CINE.on = false; CINE.look = null; CINE.lights = null; CINE.speaker = ''; for (const p of CINE.p) { p.vis = true; p.walk = false; p.sit = false; p.fly = false; } }
async function runHome() {
  try { stopSakuraSong(800); } catch { /* */ }
  set({ busy: true, line: '', options: [] }); await sleep(300);
  await cut('home'); BDFX.fw = 0; BDFX.sakura = 0; BDFX.petals = 0; BDFX.shower = 0; BDFX.night = 0; BDFX.angels = 0; if (!fileTheme) { try { endProposalAudio(); bgMusic(); } catch { /* */ } }
  sub('Home…', 4000); await sleep(21500);
  set({ fade: 1 }); await sleep(900);
  try { endProposalAudio(); stopAmbient(); } catch { /* */ } fileTheme = false; fxStopAll();
  chatRide.asked = true;   // the ride is not offered again while she is still at home after it
  saveProg({ stage: 'finale', opened: 100 });   // NOT 'done' yet: if she leaves before the letter is read / downloaded, the next visit starts again at the sakura ending
  set({ world: 'bedroom', bd: '', bdShow: false, bdItems: [], bdChit: null, bdVoice: null, bdSub: '', outfit: 'casual', pose: 'sit', clothSeed: Math.floor(Math.random() * 1e9), tod: 'night', lamp: true, caption: '', busy: false, line: '', options: [] });
  releaseDirector();   // the bedroom's own camera + the two characters take over again (they were hidden by the walk-home scene)
  dropT(['sakura']); try { stopAmbient(); fileTheme = false; startBedroomTheme(true); } catch { /* */ }
  await sleep(500); set({ fade: 0 }); await sleep(1500);
  play('bday_after');
}

export { resetProg, bdayPending, bdayInProgress };
/** stop everything (leaving the world by any other way) */
export function bdayAbort() { try { stopSakuraSong(300); stopFireworkSfx(); stopRadio(200); endSfx(200); dropAll(); vaultKeep([]); } catch { /* */ } releaseDirector(); stopVoice(); try { engineStop(); driveWind(0); } catch { /* */ } running = false; set({ bd: '', bdShow: false, bdItems: [], bdChit: null, bdSub: '' }); }

/** the HORN button (left side, during the ride / drive): honk and flash the lamps */
export function honk() { const bike = get().bdBike; try { playHorn(bike ? 'bike' : 'car'); } catch { /* */ } honkFlash(); }
