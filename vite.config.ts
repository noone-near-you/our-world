import { defineConfig, loadEnv, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';

/** serves /api/secret (the SAME file Cloudflare Pages runs, functions/api/secret.js) from `npm run dev` / `npm run preview`, reading your local .env */
function secretApi(mode: string): Plugin {
  const mount = (server: { middlewares: { use: (fn: (req: any, res: any, next: () => void) => void) => void } }) => {
    const env = loadEnv(mode, process.cwd(), '');
    server.middlewares.use(async (req, res, next) => {
      if (!req.url || !req.url.split('?')[0].startsWith('/api/secret')) return next();
      try {
        const chunks: Buffer[] = []; for await (const c of req) chunks.push(c as Buffer);
        const body = chunks.length ? Buffer.concat(chunks) : undefined;
        const request = new Request('http://localhost' + req.url, { method: req.method, headers: req.headers as any, body: req.method === 'GET' || req.method === 'HEAD' ? undefined : body });
        const m: any = await import('./functions/api/secret.js');
        const r: Response = await m.onRequest({ request, env });
        res.statusCode = r.status; r.headers.forEach((v, k) => res.setHeader(k, v)); res.end(Buffer.from(await r.arrayBuffer()));
      } catch { res.statusCode = 500; res.end('{"error":"server"}'); }
    });
  };
  return { name: 'secret-api', configureServer: mount, configurePreviewServer: mount };
}
export default defineConfig(({ mode }) => ({ plugins: [react(), secretApi(mode)], build: { chunkSizeWarningLimit: 1500 } }));
