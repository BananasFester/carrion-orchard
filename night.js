// What kind of night it is: the weather, the hour, who else is out there, and how soon the place notices you. No two raids draw the same.
import {rand, say, shake} from './core.js';
import {G, OMENS} from './items.js';
import {R} from './raid.js';
import {hero} from './hero.js';
import {TIER, HOURS} from './kinds.js';
import {makeEnemy, outOfSight, awake, blind} from './dead.js';
import {sfx, dread} from './audio.js';

/* ---------- before you set out ---------- */
export const omenOf = id => OMENS[G.save.omens[id]] || OMENS.none;
// The village feeds the place with everything it builds, so it keeps up with whoever carves there. Never all the way: what you earn still counts.
// hp: how much more they take than when you first found it. dmg: how much harder they hit. READY: what a place expects of you
const READY = [1, 1.7, 2.7, 4.2, 6, 8.5], HARDY = [1, 1.25, 1.5, 1.8, 2.15, 2.5];
export function growth(st, tier, hour = 0) {
  const cuts = Math.sqrt(st.dmg / st.cd * 0.54 * st.lungeDmg / 3) / (READY[tier] * (1 + 0.55 * hour)), stands = st.maxHp / 100 / (HARDY[tier] * (1 + 0.18 * hour));
  // whoever ends a fight sooner is also hit less often. There is an end to it: what you have long outgrown stays that way, though less so late at night
  const most = 1 + 0.6 * hour;
  return {hp: Math.min(1.1 * most, Math.max(1, cuts) ** 0.62 - 1), dmg: Math.min(0.7 * most, Math.max(1, stands) ** 0.6 * Math.max(1, cuts) ** 0.16 - 1)};
}
export const HUSH = 0.25;
export const lateAt = id => Math.min(G.save.hour, G.save.hours[id] || 0);
// how it compares with what you are now: 1 is even. For the gate
export const danger = (st, tier, hour) => TIER[tier].hp * HOURS[hour].hp * TIER[tier].dmg * HOURS[hour].dmg / (st.dmg / st.cd * 0.54 * st.maxHp / 100);
// force: for the tests, to ask for one night in particular. kept: a night you come back to
export function tonight(id, area, st, force = {}, kept) {
  const s = G.save, sky = [kept && kept.sky, force.omen, s.omens[id]].find(n => OMENS[n]) || 'none', o = OMENS[sky], first = !s.raids && !force.omen;
  const roll = o.thief ? 'carver' : area.rounds && !first && Math.random() < 0.5 ? 'sexton' : null, hour = kept ? kept.hour : force.hour ?? lateAt(id), grow = growth(st, area.tier, hour);
  return {
    omen: o, sky, first, seed: force.seed ?? Math.floor(Math.random() * 2e9), boss: !s.bossDead, force: force.scenes || {}, was: s.scenes[id] || {}, scenes: {},
    walker: force.walker === undefined ? roll : force.walker, hour, gone: {...s.freed},   // who is no longer down there
    grown: force.grown === undefined ? grow.hp : force.grown, harder: force.grown === undefined ? grow.dmg : force.grown,
    // sight: how far they see. carry: how far a noise goes. again: how often a body gets up. rouse: how lightly they sleep
    sight: o.sight || 1, carry: o.carry || 1, again: Math.min(0.95, (o.again || 0.45) + 0.12 * hour), rouse: 1,
    hush: s.rest ? HUSH : 0,   // you laid some of them to rest before you went
    stir: 0, stage: 0, next: 0, sent: 0, gutter: 0, dim: 0, stolen: [], met: false,
    ...kept,
  };
}

