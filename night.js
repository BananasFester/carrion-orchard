// What kind of night it is: the weather, who else is out there, and how soon the place notices you. No two raids draw the same.
import {rand, say, shake} from './core.js';
import {G, OMENS} from './items.js';
import {R} from './raid.js';
import {hero} from './hero.js';
import {makeEnemy, outOfSight} from './dead.js';
import {sfx, dread} from './audio.js';

/* ---------- before you set out ---------- */
export const omenOf = id => OMENS[G.save.omens[id]] || OMENS.none;
// The village feeds the place with every stone it sells, so it keeps up with whoever carves there. Never all the way: what you earn still counts.
// 0 is how you first found it. At 1 they stand 70% more and hit 70% harder
export function growth(st, tier) {
  const power = Math.sqrt(st.dmg / st.cd * 0.54 * st.maxHp / 100);
  return Math.min(2.2, Math.max(0, power / [1, 1.4, 2.2][tier] - 1));
}
// force: for the tests, to ask for one night in particular. kept: a night you come back to
export function tonight(id, area, st, force = {}, kept) {
  const s = G.save, sky = [kept && kept.sky, force.omen, s.omens[id]].find(n => OMENS[n]) || 'none', o = OMENS[sky], first = !s.raids && !force.omen;
  const roll = o.thief ? 'carver' : area.rounds && !first && Math.random() < 0.5 ? 'sexton' : null;
  return {
    omen: o, sky, first, seed: Math.floor(Math.random() * 2e9), boss: !s.bossDead, force: force.scenes || {}, was: s.scenes[id] || {}, scenes: {},
    walker: force.walker === undefined ? roll : force.walker,
    grown: force.grown === undefined ? growth(st, area.tier) : force.grown,
    // sight: how far they see. carry: how far a noise goes. again: how often a body gets up. rouse: how lightly they sleep
    sight: o.sight || 1, carry: o.carry || 1, again: o.again || 0.45, rouse: 1,
    stir: 0, stage: 0, next: 0, sent: 0, gutter: 0, stolen: [], met: false,
    ...kept,
  };
}

/* ---------- it notices ---------- */
const WORDS = {
  orchard: [['The rows go quiet', 'Something in the orchard is listening.'], ['You are being followed', 'It knows the way you came.'], ['The orchard is awake', 'Go home.']],
  chapel: [['The singing stops', 'Something in the nave has lost count.'], ['You have been counted', 'Somebody is coming to collect.'], ['The chapel is awake', 'Go home.']],
  mill: [['The water goes still', 'Something under it is listening.'], ['You are being followed', 'Wet feet, and not yours.'], ['The mill is awake', 'Go home.']],
};
export const STAGES = ['', 'It is listening', 'You are followed', 'It is awake'];
const AT = {orchard: [50, 110, 180], chapel: [35, 80, 130], mill: [35, 80, 130]};
const FEW = 3;   // no more than this many come after you at once. This is a hunt, not a swarm
// how readily each party is sent, and who is in it
const PARTIES = {
  orchard: [[4, ['runner', 'runner']], [3, ['minion', 'minion', 'runner']], [3, ['husk', 'husk']], [2, ['brute']], [3, ['carver']]],
  chapel: [[3, ['runner', 'runner']], [3, ['minion', 'caster']], [1, ['brute']]],
  mill: [[3, ['runner', 'runner']], [2, ['runner', 'caster']], [1, ['brute']]],
};
// digging, killing, taking what was buried: it all adds up, and so does time
export function stir(n) { const N = R.night; N.stir += n * N.carry * (1 - 0.6 * R.st.quiet); }
export function updateNight(dt) {
  const N = R.night;
  N.stir += dt * 0.15;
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
  if (N.stage === 3) shake(0.3);
}
function send() {
  const N = R.night, out = R.enemies.filter(e => e.hunter).length;
  const at = out < FEW && outOfSight(13, 24);
  if (!at) { N.next = 6; return; }
  const able = PARTIES[R.id].filter(([, who]) => !(who[0] === 'brute' && N.stage < 3 && N.grown < 0.5) && !(who[0] === 'carver' && (N.met || N.first || N.walker === 'carver')));
  let x = Math.random() * able.reduce((n, p) => n + p[0], 0);
  const who = able.find(p => (x -= p[0]) <= 0)[1];
  for (const kind of who.slice(0, FEW - out)) {
    if (kind === 'carver') N.met = true;
    const e = makeEnemy(kind, at.x + rand(-1, 1), at.z + rand(-1, 1), {state: kind === 'husk' ? 'still' : 'hunt', hunter: true});
    if (kind === 'husk') e.near = true;   // these need no invitation
  }
  sfx('howl', {at: {x: hero.x + (at.x - hero.x) * 0.45, z: hero.z + (at.z - hero.z) * 0.45}, vol: 1.6});
  if (N.sent++) say('Something is coming.', hero.x, 2.8, hero.z, 'bad');
  N.next = rand(50, 75) * (N.stage > 2 ? 0.7 : 1);
}
