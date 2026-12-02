import { defineConfig, loadEnv, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';

/** serves /api/secret (the SAME file Vercel runs, api/secret.js) from `npm run dev` / `npm run preview`, reading your local .env */
function secretApi(mode: string): Plugin {
  const mount = (server: { middlewares: { use: (fn: (req: any, res: any, next: () => void) => void) => void } }) => {
    Object.assign(process.env, loadEnv(mode, process.cwd(), ''));
    server.middlewares.use((req, res, next) => {
      if (!req.url || !req.url.split('?')[0].startsWith('/api/secret')) return next();
      import('./api/secret.js').then(m => m.default(req, res)).catch(() => { res.statusCode = 500; res.end('{"error":"server"}'); });
    });
  };
  return { name: 'secret-api', configureServer: mount, configurePreviewServer: mount };
}
export default defineConfig(({ mode }) => ({ plugins: [react(), secretApi(mode)], build: { chunkSizeWarningLimit: 1500 } }));
