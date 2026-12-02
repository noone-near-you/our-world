/* =====================================================================================================
 *  THE PRELOADER
 *  Downloads the audio that is ABOUT to be needed into memory (as blob URLs), so it starts INSTANTLY — no network wait, instant seeking —
 *  and throws away what has been used, so the phone never carries more than the memory budget.
 *
 *    preload(path, prio)   fetch it in the background (higher prio first, two downloads at a time)
 *    cachedUrl(path)       the in-memory copy, or null if it is not there (yet)
 *    hold / unhold         "this one is playing right now" — it is never thrown away while held
 *    drop(path)            it has been used: free its memory now (after it stops being held)
 *
 *  Anything over MEM_BUDGET_MB is thrown away automatically, least-recently-used first.
 *  If the CDN fails, the same file is tried on the fallback host (media.ts). If both fail, the caller simply streams the URL as before.
 * ===================================================================================================== */
import { mediaUrl, mediaFallbackUrl } from './media';

/** the most audio kept in memory at once (halved automatically on phones that report ≤ 2 GB of RAM) */
export const MEM_BUDGET_MB = 48;
const CONCURRENCY = 2, TIMEOUT_MS = 30000;

interface E { key: string; blob: string | null; bytes: number; last: number; holds: number; prio: number; p: Promise<string | null> | null; dead: boolean; dropWhenFree: boolean }
const M = new Map<string, E>(); let total = 0, active = 0;
const queue: { e: E; res: (u: string | null) => void }[] = [];
const budget = () => (((navigator as unknown as { deviceMemory?: number }).deviceMemory ?? 4) <= 2 ? MEM_BUDGET_MB / 2 : MEM_BUDGET_MB) * 1048576;
/** `plain` = a file of this site itself (not on the media host), e.g. the celebration song */
const keyOf = (path: string, plain: boolean) => (plain ? path : mediaUrl(path));

async function fetchBlob(url: string): Promise<Blob | null> {
  const one = async (u: string) => {
    try {
      const c = new AbortController(), t = window.setTimeout(() => c.abort(), TIMEOUT_MS);
      const r = await fetch(u, { mode: 'cors', signal: c.signal }); window.clearTimeout(t);
      if (!r.ok) return null; const b = await r.blob();
      return b.size > 1024 && !b.type.startsWith('text/') ? b : null;   // (a missing file can come back as an html page — not audio)
    } catch { return null; }
  };
  const first = await one(url); if (first) return first;
  const alt = mediaFallbackUrl(url); return alt ? one(alt) : null;
}

function kill(e: E) {
  M.delete(e.key); e.dead = true;
  if (e.blob) { total -= e.bytes; try { URL.revokeObjectURL(e.blob); } catch { /* */ } e.blob = null; }
}
/** over budget: throw away the least recently used copies that nobody is playing */
function trim() {
  if (total <= budget()) return;
  for (const e of [...M.values()].filter(x => x.blob && x.holds === 0).sort((a, b) => a.last - b.last)) { if (total <= budget()) break; kill(e); }
}
function pump() {
  while (active < CONCURRENCY && queue.length) {
    queue.sort((a, b) => b.e.prio - a.e.prio);
    const { e, res } = queue.shift()!;
    if (e.dead) { res(null); continue; }
    active++;
    void fetchBlob(e.key).then(b => {
      active--;
      if (e.dead || !b) { if (!e.dead) M.delete(e.key); e.p = null; res(null); pump(); return; }   // (a failed one is forgotten, so a later call may try again)
      e.blob = URL.createObjectURL(b); e.bytes = b.size; total += b.size; e.p = null; e.last = Date.now();
      res(e.blob); if (e.dropWhenFree && e.holds === 0) kill(e); trim(); pump();
    });
  }
}

export function preload(path: string, prio = 1, plain = false): Promise<string | null> {
  const key = keyOf(path, plain); if (!key) return Promise.resolve(null);
  const old = M.get(key);
  if (old) { old.prio = Math.max(old.prio, prio); old.last = Date.now(); old.dropWhenFree = false; return old.p ?? Promise.resolve(old.blob); }
  const e: E = { key, blob: null, bytes: 0, last: Date.now(), holds: 0, prio, p: null, dead: false, dropWhenFree: false };
  M.set(key, e);
  e.p = new Promise<string | null>(res => { queue.push({ e, res }); pump(); });
  return e.p;
}
export function cachedUrl(path: string, plain = false): string | null {
  const e = M.get(keyOf(path, plain)); if (!e?.blob) return null; e.last = Date.now(); return e.blob;
}
export function hold(path: string, plain = false) { const e = M.get(keyOf(path, plain)); if (e) e.holds++; }
export function unhold(path: string, plain = false) { const e = M.get(keyOf(path, plain)); if (!e) return; e.holds = Math.max(0, e.holds - 1); if (e.dropWhenFree && e.holds === 0) kill(e); }
/** it has been used: free it (right away, or the moment it stops playing) */
export function drop(path: string, plain = false) {
  const e = M.get(keyOf(path, plain)); if (!e) return;
  if (e.holds > 0) e.dropWhenFree = true; else kill(e);
}
/** free everything (e.g. the whole birthday is over) */
export function dropAll() { for (const e of [...M.values()]) { if (e.holds > 0) e.dropWhenFree = true; else kill(e); } }
export const preloadStats = () => ({ files: [...M.values()].filter(e => e.blob).length, mb: +(total / 1048576).toFixed(1), loading: queue.length + active });
