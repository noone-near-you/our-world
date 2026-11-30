/* =====================================================================================================
 *  THE 100 REASONS  (edit freely!)
 *
 *  • 85 of them are text (the list below) — change the words, add more, remove some; the game always shows exactly 100.
 *  • 15 of them are YOUR VOICE NOTES: put 15 audio files in   public/reasons/voice/   named  01.mp3 … 15.mp3
 *    (any browser-playable format works if you keep the name, e.g. 01.m4a — then change VOICE_EXT below).
 *    Where the voice notes land among the 100 is random, but the same every time (so her saved progress never breaks).
 *  • The order of everything is shuffled once with a fixed seed. Change SEED to get a different (still fixed) order.
 * ===================================================================================================== */
export const VOICE_EXT = 'mp3';
export const VOICE_COUNT = 15;
const SEED = 20240614;

const TEXT: string[] = [
  "Because you laugh with your whole face, and my whole day gets lighter.",
  "Because you make ordinary evenings feel like something I want to remember.",
  "Because even when we're miles apart, you still feel like home.",
  "Because you are kind to people who will never know you were kind.",
  "Because the way you say my name is my favourite sound.",
  "Because you listen to my silly stories like they matter. They do, because you listen.",
  "Because you are strong in a quiet way that nobody sees but me.",
  "Because you stayed on the call that one night when I really needed someone.",
  "Because your dimples should be illegal.",
  "Because you believe in me on the days I forget how.",
  "Because you've never made me feel small for being soft.",
  "Because you have the prettiest, most honest eyes I know.",
  "Because you make waiting for a message feel worth it.",
  "Because you get shy and try to hide it, and it's the cutest thing ever.",
  "Because you care about the little things — even the ones I forget I told you.",
  "Because you make me want to be a better man, not a perfect one.",
  "Because your voice at the end of a long day is the best medicine.",
  "Because you love deeply, even when it's scary.",
  "Because you're beautiful when you wake up, when you're tired, when you're mad at me.",
  "Because you make silence comfortable.",
  "Because you remember the tiniest details about me.",
  "Because you've seen me at my worst and still stayed.",
  "Because you hum songs without noticing, and I notice every single time.",
  "Because you are patient with me, always.",
  "Because you turned 'someday' into 'soon' just by being you.",
  "Because you scold me when I skip meals — and I secretly love it.",
  "Because you make even a bad day end with a smile.",
  "Because your hugs, even imagined ones, fix things.",
  "Because you're brave enough to love someone far away.",
  "Because you light up when you talk about the things you love.",
  "Because you make me laugh at the worst possible times.",
  "Because the world is simply softer with you in it.",
  "Because you're stubborn, and somehow that's adorable.",
  "Because you trust me with your heart, and I will never take that lightly.",
  "Because you are my favourite notification.",
  "Because when you say 'I'm fine' I know to ask again, and you let me.",
  "Because you dream big and still make room for me in those dreams.",
  "Because you have the warmest heart in every room you walk into.",
  "Because you look at the sky and see the same moon I see.",
  "Because you make me feel chosen, every single day.",
  "Because your smile is my favourite place to look.",
  "Because you always say goodnight like it's a promise.",
  "Because you make love feel simple.",
  "Because you forgive quickly and love loudly.",
  "Because you're funny without even trying.",
  "Because you're the first person I want to tell everything to.",
  "Because you make distance feel small.",
  "Because you are graceful, even when you trip over your own dupatta.",
  "Because you love food almost as much as you love teasing me.",
  "Because you are my peace and my favourite chaos at once.",
  "Because the way you care shows in everything you do.",
  "Because you make me feel like enough.",
  "Because you tell me the truth, gently.",
  "Because you keep every little promise, even the tiny ones.",
  "Because your laugh gets stuck in my head for days.",
  "Because you are the answer to a prayer I didn't know how to say.",
  "Because you make plain days feel like festivals.",
  "Because you're gentle with animals, children, and my broken moods.",
  "Because you have the most beautiful way of seeing the world.",
  "Because you make me braver.",
  "Because you let me be silly.",
  "Because loving you is the easiest thing I have ever done.",
  "Because you make 'us' sound like the best word.",
  "Because you never stop trying, even when it's hard.",
  "Because the way you pout is a weapon I cannot defend against.",
  "Because you're the reason I check the time zones.",
  "Because you're sweet to everyone, but special to me.",
  "Because you deserve the world, and I want to spend my life trying to give you pieces of it.",
  "Because you make me believe in forever.",
  "Because you hold my heart so carefully.",
  "Because you have a kind soul that shows in your eyes.",
  "Because you grow every day and still stay beautifully you.",
  "Because you celebrate my small wins like they're huge.",
  "Because the thought of you is my safest place.",
  "Because you make long distance feel like a short story with a happy ending.",
  "Because you are patient with my moods and loud with your love.",
  "Because you got me through the nights that felt too long.",
  "Because you smell like a memory I want to keep making.",
  "Because you turn my fear of losing into a reason to hold tighter.",
  "Because you're the most beautiful 'hello' I've ever had.",
  "Because you will always be my favourite person.",
  "Because you make me feel at home in a world I used to feel lost in.",
  "Because you're the one I imagine growing old with, arguing about the thermostat.",
  "Because every version of you — silly, sleepy, serious — is my favourite.",
  "Because you are you. And that, my love, is the biggest reason of all.",
];
/** a short caption shown on the chit of a voice note (the real message is your voice) */
const VOICE_CAPTION = "A little voice note, just for you 🎙️";

