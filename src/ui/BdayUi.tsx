import { useEffect, useRef, useState } from 'react';
import { useGame, get } from '../state/store';
import { BD } from '../worlds/anchors';
import { openReason, closeChit, getVoice, toggleVoice, seekVoice, stopVoice } from '../story/bday';

/* ================= birthday journey: counter, tappable reason items, the reason chit, the voice-note player ================= */
const Butterfly = ({ hue }: { hue: number }) => (
  <svg viewBox="0 0 100 80" className="bf-svg" style={{ ['--h' as string]: hue }}>
    <defs>
      <radialGradient id={`bw${hue}`} cx="50%" cy="45%" r="60%"><stop offset="0%" stopColor={`hsl(${hue} 95% 78%)`} /><stop offset="100%" stopColor={`hsl(${hue} 85% 48%)`} /></radialGradient>
    </defs>
    <g className="wing wl"><path d="M50 40 C30 4 4 8 6 30 C8 46 30 52 50 44Z" fill={`url(#bw${hue})`} stroke="#fff" strokeOpacity=".7" /><path d="M50 44 C34 50 18 62 26 74 C36 80 48 62 50 48Z" fill={`hsl(${hue} 90% 62%)`} opacity=".9" /></g>
    <g className="wing wr"><path d="M50 40 C70 4 96 8 94 30 C92 46 70 52 50 44Z" fill={`url(#bw${hue})`} stroke="#fff" strokeOpacity=".7" /><path d="M50 44 C66 50 82 62 74 74 C64 80 52 62 50 48Z" fill={`hsl(${hue} 90% 62%)`} opacity=".9" /></g>
    <ellipse cx="50" cy="44" rx="3" ry="16" fill="#3a2a30" /><path d="M48 28 Q40 14 34 12M52 28 Q60 14 66 12" stroke="#3a2a30" strokeWidth="1.5" fill="none" />
    <circle cx="30" cy="22" r="3" fill="#fff" opacity=".8" /><circle cx="70" cy="22" r="3" fill="#fff" opacity=".8" />
  </svg>
);
const Scroll = ({ hue }: { hue: number }) => (
  <svg viewBox="0 0 100 70" className="sc-svg"><rect x="10" y="14" width="80" height="42" rx="7" fill="#f6e7c4" stroke="#c9a368" strokeWidth="2" /><rect x="6" y="10" width="14" height="50" rx="7" fill="#e8cf98" stroke="#c9a368" strokeWidth="2" /><rect x="80" y="10" width="14" height="50" rx="7" fill="#e8cf98" stroke="#c9a368" strokeWidth="2" /><path d="M30 30h40M30 40h30" stroke="#b08a50" strokeWidth="2" strokeLinecap="round" /><rect x="44" y="24" width="12" height="22" rx="3" fill={`hsl(${hue} 70% 45%)`} opacity=".9" /><circle cx="50" cy="35" r="4" fill="#ffe9a8" /></svg>
);
const Note = () => (
  <svg viewBox="0 0 80 90" className="nt-svg"><path d="M8 6h50l14 14v64H8z" fill="#fffaf0" stroke="#d8c8a8" strokeWidth="2" /><path d="M58 6v14h14" fill="#efe2c4" stroke="#d8c8a8" strokeWidth="2" /><path d="M20 36h40M20 48h40M20 60h26" stroke="#c9b48c" strokeWidth="2" strokeLinecap="round" /><path d="M52 62c4-6 12-2 8 5-2 3-6 6-8 8-2-2-6-5-8-8-4-7 4-11 8-5z" fill="#ff6f9a" /></svg>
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
      {it.kind === 'butterfly' ? <Butterfly hue={it.hue} /> : it.kind === 'scroll' ? <Scroll hue={it.hue} /> : it.kind === 'star' ? <Star /> : it.kind === 'note' ? <Note /> : <Orb kind={it.kind} />}
    </div>)}
  </div>);
}

function Chit() {
  const c = useGame(g => g.bdChit);
  if (!c) return null;
  return (<div className="bd-chit-back" onClick={closeChit}>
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

export function BdayUi() {
  const show = useGame(g => g.bdShow), count = useGame(g => g.bdCount), sub = useGame(g => g.bdSub), world = useGame(g => g.world);
  useEffect(() => { document.body.classList.toggle('bday', world === 'bday'); return () => document.body.classList.remove('bday'); }, [world]);
  if (world !== 'bday') return null;
  return (<>
    {show && <div className="bd-counter" aria-label={`${count} of 100 reasons opened`}><span className="hrt">♥</span><b>{count}</b><i>/ 100</i><em style={{ width: `${count}%` }} /></div>}
    {sub && <div className="bd-sub" key={sub}><p>{sub}</p></div>}
    <Items /><Chit /><Player />
  </>);
}
