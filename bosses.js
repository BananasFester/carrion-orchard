// The ones with ideas of their own: what the ground does at the word of a keeper, and what each of them has in mind.
import {THREE, rand, pick, say, spray, shake, pushOut} from './core.js';
import {R, hurtHero, hurtEnemy, blocked} from './raid.js';
import {MOVES} from './kinds.js';
import {hero} from './hero.js';
import {go, makeEnemy, outOfSight, stepsTo, solids, teleMat, landed, hittable, awake, madden} from './dead.js';
import {sfx} from './audio.js';

/* ---------- ground that is about to hurt ---------- */
// Under the ground a strip runs from wall to wall and no further, so a wall is something to stand behind. Nothing is drawn where there is no floor
function indoors(z) {
  const F = R.area.under && R.area.field;
  if (!F) return true;
  if (z.r) return !!z.r0 || F.at(z.x, z.z) > -0.3;
  const sx = Math.sin(z.a), sz = Math.cos(z.a), open = s => F.at(z.x + sx * s, z.z + sz * s) > 0.25, from = z.from || 0;
  let at = -1;
  for (let d = 0; d < 3 && at < 0; d += 0.25) for (const s of [from + d, from - d]) if (at < 0 && s >= 0 && s <= z.l && open(s)) at = s;
  if (at < 0) return false;
  let a = at, b = at;
  while (a > 0 && open(a - 0.25)) a -= 0.25;
  while (b < z.l && open(b + 0.25)) b += 0.25;
  a = Math.max(0, a); b = Math.min(z.l, b);
  if (b - a < 0.7) return false;
  z.x += sx * a; z.z += sz * a; z.l = b - a;
  return true;
}
// The same promise as with any other blow: what is drawn is what is struck.
// r: a disc, and r0 the middle of it that is left alone. w, l, a: a strip that begins at x, z, so wide and so long, in that direction.
// wait: seconds until it shows. wind: seconds from then until it strikes. both: what it does to the dead who stand in it
// from: how far along a strip its middle is thought to be, for where it is cut off
export function zone(z) {
  if (!indoors(z)) return null;
  const geo = (z.r ? z.r0 ? new THREE.RingGeometry(z.r0, z.r, 44) : new THREE.CircleGeometry(z.r, 30) : new THREE.PlaneGeometry(z.w, z.l)).rotateX(-Math.PI / 2);
  if (!z.r) geo.translate(0, 0, z.l / 2);
  const g = new THREE.Group(), edge = new THREE.Mesh(geo, teleMat(0.17)), fill = new THREE.Mesh(geo, teleMat(z.r0 ? 0 : 0.34));
  if (z.color) for (const m of [edge, fill]) m.material.color.set(z.color);
  edge.renderOrder = fill.renderOrder = 2;
  fill.position.y = 0.01;
  g.add(edge, fill);
  g.position.set(z.x, 0.07, z.z); g.rotation.y = z.a || 0;
  g.visible = !z.wait;
  R.root.add(g);
  R.zones.push(Object.assign(z, {t: -(z.wait || 0), g, edge, fill}));
  return z;
}
export function within(z, o, more = 0.1) {
  const dx = o.x - z.x, dz = o.z - z.z;
  if (z.r) { const d = Math.hypot(dx, dz); return d < z.r + more && d > (z.r0 || -9) - more * 0.5; }
  const s = Math.sin(z.a), c = Math.cos(z.a), along = dx * s + dz * c;
  return along > -more && along < z.l + more && Math.abs(dx * c - dz * s) < z.w / 2 + more;
}
function dropZone(z) { z.g.parent && z.g.parent.remove(z.g); z.edge.geometry.dispose(); z.edge.material.dispose(); z.fill.material.dispose(); }
export function clearZones() { for (const z of R.zones || []) dropZone(z); R.zones = []; }
export function updateZones(dt) {
  if (!R.zones.length) return;
  let struck = null;
  for (const z of R.zones) {
    z.t += dt;
    if (z.t < 0) continue;
    z.g.visible = true;
    const u = Math.min(1, z.t / z.wind);
    if (z.r0) z.fill.material.opacity = 0.42 * u; else if (z.r) z.fill.scale.setScalar(Math.max(0.02, u)); else z.fill.scale.set(1, 1, Math.max(0.02, u));
    if (u < 1) continue;
    z.done = struck = z;
    if (within(z, hero) && hurtHero(z.dmg) && z.by) landed(z.by, z.dmg);
    if (z.both) for (const e of [...R.enemies]) if (e !== z.by && hittable(e) && within(z, e, 0.3)) hurtEnemy(e, z.both, 0, 0, true, false);
    if (z.r) { spray(z.x, 0.2, z.z, z.color || '#8b7a64', z.r > 2 ? 26 : 9, z.r > 2 ? 5 : 3.8); if (z.r0) for (let i = 0; i < 10; i++) { const a = i / 10 * 6.28, d = (z.r + z.r0) / 2; spray(z.x + Math.cos(a) * d, 0.2, z.z + Math.sin(a) * d, '#8b7a64', 4, 4); } }
    else for (let i = 0.5; i < z.l; i += 1.6) spray(z.x + Math.sin(z.a) * i, 0.2, z.z + Math.cos(z.a) * i, '#8b7a64', 4, 4);
  }
  if (!struck) return;
  sfx('thud', {at: struck, rate: 1.15, vol: 0.7}); sfx('burrow', {at: struck, rate: 1.2});
  shake(0.18);
  R.zones = R.zones.filter(z => { if (z.done) dropZone(z); return !z.done; });
}

