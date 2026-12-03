const digits = t => String(t ?? '').replace(/\D+/g, '');
const enc = new TextEncoder();
const sha = async t => new Uint8Array(await crypto.subtle.digest('SHA-256', enc.encode(t)));
async function same(a, b) { const x = await sha(a), y = await sha(b); let d = 0; for (let i = 0; i < x.length; i++) d |= x[i] ^ y[i]; return d === 0; }
const json = (obj, code = 200) => new Response(JSON.stringify(obj), { status: code, headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' } });

function load(env) {
  const out = [];
  for (let n = 1; n <= 60; n++) {
    const q = String(env[`SEC_Q${n}`] || '').trim(), a = String(env[`SEC_A${n}`] || '').split('|').map(digits).filter(Boolean);
    if (q && a.length) out.push({ q, a });
  }
  return out;
}

const MAX_TRIES = 4, WINDOW = 4800e3, fails = new Map();
const blocked = ip => { const f = fails.get(ip); if (!f) return false; if (Date.now() - f.t > WINDOW) { fails.delete(ip); return false; } return f.n >= MAX_TRIES; };
const fail = ip => { const f = fails.get(ip); if (!f || Date.now() - f.t > WINDOW) fails.set(ip, { n: 1, t: Date.now() }); else f.n++; if (fails.size > 500) fails.clear(); };

export async function handleSecret(request, env) {
  try {
    const list = load(env);
    if (request.method === 'GET') return json({ qs: list.map(x => x.q) });
    if (request.method === 'POST') {
      const ip = request.headers.get('CF-Connecting-IP') || 'x';
      if (blocked(ip)) return json({ ok: false, locked: true });
      let b = {}; try { b = await request.json(); } catch {}
      const given = Array.isArray(b.a) ? b.a.slice(0, 60).map(digits) : [];
      let ok = given.length === list.length && list.length > 0;
      for (let i = 0; i < list.length; i++) {
        let m = false; const a = given[i] ?? '';
        if (a && a.length <= 40) for (const y of list[i].a) if (await same(y, a)) m = true;
        if (!m) ok = false;
      }
      if (!ok) fail(ip); else fails.delete(ip);
      return json({ ok });
    }
    return new Response('method', { status: 405, headers: { Allow: 'GET, POST' } });
  } catch { return json({ error: 'server' }, 500); }
}
