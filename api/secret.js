/* =====================================================================================================
 *  THE SECRET-QUESTION LOCK, checked on the SERVER (Vercel serverless function  →  /api/secret).
 *
 *  The questions and answers live in Vercel "Environment Variables" (NOT prefixed VITE_, so they are never put inside the website's code):
 *      SEC_Q1 = the first question            SEC_A1 = its answer(s), digits only, several accepted forms separated by |   e.g.  14022023|1422023
 *      SEC_Q2 / SEC_A2 …  (as many as you like, up to 60; asked in order)
 *  No SEC_Q1 / SEC_A1 at all → the lock is skipped.
 *
 *  GET  /api/secret                  → { qs: ["question 1", "question 2", …] }       (never the answers)
 *  POST /api/secret { a: ["…", "…"] } → { ok: true | false }                       (ALL answers at once; one yes/no, never which one was wrong)
 *
 *  (npm run dev / preview use the very same file, reading your local .env: see vite.config.ts)
 * ===================================================================================================== */
import { createHash, timingSafeEqual } from 'node:crypto';

const digits = t => String(t ?? '').replace(/\D+/g, '');
const sha = t => createHash('sha256').update(t).digest();
const same = (a, b) => timingSafeEqual(sha(a), sha(b));

function load() {
  const out = [];
  for (let n = 1; n <= 60; n++) {
    const q = (process.env[`SEC_Q${n}`] || '').trim(), a = (process.env[`SEC_A${n}`] || '').split('|').map(digits).filter(Boolean);
    if (q && a.length) out.push({ q, a });
  }
  return out;
}
async function bodyOf(req) {
  if (req.body !== undefined && req.body !== null && req.body !== '') return typeof req.body === 'string' ? JSON.parse(req.body) : req.body;
  const chunks = []; for await (const c of req) chunks.push(c);
  const raw = Buffer.concat(chunks).toString('utf8'); return raw ? JSON.parse(raw) : {};
}
function send(res, code, obj) { res.statusCode = code; res.setHeader('Content-Type', 'application/json; charset=utf-8'); res.setHeader('Cache-Control', 'no-store'); res.end(JSON.stringify(obj)); }

/* best-effort brake against guessing: max 3 WRONG full attempts per IP per hour (kept in memory of the running function; serverless may forget it, so the real limit is also
 * kept in the browser — see SecurityGate in Hud.tsx). */
const MAX_TRIES = 3, WINDOW = 3600e3, fails = new Map();
const ipOf = req => String(req.headers['x-forwarded-for'] || req.headers['x-real-ip'] || req.socket?.remoteAddress || 'x').split(',')[0].trim();
function blocked(ip) { const f = fails.get(ip); if (!f) return false; if (Date.now() - f.t > WINDOW) { fails.delete(ip); return false; } return f.n >= MAX_TRIES; }
function fail(ip) { const f = fails.get(ip); if (!f || Date.now() - f.t > WINDOW) fails.set(ip, { n: 1, t: Date.now() }); else f.n++; if (fails.size > 500) fails.clear(); }

export default async function handler(req, res) {
  try {
    const list = load();
    if (req.method === 'GET') return send(res, 200, { qs: list.map(x => x.q) });
    if (req.method === 'POST') {
      // ALL answers arrive together and ONE yes/no comes back: nobody can find out WHICH answer was wrong.
      const b = await bodyOf(req), ip = ipOf(req);
      if (blocked(ip)) return send(res, 200, { ok: false, locked: true });
      const given = Array.isArray(b.a) ? b.a.slice(0, 60).map(digits) : [];
      let ok = given.length === list.length;
      list.forEach((x, i) => { let m = false; const a = given[i] ?? ''; if (a && a.length <= 40) for (const y of x.a) if (same(y, a)) m = true; if (!m) ok = false; });   // (every answer and every form is always compared: no early exit, timing tells nothing)
      if (!ok) fail(ip); else fails.delete(ip);
      return send(res, 200, { ok });
    }
    res.setHeader('Allow', 'GET, POST'); return send(res, 405, { error: 'method' });
  } catch { return send(res, 500, { error: 'server' }); }
}
