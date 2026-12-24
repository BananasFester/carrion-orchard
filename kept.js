// A raid that was left half way, so it can be gone back to, and the floors of one that you are not standing on. A place itself is
// never written down, only the number it was drawn from: raid.js lays it out again, and this puts back what has changed since.
// persist() asks for it, so every save is whole, whatever moment the game is closed at. A place that is no longer the same after
// an update throws, and you are brought home instead
import {G, SLOTS, FINDS, BURDENS, known, keeping, wornGear, takeHome, drawOmens} from './items.js';
import {R, use, lay, enter} from './raid.js';
import {hero} from './hero.js';
import {KIND, makeEnemy, madden} from './dead.js';

const near = v => Math.round(v * 100) / 100;
const which = (list, test) => list.flatMap((x, i) => (test(x) ? [i] : []));

/* ---------- one place ---------- */
// What each of the dead was doing, said more simply. Whoever was in the middle of a blow is just coming for you
const SAME = new Set(['sleep', 'guard', 'patrol', 'return', 'under', 'still', 'rounds', 'digging', 'hunt', 'chase']);
function doing(e) {
  if (SAME.has(e.state)) return e.state;
  if (e.state === 'seek') return e.stops ? 'rounds' : 'return';
  if (e.state === 'down') return 'sleep';   // it lies there still, and gets up when you come near
  if (e.state === 'slip' || e.state === 'hidden') return 'hunt';
  return e.state === 'burst' && !e.name ? 'under' : 'chase';
}
const ALSO = ['name', 'spec', 'stops', 'stop', 'leg', 'risen', 'hunter', 'near', 'met', 'summoned', 'slipped', 'drank', 'dug', 'planted', 'guard', 'brother', 'winter', 'marks', 'furious', 'thick', 'votes'];
function body(e) {
  const b = {kind: e.kind, x: near(e.x), z: near(e.z), hx: near(e.hx), hz: near(e.hz), yaw: near(e.yaw), state: doing(e), hp: near(e.state === 'down' ? e.maxHp * 0.6 : e.hp)};
  if (Array.isArray(e.to)) b.to = e.to;   // where its beat ends
  if (e.lost.size) b.lost = [...e.lost];
  if (e.k.shield) b.shield = e.shield;
  if (e.k.looks) b.look = e.look;
  if (e.wild) b.wild = e.wild;
  for (const k of ALSO) if (e[k] && !(Array.isArray(e[k]) && !e[k].length)) b[k] = e[k];
  if (e.state === 'drink') delete b.drank;   // that one was never finished
  return b;
}
export const packPlace = () => ({
  print: R.print, used: which(R.acts, a => a.used), seen: which(R.pois, p => p.seen),
  fog: R.fog.reduce((s, on, i) => s + (i % 4 ? '' : (on | R.fog[i + 1] << 1 | R.fog[i + 2] << 2 | R.fog[i + 3] << 3).toString(16)), ''),
  ground: R.pickups.map(p => [p.kind, p.val, near(p.obj.position.x), near(p.obj.position.z), p.extra]), dead: R.enemies.map(body),
});
export function backAsItWas(was) {   // called when the place stands and nobody is in it yet
  for (const i of was.used) if (!R.acts[i].used) use(R.acts[i], true);   // in order: opening the crypt adds the way down to the list
  for (const i of was.seen) R.pois[i].seen = true;
  R.fog.forEach((_, i) => { R.fog[i] = parseInt(was.fog[i >> 2], 16) >> i % 4 & 1; });
  if (was.me) [hero.x, hero.z, hero.yaw] = was.me;
  for (const [kind, val, x, z, extra] of was.ground) if (kind === 'gear' ? known(extra) : kind === 'find' ? FINDS[extra] : kind !== 'big' || BURDENS[extra]) lay(kind, val, x, z, extra || undefined);
  for (const b of was.dead) if (KIND[b.kind]) stand(b);
}
function stand(b) {
  const e = makeEnemy(b.kind, b.x, b.z, b);
  Object.assign(e, only(b, ['hx', 'hz', 'yaw', 'hp']), only(b, ALSO.filter(k => b[k])));
  e.leg = b.leg ? 1 : 0;
  if (b.wild) madden(e, ...b.wild);
  if (b.dug !== undefined) e.digAt = R.t + 8;   // he goes under again in a while
  if (b.state === 'chase') e.cd = 2;
}
// Somebody who was right behind you when you went down the stairs
export const comeAfter = e => R.after.push({b: body(e), t: 1.6 + Math.random() * 2.4});