/* ---------- it notices ---------- */
const WORDS = {
  orchard: [['The rows go quiet', 'Something in the orchard is listening.'], ['You are being followed', 'It knows the way you came.'], ['The orchard is awake', 'Go home.']],
  chapel: [['The singing stops', 'Something in the nave has lost count.'], ['You have been counted', 'Somebody is coming to collect.'], ['The chapel is awake', 'Go home.']],
  mill: [['The water goes still', 'Something under it is listening.'], ['You are being followed', 'Wet feet, and not yours.'], ['The mill is awake', 'Go home.']],
  quarry: [['The hammering stops', 'Somebody down there has heard you.'], ['The shift has turned', 'They are coming up to see who it is.'], ['The quarry is awake', 'Go home.']],
  lowmere: [['A door closes', 'Not one of the ones you opened.'], ['It has been put to the vote', 'You were not asked.'], ['Lowmere is awake', 'Every hand is up.']],
  barrows: [['The snow stops falling', 'It hangs there. Something is holding its breath.'], ['The stones have turned', 'They face you now.'], ['The barrows are awake', 'Go home.']],
};
export const STAGES = ['', 'It is listening', 'You are followed', 'It is awake'];
export const AT = {orchard: [75, 165, 270], chapel: [62, 140, 230], mill: [62, 140, 230], quarry: [70, 150, 245], lowmere: [65, 145, 235], barrows: [65, 145, 235]};
const FEW = 3;   // no more than this many come after you at once. This is a hunt, not a swarm
// how readily each party is sent, and who is in it
const PARTIES = {
  orchard: [[4, ['runner', 'runner']], [3, ['minion', 'minion', 'runner']], [3, ['husk', 'husk']], [2, ['brute']], [3, ['carver']]],
  chapel: [[3, ['runner', 'runner']], [3, ['minion', 'caster']], [2, ['shield', 'minion']], [1, ['brute']]],
  mill: [[3, ['runner', 'runner']], [2, ['runner', 'caster']], [2, ['archer', 'minion']], [1, ['brute']]],
  quarry: [[3, ['minion', 'minion', 'shield']], [2, ['runner', 'archer']], [2, ['mender', 'minion', 'minion']], [1, ['brute']]],
  lowmere: [[4, ['fresh', 'fresh', 'fresh']], [2, ['fresh', 'archer']], [2, ['mender', 'fresh', 'fresh']], [1, ['brute']]],
  barrows: [[3, ['shield', 'archer']], [2, ['runner', 'runner', 'mender']], [2, ['shield', 'caster', 'minion']], [2, ['brute']]],
};
// digging, killing, taking what was buried: it all adds up, and so does time
export function stir(n) { const N = R.night; N.stir += n * N.carry * (1 - 0.6 * R.st.quiet) * R.st.calm * (1 - N.hush); }
export function updateNight(dt) {
  const N = R.night;
  N.stir += dt * 0.13 * R.st.calm * (1 - N.hush);
  N.gutter = Math.max(0, N.gutter - dt);
  if (N.stage < 3 && N.stir >= AT[R.id][N.stage]) rouse();
  if (N.stage >= 2 && (N.next -= dt) <= 0) send();
}
function rouse() {
  const N = R.night, [title, sub] = WORDS[R.id][N.stage];
  N.stage++;
  N.rouse = 1 + 0.35 * N.stage;
  N.gutter = 1.4;   // your lantern gutters
  if (N.stage > 1) N.next = Math.min(N.next || 5, 5);
  R.events.banner(title, sub);
  sfx(['', 'stir', 'hunted', 'awake'][N.stage]);
  dread(N.stage);
  if (N.stage === 3) { shake(0.3); if (R.st.bell && !R.belled) toll(); }
}
function toll() {   // somebody at home has seen that you are still out
  R.belled = true;
  setTimeout(() => {
    if (!R.on || R.over) return;
    sfx('toll');
    R.events.banner('The bell at home', 'They stop, and listen to it.');
    for (const e of R.enemies) if (awake(e) && !['down', 'rise', 'wake', 'sink', 'burrow', 'burst', 'hidden'].includes(e.state)) blind(e, 6 / e.k.stout);
  }, 3400);
}
function send() {
  const N = R.night, out = R.enemies.filter(e => e.hunter && e.actor || e.hunter && awake(e)).length + R.after.length;
  if (R.enemies.some(e => e.guard && awake(e))) { N.next = 8; return; }   // that is between the two of you
  const at = out < FEW && outOfSight(13, 24);
  if (!at) { N.next = 6; return; }
  const able = PARTIES[R.id].filter(([, who]) => !(who[0] === 'brute' && N.stage < 3 && N.grown < 0.4 && N.hour < 1) && !(who[0] === 'carver' && (N.met || N.first || N.walker === 'carver' || R.area.under)));
  let x = Math.random() * able.reduce((n, p) => n + p[0], 0);
  const who = able.find(p => (x -= p[0]) <= 0)[1];
  for (const kind of who.slice(0, FEW - out)) {
    if (kind === 'carver') N.met = true;
    const e = makeEnemy(kind, at.x + rand(-1, 1), at.z + rand(-1, 1), {state: kind === 'husk' ? 'still' : 'hunt', hunter: true});
    if (kind === 'husk') e.near = true;   // these need no invitation
  }
  sfx('howl', {at: {x: hero.x + (at.x - hero.x) * 0.45, z: hero.z + (at.z - hero.z) * 0.45}, vol: 1.6});
  if (N.sent++) say('Something is coming.', hero.x, 2.8, hero.z, 'bad');
  N.next = rand(50, 75) * (N.stage > 2 ? 0.7 : 1) * (1 - 0.15 * N.hour);
}
