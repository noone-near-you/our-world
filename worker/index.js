// Cloudflare Worker entry (Workers + static assets). Handles /api/secret; everything else is served from dist/ by the assets layer.
import { handleSecret } from './secret.js';

export default {
  async fetch(request, env) {
    if (new URL(request.url).pathname === '/api/secret') return handleSecret(request, env);
    return env.ASSETS.fetch(request);   // everything else: your website files
  },
};

import { handle } from '../server/secretCore.js';
export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname.startsWith('/api/secret')) {
      const body = request.method === 'POST' ? await request.json().catch(() => ({})) : null;
      const { code, obj } = await handle(request.method, body, env);
      return new Response(JSON.stringify(obj), { status: code, headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...(code === 405 ? { Allow: 'GET, POST' } : {}) } });
    }
    return env.ASSETS.fetch(request);
  },
};
