# Audio hosting on Cloudflare Pages — the whole procedure

Why: jsDelivr refuses a GitHub repo over 50 MB in total (that was the 403). Cloudflare Pages is a fast global CDN with no total-size limit
(limits: 25 MiB per file, 20,000 files — your files are far below that).

## A. One-time setup (≈10 minutes)
1. Make a free account at https://dash.cloudflare.com/sign-up (verify the email).
2. Install Node.js (you already have it for the game). Open the VS Code terminal.
3. Prepare the folder. Copy `media-site/` somewhere (or use it in place) and put your audio in it, the same layout as your media repo:
   `music/…`, `ambient/…` (see `media-site/README.txt`). Keep `_headers` at its root — it turns on CORS (needed for the instant-start memory copies) and caching.
4. **Make the files smaller first** (faster everywhere):
   ```
   ffmpeg -i in.mp3 -b:a 128k -ar 44100 out.mp3        # themes and songs: ~1 MB per minute
   ```
5. Log in and create the project (once):
   ```
   npx wrangler login
   npx wrangler pages project create anniv-media --production-branch main
   ```
   (the name `anniv-media` becomes the address: `https://anniv-media.pages.dev` — if the name is taken, pick another and use that one below)
6. Deploy:
   ```
   npx wrangler pages deploy media-site --project-name anniv-media
   ```
   It prints the address. Open `https://anniv-media.pages.dev/music/birthday/r1.mp3` in the browser — it must play/download.
   (No terminal? Dashboard → Workers & Pages → Create → Pages → "Upload assets" → drag the folder.)

## B. Point the game at it (one line)
`src/audio/media.ts`:
```ts
export const MEDIA_BASE = 'https://anniv-media.pages.dev';
export const MEDIA_FALLBACK_BASE = '';        // not needed any more
```
Then rebuild/redeploy the game.

## C. Adding or changing a file later
Put it in `media-site/` and run the same deploy command (step A6). Each deploy replaces the whole site atomically.
Browsers keep files for 7 days (`_headers`); if you replace a file but keep its name and it still sounds old, either rename it or open
Cloudflare dashboard → your project → Deployments → the latest → it is already new — then hard-refresh (Ctrl+Shift+R) on the phone/browser.

## D. Hosting the game itself on Cloudflare Pages too (optional)
Dashboard → Workers & Pages → Create → Pages → Connect to Git → pick the game repo → Build command `npm run build`, Output directory `dist` → Save.
The encrypted `public/vault/*.bin` files ride along; her link is `https://YOUR-GAME.pages.dev/#k=THE-KEY`.
