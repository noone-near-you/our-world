import { useEffect, useRef, useState } from 'react';
import { get, set, useGame, inFullscreen, type Game } from '../state/store';
import { play, pick, rail, tap, toggleLamp, goWorld, syncRealTime, ringTap, startProposal, startFountain, startHogwarts, chooseWish, coinTapped, goHpArea, toggleSeason } from '../story/engine';
import { BdayUi, LetterUi } from './BdayUi';
import { bdayStep, bdaySkipAll } from '../story/bday';
import { resetProg, saveProg } from '../story/reasons';
import { skipHpCinema } from '../story/hpCinema';
import type { Act } from '../story/script';
import { unlockAudio, blip, sfx } from '../audio/audio';
import { setMusicMuted, chooseSong, isMusicMuted, playSoftMusic, startBedroomTheme, warmBirthdayStart, getSongsFor, getSongName, stopMusic } from '../audio/music';
import { startAmbientIfNeeded, setAmbientWorld, setShowerWater } from '../audio/ambient';
import { anch } from '../worlds/anchors';
import { downloadAll } from '../audio/preload';
import { bdayAssetList } from '../audio/bdayAssets';
import { freezeAll, unfreezeAll, realSetTimeout, realClearTimeout } from '../freeze';

function useStream(text: string, key: number): [number, () => void] {
  const [n, setN] = useState(0);
  const skipped = useRef(false);
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);
  useEffect(() => {
    skipped.current = false;
    setN(0);
    if (!text) return;
    let i = 0;
    timer.current = setInterval(() => {
      if (skipped.current) return;
      i++;
      setN(i);
      if (text[i - 1] !== ' ' && i % 2 === 0) blip(230 + (i % 5) * 18, 0.03, 0.070);
      if (i >= text.length && timer.current) clearInterval(timer.current);
    }, 30);
    return () => { if (timer.current) clearInterval(timer.current); };
  }, [text, key]);
  const skip = () => {
    skipped.current = true;
    if (timer.current) clearInterval(timer.current);
    timer.current = null;
    setN(text.length);
  };
  return [n, skip];
}
const raf = (f: () => void) => { let id = 0; const loop = () => { f(); id = requestAnimationFrame(loop); }; loop(); return () => cancelAnimationFrame(id); };

/** Phone back button / leaving: confirm before exit */
function ExitGuard() {
  const [ask, setAsk] = useState(false);
  const [count, setCount] = useState<number | null>(null);
  useEffect(() => {
    const push = () => { try { history.pushState({ app: 1 }, '', location.href); } catch { /* */ } };
    push();
    push();
    const onPop = () => { push(); freezeAll(); setAsk(true); set({ paused: true }); };
    const onFs = () => { if (!document.fullscreenElement) { freezeAll(); setAsk(true); set({ paused: true }); } };
    window.addEventListener('popstate', onPop);
    document.addEventListener('fullscreenchange', onFs);
    return () => {
      window.removeEventListener('popstate', onPop);
      document.removeEventListener('fullscreenchange', onFs);
    };
  }, []);

  // countdown resume 3-2-1
  useEffect(() => {
    if (count === null) return;
    if (count <= 0) {
      setCount(null);
      setAsk(false);
      set({ paused: false });
      unfreezeAll();
      document.documentElement.requestFullscreen?.().catch(() => {});
      try { history.pushState({ app: 1 }, '', location.href); } catch { /* */ }
      return;
    }
    const t = realSetTimeout(() => setCount(c => (c == null ? null : c - 1)), 1000);   // real timer: the game is frozen
    return () => realClearTimeout(t);
  }, [count]);

  if (!ask && count === null) return null;

  if (count !== null) {
    return (
      <div className="exit-overlay" role="dialog" aria-modal="true">
        <div className="exit-card">
          <p className="exit-title">Resuming</p>
          <p className="exit-count">{count}</p>
          <p className="exit-sub">Get ready…</p>
        </div>
      </div>
    );
  }

  return (
    <div className="exit-overlay" role="dialog" aria-modal="true" aria-label="Exit confirmation">
      <div className="exit-card">
        <p className="exit-title">Do you really want to exit?</p>
        <p className="exit-sub">The story is paused here.</p>
        <div className="exit-actions">
          <button className="exit-no" onClick={() => {
            setCount(3);
          }}>No, stay</button>
          <button className="exit-yes" onClick={() => {
            if (document.fullscreenElement) document.exitFullscreen?.().catch(() => {});
            window.open('', '_self');
            window.close();
            realSetTimeout(() => { location.href = 'about:blank'; }, 150);
          }}>Yes, exit</button>
        </div>
      </div>
    </div>
  );
}