/* ---------- patterns ---------- */
// Each leaves a way out, and the way out is drawn as well: it is where nothing is. Below half their strength they add to it
const PATTERN = {
  rows(e, z, more) {   // like the rows of an orchard. Stand between them, and then in them
    const a = Math.atan2(hero.x - e.x, hero.z - e.z), cx = e.x - Math.sin(a) * 2, cz = e.z - Math.cos(a) * 2;
    const set = (shift, wait, wind) => { for (let k = -2; k <= 2; k++) z({x: cx + Math.cos(a) * (k + shift) * 3.1, z: cz - Math.sin(a) * (k + shift) * 3.1, w: 1.55, l: 17, a, from: 4, wait, wind}); };
    set(0, 0, 1.15);
    if (more) set(0.5, 1.0, 0.75);
  },
  ring(e, z, more) { z({x: e.x, z: e.z, r0: 2.7, r: 7.5, wind: 1.35}); if (more) z({x: e.x, z: e.z, r: 2.7, wait: 1.2, wind: 0.75}); },   // in close, or far away
  rain(e, z, more) {
    for (let i = 0; i < (more ? 10 : 7); i++) { const a = rand(0, 6.28), d = i ? rand(1.6, 5) : 0; z({x: hero.x + Math.cos(a) * d, z: hero.z + Math.sin(a) * d, r: 1.35, wait: i * 0.15, wind: 0.95}); }
  },
  roots(e, z, more) {   // something runs toward you under the ground. When it is hurt there are more of them, one on either side of the first and a little behind it
    const a = Math.atan2(hero.x - e.x, hero.z - e.z);
    for (const s of more ? [-0.42, 0, 0.42] : [0]) for (let i = 0; i < 9; i++) z({x: e.x + Math.sin(a + s) * (1.8 + i * 1.5), z: e.z + Math.cos(a + s) * (1.8 + i * 1.5), r: 1.05, wait: i * 0.075 + (s ? 0.34 : 0), wind: 0.62});
  },
  cage(e, z) {   // stay where you are, and then do not. There is one gap
    const gap = rand(0, 6.28), {x, z: y} = hero;
    for (let i = 1; i < 9; i++) { const a = gap + i / 9.6 * 6.28 + 0.12; z({x: x + Math.cos(a) * 3.3, z: y + Math.sin(a) * 3.3, r: 0.98, wind: 0.85}); }
    z({x, z: y, r: 2.35, wait: 0.75, wind: 0.95});
  },
  wave(e, z, more) {   // it comes at you all along the room, and there is one hole in it
    const a = Math.atan2(hero.x - e.x, hero.z - e.z), sx = Math.cos(a), sz = -Math.sin(a);
    const hole = pick([-1, 1]) * rand(1.4, 3);
    for (let i = 0; i < (more ? 7 : 5); i++) {
      const d = 1.6 + i * 1.9, at = hole + (more ? Math.sin(i * 0.9) * 1.1 : 0), cx = e.x + Math.sin(a) * d, cz = e.z + Math.cos(a) * d;
      for (const s of [-1, 1]) z({x: cx + sx * (at + s * 1.25), z: cz + sz * (at + s * 1.25), w: 1.5, l: 8, a: a + s * Math.PI / 2, wait: i * 0.24, wind: 0.95});
    }
  },
  cross(e, z, more) {
    const a = Math.atan2(hero.x - e.x, hero.z - e.z), {x, z: y} = hero, set = (turn, wait) => { for (const b of [a + turn, a + turn + Math.PI / 2]) z({x: x - Math.sin(b) * 9, z: y - Math.cos(b) * 9, w: 1.7, l: 18, a: b, from: 9, wait, wind: 1}); };
    set(Math.PI / 4, 0);
    if (more) set(0, 0.85);
  },
};
export function draw(e, name) {
  const dmg = e.dmg * MOVES[name].hurt;
  PATTERN[name](e, z => zone({...z, dmg, by: e}), e.hp < e.maxHp * 0.5);
  sfx('hands', {at: e, vol: 0.7, rate: 0.85});
}

