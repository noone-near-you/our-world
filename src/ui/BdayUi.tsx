import { useEffect, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore, type CSSProperties } from 'react';
import { useGame, get } from '../state/store';
import { BD } from '../worlds/anchors';
import { HEADING, LETTER, LETTER_PDF, LETTER_VOICE } from '../story/letter';
import { vaultLetter, vaultFile, type VaultFile } from '../vault';
import { letterUrl, closeLetter, letterNext, letterDownloaded, toggleLetterVoice, openReason, closeChit, getVoice, toggleVoice, seekVoice, stopVoice, playMagic, bdayJump, bdaySkip } from '../story/bday';
import { useRadio, radioTrack, radioNext, radioToggle, radioAvailable, TRAVEL_SCENES } from '../audio/carRadio';
import { radioOff, swapVehicle, SWAP_SCENES, honk } from '../story/bday';
import { subscribeVctl, getHeadOn, toggleHead } from '../worlds/bdayJourney';
import { MAGIC, SKY_PRESETS, KS_PRESETS, subscribeSky, getSkyMode, subscribeKSky, getKSkyMode } from '../worlds/bdayFx';

/* ================= birthday journey: counter, tappable reason items, the reason chit, the voice-note player ================= */
const Butterfly = ({ hue }: { hue: number }) => {
  const wing = (
    <g>
      <path d="M50 39 C56 14 78 1 97 6 C101 24 88 40 66 45 C60 45 54 43 50 41Z" fill={`url(#bw${hue})`} stroke="#2a1812" strokeWidth="1.8" strokeLinejoin="round" />
      <path d="M50 43 C64 44 83 50 83 62 C83 75 65 79 57 66 C52 58 50 50 50 45Z" fill={`url(#bh${hue})`} stroke="#2a1812" strokeWidth="1.8" strokeLinejoin="round" />
      <path d="M52 40 C62 30 76 18 92 10M52 42 C66 38 82 30 96 22M52 44 C66 46 78 50 80 58M52 45 C58 54 60 62 59 70" stroke="#2a1812" strokeOpacity=".55" strokeWidth="1" fill="none" />
      {[[90, 9], [94, 14], [92, 20], [86, 25], [78, 28], [72, 70], [77, 66], [80, 60]].map(([x, y], k) => <circle key={k} cx={x} cy={y} r="1.9" fill="#fff" opacity=".95" />)}
      <ellipse cx="74" cy="30" rx="6" ry="4" fill={`hsl(${(hue + 40) % 360} 90% 90%)`} opacity=".55" />
    </g>
  );
  return (
    <svg viewBox="0 0 100 80" className="bf-svg">
      <defs>
        <radialGradient id={`bw${hue}`} cx="30%" cy="60%" r="85%"><stop offset="0%" stopColor={`hsl(${hue} 95% 82%)`} /><stop offset="55%" stopColor={`hsl(${hue} 90% 58%)`} /><stop offset="100%" stopColor={`hsl(${hue} 80% 36%)`} /></radialGradient>
        <radialGradient id={`bh${hue}`} cx="30%" cy="30%" r="90%"><stop offset="0%" stopColor={`hsl(${(hue + 25) % 360} 95% 78%)`} /><stop offset="100%" stopColor={`hsl(${(hue + 10) % 360} 85% 42%)`} /></radialGradient>
      </defs>
      <g className="wing wr">{wing}</g>
      <g className="wing wl"><g transform="translate(100,0) scale(-1,1)">{wing}</g></g>
      <ellipse cx="50" cy="44" rx="2.8" ry="15" fill="#2a1812" /><circle cx="50" cy="28" r="3.2" fill="#2a1812" />
      {[0, 1, 2, 3, 4].map(k => <path key={k} d={`M47.5 ${37 + k * 3}h5`} stroke="#6a4a3a" strokeWidth=".7" />)}
      <path d="M49 26 Q42 12 33 9 M51 26 Q58 12 67 9" stroke="#2a1812" strokeWidth="1.4" fill="none" strokeLinecap="round" /><circle cx="33" cy="9" r="1.6" fill="#2a1812" /><circle cx="67" cy="9" r="1.6" fill="#2a1812" />
    </svg>
  );
};
const Scroll = ({ hue }: { hue: number }) => (
  <svg viewBox="0 0 100 70" className="sc-svg"><rect x="10" y="14" width="80" height="42" rx="7" fill="#f6e7c4" stroke="#c9a368" strokeWidth="2" /><rect x="6" y="10" width="14" height="50" rx="7" fill="#e8cf98" stroke="#c9a368" strokeWidth="2" /><rect x="80" y="10" width="14" height="50" rx="7" fill="#e8cf98" stroke="#c9a368" strokeWidth="2" /><path d="M30 30h40M30 40h30" stroke="#b08a50" strokeWidth="2" strokeLinecap="round" /><rect x="44" y="24" width="12" height="22" rx="3" fill={`hsl(${hue} 70% 45%)`} opacity=".9" /><circle cx="50" cy="35" r="4" fill="#ffe9a8" /></svg>
);
/** a little rectangular LETTER (envelope with a heart seal) — what appears when a reason comes as a note */
const Note = () => (
  <svg viewBox="0 0 100 68" className="nt-svg">
    <rect x="3" y="4" width="94" height="60" rx="6" fill="#fffaf0" stroke="#d8c4a0" strokeWidth="2" />
    <path d="M5 8 L50 40 L95 8" fill="#f3e3c2" stroke="#d8c4a0" strokeWidth="2" strokeLinejoin="round" />
    <path d="M5 62 L38 34 M95 62 L62 34" stroke="#e3d2ae" strokeWidth="1.6" fill="none" />
    <path d="M50 52c-9-6-13-11-10-15 2-3 8-3 10 2 2-5 8-5 10-2 3 4-1 9-10 15z" fill="#ff5f8f" stroke="#c93a68" strokeWidth="1.2" />
  </svg>
);
const Star = () => (<svg viewBox="0 0 80 80" className="st-svg"><path d="M40 4l9.5 24.5L76 30 55 46l7 26-22-15-22 15 7-26L4 30l26.5-1.5z" fill="#fff3a0" stroke="#ffd45a" strokeWidth="3" strokeLinejoin="round" /></svg>);
const Orb = ({ kind }: { kind: string }) => (<div className={`orb ${kind}`}><span>{kind === 'bottle' ? '✉️' : '✨'}</span></div>);

