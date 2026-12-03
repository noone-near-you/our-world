/* Shared secret-question lock logic, used by BOTH hosts:
 *   Cloudflare Pages → functions/api/secret.js      Vercel → api/secret.js
 * Env vars (same names on both): SEC_Q1 / SEC_A1 (answers digits only, forms separated by |), SEC_Q2 / SEC_A2 … up to 60.
 * No SEC_Q1/SEC_A1 → lock skipped. */
import { handleSecret } from './worker/secret.js';

export default {
  async fetch(request, env) {
    if (new URL(request.url).pathname === '/api/secret') return handleSecret(request, env);
    return env.ASSETS.fetch(request); // your existing site/assets handling
  },
};

const enc = new TextEncoder();
const digits = t => String(t ?? '').replace(/\D+/g, '');
const sha = async t => new Uint8Array(await crypto.subtle.digest('SHA-256', enc.encode(t)));
async function same(a, b) { const x = await sha(a), y = await sha(b); let d = 0; for (let k = 0; k < x.length; k++) d |= x[k] ^ y[k]; return d === 0; }
function load(env) {
  const out = [];
  for (let n = 1; n <= 60; n++) {
    const q = String(env[`SEC_Q${n}`] || '').trim(), a = String(env[`SEC_A${n}`] || '').split('|').map(digits).filter(Boolean);
    if (q && a.length) out.push({ q, a });
  }
  return out;
}
/** → { code, obj } */
export async function handle(method, body, env) {
  try {
    const list = load(env || {});
    if (method === 'GET') return { code: 200, obj: { qs: list.map(x => x.q) } };
    if (method === 'POST') {
      const b = body || {}, i = Number(b.i), a = digits(b.a);
      if (!Number.isInteger(i) || i < 0 || i >= list.length || !a || a.length > 40) return { code: 200, obj: { ok: false } };
      let ok = false; for (const x of list[i].a) if (await same(x, a)) ok = true;
      return { code: 200, obj: { ok } };
    }
    return { code: 405, obj: { error: 'method' } };
  } catch { return { code: 500, obj: { error: 'server' } }; }
}
