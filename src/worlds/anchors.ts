import * as THREE from 'three';
// Screen positions (px) of their heads, written by the 3D scene every frame and read by the speech bubbles. tk: 0 = day, 1 = night.
export const anch = { him: { x: 0, y: 0 }, her: { x: 0, y: 0 }, mid: { x: 0, y: 0 } };
export const tk = { v: 0, l: 1, b: 0 };   // v: 0 day / 1 night, l: 1 lamp lit / 0 lamp off, b: 0 sitting / 1 lying in bed

export const tkx = { d: 0, ba: 0.55 };   // d: 0 day / 1 dusk (beach sky), ba: lounger backrest angle (rad from upright)
export const HEADW = [new THREE.Vector3(), new THREE.Vector3()];     // where each head is in the world (bubbles follow it when they walk about)
export const BODY = [{ x: 0, z: 0, sink: 0 }, { x: 0, z: 0, sink: 0 }];   // root position + how deep in the water
export const FX: { q: [number, number, number, number][] } = { q: [] };   // splash requests: x, y, z, strength

export const dsc = { v: 0 };   // 0 = normal room light, 1 = disco mode (dimmed room); written by Scene every frame
export const mood = { c: new THREE.Color('#ffbf70'), w: 0 };   // bedroom mood light: current colour + how strongly it is applied (0..1)
export const wet = { v: 0 };   // 0 = dry, 1 = rainy weather (dims light, greys the sky); written by Scene every frame

/** The opening film of the magic-school world. The film director (HogwartsCinema) writes everything here every frame;
 *  the camera, the two characters and the NPCs just obey it while CINE.on is true. */
export type CinePose = { x: number; y: number; z: number; yaw: number; pitch: number; roll: number; walk: boolean; sit: boolean; fly: boolean; talk: boolean; vis: boolean; acts?: boolean; pose?: Record<string, number>; grip?: { x: number; y: number; z: number }[] };
const cp = (): CinePose => ({ x: 0, y: 0, z: 0, yaw: 0, pitch: 0, roll: 0, walk: false, sit: false, fly: false, talk: false, vis: true });
export type NpcPose = { x: number; y: number; z: number; yaw: number; walk: boolean; vis: boolean; act: string; sit: boolean; sc: number };
export type CineLook = { bg: THREE.Color; hemi: THREE.Color; light: number; near: number; far: number };
export type CineLights = [string, [number, number, number], number][];
export const CINE = {
  on: false,
  p: [cp(), cp()] as [CinePose, CinePose],
  cam: { pos: new THREE.Vector3(0, 2, 8), look: new THREE.Vector3(0, 1.5, 0), fov: 46 },
  look: null as CineLook | null,
  lights: null as CineLights | null,   // the two scene lights (colour, position, strength) when the film sets its own
  t: 0,            // seconds since the current chapter began
  actLive: false,   // a hug / kiss from the side buttons is playing (set by the rig, read by the directors)
  trainSpeed: 0, doorOpen: 0, flash: 0,   // used by the ported train / station scenes
  npc: {} as Record<string, NpcPose>,
  speaker: '',     // npc id (or 'him' / 'her') who is talking right now
  speed: 0,        // train speed (the carriage window scenery scrolls with it)
  fx: { flash: 0, portal: 0, spark: -1, wand: 0, wx: 0, wy: 0, wz: 0 },
  t0: 0,           // performance.now() when the current chapter started
  trainX: 0,       // where the Hogwarts Express is (journey scene)   // flash: white screen flash 0..1; portal: shimmer on the brick wall; spark/wand: wand-shop effects
};


/** The birthday journey: where each tappable reason item is in the world (the scene writes BD.t / BD.v, the camera code projects
 *  them to the screen into BD.s every frame, and the HUD draws the butterfly / scroll / paper there). Up to 10 at once. */
export const BD = {
  t: Array.from({ length: 10 }, () => new THREE.Vector3()),
  v: Array.from({ length: 10 }, () => false) as boolean[],          // is this slot placed in the world right now
  r: Array.from({ length: 10 }, () => false) as boolean[],          // has it arrived / is it ready to be tapped
  s: Array.from({ length: 10 }, () => ({ x: 0, y: 0, k: 1, on: false })),
};
/** one-shot effects the birthday scenes read: fireworks (0 off, 1 mixed, 2 hearts), petals / confetti (0..1), palace dome opening (0..1), sakura bloom (0..1) */
export const BDFX: Record<string, number> = { fw: 0, petals: 0, confetti: 0, dome: 0, sakura: 0, kiss: 0, party: 0, shower: 0, night: 0, angels: 0,
  /* world magic (buttons on the left): each goes 0 → 1 → 0 by itself */
  rain: 0, rainbow: 0, birds: 0, snow: 0, lanterns: 0, candles: 0, feathers: 0, balloons: 0, fairies: 0, fireflies: 0, kites: 0, stars: 0, leap: 0, wave: 0, glow: 0, spell: 0, jelly: 0 };
