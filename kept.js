// A raid that was left half way, so it can be gone back to. The place itself is not in the save, only the number it was drawn from:
// raid.js lays it out again, and this puts back what has changed since. persist() asks for it, so every save is whole,
// whatever moment the game is closed at. A place that is no longer the same after an update throws, and you are brought home instead
import {G, SLOTS, known, keeping, wornGear, takeHome, drawOmens} from './items.js';
import {R, use, lay} from './raid.js';
import {hero} from './hero.js';
import {KIND, makeEnemy} from './dead.js';

const near = v => Math.round(v * 100) / 100;
const which = (list, test) => list.flatMap((x, i) => (test(x) ? [i] : []));

/* ---------- into the save ---------- */
// What each of the dead was doing, said more simply. Whoever was in the middle of a blow is just coming for you
const SAME = new Set(['sleep', 'guard', 'patrol', 'return', 'under', 'still', 'rounds', 'digging', 'hunt', 'chase']);
function doing(e) {
  if (SAME.has(e.state)) return e.state;
  if (e.state === 'seek') return e.stops ? 'rounds' : 'return';
  if (e.state === 'down') return 'sleep';   // it lies there still, and gets up when you come near
  if (e.state === 'slip' || e.state === 'hidden') return 'hunt';
  return e.state === 'burst' && !e.name ? 'under' : 'chase';
}
const ALSO = ['name', 'spec', 'stops', 'stop', 'leg', 'risen', 'hunter', 'near', 'met', 'summoned', 'slipped', 'drank', 'dug', 'planted'];
function body(e) {
  const b = {kind: e.kind, x: near(e.x), z: near(e.z), hx: near(e.hx), hz: near(e.hz), yaw: near(e.yaw), state: doing(e), hp: near(e.state === 'down' ? e.maxHp * 0.6 : e.hp)};
  if (Array.isArray(e.to)) b.to = e.to;   // where its beat ends
  if (e.lost.size) b.lost = [...e.lost];
  for (const k of ALSO) if (e[k]) b[k] = e[k];
  if (e.state === 'drink') delete b.drank;   // that one was never finished
  return b;
}
const NIGHT = ['sky', 'seed', 'first', 'boss', 'walker', 'grown', 'was', 'force', 'stir', 'stage', 'next', 'sent', 'met', 'rouse'];
const NOW = ['hp', 'charges', 'recharge', 'free', 't', 'spared', 'told', 'wentOut', 'saidFull', 'carved', 'xp0', 'newPlaces', 'letters'];
const only = (o, keys) => Object.fromEntries(keys.map(k => [k, o[k]]));
function pack() {   // undefined: nothing is under way, so the save keeps what it has. null: this raid is over
  if (!R.on) return undefined;
  if (R.over) return null;
  return {
    v: 1, id: R.id, print: R.print, door: R.night.scenes.door, night: only(R.night, NIGHT), stolen: R.night.stolen, now: only(R, NOW),
    me: [near(hero.x), near(hero.z), near(hero.yaw)], bag: R.bag, worn: Object.fromEntries(SLOTS.map(({id}) => [id, R.worn[id] ? R.worn[id].id : null])), wait: R.arts.cd,
    used: which(R.acts, a => a.used), seen: which(R.pois, p => p.seen), fog: R.fog.reduce((s, on, i) => s + (i % 4 ? '' : (on | R.fog[i + 1] << 1 | R.fog[i + 2] << 2 | R.fog[i + 3] << 3).toString(16)), ''),
    ground: R.pickups.map(p => [p.kind, p.val, near(p.obj.position.x), near(p.obj.position.z), p.extra]), dead: R.enemies.map(body),
  };
}
keeping.raid = pack;

/* ---------- and out of it ---------- */
export function wornIn(k) {
  const all = [...G.save.gear, ...k.bag.gear.filter(known)];
  return Object.fromEntries(SLOTS.map(({id}) => [id, all.find(g => g.id === k.worn[id] && g.type === id) || null]));
}
export function putBack(k) {   // called when the place stands and nobody is in it yet
  if (k.v !== 1 || k.print !== R.print) throw new Error('This is not the place it was');
  for (const i of k.used) if (!R.acts[i].used) use(R.acts[i], true);   // in order: opening the crypt adds one more chest to the list
  for (const i of k.seen) R.pois[i].seen = true;
  R.fog.forEach((_, i) => { R.fog[i] = parseInt(k.fog[i >> 2], 16) >> i % 4 & 1; });
  Object.assign(R, k.now);
  R.hp = Math.min(R.hp, R.st.maxHp); R.charges = Math.min(R.charges, R.st.charges);
  R.unhurt = 0;
  R.guard = 3;   // a moment to find your feet
  R.bag = {...R.bag, ...k.bag, gear: k.bag.gear.filter(known)};
  R.night.stolen = k.stolen;
  R.arts.cd = k.wait;
  [hero.x, hero.z, hero.yaw] = k.me;
  for (const [kind, val, x, z, extra] of k.ground) if (kind !== 'gear' || known(extra)) lay(kind, val, x, z, extra || undefined);
  for (const b of k.dead) if (KIND[b.kind]) stand(b);
}
function stand(b) {
  const e = makeEnemy(b.kind, b.x, b.z, {state: b.state, to: b.to, name: b.name, spec: b.spec, stops: b.stops, stop: b.stop, hunter: b.hunter});
  Object.assign(e, only(b, ['hx', 'hz', 'yaw', 'hp']), only(b, ALSO.filter(k => b[k])));
  e.leg = b.leg ? 1 : 0;
  if (b.dug !== undefined) e.digAt = R.t + 8;   // the Gravedigger goes under again in a while
  for (const part of b.lost || []) { e.lost.add(part); for (const m of e.limbs[part] || []) m.visible = false; }
  if (b.state === 'chase') e.cd = 2;
}
// The way back is shut: the game has changed since, or will not open the place. You got out with what you had
export function bringHome(k) {
  const some = v => (Number.isFinite(v) && v > 0 ? v : 0), bag = k && k.bag || {}, gear = Array.isArray(bag.gear) ? bag.gear.filter(known) : [];
  takeHome({...Object.fromEntries(['t', 's', 'b', 'c', 'h', 'tonics'].map(n => [n, some(bag[n])])), gear}, wornGear());
  G.save.raid = null;
  G.save.raids++;
  drawOmens(G.save.omens);
}