/* ---------- into the save ---------- */
const NIGHT = ['sky', 'seed', 'first', 'boss', 'walker', 'grown', 'harder', 'hour', 'gone', 'was', 'scenes', 'force', 'stir', 'stage', 'next', 'sent', 'met', 'rouse', 'hush'];
const NOW = ['hp', 'charges', 'recharge', 'free', 'drunk', 't', 'spared', 'told', 'wentOut', 'saidFull', 'carved', 'xp0', 'newPlaces', 'letters', 'laid', 'cleared', 'rescued', 'opened', 'slow', 'horned', 'belled'];
const only = (o, keys) => Object.fromEntries(keys.map(k => [k, o[k]]));
function pack() {   // undefined: nothing is under way, so the save keeps what it has. null: this raid is over
  if (!R.on || !R.fog) return undefined;
  if (R.over) return null;
  return {
    v: 2, id: R.id, door: R.night.scenes.door, night: only(R.night, NIGHT), stolen: R.night.stolen, now: only(R, NOW),
    me: [near(hero.x), near(hero.z), near(hero.yaw)], bag: R.bag, worn: Object.fromEntries(SLOTS.map(({id}) => [id, R.worn[id] ? R.worn[id].id : null])), wait: R.arts.cd,
    at: R.at, here: packPlace(), places: R.places, after: R.after.map(f => ({b: f.b, t: near(f.t)})),
  };
}
keeping.raid = pack;

/* ---------- and out of it ---------- */
export function wornIn(k) {
  if (k.v !== 2 || !k.here || !Array.isArray(k.me) || k.me.length !== 3 || !k.me.every(Number.isFinite)) throw new Error('This is not the place it was');
  const all = [...G.save.gear, ...k.bag.gear.filter(known)];
  return Object.fromEntries(SLOTS.map(({id}) => [id, all.find(g => g.id === k.worn[id] && g.type === id) || null]));
}
const carried = bag => ({finds: Object.fromEntries(Object.entries(bag.finds || {}).filter(([k, n]) => FINDS[k] && Number.isFinite(n) && n > 0)), big: Array.isArray(bag.big) ? bag.big.filter(k => BURDENS[k]) : []});
export function putBack(k) {
  Object.assign(R, k.now);
  R.hp = Math.min(R.hp, R.st.maxHp); R.charges = Math.min(R.charges, R.st.charges);
  R.unhurt = 0;
  R.guard = 3;   // a moment to find your feet
  R.bag = {...R.bag, ...k.bag, ...carried(k.bag), gear: k.bag.gear.filter(known)};
  R.night.stolen = k.stolen;
  R.arts.cd = k.wait;
  R.places = k.places;
  R.after = k.after.filter(f => KIND[f.b.kind]);
  enter(k.at, undefined, {...k.here, me: k.me});
}
// The way back is shut: the game has changed since, or will not open the place. You got out with what you had
export function bringHome(k) {
  const some = v => (Number.isFinite(v) && v > 0 ? v : 0), bag = k && k.bag || {}, gear = Array.isArray(bag.gear) ? bag.gear.filter(known) : [];
  takeHome({...Object.fromEntries(['t', 's', 'b', 'c', 'h', 'tonics'].map(n => [n, some(bag[n])])), ...carried(bag), gear}, wornGear());
  G.save.raid = null;
  G.save.raids++;
  drawOmens(G.save.omens);
}
