/* ====== Hedwig's letters: every time she lands, a letter drops by the perch. Tap it → one of these (random, never the same twice in a row). ======
 * Edit freely: short, admiring, poetic. Keep each one a single line or two. */
export const LETTERS: string[] = [
  "Even the stars lean a little closer when you smile.",
  "I would cross every bridge in every world just to hear you laugh once more.",
  "You are the quiet kind of magic — the kind that needs no wand at all.",
  "If the moon ever asks who taught the night to glow, I will say: she did.",
  "Of all the spells I have read, your name is the only one that makes my heart obey.",
  "The castle has a thousand candles, and not one of them is as warm as you.",
  "I looked for magic in every tower, and found it sitting beside me.",
  "Some stories are written in ink. Ours is written in the way you look at me.",
  "You make ordinary mornings feel like the first day of a spell.",
  "Even the owls would lose their way, if your eyes were the only light.",
  "My favourite place in every world is wherever your hand is.",
  "Words fail me — and I am usually the one who talks too much.",
  "You walk into a room and the candles forget how to flicker.",
  "If love were a potion, I would drink only the one brewed from your laughter.",
  "The sky wrote you a sunrise today. I only borrowed the words.",
  "You are the wish I never needed a fountain for.",
  "Every page of my life turned golden the day you appeared on it.",
  "Some people are magic. You are the reason magic exists.",
  "I will keep choosing you — in this world, in the next, and in every one that hasn’t been invented yet.",
  "Your voice is the first song I would learn, if every other music vanished.",
  "The brightest thing in the whole castle is the way you glow when you’re happy.",
  "Roses bloom because they heard you were passing by.",
  "You turn a quiet evening into a poem without even trying.",
  "I don’t need the Mirror of Erised. I already see everything I want, standing right in front of me.",
  "Whatever the stars have planned, I hope it includes you, always.",
  "To be loved by you is the rarest enchantment I have ever known.",
  "You are my favourite coincidence, my kindest surprise, my softest place to land.",
  "Even the darkest corridor feels like home when you are the one beside me.",
  "If I could bottle one moment forever, it would be you, laughing, just like that.",
  "The lake keeps your reflection a little longer than everyone else’s. I understand why.",
];
let last = -1, bag: number[] = [];
export function nextLetter(): string {
  if (!bag.length) { bag = LETTERS.map((_, i) => i).sort(() => Math.random() - 0.5); if (bag[0] === last) bag.push(bag.shift()!); }
  const i = bag.shift()!; last = i; return LETTERS[i];
}