function Items() {
  const items = useGame(g => g.bdItems), chit = useGame(g => g.bdChit);
  const refs = useRef<Record<number, HTMLDivElement | null>>({});
  useEffect(() => {
    let raf = 0;
    const tick = () => {
      for (const it of get().bdItems) {
        const el = refs.current[it.slot], s = BD.s[it.slot]; if (!el) continue;
        el.style.opacity = s.on && BD.v[it.slot] ? '1' : '0'; el.style.transform = `translate(${s.x}px, ${s.y}px) translate(-50%, -50%) scale(${(0.8 + 0.4 * s.k).toFixed(2)})`;
        el.classList.toggle('ready', !!BD.r[it.slot]);
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick); return () => cancelAnimationFrame(raf);
  }, []);
  return (<div className="bd-items" >
    {items.map(it => <div key={`${it.slot}-${it.born}`} ref={el => { refs.current[it.slot] = el; }} className={`bd-item k-${it.kind}`} style={{ opacity: 0 }}
      onClick={() => openReason(it.slot)} onTouchStart={e => { e.stopPropagation(); }} role="button" aria-label="Tap to open">
      <div className="bd-pulse" />
      {it.total ? <div className="bd-pips" aria-hidden="true">{Array.from({ length: it.total }, (_, k) => <i key={k} className={k < it.total! - Math.max(0, it.left ?? it.total!) ? 'on' : ''} />)}</div> : null}
      {it.kind === 'butterfly' ? <Butterfly hue={it.hue} /> : it.kind === 'scroll' ? <Scroll hue={it.hue} /> : it.kind === 'star' ? <Star /> : it.kind === 'note' ? <Note /> : <Orb kind={it.kind} />}
    </div>)}
  </div>);
}

/** a few tiny hearts float out of the chit as it opens */
function Hearts() {
  const hs = useMemo(() => Array.from({ length: 14 }, (_, k) => ({ dx: Math.round((Math.random() - 0.5) * 300), dy: -Math.round(70 + Math.random() * 190), s: 0.55 + Math.random() * 0.75, d: Math.round(Math.random() * 380), r: Math.round((Math.random() - 0.5) * 50), c: ['#ff7fa8', '#ff5d8f', '#ffb3c8', '#ff9a6a', '#ffd0dc'][k % 5] })), []);
  return <div className="bd-hearts" aria-hidden="true">{hs.map((h, k) => <span key={k} style={{ '--dx': `${h.dx}px`, '--dy': `${h.dy}px`, '--s': h.s, '--r': `${h.r}deg`, color: h.c, animationDelay: `${h.d}ms` } as CSSProperties}>♥</span>)}</div>;
}
function Chit() {
  const c = useGame(g => g.bdChit);
  if (!c) return null;
  return (<div className="bd-chit-back" onClick={closeChit}>
    <Hearts key={`h${c.n}`} />
    <div className="bd-chit" key={c.n} onClick={e => { e.stopPropagation(); }}>
      <div className="bd-chit-n">Reason {c.n} <small>of 100</small></div>
      {c.voice ? <div className="bd-chit-mic">🎙️</div> : null}
      <p>{c.text}</p>
      <button onClick={closeChit}>♥ &nbsp;Got it</button>
    </div>
  </div>);
}

const BARS = Array.from({ length: 30 }, (_, i) => 22 + Math.round(Math.abs(Math.sin(i * 1.7) * 0.7 + Math.sin(i * 0.6)) * 22));
function Player() {
  const v = useGame(g => g.bdVoice), [p, setP] = useState({ t: 0, d: 0, playing: false, err: false });
  useEffect(() => {
    if (!v) return; let raf = 0;
    const tick = () => { const a = getVoice(); if (a) setP({ t: a.currentTime || 0, d: isFinite(a.duration) ? a.duration : 0, playing: !a.paused && !a.ended, err: !!a.error }); raf = requestAnimationFrame(tick); };
    raf = requestAnimationFrame(tick); return () => cancelAnimationFrame(raf);
  }, [v]);
  if (!v) return null;
  const f = p.d ? p.t / p.d : 0, fmt = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
  return (<div className="vplayer" role="group" aria-label="Voice note">
    <button className="vp-play" onClick={() => toggleVoice()} aria-label={p.playing ? 'Pause' : 'Play'}>{p.playing ? '❚❚' : '▶'}</button>
    <div className="vp-wave" onClick={e => { const r = (e.currentTarget as HTMLElement).getBoundingClientRect(); seekVoice((e.clientX - r.left) / r.width); }}>
      {BARS.map((h, i) => <i key={i} className={i / BARS.length <= f ? 'on' : ''} style={{ height: `${h}%` }} />)}
    </div>
    <span className="vp-time">{p.err ? 'not found' : fmt(p.playing || p.t ? p.t : p.d)}</span>
    <button className="vp-x" onClick={stopVoice} aria-label="Close">✕</button>
  </div>);
}

function Magic() {
  const bd = useGame(g => g.bd), chit = useGame(g => g.bdChit), m = /^r(\d+)$/.exec(bd), sky = useSyncExternalStore(subscribeSky, getSkyMode), ksky = useSyncExternalStore(subscribeKSky, getKSkyMode);
  if (!m || chit) return null;
  const list = MAGIC[Number(m[1]) - 1] ?? [];
  return (<div className="bd-magic" role="group" aria-label="Magic">{list.map(x => { const isSky = x.key === 'sky', pre = bd === 'r10' ? KS_PRESETS[ksky] : SKY_PRESETS[sky], emoji = isSky ? pre.emoji : x.emoji, label = isSky ? pre.name : x.label; return <button key={x.key + x.label} onClick={() => playMagic(x)} aria-label={isSky ? `Change the sky (now ${label})` : x.label} title={isSky ? 'Tap to change the sky' : x.label}><span>{emoji}</span><em>{label}</em></button>; })}</div>);
}
/** the ten reason worlds as small icons down the right edge: done ✓ · the one you are in · still to come */
const WORLD_ICONS = [['🪷', 'Moonlit Lotus Lake'], ['🌷', 'Tulip Dawn'], ['🪄', 'Magic Grounds'], ['😇', 'Angels’ Sky'], ['☀️', 'Sunny Lake'], ['🌊', 'Glowing Sea'], ['❄️', 'Aurora Snow'], ['🎈', 'Balloon Sunrise'], ['🍄', 'Glowing Forest'], ['☁️', 'Cloud Kingdom']];
function WorldIcons() {
  const bd = useGame(g => g.bd), per = useGame(g => g.bdPer), busy = useGame(g => g.busy), intro = useGame(g => g.bdIntro), chit = useGame(g => g.bdChit), m = /^r(\d+)$/.exec(bd);
  if (!m) return null;
  const cur = Number(m[1]) - 1, locked = (busy && !intro) || !!chit;
  return (<div className="bd-worlds" role="group" aria-label="Go to any of the ten worlds">{WORLD_ICONS.map(([e, name], i) =>
    <button key={i} type="button" title={`${name} · ${per[i]}/10`} aria-label={`${name}, ${per[i]} of 10 reasons`} disabled={locked && i !== cur} aria-current={i === cur ? 'true' : undefined}
      className={`bw${i === cur ? ' cur' : ''}${per[i] >= 10 ? ' done' : per[i] > 0 ? ' part' : ''}`} onClick={() => bdayJump(i)}>{e}</button>)}</div>);
}
/** top-left: leave the road / palace story and go straight to the reason worlds */
function SkipBtn() {
  const bd = useGame(g => g.bd);
  if (!['house', 'drive', 'loop', 'lavender', 'cliff', 'village', 'wisteria', 'meadow', 'hall'].includes(bd)) return null;
  const trip = ['house', 'drive', 'loop', 'lavender', 'cliff', 'village', 'wisteria'].includes(bd);
  return <button type="button" className="bd-skip" onClick={bdaySkip} aria-label={trip ? 'Skip the journey and go to the palace' : 'Skip to the reasons'}>Skip ⏭</button>;
}
/** top-right (just under the music button): swap the car for the bike — and back again — right where they are, in the middle of the journey */
function VehicleBtn() {
  const bd = useGame(g => g.bd), bike = useGame(g => g.bdBike), busy = useGame(g => g.fade);
  if (!SWAP_SCENES.includes(bd) || busy > 0.5) return null;
  return <button type="button" className="bd-veh" onClick={swapVehicle} aria-label={bike ? 'Switch to the car' : 'Switch to the bike'} title={bike ? 'Back to the car' : 'Ride the bike instead'}>
    <span className="ic">{bike ? '🚗' : '🏍️'}</span></button>;
}

/* ---- the two round buttons on the left while they drive / ride: HEADLIGHT (on / off) and HORN. Different look for the car and for the bike. ---- */
const CarLampIcon = () => (<svg viewBox="0 0 28 28" width="26" height="26" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M4 8c0-1.7 1.3-3 3-3h4c4 0 6 4 6 9s-2 9-6 9H7c-1.7 0-3-1.3-3-3z" fill="currentColor" fillOpacity=".18" /><path d="M21 8.5h4M21 14h5M21 19.5h4" /><path d="M8 10v8" /></svg>);
const CarHornIcon = () => (<svg viewBox="0 0 28 28" width="26" height="26" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M4 11.5h4.5L16 6v16l-7.5-5.5H4z" fill="currentColor" fillOpacity=".18" /><path d="M19.5 10.5c1.6 1.8 1.6 5.2 0 7M22.5 8c2.8 3.2 2.8 9.8 0 13" /></svg>);
const BikeLampIcon = () => (<svg viewBox="0 0 28 28" width="26" height="26" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden><circle cx="14" cy="17" r="5.2" fill="currentColor" fillOpacity=".2" /><path d="M14 4.5v3.4M5.6 8l2.4 2.4M22.4 8l-2.4 2.4M3 15.5h3M22 15.5h3" /><path d="M11.6 17.2a2.6 2.6 0 0 1 2.6-2.4" /></svg>);
const BikeHornIcon = () => (<svg viewBox="0 0 28 28" width="26" height="26" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M5 20c0-6 3.5-11 9-11s9 5 9 11z" fill="currentColor" fillOpacity=".18" /><path d="M3.5 20h21M11 24h6" /><path d="M14 9V5.5M9.5 10.5 8 8.5M18.5 10.5 20 8.5" /></svg>);
function DriveRail() {
  const bd = useGame(g => g.bd), bike = useGame(g => g.bdBike), fade = useGame(g => g.fade), head = useSyncExternalStore(subscribeVctl, getHeadOn);
  if (!SWAP_SCENES.includes(bd) || fade > 0.5) return null;
  return (<div className={`drive-rail ${bike ? 'bike' : 'car'}`} role="group" aria-label={bike ? 'Bike controls' : 'Car controls'}>
    <button type="button" className={head ? 'on' : ''} aria-pressed={head} aria-label={head ? (bike ? 'Turn the headlight off' : 'Turn the headlights off') : (bike ? 'Turn the headlight on' : 'Turn the headlights on')} title={bike ? 'Headlight' : 'Headlights'} onClick={toggleHead}>{bike ? <BikeLampIcon /> : <CarLampIcon />}</button>
    <button type="button" className="horn" aria-label={bike ? 'Bike horn' : 'Car horn'} title={bike ? 'Horn (peep!)' : 'Horn (beep beep!)'} onClick={honk}>{bike ? <BikeHornIcon /> : <CarHornIcon />}</button>
  </div>);
}
/** the car radio (like in a GTA car): a "Now playing" card at every new song, and small prev / pause / next / off buttons while they travel */
function CarRadio() {
  const bd = useGame(g => g.bd), r = useRadio(), [show, setShow] = useState(false);
  useEffect(() => { if (!r.toast) return; setShow(true); const t = window.setTimeout(() => setShow(false), 5600); return () => clearTimeout(t); }, [r.toast]);
  if (!r.on || !TRAVEL_SCENES.includes(bd)) return null;
  const t = radioTrack(r.idx);
  if (!radioAvailable()) return (<div className="car-radio" role="group" aria-label="Car radio"><span style={{ fontSize: 12, padding: '0 8px' }}>♪ No songs available</span><button type="button" aria-label="Radio off" className="off" onClick={radioOff}>✕</button></div>);
  return (<>
    {show && t && <div className="car-toast" key={r.toast} aria-live="polite"><span className={`eq${r.playing ? ' on' : ''}`}><i /><i /><i /><i /></span><div><small>♪ Now playing</small><b>{t.name}</b>{t.artist ? <em>{t.artist}</em> : null}</div></div>}
    <div className="car-radio" role="group" aria-label="Car radio">
      <span className={`eq${r.playing ? ' on' : ''}`}><i /><i /><i /><i /></span>
      <button type="button" aria-label="Previous song" onClick={() => radioNext(-1)}>⏮</button>
      <button type="button" aria-label={r.playing ? 'Pause' : 'Play'} className="main" onClick={radioToggle}>{r.playing ? '❚❚' : '▶'}</button>
      <button type="button" aria-label="Next song" onClick={() => radioNext(1)}>⏭</button>
      <button type="button" aria-label="Radio off" className="off" onClick={radioOff}>✕</button>
    </div>
  </>);
}
/* ================= the love letter: vintage cards she swipes through (his voice reads it), and the two download pop-ups ================= */
const escH = (t: string) => t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const paraHtml = (p: string) => p.startsWith('§') ? `<p class="lt-sign">${escH(p.slice(1))}</p>` : `<p>${escH(p)}</p>`;
/** cut the letter into as many cards as its words need: add words until the card's text area is full, then start the next card */
function paginate(paras: string[], box: HTMLElement): string[][] {
  const pages: string[][] = []; let cur: string[] = [];
  const fits = (arr: string[]) => { box.innerHTML = arr.map(paraHtml).join(''); return box.scrollHeight <= box.clientHeight + 1; };
  for (const para of paras) {
    if (fits([...cur, para])) { cur.push(para); continue; }
    const sign = para.startsWith('§'), words = para.replace(/^§/, '').split(' '); let acc = '';
    for (const wd of words) {
      const t = acc ? `${acc} ${wd}` : wd, whole = (sign ? '§' : '') + t;
      if (fits([...cur, whole])) acc = t;
      else { if (acc) cur.push((sign ? '§' : '') + acc); if (cur.length) pages.push(cur); cur = []; acc = wd; }
    }
    if (acc) cur.push((sign ? '§' : '') + acc);
  }
  if (cur.length) pages.push(cur); box.innerHTML = ''; return pages.length ? pages : [[]];
}
function LetterReader() {
  const vs = useGame(g => g.bdLetterVoice), meas = useRef<HTMLDivElement>(null), sc = useRef<HTMLDivElement>(null);
  const [pages, setPages] = useState<string[][]>([]), [idx, setIdx] = useState(0), [rs, setRs] = useState(0);
  const [text, setText] = useState<{ heading: string; paras: string[] } | null>(null);   // your sealed letter (src/vault.ts) — or the plain sample letter if it is not there
  useEffect(() => { let ok = true; void vaultLetter().then(v => { if (ok) setText(v ? { heading: v.heading || HEADING, paras: v.paras } : { heading: HEADING, paras: LETTER }); }); return () => { ok = false; }; }, []);
  useEffect(() => { const f = () => setRs(v => v + 1); window.addEventListener('resize', f); void document.fonts?.ready?.then(f); return () => window.removeEventListener('resize', f); }, []);
  useLayoutEffect(() => { if (meas.current && text) setPages(paginate(text.paras, meas.current)); }, [rs, text]);
  const go = (d: number) => { const el = sc.current; if (!el) return; const w = (el.firstElementChild as HTMLElement | null)?.offsetWidth ?? el.clientWidth; el.scrollBy({ left: d * (w + 14), behavior: 'smooth' }); };
  const onScroll = () => { const el = sc.current; if (!el) return; const w = (el.firstElementChild as HTMLElement | null)?.offsetWidth ?? el.clientWidth; setIdx(Math.max(0, Math.min(pages.length - 1, Math.round(el.scrollLeft / (w + 14))))); };
  const last = idx >= pages.length - 1;
  return (<div className="lt-back" onPointerDown={e => e.stopPropagation()} onTouchStart={e => e.stopPropagation()}>
    <button type="button" className="lt-x" onClick={() => closeLetter(true)} aria-label="Close the letter">✕</button>
    <button type="button" className={`lt-voice ${vs}`} onClick={toggleLetterVoice} aria-label={vs === 'playing' ? 'Stop the voice note' : 'Play the voice note'} title={vs === 'none' ? 'Voice note' : vs === 'playing' ? 'Stop the voice' : 'Play the voice'}>{vs === 'playing' ? '🔊' : '🔈'}</button>
    <h2 className="lt-head">{text?.heading ?? HEADING}</h2>
    <div className="lt-stage">
      <button type="button" className="lt-arrow l" onClick={() => go(-1)} disabled={idx <= 0} aria-label="Previous card">‹</button>
      <div className="lt-scroll" ref={sc} onScroll={onScroll}>
        {pages.map((pg, k) => <div className="lt-card" key={k}><div className="lt-body" dangerouslySetInnerHTML={{ __html: pg.map(paraHtml).join('') }} />
          <div className="lt-foot">{k + 1} / {pages.length}</div>{k === pages.length - 1 && <div className="lt-seal" aria-hidden="true">♥</div>}</div>)}
      </div>
      <button type="button" className="lt-arrow r" onClick={() => go(1)} disabled={last} aria-label="Next card">›</button>
    </div>
    <div className="lt-dots" aria-hidden="true">{pages.map((_, k) => <i key={k} className={k === idx ? 'on' : ''} />)}</div>
    {last && pages.length > 0 && <button type="button" className="lt-done" onClick={() => closeLetter()}>♥ &nbsp;I’ve read it</button>}
    <div className="lt-card lt-measure" aria-hidden="true"><div className="lt-body" ref={meas} /></div>
  </div>);
}
function LetterDl({ step }: { step: 'dl1' | 'dl2' }) {
  const one = step === 'dl1';
  const [pdf, setPdf] = useState<VaultFile | null | undefined>(undefined), [vo, setVo] = useState<VaultFile | null | undefined>(undefined);   // your sealed files; null = not there → the plain public/letter/ files
  useEffect(() => { let ok = true; void vaultFile('pdf').then(f => { if (ok) setPdf(f); }); void vaultFile('letter-voice').then(f => { if (ok) setVo(f); }); return () => { ok = false; }; }, []);
  const href = one ? (pdf ? pdf.url : letterUrl(LETTER_PDF)) : (vo ? vo.url : letterUrl(LETTER_VOICE)), fname = one ? 'To-my-princess.pdf' : `Letter-voice-note.${vo?.ext || 'mp3'}`;
  return (<div className="lt-back lt-popback" onPointerDown={e => e.stopPropagation()} onTouchStart={e => e.stopPropagation()}>
    <div className="lt-pop" key={step}>
      <div className="lt-pop-ico">{one ? '💌' : '🎙️'}</div>
      <h3>{one ? 'Your letter, to keep' : 'His voice, reading it to you'}</h3>
      <p>{one ? 'Download it and read it whenever your heart wants to.' : 'And here is the voice note — so you can listen to the letter in his voice, anytime.'}</p>
      <a className="lt-dl" href={href} download={fname} onClick={letterDownloaded}>⬇ &nbsp;{one ? 'Download the letter' : 'Download the voice note'}</a>
      <button type="button" className="lt-next" onClick={letterNext}>{one ? 'Next ›' : 'Done ♥'}</button>
    </div>
  </div>);
}
/** the love letter layer: mounted always (it appears in the bedroom, after the birthday journey) */
export function LetterUi() {
  const st = useGame(g => g.bdLetter);
  if (st === 'off') return null;
  return st === 'read' ? <LetterReader /> : <LetterDl step={st} />;
}

export function BdayUi() {
  const show = useGame(g => g.bdShow), count = useGame(g => g.bdCount), sub = useGame(g => g.bdSub), world = useGame(g => g.world);
  const bd = useGame(g => g.bd), voice = useGame(g => g.bdVoice);
  useEffect(() => { document.body.classList.toggle('bday', world === 'bday'); document.body.classList.toggle('bday-r', world === 'bday' && /^r\d+$/.test(bd)); document.body.classList.toggle('bday-r10', world === 'bday' && bd === 'r10'); document.body.classList.toggle('bd-voice', !!voice); return () => { document.body.classList.remove('bday', 'bday-r', 'bday-r10', 'bd-voice'); }; }, [world, bd, voice]);
  if (world !== 'bday') return null;
  return (<>
    {show && <div className="bd-counter" aria-label={`${count} of 100 reasons opened`}><span className="hrt">♥</span><b>{count}</b><i>/ 100</i><em style={{ width: `${count}%` }} /></div>}
    {sub && <div className="bd-sub" key={sub}><p>{sub}</p></div>}
    <SkipBtn /><VehicleBtn /><DriveRail /><CarRadio /><Items /><Magic /><WorldIcons /><Chit /><Player />
  </>);
}
