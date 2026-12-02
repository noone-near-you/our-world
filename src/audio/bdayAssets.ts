import { BDAY_THEMES, WORLD_SONGS } from './music';
import { CAR_SONGS } from './carRadio';
import { CELEBRATION_SONG_FILE, SAKURA_SONG_FILE } from './bdayAudio';

/** EVERY birthday file that comes from the media CDN, in the order the birthday needs them. The loading screen (after the secret questions) downloads all of
 *  them to the phone, so nothing has to come over the network while she is driving or in a reason world. Add a new birthday song here only if it is NOT already in
 *  BDAY_THEMES (music.ts), CAR_SONGS (carRadio.ts) or the two song constants in bdayAudio.ts — those are picked up automatically. */
export function bdayAssetList(): string[] {
  const t = BDAY_THEMES, order = [t.bedroom, t.outside, ...CAR_SONGS.map(s => s.file), t.hall, CELEBRATION_SONG_FILE, ...Array.from({ length: 10 }, (_, i) => t[`r${i + 1}`]), t.sakura, SAKURA_SONG_FILE, ...Object.values(t), ...(WORLD_SONGS.bday ?? []).map(s => s.file)];
  return [...new Set(order.filter((f): f is string => !!f))];
}
