// How this phone wants the game. Kept apart from the save, so a save that is copied to another phone does not bring this along.
const STORE = 'co-prefs';
export const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
// shake: the screen shakes under a heavy blow. sharp: draw every dot, or fewer for a slow phone. left: the fighting buttons sit under the left thumb
export const prefs = {shake: !calm, sharp: true, left: false, changed() {}};
const KEYS = ['shake', 'sharp', 'left'];
try { const p = JSON.parse(localStorage.getItem(STORE)); if (p) for (const k of KEYS) if (typeof p[k] === 'boolean') prefs[k] = p[k]; } catch (e) {}
export function prefer(key, value) {
  prefs[key] = value;
  try { localStorage.setItem(STORE, JSON.stringify(Object.fromEntries(KEYS.map(k => [k, prefs[k]])))); } catch (e) {}
  prefs.changed();
}
