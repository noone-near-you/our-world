/* =====================================================================================================
 *  THE SECRET-QUESTION LOCK, checked on the SERVER (Vercel serverless function  →  /api/secret).
 *
 *  The questions and answers live in Vercel "Environment Variables" (NOT prefixed VITE_, so they are never put inside the website's code):
 *      SEC_Q1 = the first question            SEC_A1 = its answer(s), digits only, several accepted forms separated by |   e.g.  14022023|1422023
 *      SEC_Q2 / SEC_A2 …  (as many as you like, up to 60; asked in order)
 *  No SEC_Q1 / SEC_A1 at all → the lock is skipped.
 *
 *  GET  /api/secret                  → { qs: ["question 1", "question 2", …] }       (never the answers)
 *  POST /api/secret { i: 0, a: "…" }  → { ok: true | false }                          (is that the answer to question i ?)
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

export default async function handler(req, res) {
  try {
    const list = load();
    if (req.method === 'GET') return send(res, 200, { qs: list.map(x => x.q) });
    if (req.method === 'POST') {
      const b = await bodyOf(req), i = Number(b.i), a = digits(b.a);
      if (!Number.isInteger(i) || i < 0 || i >= list.length || !a || a.length > 40) return send(res, 200, { ok: false });
      let ok = false; for (const x of list[i].a) if (same(x, a)) ok = true;   // (every form is compared, so timing tells nothing)
      return send(res, 200, { ok });
    }
    res.setHeader('Allow', 'GET, POST'); return send(res, 405, { error: 'method' });
  } catch { return send(res, 500, { error: 'server' }); }
}
