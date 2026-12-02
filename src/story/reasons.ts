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
  "You admired me without needing a reason. Even after seeing my flaws, my imperfections, and the worst parts of me, you chose to accept me just as I am. And that's something I'll never take for granted.",
  "You trust me like a foolish little girl, with all your heart, without holding anything back. And somehow, that trust has made me feel like I belong to you in the most beautiful way.",
  "Even on my worst days, I know you'll be the one standing beside me, with your arms stretched wide, ready to hold me and remind me that I don't have to face the world alone.",
  "You're the only girl who has ever called me handsome and made me blush like a little boy receiving his first compliment. I don't think you realise how precious that moment was to me.",
  "You're someone who misses me like crazy. Sometimes, even the thought of a tiny touch from me can make you go crazy for an entire month. God, how can I not love this clingy little girl?",
  "That gorgeous smile you carry is the medicine for a disease that no pharmacy in this world could ever cure. If happiness had a face, I'm pretty sure it would look like yours.",
  "You genuinely care about my career and my future. Sometimes, you even want to become my little teacher, guiding me and helping me build a beautiful future for both of us. I love having someone who dreams about my success as much as I do.",
  "You care about my health even from miles away. Even the tiniest thing that might affect me somehow finds its way into your heart. It's such a small gesture, yet it makes me feel incredibly loved.",
  "Those crazy conversations we have are the sweetest melodies I've ever heard. I could listen to your nonsense, your stories, and your endless talks every single day without ever getting bored.",
  "Those little dimples on your cheeks are dangerous. Every time I think about them, my eyes almost fill with happy tears. How can something so tiny hold so much of my happiness?",
  "Sometimes, I see a little child hiding inside you when you talk to me. That innocent, playful version of you makes me want to protect you, spoil you, and love you for the rest of my life.",
  "Your beautiful dance is something I desperately want to witness with my own eyes, not through a screen. And someday, I want to join you, get lost in your eyes, and forget that the rest of the world even exists.",
  "You're someone who dreams fearlessly and tries courageously to build a happy, adorable little family with me. I fall in love with you a little more every time you say, \"We'll do this together.\"",
  "You're the girl who chose to love me even when I was at the lowest point of my life. You didn't wait for me to become perfect before loving me. You loved me while I was still figuring myself out.",
  "The songs you sing are melodies I want to wake up to every morning. I want to hear your voice like a little cuckoo singing on a beautiful morning, reminding me that another day with you is a blessing.",
  "I'm forever indebted to you for granting me the premium membership of staring at you and admiring your beauty without getting bored. Honestly, it's my favourite subscription, and I never want it to expire.",
  "You're the first person who ever told me those three magical words, \"I LOVE YOU.\" I don't think I'll ever forget how special you made me feel that day.",
  "You dream of spending a deliciously beautiful lifetime with me, asking for nothing extraordinary except my happiness and a simple, deep, unconditional love. And sweetheart, that's a life I want to give you.",
  "You're the only friend who went digging so deep into my memories, my secrets, and the little corners of my past that you eventually found a place for yourself in all of them. Now you've planted your garden of love there, and I don't ever want it to stop blooming.",
  "You trusted me with some of your deepest romantic fantasies, things that are so personal and precious to share. I admire that openness and the comfort you feel with me. Thank you for letting me discover those beautiful little corners of your heart, my lady!",
  "You feel safe and loved just by having me around, whether I'm sitting beside you or simply talking to you over a call. Knowing that my presence can bring you peace is one of the most beautiful feelings I've ever experienced.",
  "You shared your problems, your past, your fears, and almost every little detail of your life with me. You trusted me with the parts of you that not everyone gets to see, and I'll always treasure that trust.",
  "I love you because you stay with me even when life gets messy and difficult. And I love seeing you being your completely free, silly, unfiltered self around me. Never feel the need to hide any version of yourself, my girl.",
  "You adore my letters like the biggest fan of a writer who hasn't even published a book yet. You patiently read my complicated words, understand my silly metaphors, and love every little sentence. How can I not write more for you?",
  "The fact that you can fall asleep listening to my voice notes is one of the sweetest things I've ever known. Somewhere in this world, my voice is your lullaby. That's ridiculously romantic, isn't it?",
  "You don't ask for much from me except my happiness. You would probably even punch me if that's what it takes to make me smile. What a crazy girl I've fallen for!",
  "I don't know why, but I smile every single time I think about you, especially your sleepy little face. I absolutely adore that version of you, with those half-closed eyes and that innocent expression.",
  "You're the most beautiful girl I've ever seen, and you've permanently reserved that position in my eyes. Nobody else is even eligible for the competition. And yes, you could've kicked me if I had ever disagreed.",
  "You're the first girl who ever begged God to make her my wife. Do you even understand what that means to me? Knowing that someone dreams of spending an entire lifetime with me is beyond precious.",
  "I love how you wake up every morning almost forgetting yesterday's little worries and start creating new memories. Sometimes, I'm genuinely jealous of how beautifully you reset yourself, sleepy girl.",
  "Someday, when you're sitting in our little home, busy making your beautiful artwork, I want to walk up to you and ask, \"Excuse me, madam, are you a professional artist or just a student?\" And then quietly admire my favourite artist at work.",
  "You've missed me almost every day since the day you fell in love with me. And knowing that someone carries me in their heart even when I'm not around makes me feel unbelievably blessed.",
  "I can trust you blindly when it comes to loyalty. Nobody could compete with you in that department. Your sincerity makes my heart feel safe in a world where trust isn't always easy to find.",
  "How could I not love someone who seems to share the exact same number of brain cells as me whenever romance is involved? Sometimes, I wonder whether we're two people or just one ridiculously romantic soul living in two different bodies.",
  "The way you look at me in real life is something I can never properly describe. Just one glance from those beautiful eyes is enough to make my heartbeat skip a few beats. I wish I could bottle up that feeling and keep it forever.",
  "You're the girl who could almost slap me just for saying a simple \"bye\" when you don't want our conversation to end. You really don't like letting me go, do you, my clingy little lady?",
  "You're the girl who sings for me. Just imagine, someone as beautiful as you lending me her voice and singing just for me. Damn, that's one of the most romantic privileges I could ever have. Come here, take a kiss! 😘",
  "Your lips, your eyes, your face, and every little detail of your beauty make butterflies dance in my stomach whenever I imagine a close, intimate moment with you. You're dangerously beautiful, my lady.",
  "You changed my entire perspective on life. You turned an overthinking, depressed soul into someone who can finally breathe, smile, and enjoy the little things. You brought a kind of peace into my life that I didn't even know I was missing.",
  "You've made me feel more loved, cherished, and valued than I ever thought possible. Somehow, you found your way into my heart and made even its broken corners feel beautiful again.",
  "You became the very first inspiration behind my poetry. Sometimes, I feel like I could write an entire book about you if only I had enough time to admire every little detail of your beauty.",
  "I dream of stealing a thousand kisses from those gorgeous lips of yours, preferably as your husband, with absolutely no intention of returning the favour. Your lips might just be my favourite destination.",
  "You own so many of the dreams I see. You're the princess of my imagination, the girl who appears in my sweetest fantasies, and the only one I want to hold close in every dream.",
  "You're the girl who made me fall in love with songs. Suddenly, lyrics started making sense, melodies started feeling personal, and every romantic song somehow reminded me of you.",
  "You can't stand seeing me sad. You can recognise even the tiniest trace of sadness in my messages, sometimes before I even realise it myself. Seriously, are you a wizard or have you secretly earned a degree in reading my heart?",
  "I'll never forget the story you told me about taking care of a little bird whose wing had been injured after getting caught in a wire. That tiny act of kindness revealed so much about your heart. I fell in love with that beautiful side of you all over again.",
  "Those random expressions you make during our video calls, your angry little face, your unexpected kisses towards the camera, and all those silly moments are memories I wish I could frame. They're some of my sweetest dreams.",
  "The way my name sounds when it comes out of your mouth is something else entirely. I could listen to you saying it a thousand times a day and still crave another thousand.",
  "I still remember how eagerly you told me that you wanted to hug me. That little confession made me feel so deeply loved. And sweetheart, I still owe you a hug that lasts much longer than a few seconds.",
  "Your little mood swings are sometimes the cutest plot twists in my day. I love understanding them, taking care of you, and reminding you that you're loved through every single one of them.",
  "There's such an innocent little child hiding inside your grown-up self. Sometimes, you look like a tiny princess wearing her elder sister's dress, pretending to be all grown up. Let me pull you into my arms and spoil that little girl forever.",
  "I love listening to you narrate how you spent your day, even when you're telling me the tiniest, most ordinary details. Somehow, your everyday stories become extraordinary when they come from you.",
  "Your silly jokes, unexpected flirting, and all those little attempts to make me laugh are some of the best parts of my day. I don't know how you do it, but you make happiness look effortless.",
  "The smile that appears on your face because of even my tiniest efforts is something I could admire forever. Seriously, how can someone be this beautiful both inside and out?",
  "Your voice is genuinely one of the sweetest melodies I've ever heard. I could replay your voice notes every day, a hundred times over, and never get tired of listening to you.",
  "You're the only person who calls me handsome even when I look like I've just survived a natural disaster. You're clearly blinded by love, my crazy girl, and honestly, I hope you never recover.",
  "You're that crazy girl who wants to spend her entire lifetime with this foolish boy. Sometimes, I still can't believe you chose me that day. What did I do to deserve such a beautiful kind of madness?",
  "I know there are still countless things I haven't discovered about you. I want to know every version of you, every little habit, every hidden dream, and every unexpected side of your personality. So, please, marry me and let me spend a lifetime discovering you.",
  "I love the feeling that we've chosen each other. Not because we own each other, but because even with an entire world of possibilities, my heart keeps choosing you, and I hope yours keeps choosing me too.",
  "Those few seconds when you were standing barely a metre away from me are among the brightest memories of my life. I still wish I could close that distance, not just for a moment, but for an entire lifetime.",
  "I can't imagine a tomorrow where you're not a part of my dreams. I want to grow old with you, experience every season of life beside you, and keep falling in love with you in every lifetime I could possibly have.",
  "I still remember the warmth of your palm when I held your hand that day. I want to feel that warmth again, not for a few fleeting minutes, but for hours, with your hand resting comfortably in mine. Can I have that, sweetheart?",
  "You're that foolish girl who somehow sees a thousand beautiful things in me even after witnessing all my imperfections. And you still manage to fall in love with me every day. Isn't that weird? Open your eyes, madam! Actually, no, close them and go to sleep. You're too cute to argue with.",
  "I love the peace I feel whenever you're in front of me, even if it's just through a video call. Someday, I want us to sit in a little café, you sipping your favourite drink while I shamelessly stare at you like the most foolish boyfriend alive.",
  "I absolutely loved how your tiny hands fitted perfectly inside mine. It felt like they had finally found their favourite home. I still want to hold them, play with your fingers, and steal a few kisses from them.",
  "I love the way you admire every little thing I gift you. The way you treat my gifts like precious treasures makes me feel that even my smallest efforts have found a special place in your heart.",
  "I love how you start looking for me the moment I tell you that I'm coming. And that eye contact when we finally find each other? God, your eyes are like wine, and I'm already hopelessly drunk on them.",
  "Sometimes, when you try to help me with the tiniest things, you look like a little girl determined to take care of her favourite person. It makes me want to pull you into the tightest hug and keep you there for a few extra minutes.",
  "You're the girl who walks into my memories every morning without even knocking. You've somehow become a part of my everyday thoughts, my little moments, and almost every beautiful memory I carry.",
  "I love how shy you get after I shower you with compliments about your beauty. You can pretend to be confident all you want, but those little blushing moments always give you away.",
  "The way you bite your lips when you catch me looking at you in a particularly attractive pose is dangerously romantic. Sometimes, I genuinely forget what I was about to say. You're such a distraction, madam!",
  "The future I've imagined with you becomes even more beautiful when you confidently say, \"Yeah, we will do it.\" Those four little words give me more motivation than a thousand motivational speeches ever could.",
  "Your unexpected flirting, surprise calls, and random pictures are some of my favourite interruptions. They have this magical ability to make all my worries disappear, even if it's just for a little while.",
  "The way you sometimes get jealous is ridiculously cute. I won't lie, it makes me feel special knowing that you care so deeply. But don't worry, madam, your position is permanently reserved.",
  "I love how comfortably you share even your tiniest imperfections with me. You don't have to hide anything or pretend to be perfect. I want to love every little part of you, including the things you sometimes struggle to love about yourself.",
  "I adore how excited you get while telling me about the smallest things you like, whether it's a particular earring, your favourite food, or some random little object. I love collecting these tiny details about you because knowing you makes me happy.",
  "The way you suddenly transform from my sweet girlfriend into a strict, angry doctor is absolutely adorable. One moment you're showering me with love, and the next you're giving me a lecture about my health. Yes, Doctor Ishu, your patient is hopelessly in love with you.",
  "I love that you accepted the little name I gave you and how your face lights up whenever I call you by it. The smile you try to preserve in those moments is something I wish I could see every single day.",
  "I love how you seek my admiration even for the tiniest things you do, whether you've worn something new or tried something different. I hope you never stop showing me those little things, because I'll always be your biggest admirer.",
  "The way you get angry when you miss me too much is probably one of the cutest forms of anger I've ever witnessed. That little angry face of yours deserves a thousand kisses, even if you pretend you don't want them.",
  "I love how we share the same curiosity, passion, and romantic imagination when it comes to intimacy. The way we can open up to each other, explore our feelings, and understand each other's desires makes our connection even more special.",
  "I love how you scold me whenever I do something ridiculously foolish just to tease you. Your little lectures, your expressions, and those occasional threats of slaps are things I could happily witness every day. Although, I might deserve a few of them!",
  "I love how you sometimes put your heart into making delicious dishes and send me pictures of them. The way you take time to capture your creations, even when you're probably hungry yourself, is so adorable. My little food-loving chef deserves all the appreciation in the world.",
  "Out of all the beautiful things this world has to offer, somehow, I found you. And if there's one choice I'll always be proud of, it's choosing you. My taste in beauty has officially reached its highest level, and there's no going back.",
  "I don't love you just because you smile beautifully, sing sweetly, dance gracefully, care endlessly, or make me feel special. I love you simply because you're YOU. Even if I had no words to describe you, no memories to look back on, and no reasons to list, my heart would still choose you. Every single time.",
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
