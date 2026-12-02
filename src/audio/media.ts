/**
 * Media base URL — one place to switch local vs CDN.
 *
 * LOCAL (default): files in public/music and public/ambient
 * CDN: set MEDIA_BASE to your CDN root (no trailing slash)
 *
 * Example:
 *   export const MEDIA_BASE = 'https://cdn.jsdelivr.net/gh/YOUR_USER/anniv-media@main';
 *   then songs load from:
 *   https://cdn.jsdelivr.net/gh/YOUR_USER/anniv-media@main/music/bedroom/Adore You.mp3
 *
 * Folder layout on the CDN / media repo must match:
 *   music/<world>/<Song Name>.mp3
 *   ambient/<world>/ambient.mp3
 */

/** Leave empty '' for local public/ files. Paste your CDN root when ready.
 *  CLOUDFLARE PAGES (recommended, see MEDIA_CLOUDFLARE.md):  'https://anniv-media.pages.dev'  (your project name) */
export const MEDIA_BASE = 'https://cdn.jsdelivr.net/gh/noone-near-you/fun-media@main';

/** SECOND HOST (safety net). jsDelivr refuses ("403 Forbidden") to serve a GitHub repo whose TOTAL size is over 50 MB (and any single file over 20 MB) — even when every file is small.
 *  If a file fails to load from MEDIA_BASE (403 / 404 / network), the game automatically retries the same path on this host.
 *  Easiest free option: turn on GitHub Pages for the media repo (repo → Settings → Pages → Deploy from a branch → master / root) → https://noone-near-you.github.io/anniv-media
 *  (Pages has no 50 MB limit.) Set '' to switch the fallback off. */
export const MEDIA_FALLBACK_BASE = 'https://noone-near-you.github.io/fun-media';
/** the same file on the fallback host (null: not a MEDIA_BASE url, or no fallback set — so it can never loop) */
export function mediaFallbackUrl(url: string): string | null {
  const a = MEDIA_BASE.replace(/\/$/, ''), b = MEDIA_FALLBACK_BASE.replace(/\/$/, '');
  return a && b && url.startsWith(a) ? b + url.slice(a.length) : null;
}

/** Resolve a path like "/music/bedroom/Adore You.mp3" to full URL. */
export function mediaUrl(path: string): string {
  if (!path) return path;
  // already absolute
  if (/^https?:\/\//i.test(path)) return path;
  const clean = path.startsWith('/') ? path : `/${path}`;
  if (!MEDIA_BASE) return clean;
  // encode each segment so spaces in filenames work on CDN
  const encoded = clean
    .split('/')
    .map((seg, i) => (i === 0 || seg === '' ? seg : encodeURIComponent(seg)))
    .join('/');
  return `${MEDIA_BASE.replace(/\/$/, '')}${encoded}`;
}
