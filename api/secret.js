// Vercel Serverless Function → /api/secret   (logic lives in server/secretCore.js, shared with Cloudflare)
import { handle } from '../server/secretCore.js';
async function bodyOf(req) {
  if (req.body !== undefined && req.body !== null && req.body !== '') return typeof req.body === 'string' ? JSON.parse(req.body) : req.body;
  const chunks = []; for await (const c of req) chunks.push(c);
  const raw = Buffer.concat(chunks).toString('utf8'); return raw ? JSON.parse(raw) : {};
}
export default async function handler(req, res) {
  let body = null; if (req.method === 'POST') { try { body = await bodyOf(req); } catch { body = {}; } }
  const { code, obj } = await handle(req.method, body, process.env);
  res.statusCode = code; res.setHeader('Content-Type', 'application/json; charset=utf-8'); res.setHeader('Cache-Control', 'no-store');
  if (code === 405) res.setHeader('Allow', 'GET, POST');
  res.end(JSON.stringify(obj));
}
