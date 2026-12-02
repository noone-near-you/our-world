/* =====================================================================================================
 *  THE VAULT — keeps the private things (the letter text, the letter PDF, your voice letter, the 15 voice notes) OUT of GitHub.
 *  Only ENCRYPTED files (public/vault/*.bin) are in the repo / on the website; they look like random noise to everyone.
 *  The game opens them with a secret key that travels ONLY in the link you send her:   https://your-site/#k=THE-KEY
 *  (the part after # is never sent to any server and never stored in GitHub). She opens the link once; the key is remembered on her phone.
 *  Without the key (or without a file) the game quietly falls back to the plain sample letter / no voice.
 *  How to seal your files:  see  private/README.txt   (npm run seal)
 * ===================================================================================================== */
const SALT = 'our-world-vault-v1', LS = 'ow_vk';
const MIME: Record<string, string> = { aac: 'audio/aac', m4a: 'audio/mp4', mp3: 'audio/mpeg', wav: 'audio/wav', ogg: 'audio/ogg', pdf: 'application/pdf', txt: 'text/plain' };
export interface VaultFile { url: string; ext: string; text?: string }

let pass: string | null = null;
try {
  const m = /[#&]k=([^&]+)/.exec(window.location.hash);
  if (m) { pass = decodeURIComponent(m[1]); localStorage.setItem(LS, pass); window.history.replaceState(null, '', window.location.pathname + window.location.search); }   // remember it, then hide it from the address bar
  else pass = localStorage.getItem(LS);
} catch { /* */ }

/** the file names your sealed files really have on the website (vault/<file>.bin): the letter PDF is lecture.bin, the voice letter is let_vn.bin; letter.bin and vn1…vn15.bin keep their names */
const FILE: Record<string, string> = { pdf: 'lecture', 'letter-voice': 'let_vn' };
const base = () => (import.meta as unknown as { env: { BASE_URL: string } }).env.BASE_URL || '/';
let keyP: Promise<CryptoKey | null> | null = null;
const getKey = () => (keyP ??= (async () => {
  try {
    if (!pass || !window.crypto?.subtle) return null;
    const raw = await crypto.subtle.importKey('raw', new TextEncoder().encode(pass), 'PBKDF2', false, ['deriveKey']);
    return await crypto.subtle.deriveKey({ name: 'PBKDF2', salt: new TextEncoder().encode(SALT), iterations: 200000, hash: 'SHA-256' }, raw, { name: 'AES-GCM', length: 256 }, false, ['decrypt']);
  } catch { return null; }
})());

const ready = new Map<string, VaultFile>(), pending = new Map<string, Promise<VaultFile | null>>();
/** already opened? (so a tap can start a sound at once, inside the tap — phones are strict about that) */
export const vaultCached = (name: string) => ready.get(name);
/** open one sealed file (vault/<name>.bin); null if there is no key, no file, or the key is wrong */
export function vaultFile(name: string): Promise<VaultFile | null> {
  const hit = ready.get(name); if (hit) return Promise.resolve(hit);
  let p = pending.get(name);
  if (!p) {
    p = (async () => {
      try {
        const key = await getKey(); if (!key) return null;
        const r = await fetch(`${base()}vault/${FILE[name] ?? name}.bin`); if (!r.ok) return null;
        const all = new Uint8Array(await r.arrayBuffer()); if (all.length < 40) return null;
        const plain = new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: all.slice(0, 12) }, key, all.slice(12)));
        const el = plain[0], ext = new TextDecoder().decode(plain.slice(1, 1 + el)), data = plain.slice(1 + el);
        const f: VaultFile = ext === 'txt' ? { url: '', ext, text: new TextDecoder().decode(data) } : { url: URL.createObjectURL(new Blob([data], { type: MIME[ext] || 'application/octet-stream' })), ext };
        ready.set(name, f); return f;
      } catch { return null; }
    })();
    pending.set(name, p); void p.then(f => { if (!f) pending.delete(name); });   // (a miss may be tried again later)
  }
  return p;
}
/** the letter: heading (optional first line "# Title") + paragraphs separated by a blank line; a paragraph starting with § is the signature */
export async function vaultLetter(): Promise<{ heading: string | null; paras: string[] } | null> {
  const f = await vaultFile('letter'); if (!f?.text) return null;
  let heading: string | null = null; const paras: string[] = [];
  for (const blk of f.text.replace(/\r/g, '').split(/\n\s*\n/)) {
    const t = blk.replace(/\s+/g, ' ').trim(); if (!t) continue;
    if (t.startsWith('# ')) { heading = t.slice(2).trim(); continue; }
    paras.push(t);
  }
  return paras.length ? { heading, paras } : null;
}
const inUse = new Set<string>();
/** mark a file as "playing right now" — it is never freed meanwhile */
export const vaultUse = (name: string, on: boolean) => { if (on) inUse.add(name); else inUse.delete(name); };
function vaultDrop(name: string) { const f = ready.get(name); if (f?.url) { try { URL.revokeObjectURL(f.url); } catch { /* */ } } ready.delete(name); pending.delete(name); }
/** keep exactly these sealed files open in memory (opening the missing ones quietly in the background, one by one) and free every other one that is not playing:
 *  the voice notes of the world she is in (and the next), later the letter — what has been used is thrown away, so nothing piles up */
export function vaultKeep(names: string[]) {
  if (!pass) return;
  for (const n of [...ready.keys(), ...pending.keys()]) if (!names.includes(n) && !inUse.has(n)) vaultDrop(n);
  void (async () => { for (const n of names) { await vaultFile(n); await new Promise(r => setTimeout(r, 60)); } })();
}
