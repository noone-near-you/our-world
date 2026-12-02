// Cloudflare Pages Function → /api/secret   (logic lives in server/secretCore.js, shared with Vercel)
import { handle } from '../../server/secretCore.js';
export async function onRequest({ request, env }) {
  const body = request.method === 'POST' ? await request.json().catch(() => ({})) : null;
  const { code, obj } = await handle(request.method, body, env);
  return new Response(JSON.stringify(obj), { status: code, headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...(code === 405 ? { Allow: 'GET, POST' } : {}) } });
}
