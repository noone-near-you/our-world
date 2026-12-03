import { handleSecret } from './secret.js';

export default {
  async fetch(request, env) {
    if (new URL(request.url).pathname === '/api/secret') return handleSecret(request, env);
    return env.ASSETS.fetch(request);   // everything else: your website files
  },
};