export interface Reason { id: number; text: string; voice: string }   // voice = '' for text, or the audio file url

function rng(a: number) { return () => { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
function build(): Reason[] {
  const r = rng(SEED), items: { text: string; voice: string }[] = [];
  const texts = TEXT.slice(0, 100 - VOICE_COUNT);
  while (texts.length < 100 - VOICE_COUNT) texts.push(`Reason #${texts.length + 1} — write something sweet here.`);
  texts.forEach(t => items.push({ text: t, voice: '' }));
  for (let i = 1; i <= VOICE_COUNT; i++) items.push({ text: VOICE_CAPTION, voice: `reasons/voice/${String(i).padStart(2, '0')}.${VOICE_EXT}` });
  for (let i = items.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [items[i], items[j]] = [items[j], items[i]]; }
  return items.map((x, k) => ({ id: k + 1, ...x }));
}
export const REASONS: Reason[] = build();

/* ---------------- her saved progress (this browser) ---------------- */
const KEY = 'bday.v1';
/** per[w] = how many of world w's ten reasons she has opened (she may visit the worlds in any order) · cur = the world she was in */
export interface Prog { stage: 'new' | 'reasons' | 'finale' | 'done'; opened: number; per: number[]; cur: number }
export function loadProg(): Prog {
  const c10 = (v: unknown) => Math.max(0, Math.min(10, (v as number) | 0));
  try {
    const o = JSON.parse(localStorage.getItem(KEY) || 'null');
    if (o && typeof o.opened === 'number') {
      const op = Math.max(0, Math.min(100, o.opened | 0));
      const per = Array.isArray(o.per) && o.per.length === 10 ? o.per.map(c10) : Array.from({ length: 10 }, (_, w) => c10(op - w * 10));   // older saves: the worlds were done in order
      return { stage: o.stage || 'new', opened: per.reduce((a: number, b: number) => a + b, 0), per, cur: Math.max(0, Math.min(9, o.cur | 0)) };
    }
  } catch { /* */ }
  return { stage: 'new', opened: 0, per: Array(10).fill(0), cur: 0 };
}
export function saveProg(p: Partial<Prog>) { try { const m = { ...loadProg(), ...p }; if (p.per) m.opened = p.per.reduce((a, b) => a + b, 0); localStorage.setItem(KEY, JSON.stringify(m)); } catch { /* */ } }
export function resetProg() { try { localStorage.removeItem(KEY); localStorage.removeItem(INTRO_KEY); } catch { /* */ } }
/** how many times he has already spoken the instructions on entering a reason world (he only does it the first two times) */
const INTRO_KEY = 'ow_bday_intros';
export const introsGiven = () => { try { return Number(localStorage.getItem(INTRO_KEY)) || 0; } catch { return 0; } };
export const introGiven = () => { try { localStorage.setItem(INTRO_KEY, String(introsGiven() + 1)); } catch { /* */ } };

/** the birthday journey is still waiting for her? (first time, or she left in the middle) */
export const bdayPending = () => loadProg().stage !== 'done';
export const bdayInProgress = () => { const p = loadProg(); return p.stage === 'reasons' || p.stage === 'finale'; };
/** she already finished the whole journey once (saved in this browser). It is still offered again — gently, once per visit — so the ride never just "disappears" after a test run. */
let replayAsked = false;
export const bdayDone = () => loadProg().stage === 'done';
export const bdayReplayDue = () => bdayDone() && !replayAsked;
export const markReplayAsked = () => { replayAsked = true; };
export const resetReplay = () => { replayAsked = false; };