/* ---------- what they have in mind ---------- */
// Asked while they are after you. Returns true when they have begun something else
const part = e => e.hp / e.maxHp;
function call(e, who, words) {   // those who still do what they are told
  e.summoned++;
  if (words) say(words, e.x, e.k.height + 0.2, e.z, 'bad');
  e.actor.play('Taunt', {once: true, speed: 1.4, restart: true});
  sfx('toll'); sfx(e.k.cry[0], {at: e, rate: e.k.cry[1] * 0.8, wait: 0.3});
  return who.map((kind, i) => {
    const a = i / who.length * 6.28 + 0.8, p = {x: e.x + Math.cos(a) * 3.2, z: e.z + Math.sin(a) * 3.2 + 0.6};
    pushOut(p, 0.6, solids(p.x, p.z));
    if (blocked(e.x, e.z, p.x, p.z)) { p.x = e.x; p.z = e.z + 1; }
    return makeEnemy(kind, p.x, p.z, {state: 'rise', hunter: true});
  });
}
function under(e) {   // into the ground, and up again beneath your feet
  e.dug = (e.dug || 0) + 1; e.digAt = R.t + rand(11, 15);
  const a = e.actor.play('Spawn_Ground_Skeletons', {once: true, speed: -2.2, fade: 0.08, restart: true});
  a.time = a.getClip().duration;
  go(e, 'sink', 0.75);
  sfx('dig', {at: e}); sfx('dig', {at: e, wait: 0.3});
  return true;
}
function digs(e, s, from, every) {
  if (e.digAt === undefined) e.digAt = R.t + rand(...every);
  return (part(e) < from - 0.3 * (e.dug || 0) || R.t > e.digAt) && !(e.held > 0) && s.d < 11 && under(e);
}
export const MIND = {
  sexton: (e, s) => digs(e, s, 0.7, [9, 13]),
  carver(e, s) {   // he breaks off to come again from the dark, and he has a tonic left
    if (!e.slipped && part(e) < 0.6) { e.slipped = true; const to = outOfSight(13, 24); if (to) { e.hide = to; e.way = stepsTo(to.x, to.z); go(e, 'slip', 7); sfx('lunge', {at: e, rate: 0.8}); return true; } }
    if (!e.drank && part(e) < 0.35 && s.d > 2.6) { e.drank = true; go(e, 'drink', 1.5); e.actor.play('Use_Item', {once: true, speed: 1, restart: true}); sfx('drink', {at: e}); return true; }
    return false;
  },
  miller(e) {
    if (e.summoned < 1 && part(e) < 0.6) { call(e, ['minion', 'minion'], '"Draw your lots."'); sfx('miller', {at: e, wait: 0.4}); }
    else if (e.summoned < 2 && part(e) < 0.25) { call(e, ['runner', 'minion', 'runner'], '"Again."'); madden(e, 1.2, 0.6); }
    return false;
  },
  mender(e) {
    if (R.t < (e.mendAt || 0) || e.held > 0) return false;
    let best = null, most = 0;
    for (const o of R.enemies) {
      if (o === e || Math.hypot(o.x - e.x, o.z - e.z) > 11 || blocked(e.x, e.z, o.x, o.z)) continue;
      const need = o.state === 'down' ? 3 : awake(o) && part(o) < 0.6 ? (o.name ? 2 : 1) : 0;
      if (need > most) { best = o; most = need; }
    }
    if (!best) return false;
    e.patient = best;
    go(e, 'mend', 1.35);
    e.actor.play('Spellcast_Raise', {once: true, speed: 0.9, restart: true});
    sfx('ward', {at: e, rate: 1.3, vol: 0.6});
    R.events.once('mender');
    return true;
  },
  elder(e) { if (e.summoned < 2 && part(e) < 0.7 - 0.35 * e.summoned) call(e, R.area.tier > 1 ? ['shield', 'minion', 'mender'] : ['minion', 'minion'], pick(['"Rise, and be counted."', '"There is room. There is always room."'])); return false; },
  rooted: (e, s) => digs(e, s, 0.75, [10, 14]),
  keeper(e) {
    if (e.summoned < 1 && part(e) < 0.5) call(e, R.area.tier > 2 ? ['shield', 'archer'] : ['minion', 'runner'], '"Shut the doors."');
    if (!e.furious && !(e.shield > 0)) { e.furious = true; madden(e, 1.3, 0.55); say('It has nothing left to hide behind.', e.x, e.k.height + 0.3, e.z, 'bad'); }
    return false;
  },
  drowned: (e, s) => digs(e, s, 0.72, [12, 17]),
  foreman(e) {
    if (e.summoned < 2 && part(e) < 0.75 - 0.35 * e.summoned) { call(e, e.summoned ? ['shield', 'minion', 'archer'] : ['minion', 'minion', 'minion'], e.summoned ? '"All of you."' : '"Shift."'); R.night.gutter = 2.5; }
    return false;
  },
  reeve(e) {   // while there is anybody left to vote with her, the motion stands
    if (e.thick && R.enemies.some(o => o.votes)) return false;
    if (e.thick) { e.thick = 0; say('Nobody is left to vote.', e.x, e.k.height + 0.3, e.z, 'good'); }
    if (e.summoned < 3 && part(e) < 0.82 - 0.26 * e.summoned) { for (const o of call(e, ['fresh', 'fresh', 'fresh'], '"All in favour."')) o.votes = true; e.thick = 0.2; R.events.once('vote'); }
    return false;
  },
  given(e, s) {
    if (e.summoned < 1 && part(e) < 0.72) { call(e, ['shield', 'shield'], '"I said no."'); R.night.gutter = 3; return under(e); }
    if (e.summoned < 2 && part(e) < 0.4) { call(e, ['archer', 'mender', 'shield'], '"He was sitting on the stone."'); madden(e, 1.18, 0.6); R.night.gutter = 3; return false; }
    return digs(e, s, 0.2, [15, 21]);
  },
};