function His() {
  const { line, kind, lineKey } = useGame(g => g), ref = useRef<HTMLDivElement>(null), [n, skip] = useStream(line, lineKey);
  const smooth = useRef({ x: 0, y: 0, ready: false });
  const done = n >= line.length && !!line;
  useEffect(() => {
    if (!done || kind !== 'say') return;
    const wait = Math.min(2800, 900 + line.length * 28);
    const t = setTimeout(() => { if (!get().paused) tap(); }, wait);
    return () => clearTimeout(t);
  }, [done, lineKey, kind, line]);
  // reset smooth lock when a new line starts so it snaps to his head once
  useEffect(() => { smooth.current.ready = false; }, [lineKey]);
  useEffect(() => raf(() => {
    const el = ref.current; if (!el) return;
    const W = innerWidth, H = innerHeight;
    const pad = 12;
    const w = el.offsetWidth || 160;
    const hgt = el.offsetHeight || 48;
    // target: directly above his head (bubble uses translate(-50%, -100%))
    const tx = anch.him.x;
    const ty = anch.him.y - 10;
    // must be on-screen and not near legs (legs are lower half)
    // (in the birthday worlds the camera moves a lot: any real position is fine — it is clamped onto the screen below, so his bubble never stays hidden)
    const valid = get().world === 'bday' ? Number.isFinite(tx) && Number.isFinite(ty) && (tx !== 0 || ty !== 0) : tx > 8 && tx < W - 8 && ty > 40 && ty < H * 0.62;
    if (!valid) {
      if (!smooth.current.ready) return;
    } else if (!smooth.current.ready) {
      smooth.current = { x: tx, y: ty, ready: true };
    } else {
      smooth.current.x += (tx - smooth.current.x) * 0.22;
      smooth.current.y += (ty - smooth.current.y) * 0.22;
    }
    let cx = smooth.current.x;
    let cy = smooth.current.y;
    // clamp on screen only — do not chase other UI
    cx = Math.max(pad + w / 2, Math.min(W - pad - w / 2, cx));
    cy = Math.max(pad + hgt + 4, Math.min(H - pad - 20, cy));
    let tail = 0;
    if (document.body.classList.contains('bday-r10')) {
      // CLOUD KINGDOM only: his bubble is smaller (see styles.css) and is moved off her answers if they would overlap
      const her = document.querySelector('.bub.her') as HTMLElement | null;
      if (her) {
        const R = her.getBoundingClientRect(), g = 8, hit = () => cx + w / 2 + g > R.left && cx - w / 2 - g < R.right && cy + g > R.top && cy - hgt - g < R.bottom;
        if (hit()) {
          const left = R.left - g - w / 2;                                  // 1 · slide it to the left of her answers
          if (left >= pad + w / 2) cx = left;
          else { cy = R.top - g; cx = Math.max(pad + w / 2, Math.min(W - pad - w / 2, cx)); }   // 2 · no room at the side: lift it above them
          cy = Math.max(pad + hgt + 4, cy);
        }
      }
      tail = Math.max(-w / 2 + 16, Math.min(w / 2 - 16, smooth.current.x - cx));   // the little tail keeps pointing at his head
    }
    el.style.left = `${cx}px`;
    el.style.top = `${cy}px`;
    el.style.maxWidth = `${document.body.classList.contains('bday-r10') ? Math.min(210, W * 0.3) : Math.min(280, W * 0.38)}px`;
    el.style.setProperty('--tx', `${tail}px`);
    el.style.visibility = smooth.current.ready ? 'visible' : 'hidden';
  }), [line, n]);
  if (!line) return null;
  return <div key={lineKey} className={`bub him ${kind}`} ref={ref} onClick={() => (done ? tap() : skip())}>
    <p className="stream"><span className="ghost">{line}</span><span className="live">{line.slice(0, n)}</span></p>{done && kind === 'say' && <small>▾</small>}</div>;
}
function herVoice(label: string) {
  const l = label.toLowerCase();
  // accurate female reactions from her option text
  if (/giggle|hehe|teehee/.test(l)) return sfx('giggle');
  if (/laugh|haha|joke|funny/.test(l)) return sfx('girllaugh');
  if (/sweet|soft|smile|adorable|cute/.test(l)) return sfx('smile'); // sweet_laugh_girl
  if (/scared|shy|embarrass|nervous|don.?t look/.test(l)) return sfx('shy');
  if (/sigh|tired|sleepy/.test(l)) return sfx('sigh');
  if (/love|kiss|hold|closer|cuddle|stay|please|yes|mm|miss you|need you|want you|come here|with you|together|feed|cook|splash/.test(l))
    return sfx('female_mm');
  if (/tease|try it|dangerous|on\b/.test(l)) return sfx('hehe');
  // default soft girl acknowledge
  return sfx('female_mm');
}
function Her() {
  const { options } = useGame(g => g);
  if (!options.length) return null;
  return <div className="bub her">{options.map(o => <button key={o.label} onClick={() => {
    herVoice(o.label);
    navigator.vibrate?.(10);
    pick(o);
  }}>{o.label.replace(/[\u201c\u201d"]/g, '').trim()}</button>)}</div>;
}
/** the ring box on screen (secret proposal): she taps it, the lid opens and the ring floats out */
function RingBox() {
  const rb = useGame(g => g.ringBox);
  const sparks = useRef(Array.from({ length: 16 }, () => ({ x: 8 + Math.random() * 84, y: 4 + Math.random() * 70, d: Math.random() * 2.4, s: 6 + Math.random() * 10 })));
  if (!rb) return null;
  const open = rb === 'open';
  return (
    <div className={`ringov${open ? ' open' : ''}`} onClick={() => ringTap()} role="button" aria-label="Open the ring box">
      <div className="rbox">
        <div className="rb-base"><div className="rb-slot" /></div>
        <div className="rb-ring">
          <svg viewBox="0 0 120 150" aria-hidden="true">
            <defs><linearGradient id="rbgold" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#fff0b0" /><stop offset=".5" stopColor="#e0a93a" /><stop offset="1" stopColor="#9a6a18" /></linearGradient></defs>
            <ellipse cx="60" cy="100" rx="32" ry="38" fill="none" stroke="url(#rbgold)" strokeWidth="10" />
            <path d="M44 62 L76 62 L68 76 L52 76 Z" fill="url(#rbgold)" />
            <polygon points="60,16 84,38 71,64 49,64 36,38" fill="#e8f7ff" stroke="#ffffff" strokeWidth="2" />
            <path d="M36 38 H84 M60 16 L49 64 M60 16 L71 64 M49 38 L60 64 M71 38 L60 64" fill="none" stroke="#9fd4f0" strokeWidth="1.5" />
          </svg>
        </div>
        <div className="rb-lid" />
        {open && sparks.current.map((p, k) => <i key={k} className="rb-spk" style={{ left: `${p.x}%`, top: `${p.y}%`, width: p.s, height: p.s, animationDelay: `${0.5 + p.d}s` }} />)}
      </div>
      {open ? <p className="rb-say">Will you marry me?</p> : <p className="rb-hint">Tap the box</p>}
    </div>
  );
}
/** flower confetti falling over the whole screen (celebration) */
function FlowerConfetti() {
  const c = useGame(g => g.confetti);
  const seen = useRef(c);
  useEffect(() => {
    if (c === seen.current) return; seen.current = c;
    const glyphs = ['❀', '✿', '❁', '✾', '❃'], cols = ['#ff9fbb', '#ffffff', '#ffd6e4', '#ffe08a', '#f6c8ff', '#ff7fa0'];
    let n = 0;
    const iv = window.setInterval(() => {
      for (let k = 0; k < 3; k++) {
        const el = document.createElement('span'); el.className = 'fpetal'; el.textContent = glyphs[Math.floor(Math.random() * glyphs.length)];
        el.style.left = `${Math.random() * 100}vw`; el.style.fontSize = `${14 + Math.random() * 26}px`; el.style.color = cols[Math.floor(Math.random() * cols.length)];
        el.style.setProperty('--dx', `${(Math.random() - 0.5) * 160}px`); el.style.setProperty('--rot', `${(Math.random() - 0.5) * 900}deg`); el.style.animationDuration = `${3.6 + Math.random() * 3.4}s`;
        document.body.appendChild(el); el.addEventListener('animationend', () => el.remove());
      }
      if (++n > 40) clearInterval(iv);
    }, 130);
    return () => clearInterval(iv);
  }, [c]);
  return null;
}

/** secret wish fountain: wish menu (cards + her own typed wish), coin prompt and the magic flash */
const WISH_CARDS: [string, string, string][] = [['castle', '🏰', 'Fairytale kingdom'], ['snow', '❄️', 'Snowy night'], ['blossom', '🌸', 'Cherry blossoms'], ['city', '🗼', 'City of lights'], ['lanterns', '🏮', 'Sky of lanterns'], ['glowsea', '🌊', 'Glowing sea'], ['forest', '🍄', 'Enchanted forest'], ['balloons', '🎈', 'Sunrise balloons'], ['galaxy', '🌌', 'Among the stars'], ['rainstreet', '☔', 'Rainy street'], ['venice', '🛶', 'Canals & gondola'], ['rainbow', '🌈', 'Rainbow falls']];
function WishPicker() {
  const ui = useGame(g => g.wishUi), wish = useGame(g => g.wish);
  if (ui !== 'pick') return null;
  return (<>
    <button className="wish-quit" aria-label="Leave the fountain" title="Leave" onClick={() => { blip(420); chooseWish('@done'); }}>
      <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4 M16 17l5-5-5-5 M21 12H9" /></svg>
    </button>
    <div className="wishov">
      <p className="wish-title">Make a wish ✨</p>
      <div className="wish-cards">
        {WISH_CARDS.map(([k, e, l]) => <button key={k} className={`wish-card${wish === k ? ' on' : ''}`} onClick={() => { blip(620); chooseWish(k); }}><span>{e}</span><em>{l}</em></button>)}
      </div>
    </div>
  </>);
}
function CoinPrompt() {
  const ui = useGame(g => g.wishUi), label = useGame(g => g.wishLabel);
  if (ui !== 'coin') return null;
  return (
    <div className="coinov" onClick={() => { blip(700); coinTapped(); }} role="button" aria-label="Throw the coin">
      <p className="coin-wish">“{label}”</p>
      <div className="coin"><span>★</span></div>
      <p className="rb-hint">Tap the coin to make your wish</p>
    </div>
  );
}
function WishFlash() {
  const f = useGame(g => g.flash);
  return f ? <div key={f} className="wishflash" /> : null;
}

/** the message from Hedwig's letter (tap the letter by the perch) */
function LetterCard() {
  const msg = useGame(g => g.letterMsg), key = useGame(g => g.letterKey), [open, setOpen] = useState(false);
  useEffect(() => { if (!key) return; setOpen(true); const t = setTimeout(() => setOpen(false), 11000); return () => clearTimeout(t); }, [key]);
  if (!open || !msg) return null;
  return <div className="letter" key={key} onClick={() => setOpen(false)}><span className="seal">✉</span><p>{msg}</p><small>tap to close</small></div>;
}

/** the opening film of the magic-school world: black bars, subtitles, a small Skip button */
function CineOverlay() {
  const cine = useGame(g => g.cine), who = useGame(g => g.cineWho), text = useGame(g => g.cineText), key = useGame(g => g.cineKey);
  useEffect(() => { document.body.classList.toggle('cine', cine); return () => document.body.classList.remove('cine'); }, [cine]);
  if (!cine) return null;
  return (<>
    <div className="cinebar top" /><div className="cinebar bot" />
    {text && <div className="cinesub" key={key}>{who && <b>{who}</b>}<p>{text}</p></div>}
    <button className="cineskip" onClick={() => { blip(420); skipHpCinema(); }}>Skip ▸▸</button>
  </>);
}

/** secret magic-school world: places to jump between + autumn/winter */
const HP_AREAS: [Game['hpArea'], string, string][] = [['grounds', '🏰', 'Grounds'], ['hall', '🕯️', 'Great Hall'], ['platform', '🚂', 'Platform'], ['pitch', '🧹', 'Quidditch'], ['common', '🔥', 'Common Room'], ['chamber', '🐍', 'Chamber'], ['sky', '🪄', 'Broom']];
function HogBar() {
  const world = useGame(g => g.world), area = useGame(g => g.hpArea), winter = useGame(g => g.hpWinter), busy = useGame(g => g.busy);
  useEffect(() => { document.body.classList.toggle('hp-bar', world === 'hogwarts'); return () => document.body.classList.remove('hp-bar'); }, [world]);
  if (world !== 'hogwarts') return null;
  return (
    <div className="hpbar" role="group" aria-label="Places">
      {HP_AREAS.map(([k, e, l]) => <button key={k} className={`hpbtn${area === k ? ' on' : ''}`} disabled={busy} onClick={() => { blip(560); goHpArea(k); }}><span>{e}</span><em>{l}</em></button>)}
      <button className={`hpbtn${winter ? ' on' : ''}`} onClick={() => { blip(620); toggleSeason(); }}><span>{winter ? '❄️' : '🍂'}</span><em>{winter ? 'Winter' : 'Autumn'}</em></button>
    </div>
  );
}

const ACTS: [Act, string][] = [['hug', 'Hug'], ['kiss', 'Kiss'], ['tease', 'Tease'], ['slap', 'Slap'], ['hold', 'Hold hands'], ['feed', 'Feed']];
const FEED_WORLDS = ['kitchen', 'garden', 'beach', 'hogwarts'];
const ICONS: Record<Act, string> = {
  feed: 'M7 3v6a2.5 2.5 0 0 0 5 0V3 M9.5 3v18 M17 3c-2 2-3 5-3 8h3v10',
  hold: 'M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10Z',
  hug: 'M12 11.5a3 3 0 1 0 0-6 3 3 0 0 0 0 6Z M4 20c0-5 3.4-7.5 8-7.5s8 2.5 8 7.5 M6.5 15.5l11 2.5 M17.5 15.5l-11 2.5',
  kiss: 'M3 12c3-4 6-4 9-2 3-2 6-2 9 2-3 5-6 6-9 6s-6-1-9-6Z M3 12h18',
  tease: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18Z M9 9.5h.01 M15 9.5h.01 M8 14c1.5 2 6.5 2 8 0',
  slap: 'M7 13V8a1.4 1.4 0 0 1 2.8 0V4.5a1.4 1.4 0 0 1 2.8 0V6a1.4 1.4 0 0 1 2.8 0v4a1.4 1.4 0 0 1 2.8 0v5c0 4-2.5 6-6 6s-6-2-6-4l-2-3.5a1.4 1.4 0 0 1 2.4-1.4L7 13Z',
  flower: 'M12 13a2.2 2.2 0 1 0 0-4.4 2.2 2.2 0 0 0 0 4.4Z M12 4.5c1.2 1.8 1.2 3.6 0 5.2-1.2-1.6-1.2-3.4 0-5.2Z M12 14.3c1.2 1.8 1.2 3.6 0 5.2-1.2-1.6-1.2-3.4 0-5.2Z M7.2 8.5c2.1.2 3.6 1.4 4.3 3.2-1.8-.7-3.5-.5-5.1.8 0-1.9.3-3.1.8-4Z M16.8 8.5c-2.1.2-3.6 1.4-4.3 3.2 1.8-.7 3.5-.5 5.1.8 0-1.9-.3-3.1-.8-4Z',
};
const Icon = ({ a }: { a: Act }) => (
  <svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d={ICONS[a]} />
  </svg>
);
const TINTS = ['#ff4fa3', '#7a5cff', '#2fd0ff', '#3dff9e', '#ffd24a', '#ff7a3d', '#c14dff', '#ff5a5a', '#4a8bff', '#ff8fd0'];
const svgp = { viewBox: '0 0 24 24', width: 26, height: 26, fill: 'none', stroke: 'currentColor', strokeWidth: 1.7, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': true } as const;
const PaletteIcon = () => <svg {...svgp}><path d="M12 3a9 9 0 1 0 0 18c1.4 0 2-.9 1.6-2-.4-1.1.2-2 1.4-2H17a4 4 0 0 0 4-4c0-5-4-10-9-10Z" /><circle cx="7.5" cy="11" r="1" /><circle cx="10" cy="7" r="1" /><circle cx="15" cy="7.5" r="1" /></svg>;
const ResetIcon = () => <svg {...svgp}><path d="M4 12a8 8 0 1 0 2.6-5.9 M4 4v4.5h4.5" /></svg>;
const BubbleIcon = () => <svg {...svgp}><circle cx="9" cy="14" r="5" /><circle cx="17" cy="8" r="3" /><circle cx="6" cy="5" r="1.6" /><path d="M7 12.5a3 3 0 0 1 2-1.5" /></svg>;
const BallIcon = () => <svg {...svgp}><circle cx="12" cy="12" r="9" /><path d="M12 3c-3 3-3 15 0 18 M12 3c3 3 3 15 0 18 M3.5 9c5 2 12 2 17 0 M3.5 15c5-2 12-2 17 0" /></svg>;
const RainIcon = () => <svg {...svgp}><path d="M7 15a4 4 0 0 1 .6-7.9A5 5 0 0 1 17 8.5 3.5 3.5 0 0 1 17 15H7Z M8 18l-1 2.5 M12 18l-1 2.5 M16 18l-1 2.5" /></svg>;
const LookIcon = () => <svg {...svgp}><circle cx="12" cy="8" r="4" /><path d="M4 21c0-4.4 3.6-7 8-7s8 2.6 8 7" /></svg>;
const DiscoIcon = () => <svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 2v3 M12 5a7 7 0 1 0 0 14a7 7 0 0 0 0-14Z M5 12h14 M7 7.5c3 1.6 7 1.6 10 0 M7 16.5c3-1.6 7-1.6 10 0 M12 5c-2.2 2.2-2.2 11.8 0 14 M12 5c2.2 2.2 2.2 11.8 0 14" /></svg>;
const RideIcon = () => <svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M3 15.5v-3l2-4.5h14l2 4.5v3z" fill="currentColor" fillOpacity=".18" /><path d="M3 12.5h18M7 15.5v2M17 15.5v2" /><circle cx="7.5" cy="15" r=".6" /><circle cx="16.5" cy="15" r=".6" /></svg>;
const FlowersIcon = () => <svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><circle cx="12" cy="9" r="1.6" /><path d="M12 7.4c-1-2.6 1-3.4 0-5 M12 7.4c1-2.6-1-3.4 0-5 M10.4 9c-2.6-1-3.4 1-5 0 M13.6 9c2.6-1 3.4 1 5 0 M10.9 10.3c-1.5 2.2-3.3 1.2-4.4 2.6 M13.1 10.3c1.5 2.2 3.3 1.2 4.4 2.6 M5 17l.01 0 M19 16l.01 0 M9 20l.01 0 M15 21l.01 0 M12 17l.01 0" /></svg>;
const LampIcon = () => <svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M8.5 3h7l3 8h-13l3-8Z M12 11v7 M8 21h8 M9.5 18h5" /></svg>;

const WORLDS: { id: string; label: string; emoji: string; color: string }[] = [
  { id: 'bedroom', label: 'Bedroom', emoji: '🛏️', color: '#c4a07a' },
  { id: 'kitchen', label: 'Kitchen', emoji: '🍳', color: '#d4a574' },
  { id: 'beach', label: 'Beach', emoji: '🏖️', color: '#6ec4e8' },
  { id: 'pool', label: 'Pool', emoji: '🏊', color: '#5bb8d4' },
  { id: 'shower', label: 'Shower', emoji: '🚿', color: '#8aa0b4' },
  { id: 'garden', label: 'Garden', emoji: '🌸', color: '#7cbc6a' },
];

function useZzz(on: boolean) {
  useEffect(() => { if (!on) return; const t = setInterval(() => {
    const z = document.createElement('span'); z.className = 'heart zzz'; z.textContent = Math.random() < 0.5 ? 'z' : 'Z'; z.style.left = `${anch.him.x - 30 + Math.random() * 90}px`; z.style.top = `${anch.him.y + 70}px`;
    z.style.fontSize = `${16 + Math.random() * 10}px`; z.style.setProperty('--d', '2.6s'); z.style.setProperty('--dx', `${10 + Math.random() * 30}px`); document.body.appendChild(z); z.addEventListener('animationend', () => z.remove()); }, 900); return () => clearInterval(t); }, [on]);
}
/** true while the screen is landscape (the "turn your phone sideways" overlay is hidden) */
function useLandscape() {
  const [land, setLand] = useState(() => matchMedia('(orientation: landscape)').matches);
  useEffect(() => {
    const m = matchMedia('(orientation: landscape)');
    const on = () => setLand(m.matches);
    on();
    m.addEventListener('change', on);
    return () => m.removeEventListener('change', on);
  }, []);
  return land;
}
const isTouch = () => matchMedia('(pointer: coarse)').matches;

/** fullscreen (phone + PC). Must be called from a tap/click. Landscape lock only on phones. */
function enterFullscreen() {
  const el = document.documentElement as any;
  Promise.resolve()
    .then(() => (el.requestFullscreen ?? el.webkitRequestFullscreen)?.call(el))
    .then(() => { if (isTouch()) return (screen.orientation as any)?.lock?.('landscape'); })
    .catch(() => {});
}

/** First screen: palm animation → double tap / double click = fullscreen, then earphone screen.
 *  Skipped automatically if the page is already fullscreen. */
function StartTap() {
  const last = useRef(0);
  const touch = isTouch();
  const next = () => set({ intro: 'earphone' });

  useEffect(() => {
    if (inFullscreen()) { next(); return; }              // already fullscreen → skip
    const onFs = () => { if (document.fullscreenElement) next(); };
    document.addEventListener('fullscreenchange', onFs);
    return () => document.removeEventListener('fullscreenchange', onFs);
  }, []);

  return (
    <div
      className="intro-screen start-screen dt-screen"
      onPointerDown={() => {
        const now = Date.now();
        if (now - last.current < 450) { enterFullscreen(); next(); }   // second tap within 450 ms
        last.current = now;
      }}>
      <div className="dt-stage" aria-hidden>
        <span className="dt-ring r1" />
        <span className="dt-ring r2" />
        <span className="dt-hand">{touch ? '🖐️' : '🖱️'}</span>
      </div>
      <p className="dt-title">{touch ? 'Double tap' : 'Double click'} to enter fullscreen</p>
      {/* {touch && <p className="start-sub">Guest</p>} */}
    </div>
  );
}

/** taps are ignored until `ms` after the screen appeared (and the phone is in landscape) — a quick double tap can't skip a screen */
function useTapDelay(ms: number, active: boolean) {
  const [ready, setReady] = useState(false);
  useEffect(() => {
    setReady(false);
    if (!active) return;
    const t = setTimeout(() => setReady(true), ms);
    return () => clearTimeout(t);
  }, [active, ms]);
  return ready;
}

function EarphoneThenBrightness() {
  const land = useLandscape();
  const ready = useTapDelay(1000, land);
  useEffect(() => {
    if(!land) return;
    const t = setTimeout(() => set({ intro: 'brightness' }), 5000);
    return () => clearTimeout(t);
  }, [land]);
 
return (
    <div
      className="intro-screen pre-screen"
      key="earphone"
      onClick={() => { if (ready) set({ intro: 'brightness' }); }}
      style={{ cursor: ready ? 'pointer' : 'default' }}
    >
      <div className="pre-icon warn-icon" aria-hidden>⚠️</div>
      <p className="pre-title">Please Close all other tab</p>
      <p className="pre-sub">
        Also Headphones are recommended
      </p>
      <p className="intro-hint" style={{ visibility: ready ? 'visible' : 'hidden' }}>Tap anywhere to continue</p>
    </div>
  );

}

function BrightnessAuto() {
  const land = useLandscape();
  const ready = useTapDelay(1000, land);
  useEffect(() => {
    if(!land) return;
    const t = setTimeout(() => set({ intro: 'gate' }), 5000);
    return () => clearTimeout(t);
  }, [land]);
  
return (
  <div
    className="intro-screen pre-screen"
    key="brightness"
    onClick={() => { if (ready) set({ intro: 'gate' }); }}
    style={{ cursor: ready ? 'pointer' : 'default' }}
  >
    <div className="pre-icon" aria-hidden>🔆</div>
    <p className="pre-title">Increase brightness &amp; volume</p>
    <p className="pre-sub">
      Turn up screen brightness and headphone volume
      <br />
      for the best experience.
    </p>
    <p className="intro-hint" style={{ visibility: ready ? 'visible' : 'hidden' }}>Tap anywhere to continue</p>
  </div>
);

}
/** Opening: welcome → story typing → enter world */
function Intro() {
  const intro = useGame(g => g.intro);
  const [storyN, setStoryN] = useState(0);
  const STORY = "The day of 14 Feb 2023, a lady came in my life. She is the angel — can't describe much, but she is a goddess, the princess of this world — my Ishu.";
  const done = storyN >= STORY.length;

  const storySkip = useRef(false);
  const storyTimer = useRef<ReturnType<typeof setInterval> | null>(null);
  useEffect(() => {
    if (intro !== 'story') return;
    storySkip.current = false;
    setStoryN(0);
    let i = 0;
    storyTimer.current = setInterval(() => {
      if (storySkip.current) return;
      i++;
      setStoryN(i);
      if (STORY[i - 1] !== ' ' && i % 2 === 0) blip(200 + (i % 6) * 22, 0.025, 0.10);
      if (i >= STORY.length && storyTimer.current) clearInterval(storyTimer.current);
    }, 28);
    return () => { if (storyTimer.current) clearInterval(storyTimer.current); };
  }, [intro]);
  const finishStory = () => {
    storySkip.current = true;
    if (storyTimer.current) clearInterval(storyTimer.current);
    storyTimer.current = null;
    setStoryN(STORY.length);
  };

  
  if (intro === 'start') return <StartTap />;
  // 2) Earphones warning (phone + PC)
  if (intro === 'earphone') {
    return <EarphoneThenBrightness />;
  }

  if (intro === 'brightness') {
    return <BrightnessAuto />;
  }

  
  if (intro === 'gate') {
    return (
      <div className="gate intro-gate">
        <p className="eyebrow">A little New world to Explore</p>
        <button onClick={() => {
          unlockAudio();
          document.documentElement.requestFullscreen?.().then(() => (screen.orientation as any).lock?.('landscape')).catch(() => {});
          set({ soundOn: true, intro: 'security' });
          blip(440);
          setAmbientWorld('bedroom'); startAmbientIfNeeded();   // inside the tap: starts at once
          startBedroomTheme(true);   // the bedroom theme (bedroom.mp3) from the very first tap
          warmBirthdayStart();       // …and the next themes are fetched into memory while the intro screens show
        }}>Tap to begin</button>
        <button className="ghost" onClick={() => {
          set({ soundOn: false, intro: 'security' });
        }}>Without sound</button>
      </div>
    );
  }

  if (intro === 'security') return <SecurityGate />;

  if (intro === 'loading') return <LoadingGate />;

  if (intro === 'welcome') return <WelcomeScreen />;

  if (intro === 'story') {
    return (
      <div className="intro-screen story-screen" onClick={() => {
        if (!done) { finishStory(); return; }
        blip(480);
        const tod = syncRealTime();
        const titleMap = { morning: 'Bedroom · Morning', afternoon: 'Bedroom · Afternoon', evening: 'Bedroom · Evening', night: 'Bedroom · Night' } as const;
        set({ intro: 'done', started: true, title: titleMap[tod] });
        setAmbientWorld('bedroom');
        startAmbientIfNeeded();
        setTimeout(() => set({ title: '' }), 2200);
        setTimeout(() => play('start'), 2400);
      }}>
        <div className="story-block">
          <p className="story-text">
            <span className="ghost">{STORY}</span>
            <span className="live">{STORY.slice(0, storyN)}</span>
          </p>
          <p className="story-quote">— Raj</p>
        </div>
        {done && <p className="intro-hint">tap to enter our world</p>}
      </div>
    );
  }

  return null;
}

/** the secret questions: asked and CHECKED by the server (api/secret.js, answers kept in Vercel environment variables) — the answers are never inside the website's code */
const digitsOf = (t: string) => t.replace(/\D+/g, '');
async function lockQuestions(): Promise<string[]> {
  const r = await fetch('/api/secret', { cache: 'no-store' }); if (!r.ok) throw new Error('lock');
  const j = await r.json() as { qs?: unknown }; if (!Array.isArray(j.qs)) throw new Error('lock');
  return j.qs.filter((x): x is string => typeof x === 'string');
}
async function lockCheck(answers: string[]): Promise<{ ok: boolean; locked: boolean }> {   // all answers together → one yes/no (never which one was wrong)
  const r = await fetch('/api/secret', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ a: answers }) }); if (!r.ok) throw new Error('lock');
  const j = await r.json() as { ok?: boolean; locked?: boolean }; return { ok: !!j.ok, locked: !!j.locked };
}
/** 3 wrong tries → locked on this phone for LOCK_HOURS (kept in the browser; the server also brakes guessing per IP) */
const MAX_TRIES = 3, LOCK_HOURS = 6, LOCK_KEY = 'ow-lock';
const lockRead = (): { n: number; until: number } => { try { const j = JSON.parse(localStorage.getItem(LOCK_KEY) || '{}'); const o = { n: Number(j.n) || 0, until: Number(j.until) || 0 }; if (o.until && o.until < Date.now()) return { n: 0, until: 0 }; return o; } catch { return { n: 0, until: 0 }; } };
const lockWrite = (o: { n: number; until: number }) => { try { localStorage.setItem(LOCK_KEY, JSON.stringify(o)); } catch { /* private mode: the server brake still works */ } };
/** after the secret questions: with sound → the loading screen (all birthday music is downloaded first); without sound nothing is needed */
const nextAfterLock = () => (get().soundOn ? 'loading' as const : 'welcome' as const);
const LOAD_LINES = ['Packing our songs for the road…', 'Tuning the car radio…', 'Wrapping the birthday music…', 'Hanging the fairy lights…', 'Saving a seat for you…', 'Almost ready, my love…'];
function LoadingGate() {
  const [p, setP] = useState({ done: 0, total: 0, frac: 0 }), [failed, setFailed] = useState<string[] | null>(null), [run, setRun] = useState(0), [line, setLine] = useState(0);
  useEffect(() => {
    let alive = true; const t0 = Date.now(); setFailed(null);
    void downloadAll(bdayAssetList(), q => { if (alive) setP({ done: q.done, total: q.total, frac: q.frac }); }).then(bad => {
      if (!alive) return;
      if (bad.length) { setFailed(bad); return; }
      setP(q => ({ ...q, frac: 1 })); window.setTimeout(() => { if (alive) set({ intro: 'welcome' }); }, Math.max(700, 1400 - (Date.now() - t0)));   // (never a flash: at least ~1.4 s on screen)
    });
    return () => { alive = false; };
  }, [run]);
  useEffect(() => { const i = window.setInterval(() => setLine(l => (l + 1) % LOAD_LINES.length), 2600); return () => window.clearInterval(i); }, []);
  const pct = Math.round(p.frac * 100);
  return (
    <div className="gate intro-gate loadgate">
      <div className="ld-heart" style={{ ['--p' as string]: `${pct}%` }} aria-hidden><svg viewBox="0 0 100 90"><defs><clipPath id="ldc"><rect x="0" y={90 - 90 * p.frac} width="100" height="90" /></clipPath><linearGradient id="ldg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#ffd1e3" /><stop offset="1" stopColor="#ff6f9f" /></linearGradient></defs><path className="ld-back" d="M50 82 C12 52 6 28 22 14 C34 4 46 10 50 22 C54 10 66 4 78 14 C94 28 88 52 50 82Z" /><path className="ld-fill" clipPath="url(#ldc)" d="M50 82 C12 52 6 28 22 14 C34 4 46 10 50 22 C54 10 66 4 78 14 C94 28 88 52 50 82Z" /></svg></div>
      <p className="eyebrow ld-eyebrow">{failed ? 'A few songs did not arrive' : 'Getting everything ready'}</p>
      {failed ? <>
        <p className="ld-line">Check your internet, then try again. You can also continue — those songs may start a little late.</p>
        <div className="ld-btns"><button className="sec-key go ld-btn" onClick={() => { blip(480); setRun(r => r + 1); }}>Try again</button><button className="ghost ld-btn" onClick={() => { blip(400); set({ intro: 'welcome' }); }}>Continue anyway</button></div>
      </> : <>
        <p className="ld-line" key={line}>{LOAD_LINES[line]}</p>
        <div className="ld-bar" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct}><i style={{ width: `${pct}%` }} /></div>
        <p className="ld-pct">{pct}%{p.total ? <span> · {p.done} of {p.total} ready</span> : null}</p>
        <p className="ld-note">Please keep this screen open</p>
      </>}
    </div>
  );
}
function SecurityGate() {
  const [qs, setQs] = useState<string[] | null>(null), [err, setErr] = useState(false), [i, setI] = useState(0), [val, setVal] = useState(''), [bad, setBad] = useState(false), [ok, setOk] = useState(false), [busy, setBusy] = useState(false);
  const [lock, setLock] = useState(lockRead()), answers = useRef<string[]>([]);
  const isLocked = lock.until > Date.now(), left = Math.max(0, MAX_TRIES - lock.n);
  const load = () => { setErr(false); lockQuestions().then(q => { if (!q.length) set({ intro: nextAfterLock() }); else setQs(q); }).catch(() => setErr(true)); };   // (no question set on the server → no lock)
  useEffect(load, []);
  const submit = async () => {
    if (!val || ok || busy || !qs || isLocked) return;
    answers.current[i] = val; setVal('');
    if (i + 1 < qs.length) { blip(560); setI(i + 1); return; }   // (no answer is checked until ALL are filled: nothing tells her which one is wrong)
    setBusy(true);
    try {
      const r = await lockCheck(answers.current.slice(0, qs.length));
      if (r.ok) { lockWrite({ n: 0, until: 0 }); setOk(true); blip(560); blip(700); setTimeout(() => blip(880), 160); setTimeout(() => set({ intro: nextAfterLock() }), 2300); }
      else {
        blip(200); const n = (r.locked ? MAX_TRIES : lockRead().n + 1), next = { n, until: n >= MAX_TRIES ? Date.now() + LOCK_HOURS * 3600e3 : 0 };
        lockWrite(next); setLock(next); setBad(true); setI(0); answers.current = [];
      }
    } catch { setErr(true); }
    setBusy(false);
  };
  const press = (k: string) => { if (ok || isLocked) return; blip(480); setBad(false); setVal(v => k === 'del' ? v.slice(0, -1) : k === 'clr' ? '' : v.length < 24 ? v + digitsOf(k) : v); };
  const subRef = useRef(submit); subRef.current = submit;
  useEffect(() => {   // a real keyboard works too (PC)
    const h = (e: KeyboardEvent) => { if (/^\d$/.test(e.key)) press(e.key); else if (e.key === 'Backspace') press('del'); else if (e.key === 'Enter') void subRef.current(); };
    window.addEventListener('keydown', h); return () => window.removeEventListener('keydown', h);
  });
  if (err) return <div className="gate intro-gate security"><div className="sec-unlocked"><p className="eyebrow">The lock can't be reached right now…</p><button className="sec-key go" onClick={() => { setErr(false); if (qs) { setBusy(false); setI(0); answers.current = []; } else load(); }}>Try again</button></div></div>;
  if (isLocked) return <div className="gate intro-gate security"><div className="sec-unlocked"><div className="sec-heart">♥</div><p className="eyebrow">Locked… this world is only for one person.</p><p className="ld-line">Too many tries. Please come back a little later.</p></div></div>;
  if (!qs) return <div className="gate intro-gate security"><div className="sec-unlocked"><div className="sec-heart">♥</div></div></div>;
  return (
    <div className="gate intro-gate security">
      {ok ? <div className="sec-unlocked"><div className="sec-heart">♥</div><p className="eyebrow">Unlocked… ♥</p></div> : <div className="sec-grid">
        <div className="sec-left">
          <p className="eyebrow">{bad ? `Not allowed… this world is only for one person. ${left} ${left === 1 ? 'try' : 'tries'} left.` : `A little secret · ${i + 1} of ${qs.length}`}</p>
          <p className="sec-q">{qs[i]}</p>
          <div className={`sec-read${bad ? ' shake' : ''}`}>{val || <i>your answer (numbers)</i>}</div>
        </div>
        <div className="sec-pad">
          {['1', '2', '3', '4', '5', '6', '7', '8', '9', 'clr', '0', 'del'].map(k => <button key={k} className={`sec-key${k.length > 1 ? ' fn' : ''}`} onClick={() => press(k)} aria-label={k}>{k === 'del' ? '⌫' : k === 'clr' ? 'C' : k}</button>)}
          <button className="sec-key go" disabled={busy} onClick={() => void submit()}>{busy ? '…' : i + 1 >= qs.length ? 'Unlock ♥' : 'Next ♥'}</button>
        </div>
      </div>}
    </div>
  );
}

function useOpenSongPanel(setOpen: (v: boolean) => void) {
  const want = useGame(g => g.openSongPanel);
  useEffect(() => {
    if (want) {
      setOpen(true);
      set({ openSongPanel: false });
    }
  }, [want, setOpen]);
}

function WorldBar() {
  const world = useGame(g => g.world);
  const busy = useGame(g => g.busy);
  const [open, setOpen] = useState(false);
  return (
    <div className={`worldbar${open ? ' open' : ''}`}>
      <button className="world-toggle" aria-label="Change world" title="Change world"
        onClick={() => { blip(400); setOpen(o => !o); }}>
        <span className="world-dot" style={{ background: WORLDS.find(w => w.id === world)?.color ?? '#c4a07a' }} />
        <span className="world-name">{WORLDS.find(w => w.id === world)?.label ?? (world === 'hogwarts' ? 'Hogwarts' : world)}</span>
        <span className="world-chev">{open ? '▴' : '▾'}</span>
      </button>
      {open && (
        <div className="world-panel" role="listbox">
          {WORLDS.map(w => (
            <button key={w.id} className={`world-chip${w.id === world ? ' active' : ''}`}
              disabled={busy || w.id === world}
              onClick={() => {
                blip(500);
                setOpen(false);
                if (w.id === world) return;
                // switch world + start that world's conversation (arrive_*)
                goWorld(w.id);
              }}>
              <span className="chip-emoji">{w.emoji}</span>
              <span>{w.label}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

function ShowerToggle() {
  const world = useGame(g => g.world);
  const on = useGame(g => g.showerOn);
  const [hint, setHint] = useState(false);
  // show arrow hint longer so the player notices the shower button
  useEffect(() => {
    if (world !== 'shower') { setHint(false); return; }
    setHint(true);
    const t = setTimeout(() => setHint(false), 8000);
    return () => clearTimeout(t);
  }, [world]);
  if (world !== 'shower') return null;
  return (
    <div className="shower-wrap">
      {hint && (
        <div className="shower-hint" aria-hidden>
          <span className="shower-hint-arrow">→</span>
          <span className="shower-hint-text">Shower on / off</span>
        </div>
      )}
      <button className={`music-btn shower-btn${on ? ' active' : ''}${hint ? ' pulse-hint' : ''}`}
        aria-label={on ? 'Turn shower off' : 'Turn shower on'}
        title={on ? 'Shower off' : 'Shower on'}
        onClick={() => {
          blip(on ? 320 : 480);
          const next = !on;
          set({ showerOn: next, steam: next });
          setShowerWater(next);
          setHint(false);
        }}>
        <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.8">
          <path d="M12 4v2M8 6c0 4 4 4 4 8v4M16 6c0 4-4 4-4 8" />
          <path d="M9 20h6M10 16h4" />
        </svg>
      </button>
    </div>
  );
}

/** "Welcome to our world": its own full-screen page (solid night-sky background, not the bedroom), fades away by itself after ~3 s and steps into the bedroom */
function WelcomeScreen() {
  const [out, setOut] = useState(false), go = useRef(false);
  const enter = () => {
    if (go.current) return; go.current = true; blip(520);
    const tod = syncRealTime(), titleMap = { morning: 'Bedroom · Morning', afternoon: 'Bedroom · Afternoon', evening: 'Bedroom · Evening', night: 'Bedroom · Night' } as const;
    set({ intro: 'done', started: true, title: titleMap[tod] });
    setAmbientWorld('bedroom'); startAmbientIfNeeded();
    setTimeout(() => set({ title: '' }), 2200); setTimeout(() => play('start'), 2400);
  };
  useEffect(() => { const a = setTimeout(() => setOut(true), 2500), b = setTimeout(enter, 3200); return () => { clearTimeout(a); clearTimeout(b); }; }, []);
  return (
    <div className={`wlc${out ? ' out' : ''}`} onClick={enter}>
      <div className="wlc-stars" aria-hidden>{Array.from({ length: 46 }, (_, i) => <i key={i} style={{ left: `${(i * 37) % 100}%`, top: `${(i * 53) % 100}%`, animationDelay: `${(i % 7) * 0.4}s`, width: `${1 + (i % 3)}px`, height: `${1 + (i % 3)}px` }} />)}</div>
      <div className="wlc-rise" aria-hidden>{Array.from({ length: 22 }, (_, i) => <i key={i} style={{ left: `${(i * 4.7 + 3) % 100}%`, animationDelay: `${(i % 8) * 0.25}s`, animationDuration: `${2.6 + (i % 4) * 0.5}s`, fontSize: `${12 + (i % 4) * 6}px`, color: ['#ff7fa8', '#ffb3cf', '#ffd27f', '#ff9ec4'][i % 4] }}>♥</i>)}</div>
      <div className="wlc-orb" aria-hidden />
      <div className="wlc-ring" aria-hidden />
      <svg className="wlc-heart" viewBox="0 0 100 90" aria-hidden><defs><linearGradient id="wlg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#ffd1e3" /><stop offset="1" stopColor="#ff6f9f" /></linearGradient></defs><path d="M50 82 C12 52 6 28 22 14 C34 4 46 10 50 22 C54 10 66 4 78 14 C94 28 88 52 50 82Z" /></svg>
      <div className="wlc-text">
        <p className="wlc-1">Welcome to our world,</p>
        <p className="wlc-2">Ishu</p>
        <p className="wlc-3">made only for you</p>
      </div>
    </div>
  );
}

/** top right, beside the mute button, only inside the reason worlds: skip every remaining reason and watch the finale (asks twice so it is never pressed by accident) */
function BdSkipAll() {
  const world = useGame(g => g.world), bd = useGame(g => g.bd), [sure, setSure] = useState(false);
  useEffect(() => { if (!sure) return; const t = setTimeout(() => setSure(false), 3200); return () => clearTimeout(t); }, [sure]);
  if (world !== 'bday' || !/^r\d+$/.test(bd)) return null;
  return <button type="button" className={`music-btn bd-skipall${sure ? ' sure' : ''}`} aria-label="Skip all reasons and go to the finale" title="Skip all the reasons → the finale" onClick={() => { blip(360); if (!sure) { setSure(true); return; } setSure(false); bdaySkipAll(); }}>{sure ? 'Tap again to skip ⏭' : 'Skip all ⏭'}</button>;
}

function MusicBar() {
  const muted = useGame(g => g.musicMuted);
  const slot = useGame(g => g.musicSlot);
  const world = useGame(g => g.world);
  const playing = useGame(g => g.musicPlaying);
  const [open, setOpen] = useState(false);
  useOpenSongPanel(setOpen);
  return (
    <div className={`musicbar${open ? ' open' : ''}`}>
      <button className="music-btn" aria-label={muted ? 'Unmute music' : 'Mute music'} title={muted ? 'Unmute' : 'Mute'}
        onClick={() => { blip(360); setMusicMuted(!isMusicMuted()); }}>
        {muted ? (
          <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.8"><path d="M11 5 6 9H2v6h4l5 4V5zM23 9l-6 6M17 9l6 6" /></svg>
        ) : (
          <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.8"><path d="M11 5 6 9H2v6h4l5 4V5zM15.5 8.5a5 5 0 0 1 0 7M19 5a9 9 0 0 1 0 14" /></svg>
        )}
      </button>
      {getSongsFor(world || 'bedroom').some(x => x.file) && <div className="radial-wrap">
      <button
        className={`music-btn song-pick-btn${playing && !muted ? ' playing' : ''}`}
        aria-label="Choose song"
        title="Songs"
        onClick={() => { blip(400); setOpen(o => !o); }}>
        <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.8"><path d="M9 18V5l12-2v13M9 18a3 3 0 1 1-6 0 3 3 0 0 1 6 0ZM21 16a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z" /></svg>
      </button>

      {open && (() => {
        const songs = getSongsFor(world || 'bedroom').filter(s => s.file);
        const items = [
          { key: 'stop', label: '■', title: 'Stop music', cls: 'stop-chip', run: () => { blip(320); stopMusic(); } },
          ...songs.map((s, i) => ({
            key: 's' + i, label: String(i + 1), title: s.name,
            cls: slot === i && playing ? 'active' : '',
            run: () => { blip(480); chooseSong(i); },
          })),
          { key: 'soft', label: '♪', title: 'Play soft music', cls: 'soft', run: () => { blip(440); playSoftMusic(); } },
        ];
        const n = items.length, R = 112, start = 90, end = 180; // degrees: 90 = straight down, 180 = straight left
        return (
          <div className="radial">
            {items.map((it, i) => {
              const a = (n === 1 ? start : start + (i * (end - start)) / (n - 1)) * Math.PI / 180;
              return (
                <button key={it.key} className={`radial-item ${it.cls}`} title={it.title} aria-label={it.title}
                  style={{ '--x': `${Math.cos(a) * R}px`, '--y': `${Math.sin(a) * R}px`, '--i': i } as any}
                  onClick={() => { it.run(); setOpen(false); }}>
                  {it.label}
                </button>
              );
            })}
          </div>
        );
      })()}
    </div>}
        
    </div>
  );
}

/** Keeps every caption (.bd-sub / .cinesub) clear of the buttons: a few times a second it looks at the icons along the bottom edge and tells the captions how far to stay in from the left and right (--cap-l / --cap-r), or how far to lift (--cap-b) when an icon sits in the middle (the voice-note player). */
function CaptionGuard() {
  useEffect(() => {
    const SEL = '.bd-magic, .car-radio, .vplayer, .rail, .bd-worlds, .wishov, .lampbtn', root = document.documentElement.style;
    const tick = () => {
      if (!document.querySelector('.bd-sub, .cinesub')) return;
      const W = innerWidth, H = innerHeight, band = 78; let l = 0, r = 0, b = 0, top = H;
      document.querySelectorAll(SEL).forEach(el => {
        const R = (el as HTMLElement).getBoundingClientRect();
        if (R.width < 2 || R.height < 2 || R.bottom < H - band || R.top > H) return;   // not in the bottom strip where captions live
        top = Math.min(top, R.top);
        if (R.left < W * 0.5 && R.right > W * 0.5) b = Math.max(b, H - R.top + 6);    // in the middle: the caption goes above it
        else if (R.right <= W * 0.5) l = Math.max(l, R.right + 8); else r = Math.max(r, W - R.left + 8);
      });
      if (W - l - r < 240) { b = Math.max(b, top < H ? H - top + 6 : 0); l = r = 0; }   // no room between the icons (small screen): lift above them instead
      root.setProperty('--cap-l', `${Math.round(l)}px`); root.setProperty('--cap-r', `${Math.round(r)}px`);
      if (b > 0) root.setProperty('--cap-b', `${Math.round(b)}px`); else root.removeProperty('--cap-b');
    };
    tick(); const iv = window.setInterval(tick, 250); return () => window.clearInterval(iv);
  }, []);
  return null;
}
export function Hud() {
  const { started, title, busy, gfSeated, fade, world, lamp, pose, scene, caption, sleepy, intro, disco, tint, rain, look, cine, hpArea } = useGame(g => g);
  useZzz(sleepy >= 1);
  // acts need them seated & free; lamp stays available anytime in bedroom
  const actsLocked = busy || !gfSeated || (pose !== 'sit' && pose !== 'bed' && !((world === 'hogwarts' || world === 'bday') && pose === 'stand')) || scene;
  const lampLocked = scene; // only during blackout / transition
  const showUi = started && intro === 'done' && !title;
  const secret = world === 'proposal' || world === 'fountain';
  useEffect(() => { document.body.classList.toggle('secret', secret); return () => document.body.classList.remove('secret'); }, [secret]);
  // preview link for testing only (not shown anywhere): open the game with ?proposal added to the address
  useEffect(() => { if (showUi && /[?&]proposal\b/.test(window.location.search)) startProposal(); }, [showUi]);
  useEffect(() => { if (showUi && /[?&]fountain\b/.test(window.location.search)) startFountain(); }, [showUi]);
  useEffect(() => { if (showUi && /[?&]hogwarts\b/.test(window.location.search)) startHogwarts(); }, [showUi]);
  // testing links (not shown anywhere): ?bday=reset clears her saved progress · ?bday=go starts the birthday journey · ?bday=reasons opens the reasons directly · ?bday=100 jumps to the finale
  useEffect(() => { if (!showUi) return; const m = /[?&]bday(?:=(\w+))?/.exec(window.location.search); if (!m) return; const v = m[1] || 'go'; if (v === 'reset') { resetProg(); return; } if (v === 'go') { resetProg(); void bdayStep('journey'); } if (v === 'bike') { resetProg(); void bdayStep('journey_bike'); } else if (v === 'reasons') { saveProg({ stage: 'reasons', opened: 0 }); void bdayStep('resume'); } else if (v === '100') { saveProg({ stage: 'reasons', opened: 100 }); void bdayStep('resume'); } }, [showUi]);

  return (<>
    <ExitGuard />
    <RingBox /><FlowerConfetti /><WishPicker /><CoinPrompt /><WishFlash />
    {showUi && !cine && <HogBar />}
    <CineOverlay />
    <CaptionGuard />
    {showUi && world === 'bday' && <BdayUi />}
    {showUi && <LetterUi />}
    {world === 'hogwarts' && !cine && <LetterCard />}
    {intro !== 'done' && <Intro />}
    <div className="fade" style={{ opacity: fade }} onClick={() => { if (fade > 0.5) set({ fade: 0 }); }} />
    {caption && <div className="caption" key={caption}><p>{caption}</p></div>}
    {title && <div className="title"><h1>{title}</h1></div>}
    {showUi && !cine && <>
      <His /><Her />
      <div className="topbar">
        <ShowerToggle /><BdSkipAll /><MusicBar />
        {world !== 'bday' && <WorldBar />}
      </div>
      {!(world === 'hogwarts' && hpArea === 'sky') && <div className="rail" role="group" aria-label="Actions">
        {ACTS.filter(([a]) => a !== 'feed' || FEED_WORLDS.includes(world)).map(([a, l]) => <button key={a} aria-label={l} title={l} disabled={actsLocked} onClick={() => { blip(560); rail(a); }}><Icon a={a} /></button>)}
        {world === 'bedroom' && <button className={`lampbtn${lamp ? ' on' : ''}`} aria-label={lamp ? 'Turn the lamp off' : 'Turn the lamp on'} title={lamp ? 'Lamp off' : 'Lamp on'} disabled={lampLocked} onClick={() => { blip(lamp ? 380 : 620); toggleLamp(); }}><LampIcon /></button>}
        {world === 'bedroom' && <>
          <button className="funbtn" aria-label="Random light colour" title="Random light colour" disabled={lampLocked} style={tint ? { boxShadow: `0 0 18px ${tint}`, color: tint } : undefined}
            onClick={() => { blip(660); const o = TINTS.filter(c => c !== tint); set({ tint: o[Math.floor(Math.random() * o.length)] }); }}><PaletteIcon /></button>
          <button className="funbtn" aria-label="Reset light colour" title="Reset light" disabled={lampLocked || !tint} onClick={() => { blip(420); set({ tint: '' }); }}><ResetIcon /></button>
        </>}
        {world === 'kitchen' && <button className="funbtn" aria-label="Blow bubbles" title="Bubbles" disabled={scene} onClick={() => { blip(700); try { sfx('chime'); } catch { /* */ } set({ bubbles: Date.now() }); }}><BubbleIcon /></button>}
        {world === 'beach' && <button className="funbtn" aria-label="Throw a beach ball" title="Beach ball" disabled={scene} onClick={() => { blip(560); try { sfx('giggle'); } catch { /* */ } set({ ball: Date.now() }); }}><BallIcon /></button>}
        {(world === 'garden' || world === 'beach') && <button className={`funbtn${rain ? ' on' : ''}`} aria-label={rain ? 'Stop the rain' : 'Make it rain'} title={rain ? 'Stop rain' : 'Rain'} onClick={() => { blip(rain ? 400 : 500); set({ rain: !rain }); }} style={rain ? { color: '#9fd0ff', boxShadow: '0 0 16px rgba(120,180,255,.6)' } : undefined}><RainIcon /></button>}
        <button className="funbtn" aria-label="Switch character look" title={look === 'real' ? 'Look: realistic (tap for anime)' : 'Look: anime (tap for realistic)'} onClick={() => { blip(480); set({ look: look === 'real' ? 'anime' : 'real' }); }}><LookIcon /></button>
        {world !== 'bday' && world !== 'hogwarts' && <button className="funbtn" aria-label="Go for a ride" title="Go for a ride" disabled={actsLocked} onClick={() => { blip(620); void play('bday_go'); }}><RideIcon /></button>}
        {world === 'pool' && <button className={`discobtn${disco ? ' on' : ''}`} aria-label={disco ? 'Turn the disco lights off' : 'Turn on disco lights'} title={disco ? 'Disco off' : 'Disco lights'} disabled={scene} onClick={() => { blip(disco ? 380 : 700); set({ disco: !disco }); }}><DiscoIcon /></button>}
        {world === 'garden' && <button className="flowerbtn" aria-label="Sprinkle flowers" title="Sprinkle flowers" disabled={scene} onClick={() => { blip(640); try { sfx('chime'); } catch { /* */ } set({ petals: Date.now() }); }}><FlowersIcon /></button>}
      </div>}
    </>}
  </>);
}
