// The dead: what walks here, what it notices, how it fights. raid.js builds the place they walk in.
import {THREE, PROPS, Actor, prop, glow, rand, pick, turn, shake, say, spray, pushOut, inView} from './core.js';
import {R, hurtHero, blocked} from './raid.js';
import {hero} from './hero.js';
import {sfx, bossMusic} from './audio.js';

/* ---------- how they strike ---------- */
// how: the shape of the blow. wind: seconds of warning, drawn on the ground. from, to: the distances it is thrown at.
// hurt: share of its damage. rest: how long it stands open afterwards. then: what may follow at once, and how often.
// hold: the arm stays up, for whoever dodges too soon. sham: it breaks off, jumps aside and comes again from there
const MOVES = {
  swipe:  {how: 'arc', clip: 'Unarmed_Melee_Attack_Punch_A', wind: 0.52, to: 1.55, reach: 1.9, wide: 1.1, hurt: 1, rest: 0.5, then: ['again', 0.35]},
  again:  {how: 'arc', clip: '1H_Melee_Attack_Slice_Horizontal', wind: 0.36, reach: 2.0, wide: 1.2, hurt: 0.8, rest: 0.7},
  late:   {how: 'arc', clip: '1H_Melee_Attack_Chop', wind: 1.05, to: 1.9, reach: 2.4, wide: 0.7, hurt: 1.5, rest: 0.8, hold: true, aim: 0.75},
  lurch:  {how: 'dash', clip: '1H_Melee_Attack_Stab', wind: 0.55, from: 1.9, to: 3.4, len: 3.9, speed: 11, hurt: 1, rest: 0.8},
  stab:   {how: 'dash', clip: '1H_Melee_Attack_Stab', wind: 0.52, to: 3.8, len: 4.6, speed: 13, hurt: 1, rest: 0.6},
  feint:  {how: 'dash', clip: '1H_Melee_Attack_Stab', wind: 0.4, from: 1.4, to: 3.8, len: 4.6, sham: 'stab2'},
  stab2:  {how: 'dash', clip: '1H_Melee_Attack_Stab', wind: 0.38, len: 4.6, speed: 14, hurt: 1, rest: 0.8},
  slam:   {how: 'slam', clip: '2H_Melee_Attack_Chop', wind: 0.95, to: 2.7, ahead: 1.6, radius: 2.3, hurt: 1, rest: 0.9},
  sweep:  {how: 'arc', clip: '2H_Melee_Attack_Spin', wind: 0.75, to: 2.7, reach: 3.2, wide: 1.7, hurt: 0.75, rest: 0.8, then: ['slam', 0.3]},
  charge: {how: 'dash', clip: '2H_Melee_Attack_Chop', wind: 0.85, from: 3, to: 6.5, len: 7, speed: 13, broad: 1.7, hurt: 0.9, rest: 1.1},
  orb:    {how: 'orb', clip: 'Spellcast_Shoot', wind: 0.8, to: 8.5, hurt: 1, rest: 0.55},
  fan:    {how: 'orb', clip: 'Spellcast_Raise', wind: 1.0, to: 7, fan: 3, hurt: 0.8, rest: 0.8},
  mark:   {how: 'mark', clip: 'Spellcast_Raise', wind: 0.95, to: 8.5, radius: 1.55, hurt: 1.1, rest: 0.7},   // the ground under your own feet
  flail:  {how: 'arc', clip: '1H_Melee_Attack_Slice_Horizontal', wind: 0.45, to: 1.8, reach: 2.1, wide: 1.3, hurt: 1, rest: 0.35, then: ['again', 0.7]},
  burst:  {how: 'slam', wind: 0.55, ahead: 0, radius: 1.65, hurt: 1, rest: 0},
  spade:  {how: 'slam', wind: 0.65, ahead: 0, radius: 2.5, hurt: 1.1, rest: 0},
  cut:    {how: 'dash', clip: 'Dualwield_Melee_Attack_Slice', wind: 0.46, from: 1.6, to: 4.6, len: 5, speed: 20, hurt: 1, rest: 0.45, then: ['cut2', 0.6]},
  cut2:   {how: 'dash', clip: 'Dualwield_Melee_Attack_Slice', wind: 0.34, len: 5, speed: 20, hurt: 1, rest: 0.8},
  slice:  {how: 'arc', clip: '1H_Melee_Attack_Slice_Diagonal', wind: 0.36, to: 1.8, reach: 2.1, wide: 1.1, hurt: 0.8, rest: 0.35, then: ['again', 0.6]},
  mslam:  {how: 'slam', clip: '2H_Melee_Attack_Chop', wind: 1.05, to: 4.2, ahead: 1.6, radius: 3.3, hurt: 1, rest: 0.9},
  mrush:  {how: 'dash', clip: '2H_Melee_Attack_Spin', wind: 0.89, to: 6.5, len: 9, speed: 15, broad: 2.7, hurt: 1, rest: 0.9},
};

/* ---------- what walks here ---------- */
// moves: what it does and how readily. ring: how far off it waits for its turn. cd: seconds between its turns.
// girth: how much wider than a thin one it is to hit, body: how much room it takes. stout: how soon it shakes things off.
// xp: what it teaches you. voice: how it sounds idling, and cry: when it goes for you (sound, pitch)
const thin = {girth: 0.15, body: 0.45, stout: 1, weight: 1};
export const KIND = {
  minion: {...thin, model: 'minion', tint: '#bfb49c', height: 1.95, hp: 4, speed: 3, sight: 7.5, walk: 'Walking_D_Skeletons', ref: 1.5, moves: {swipe: 4, late: 2, lurch: 2}, ring: 2.5, dmg: 14, cd: [0.5, 1.3], bone: 1, again: true, xp: 4, voice: ['groan', 1], cry: ['groan', 1.15]},
  runner: {...thin, model: 'runner', tint: '#93a276', height: 1.9, hp: 3.4, speed: 4.2, sight: 8.5, walk: 'Running_C', ref: 4.2, moves: {stab: 3, feint: 2}, ring: 3.7, dmg: 14, cd: [0.8, 1.7], bone: 1, again: true, dodge: 0.3, xp: 5, voice: ['snarl', 0.8], cry: ['snarl', 1.05]},
  brute:  {girth: 0.55, body: 0.8, stout: 0.7, weight: 3, model: 'brute', tint: '#a07c6c', height: 2.95, hp: 18, speed: 2.4, sight: 7.5, walk: 'Walking_D_Skeletons', ref: 1.9, moves: {slam: 3, sweep: 2, charge: 2}, ring: 2.9, dmg: 28, cd: [0.8, 1.5], bone: 5, heart: 1, xp: 20, voice: ['groan', 0.68], cry: ['roar', 1], holds: [['handslotr', 'w-skeleton_axe']]},
  caster: {...thin, model: 'caster', tint: '#948fc4', height: 2.05, hp: 4, speed: 2.4, sight: 9.5, walk: 'Walking_D_Skeletons', ref: 1.5, moves: {orb: 3, fan: 1.5, mark: 2}, ring: 5.6, dmg: 15, cd: [1.4, 2.4], bone: 2, again: true, xp: 7, voice: ['groan', 1.3], cry: ['cast', 1], holds: [['handslotr', 'w-skeleton_staff']]},
  // a scarecrow. It only moves while you look the other way
  husk:   {...thin, model: 'minion', tint: '#a58b57', height: 2.15, hp: 6, speed: 3.6, sight: 9, walk: 'Walking_D_Skeletons', ref: 1.5, moves: {flail: 1}, ring: 2.2, dmg: 13, cd: [0.3, 0.8], bone: 1, xp: 8, voice: ['timber', 1.5], cry: ['snarl', 0.62], gourd: true},
  // two with names. The Gravedigger keeps digging, and the Last Carver fights the way you do
  sexton: {girth: 0.4, body: 0.6, stout: 0.6, weight: 3, model: 'caster', tint: '#5d5a4c', height: 2.75, hp: 27, speed: 2.7, sight: 8, walk: 'Walking_D_Skeletons', ref: 1.9, moves: {slam: 3, sweep: 3, charge: 1}, ring: 2.9, dmg: 22, cd: [0.7, 1.4], bone: 6, heart: 1, xp: 45, voice: ['groan', 0.6], cry: ['roar', 1.15], shovel: true, lantern: true},
  carver: {...thin, stout: 0.6, weight: 2, model: 'hero', tint: '#7d8a72', height: 2.1, hp: 18, speed: 4.7, sight: 11, walk: 'Running_A', ref: 5, moves: {cut: 3, slice: 3}, ring: 4, dmg: 17, cd: [0.9, 1.9], bone: 2, dodge: 0.55, xp: 45, voice: ['moan', 1.2], cry: ['lunge', 0.8], embers: true},
  miller: {girth: 1.1, body: 1.3, stout: 0.4, weight: 8, model: 'brute', tint: '#6f93a0', height: 4.1, hp: 100, speed: 2.4, sight: 12, walk: 'Walking_D_Skeletons', ref: 2.4, moves: {mslam: 3, mrush: 2}, ring: 2, dmg: 32, cd: [1, 1], bone: 14, xp: 150, voice: ['groan', 0.5], cry: ['roar', 0.72], holds: [['handslotr', 'w-skeleton_axe']]},
};
const TIER = [{hp: 1, dmg: 1, xp: 1}, {hp: 1.7, dmg: 1.65, xp: 1.5}, {hp: 1.75, dmg: 1.45, xp: 2}];
export const NAMED = {sexton: 'The Gravedigger', carver: 'The Last Carver'};

/* ---------- what they carry ---------- */
const woodMat = new THREE.MeshLambertMaterial({color: '#6a4a33'}), ironMat = new THREE.MeshLambertMaterial({color: '#8b8f96'});
const poleGeo = new THREE.CylinderGeometry(0.045, 0.055, 1.75, 6).translate(0, 0.35, 0);
const bladeGeo = new THREE.CylinderGeometry(0.26, 0.13, 0.62, 5, 1).scale(1, 1, 0.24).translate(0, 1.45, 0);
const shared = o => { o.traverse(c => { c.userData.shared = true; }); return o; };
function dress(actor, k) {
  const put = (bone, o) => { const b = actor.bone(bone); if (b) b.add(shared(o)); return o; };
  for (const [bone, model] of k.holds || []) if (PROPS[model]) put(bone, PROPS[model].clone(true)).traverse(m => { if (m.isMesh) m.material = actor.mat; });
  if (k.shovel) { const g = new THREE.Group(); g.add(new THREE.Mesh(poleGeo, woodMat), new THREE.Mesh(bladeGeo, ironMat)); put('handslotr', g); }
  if (k.lantern) put('handslotl', prop('h-lantern_standing', 0.5)).position.y = -0.55;
  if (k.gourd) {   // the head is a lantern gourd, and comes off like any other head
    for (const m of actor.limbs.Head) m.visible = false;
    const head = put('head', prop('h-pumpkin_orange_jackolantern', 0.56));
    actor.limbs.Head = [];
    head.traverse(m => { if (m.isMesh) actor.limbs.Head.push(m); });
    head.add(actor.own(glow(0, 0.55, 0.5, 1.5, '#ff9a3c', 0.5)));
  }
  if (k.embers) for (const x of [-0.13, 0.13]) actor.bone('head').add(actor.own(glow(x, 0.36, 0.5, 0.3, '#ff5b2e', 1)));
}

/* ---------- waking them ---------- */
const clodGeo = new THREE.SphereGeometry(0.62, 9, 5, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.24, 1);
const clodMat = new THREE.MeshLambertMaterial({color: '#4e3527'});
function dig(e) {   // the loose earth over something buried
  const g = new THREE.Group();
  for (const [x, z, s] of [[0, 0, 1], [0.42, 0.2, 0.55], [-0.35, 0.3, 0.5], [0.1, -0.42, 0.6]]) { const m = new THREE.Mesh(clodGeo, clodMat); m.position.set(x, 0, z); m.scale.setScalar(s); g.add(m); }
  g.position.set(e.x, 0, e.z); g.rotation.y = rand(0, 6);
  R.root.add(shared(g));
  return g;
}
export function makeEnemy(kind, x, z, o = {}) {
  const k = KIND[kind], tier = TIER[R.area.tier], grown = R.night.grown;
  const actor = new Actor(k.model, {tint: k.tint, height: k.height});
  dress(actor, k);
  const hp = k.hp * tier.hp * (1 + 0.7 * grown);
  // held: seconds it is held by the feet. burn: seconds it is still alight. phase: some are quicker than others
  const e = {held: 0, burn: 0, xp: k.xp * tier.xp * (1 + 0.3 * grown), voice: rand(2, 9), kind, k, actor, limbs: actor.limbs, x, z, hx: x, hz: z, to: o.to || null, leg: 1, kx: 0, kz: 0, yaw: o.face || 0, hp, maxHp: hp, dmg: k.dmg * tier.dmg * (1 + 0.7 * grown),
    state: o.state || 'guard', t: 0, dur: o.state === 'digging' ? 7 : 0, cd: rand(0.2, 0.8), flash: 0, lost: new Set(), phase: rand(0.92, 1.1), name: o.name || NAMED[kind] || null, spec: o.spec || null, move: null, last: '', summoned: false, dir: {x: 0, z: 1},
    side: Math.random() < 0.5 ? 1 : -1, sideT: rand(1, 3), unseen: 0, wary: 0, risen: 0, hunter: !!o.hunter, stops: o.stops || null, stop: o.stop || 0, twitch: rand(0.5, 3)};
  R.root.add(actor.group);
  if (k.lantern) { e.lamp = {x, y: 1.5, z, i: 15, c: '#ffc27a', glow: glow(x, 1.2, z, 2.6, '#ffc27a', 0.5)}; R.root.add(e.lamp.glow); R.lights.push(e.lamp); }
  if (e.state === 'sleep') { actor.play('Skeletons_Inactive_Floor_Pose', {fade: 0}); actor.mixer.update(0.1); e.yaw = rand(0, 6.3); }
  else if (e.state === 'rise') climb(e, 1.6);
  else if (e.state === 'under') e.earth = dig(e);
  else if (e.state === 'still') { actor.play('Idle_Combat', {fade: 0}); actor.mixer.update(rand(0.2, 0.9)); }
  else { actor.play('Idle_Combat', {fade: 0}); actor.mixer.update(rand(0, 1)); }
  actor.group.position.set(x, 0, z);
  actor.group.rotation.y = e.yaw;
  R.enemies.push(e);
  return e;
}
const go = (e, state, dur = 0) => { e.state = state; e.t = 0; e.dur = dur; };
function climb(e, speed) {   // up through the ground
  const a = e.actor.play('Spawn_Ground_Skeletons', {once: true, speed, fade: 0, restart: true});
  go(e, 'rise', a.getClip().duration / speed);
  spray(e.x, 0.2, e.z, '#5b4636', 18, 3);
  sfx('rise', {at: e});
}
function getUp(e, speed = 1.6, fade = 0.05) {
  const a = e.actor.play('Skeletons_Awaken_Floor', {once: true, speed, fade, restart: true});
  go(e, 'wake', a.getClip().duration / speed);
  spray(e.x, 0.3, e.z, '#8b7a64', 12, 2.4);
  sfx('rise', {at: e});
}
const speak = (e, [name, rate], vol = 1) => sfx(name, {at: e, rate, vol});
const quiet = new Set(['sleep', 'rise', 'guard', 'patrol', 'return', 'under', 'still', 'down', 'seek', 'rounds', 'digging']);
const below = new Set(['under', 'sink', 'burrow', 'burst', 'hidden']);   // out of sight and out of reach
const minding = new Set(['guard', 'patrol', 'return', 'seek', 'rounds', 'digging']);   // up and about, but not after you
export const awake = e => !quiet.has(e.state);
export const buried = e => below.has(e.state);
export const unaware = e => e.state === 'sleep' || (minding.has(e.state) && e.state !== 'return');
export const hittable = e => !below.has(e.state) && (e.state !== 'rise' || e.t > e.dur * 0.5);
export const girth = e => e.k.girth;
export function notice(e, alone) {   // alone: it tells nobody
  if (e.state === 'sleep') { getUp(e); return; }
  if (e.state === 'still') { stirHusk(e); return; }
  if (!minding.has(e.state)) return;
  go(e, 'alert');
  say('!', e.x, e.k.height + 0.3, e.z, 'bad');
  e.actor.play('Idle_Combat');
  sfx('notice', {at: e, rate: e.k.weight > 2 ? 0.75 : 1});
  if (e.kind === 'miller') { bossMusic(true); sfx('miller'); } else if (e.name) { sfx('dread'); sfx('scream', {at: e, wait: 0.25}); }
  if (alone) return;
  for (const o of R.enemies) {
    if (o === e) continue;
    const d = Math.hypot(o.x - e.x, o.z - e.z);
    if (o.state === 'sleep' && d < 3.5) getUp(o);
    else if (d < 6 && minding.has(o.state) && !o.name) { go(o, 'alert'); o.t = -rand(0, 0.4); }
  }
}
// digging, chopping, a fight: whoever hears it comes to look
export function noise(x, z, reach) {
  reach *= (1 - R.st.quiet) * R.night.carry;
  for (const e of R.enemies) {
    const d = Math.hypot(e.x - x, e.z - z);
    if (d > reach || (e.name && !e.stops)) continue;
    if (e.state === 'sleep') { if (d < reach * 0.45 && Math.random() < 0.35) getUp(e); }
    else if (e.state === 'guard' || e.state === 'patrol' || e.state === 'rounds') {
      go(e, 'seek'); e.sx = x + rand(-1, 1); e.sz = z + rand(-1, 1); e.look = 0;
      say('?', e.x, e.k.height + 0.3, e.z);
    }
  }
}

/* ---------- senses ---------- */
function sees(e, {dx, dz, d}) {
  let sight = e.k.sight * (1 - R.st.quiet) * R.night.sight * (hero.sneak ? 0.55 : 1);
  if ((Math.sin(e.yaw) * dx + Math.cos(e.yaw) * dz) / d < -0.25) sight *= hero.sneak ? 0.25 : 0.55;
  return d < sight && !blocked(e.x, e.z, hero.x, hero.z);
}
// is the carver facing it?
const watched = (e, {dx, dz, d}) => d < 13 && -(Math.sin(hero.yaw) * dx + Math.cos(hero.yaw) * dz) / d > 0.2 && !blocked(e.x, e.z, hero.x, hero.z);

/* ---------- finding the way ---------- */
// Where there is room to stand, in squares of one step. Then a map of how many steps it is to one spot from everywhere else,
// so the dead can walk around a wall instead of into it
const AROUND = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];
export function survey() {
  const {x0, x1, z0, z1} = R.bounds, w = Math.ceil(x1 - x0), h = Math.ceil(z1 - z0), free = new Uint8Array(w * h), p = {};
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    const x = p.x = x0 + i + 0.5, z = p.z = z0 + j + 0.5;
    pushOut(p, 0.42, R.colliders);
    free[j * w + i] = Math.hypot(p.x - x, p.z - z) < 0.12 ? 1 : 0;
  }
  R.grid = {w, h, free, x0, z0};
  R.way = {t: -9, steps: null};
}
const square = (x, z) => { const g = R.grid; return Math.min(g.h - 1, Math.max(0, Math.floor(z - g.z0))) * g.w + Math.min(g.w - 1, Math.max(0, Math.floor(x - g.x0))); };
export function stepsTo(x, z) {
  const {w, h, free} = R.grid, steps = new Int16Array(w * h).fill(-1), line = new Int32Array(w * h);
  let at = 0, end = 1;
  line[0] = square(x, z); steps[line[0]] = 0;
  while (at < end) {
    const c = line[at++], i = c % w, j = (c - i) / w;
    for (const [a, b] of AROUND) {
      const x1 = i + a, z1 = j + b, n = z1 * w + x1;
      if (x1 < 0 || z1 < 0 || x1 >= w || z1 >= h || steps[n] >= 0 || !free[n] || (a && b && (!free[j * w + x1] || !free[z1 * w + i]))) continue;
      steps[n] = steps[c] + 1;
      line[end++] = n;
    }
  }
  return steps;
}
function toHero() { if (R.t - R.way.t > 0.45 || !R.way.steps) R.way = {t: R.t, steps: stepsTo(hero.x, hero.z)}; return R.way.steps; }
function nextStep(e, steps) {   // two squares along the way, or null when it is already there or walled in
  const g = R.grid;
  let c = square(e.x, e.z), moved = false;
  for (let n = 0; n < 2; n++) {
    const i = c % g.w, j = (c - i) / g.w;
    let best = -1, least = steps[c] >= 0 ? steps[c] : 1e9;
    for (const [a, b] of AROUND) {
      const x1 = i + a, z1 = j + b, k = z1 * g.w + x1;
      if (x1 < 0 || z1 < 0 || x1 >= g.w || z1 >= g.h || steps[k] < 0 || steps[k] >= least || (a && b && (!g.free[j * g.w + x1] || !g.free[z1 * g.w + i]))) continue;
      best = k; least = steps[k];
    }
    if (best < 0) break;
    c = best; moved = true;
  }
  return moved ? {x: g.x0 + c % g.w + 0.5, z: g.z0 + Math.floor(c / g.w) + 0.5} : null;
}
// a place to come from: so many steps away, where the carver cannot see it happen
export function outOfSight(least, most) {
  const steps = toHero(), g = R.grid, from = [];
  for (let c = 0; c < steps.length; c++) {
    if (steps[c] < least || steps[c] > most) continue;
    const x = g.x0 + c % g.w + 0.5, z = g.z0 + Math.floor(c / g.w) + 0.5;
    if (!inView(x, z, 2) && Math.hypot(x - R.exit.x, z - R.exit.z) > 7) from.push({x, z});
  }
  return from.length ? pick(from) : null;
}

/* ---------- walking ---------- */
function stepToward(e, tx, tz, sp, dt, look) {   // look: keep facing that point instead of where it is going
  const dx = tx - e.x, dz = tz - e.z, d = Math.hypot(dx, dz) || 0.001;
  const face = look ? Math.atan2(look.x - e.x, look.z - e.z) : Math.atan2(dx, dz);
  if (e.held > 0) { e.yaw = turn(e.yaw, face, dt * 5); e.actor.play('Idle_Combat', {speed: 1.7}); return; }   // it pulls, and goes nowhere
  const px = e.x, pz = e.z, go_ = Math.min(sp * dt, d);
  e.x += dx / d * go_; e.z += dz / d * go_;
  pushOut(e, e.k.body - 0.07, R.colliders);
  // slide around whatever is in the way
  if (Math.hypot(e.x - px, e.z - pz) < go_ * 0.35) {
    e.x += -dz / d * e.side * go_; e.z += dx / d * e.side * go_;
    pushOut(e, 0.45, R.colliders);
    if (Math.hypot(e.x - px, e.z - pz) < go_ * 0.2) e.side = -e.side;
  }
  e.yaw = turn(e.yaw, face, dt * 9);
  e.actor.play(e.k.walk, {speed: sp / e.k.ref});
}
function follow(e, steps, tx, tz, sp, dt) { const p = nextStep(e, steps); stepToward(e, p ? p.x : tx, p ? p.z : tz, sp, dt); }
const come = (e, sp, dt) => follow(e, toHero(), hero.x, hero.z, sp, dt);

/* ---------- warnings on the ground before a blow lands ---------- */
const teleMat = opacity => new THREE.MeshBasicMaterial({color: '#ff3b2f', transparent: true, opacity, depthWrite: false, side: THREE.DoubleSide});
function telegraph(e, m) {   // the whole shape, and inside it one that grows until the blow falls
  const geo = m.how === 'arc' ? new THREE.CircleGeometry(m.reach, 22, -Math.PI / 2 - m.wide, m.wide * 2).rotateX(-Math.PI / 2)
    : m.how === 'dash' ? new THREE.PlaneGeometry(m.broad || 1.2, m.len).rotateX(-Math.PI / 2).translate(0, 0, m.len / 2)
      : new THREE.CircleGeometry(m.radius, 32).rotateX(-Math.PI / 2);
  const g = new THREE.Group(), edge = new THREE.Mesh(geo, teleMat(0.16)), fill = new THREE.Mesh(geo, teleMat(0.36));
  edge.renderOrder = fill.renderOrder = 2;
  fill.position.y = 0.01;
  g.add(edge, fill);
  R.root.add(g);
  const t = {g, fill, edge, how: m.how, ahead: m.ahead || 0};
  R.teles.push(t);
  e.tele = t;
  aimTele(e, 0);
}
function aimTele(e, u) {
  const t = e.tele, at = t.how === 'mark' ? e.at : {x: e.x + e.dir.x * t.ahead, z: e.z + e.dir.z * t.ahead};
  t.g.position.set(at.x, 0.07, at.z);
  t.g.rotation.y = Math.atan2(e.dir.x, e.dir.z);
  if (t.how === 'dash') t.fill.scale.set(1, 1, Math.max(0.02, u)); else t.fill.scale.setScalar(Math.max(0.02, u));
}
export function dropTele(t) { t.g.parent && t.g.parent.remove(t.g); t.edge.geometry.dispose(); t.edge.material.dispose(); t.fill.material.dispose(); }
export function endTele(e) { if (e.tele) { dropTele(e.tele); R.teles.splice(R.teles.indexOf(e.tele), 1); e.tele = null; } }

/* ---------- what abilities do to them ---------- */
export function blind(e, seconds) {
  if (!awake(e)) notice(e, true);
  endTele(e);
  go(e, 'blind', seconds * e.k.stout);
  e.actor.play('Idle_Combat', {speed: 0.4});
}
export function grip(e, seconds) {
  if (!awake(e)) notice(e);
  e.held = Math.max(e.held, seconds * e.k.stout);
  e.kx = e.kz = 0;
  if (e.state === 'dash' || e.state === 'hop' || (e.state === 'windup' && e.move.how === 'dash')) { endTele(e); go(e, 'recover', 0.4); e.actor.play('Idle_Combat'); }
}

/* ---------- striking ---------- */
function choose(e, d) {   // what can be thrown from here. The same thing twice running is less likely
  const all = [];
  let sum = 0;
  for (const [n, w] of Object.entries(e.k.moves)) {
    const m = MOVES[n];
    if (d < (m.from || 0) || d > m.to || (e.held > 0 && m.how === 'dash')) continue;   // held by the feet, there is nothing to push off from
    all.push([n, n === e.last ? w * 0.4 : w]);
    sum += all[all.length - 1][1];
  }
  let x = Math.random() * sum;
  for (const [n, w] of all) if ((x -= w) <= 0) return n;
  return null;
}
function startAttack(e, name) {
  const m = MOVES[name], dx = hero.x - e.x, dz = hero.z - e.z, d = Math.hypot(dx, dz) || 0.001;
  go(e, 'windup', m.wind);
  e.move = m; e.last = name; e.hit = false;
  e.dir.x = dx / d; e.dir.z = dz / d;
  e.at = m.how === 'mark' ? {x: hero.x, z: hero.z} : null;
  e.swing = e.actor.play(m.clip, {once: true, speed: 0, fade: 0.08, restart: true});
  speak(e, e.k.cry);
  if (m.how !== 'orb') telegraph(e, m);
}
function rest(e, m) {
  go(e, 'recover', m.rest);
  e.cd = rand(e.k.cd[0], e.k.cd[1]);
  if (m.then && Math.random() < m.then[1] && Math.hypot(hero.x - e.x, hero.z - e.z) < (MOVES[m.then[0]].len || 3.2) && R.hp > 0) startAttack(e, m.then[0]);
}
function hop(e, x, z, speed, after) {   // a jump out of the way. after: what it does the moment it lands
  const d = Math.hypot(x, z) || 1;
  endTele(e);
  go(e, 'hop', 0.24);
  e.vx = x / d * speed; e.vz = z / d * speed; e.after = after || null;
  e.actor.play('Dodge_Forward', {once: true, speed: 1.8, fade: 0.04, restart: true});
}
function strike(e) {
  const m = e.move, dx = hero.x - e.x, dz = hero.z - e.z, d = Math.hypot(dx, dz) || 0.001, big = e.k.weight > 2, dmg = e.dmg * (m.hurt || 1);
  endTele(e);
  if (e.swing) e.swing.timeScale = e.swing.getClip().duration * 0.55 / Math.min(0.6, m.wind);   // the follow-through
  if (m.sham) { const s = Math.random() < 0.5 ? 1 : -1; hop(e, e.dir.z * s - e.dir.x * 0.2, -e.dir.x * s - e.dir.z * 0.2, 9, m.sham); return; }
  if (m.how === 'dash') {
    go(e, 'dash', (m.len - 0.2 - (m.broad || 1.2) / 2) / m.speed);
    sfx('heave', {at: e, rate: e.kind === 'miller' ? 0.7 : 1});
    return;
  }
  if (m.how === 'arc') {
    sfx(big ? 'heave' : 'swing', {at: e, rate: 0.8});
    if (d < m.reach + 0.2 && (dx * e.dir.x + dz * e.dir.z) / d > Math.cos(m.wide + 0.05)) hurtHero(dmg);
  } else if (m.how === 'slam') {
    const cx = e.x + e.dir.x * m.ahead, cz = e.z + e.dir.z * m.ahead;
    if (Math.hypot(hero.x - cx, hero.z - cz) < m.radius + 0.15) hurtHero(dmg);
    spray(cx, 0.2, cz, '#8b7a64', big ? 34 : 20, big ? 5.5 : 4);
    if (big) { sfx('thud', {at: e, rate: e.kind === 'miller' ? 0.8 : 1}); shake(0.45); }
  } else if (m.how === 'mark') {
    if (Math.hypot(hero.x - e.at.x, hero.z - e.at.z) < m.radius + 0.1) hurtHero(dmg);
    spray(e.at.x, 0.2, e.at.z, '#c79bff', 16, 5); spray(e.at.x, 0.2, e.at.z, '#5b4636', 14, 4.4);
    sfx('bolt', {at: e.at, rate: 0.7}); sfx('thud', {at: e.at, rate: 1.4, vol: 0.4});
  } else for (let i = 0; i < (m.fan || 1); i++) {
    const a = Math.atan2(e.dir.x, e.dir.z) + (i - ((m.fan || 1) - 1) / 2) * 0.36, sx = Math.sin(a), sz = Math.cos(a);
    const o = new THREE.Mesh(new THREE.SphereGeometry(0.28, 10, 8), new THREE.MeshBasicMaterial({color: '#e8b8ff'}));
    o.add(glow(0, 0, 0, 1.9, '#a55cff', 0.9));
    o.position.set(e.x + sx * 0.8, 1.15, e.z + sz * 0.8);
    R.root.add(o);
    R.orbs.push({m: o, vx: sx * 6.4, vz: sz * 6.4, life: 2.2, dmg});
  }
  rest(e, m);
}
// a lunge is coming at them: the nimble ones may step aside
export function flinch(dx, dz) {
  for (const e of R.enemies) {
    if (!e.k.dodge || e.wary > 0 || e.held > 0 || !['chase', 'recover', 'windup'].includes(e.state)) continue;
    const x = e.x - hero.x, z = e.z - hero.z, along = x * dx + z * dz, off = x * dz - z * dx;
    if (along < 1.2 || along > 5.6 || Math.abs(off) > 1.3) continue;
    e.wary = 3;
    if (Math.random() < e.k.dodge) hop(e, dz * (off < 0 ? -1 : 1), -dx * (off < 0 ? -1 : 1), 10, null);
  }
}

/* ---------- not finished yet ---------- */
// Cut down is not carved apart. A body left whole gets up again, unless a lunge, a fire or another cut ends it first
const RING = new THREE.RingGeometry(0.82, 0.95, 28).rotateX(-Math.PI / 2);
export const willRise = e => e.k.again && !e.risen && e.lost.size < 3 && Math.random() < R.night.again;
const FALLS = 1.68;   // how far behind its feet a body comes to rest
export function lieDown(e) {
  endTele(e);
  go(e, 'down', rand(5.5, 8.5));
  // from now on it is where it lies: that is where it can be finished, and where it gets up
  const x = e.x, z = e.z, sx = Math.sin(e.yaw) * FALLS * e.actor.group.scale.z, sz = Math.cos(e.yaw) * FALLS * e.actor.group.scale.z;
  for (let i = 0; i < 6; i++) { e.x -= sx / 6; e.z -= sz / 6; pushOut(e, e.k.body, R.colliders); }
  e.lag = {x: x - e.x, z: z - e.z, sx, sz};   // the fall itself starts from its feet, and slides clear if there was a wall behind
  e.hp = 0.01; e.held = e.burn = e.kx = e.kz = 0; e.risen++;
  e.actor.play('Death_C_Skeletons', {once: true, speed: 1.5, fade: 0.08, restart: true});
  e.ring = new THREE.Mesh(RING, teleMat(0));
  e.ring.position.set(e.x, 0.06, e.z);
  e.ring.userData.shared = true;
  R.root.add(e.ring);
}
function dropRing(e) { if (e.ring) { e.ring.parent && e.ring.parent.remove(e.ring); e.ring.material.dispose(); e.ring = null; } }

/* ---------- scarecrows ---------- */
function stirHusk(e) {   // it has been touched, or it has reached you: no more pretending
  go(e, 'alert'); e.t = 0.2; e.hx = e.x; e.hz = e.z; e.hunter = true;
  sfx('snarl', {at: e, rate: 0.62});
}

/* ---------- what each of them is doing ---------- */
const turns = () => R.enemies.reduce((n, o) => n + (!o.name && (o.state === 'windup' || o.state === 'dash')), 0);
function giveUp(e, d) {
  if (e.hunter) { if (d > 15 || e.unseen > 5) { go(e, 'hunt'); return true; } return false; }
  if (e.stops) { if (d > 20 || e.unseen > 7) { go(e, 'rounds'); return true; } return false; }
  const far = Math.hypot(e.x - e.hx, e.z - e.hz);
  if (!((far > 19 && d > 6) || d > 22 || e.unseen > 6)) return false;
  go(e, 'return');
  if (e.kind === 'miller') bossMusic(false);
  return true;
}
const MIND = {   // the ones with names have ideas of their own
  sexton(e, s) {   // he digs himself in and comes up under you
    if (e.dug === undefined) { e.dug = 0; e.digAt = R.t + rand(9, 13); }
    if (!(e.hp < e.maxHp * (0.7 - 0.3 * e.dug) || R.t > e.digAt) || e.held > 0 || s.d > 11) return false;
    e.dug++; e.digAt = R.t + rand(11, 15);
    const a = e.actor.play('Spawn_Ground_Skeletons', {once: true, speed: -2.2, fade: 0.08, restart: true});
    a.time = a.getClip().duration;
    go(e, 'sink', 0.75);
    sfx('dig', {at: e}); sfx('dig', {at: e, wait: 0.3});
    return true;
  },
  carver(e, s) {   // he breaks off to come again from the dark, and he has a tonic left
    if (!e.slipped && e.hp < e.maxHp * 0.6) { e.slipped = true; const to = outOfSight(13, 24); if (to) { e.to = to; e.way = stepsTo(to.x, to.z); go(e, 'slip', 7); sfx('lunge', {at: e, rate: 0.8}); return true; } }
    if (!e.drank && e.hp < e.maxHp * 0.35 && s.d > 2.6) { e.drank = true; go(e, 'drink', 1.5); e.actor.play('Use_Item', {once: true, speed: 1, restart: true}); sfx('drink', {at: e}); return true; }
    return false;
  },
  miller(e) {
    if (e.summoned || e.hp >= e.maxHp * 0.5) return false;
    e.summoned = true;
    say('"Draw your lots."', e.x, e.k.height, e.z, 'bad');
    sfx('toll'); sfx('miller', {at: e, wait: 0.4});
    for (const sx of [-1, 1]) makeEnemy('minion', e.x + sx * 3.2, e.z + 2, {state: 'rise'});
    return false;
  },
};
const DOING = {
  sleep(e, s) { if (!s.over && s.d < (hero.sneak ? 1.5 : 3.2) * (1 - R.st.quiet) * R.night.rouse) getUp(e); },
  wake(e) { if (e.t >= e.dur) go(e, 'chase'); },
  rise(e) { if (e.t >= e.dur) go(e, 'chase'); },
  guard(e, s) { if (!s.over && sees(e, s)) notice(e); else e.actor.play('Idle_Combat'); },
  patrol(e, s) {
    if (!s.over && sees(e, s)) { notice(e); return; }
    const [tx, tz] = e.leg ? e.to : [e.hx, e.hz];
    stepToward(e, tx, tz, e.k.speed * 0.42, s.dt);
    if (Math.hypot(tx - e.x, tz - e.z) < 0.7) e.leg = 1 - e.leg;
  },
  seek(e, s) {   // it heard something: go and look, stand a while, go back
    if (!s.over && sees(e, s)) { notice(e); return; }
    if (e.look > 0 || Math.hypot(e.sx - e.x, e.sz - e.z) < 1.1 || e.t > 9) {
      e.look += s.dt; e.yaw += Math.sin(e.look * 2.2) * s.dt * 1.8; e.actor.play('Idle_Combat');
      if (e.look > 2.4) go(e, e.stops ? 'rounds' : 'return');
    } else stepToward(e, e.sx, e.sz, e.k.speed * 0.62, s.dt);
  },
  return(e, s) {
    if (!s.over && s.d < 4 && sees(e, s)) { go(e, 'chase'); if (e.kind === 'miller') bossMusic(true); return; }
    if (!e.back) e.back = stepsTo(e.hx, e.hz);
    follow(e, e.back, e.hx, e.hz, e.k.speed, s.dt);
    e.hp = Math.min(e.maxHp, e.hp + e.maxHp * s.dt * 0.2);
    if (Math.hypot(e.hx - e.x, e.hz - e.z) < 0.8) { go(e, e.to ? 'patrol' : 'guard'); e.back = null; }
  },
  alert(e, s) {
    e.yaw = turn(e.yaw, Math.atan2(s.dx, s.dz), s.dt * 12);
    if (e.t > 0.4) go(e, 'chase');
  },
  stagger(e) { if (e.t > 0.42) go(e, 'chase'); },
  blind(e) { if (e.t >= e.dur) go(e, 'chase'); },
  recover(e, s) {
    if (e.t < e.dur) return;
    go(e, 'chase'); e.actor.play('Idle_Combat');
    if (e.k.dodge && !(e.held > 0) && s.d < 3 && Math.random() < 0.55) hop(e, -s.dx + s.dz * e.side * 0.6, -s.dz - s.dx * e.side * 0.6, 9, null);   // in, a stab, and out again
  },
  hop(e, s) {
    e.x += e.vx * s.dt; e.z += e.vz * s.dt;
    pushOut(e, 0.4, R.colliders);
    e.yaw = turn(e.yaw, Math.atan2(e.vx, e.vz), s.dt * 14);
    if (e.t < e.dur) return;
    if (e.after && R.hp > 0) startAttack(e, e.after); else { go(e, 'chase'); e.actor.play('Idle_Combat'); }
  },
  windup(e, s) {
    const m = e.move, u = Math.min(1, e.t / e.dur);
    if (u < (m.aim || 0.45)) { e.dir.x = s.dx / s.d; e.dir.z = s.dz / s.d; }
    e.yaw = turn(e.yaw, Math.atan2(e.dir.x, e.dir.z), s.dt * 12);
    e.swing.time = e.swing.getClip().duration * 0.55 * (!m.hold ? u : u < 0.3 ? u * 1.7 : u < 0.8 ? 0.51 + (u - 0.3) * 0.06 : 0.54 + (u - 0.8) * 2.3);
    if (e.tele) aimTele(e, u);
    if (u >= 1) strike(e);
  },
  dash(e) {
    const m = e.move, dt = Math.max(0, e.stepped - Math.max(0, e.t - e.dur));   // a slow frame must not carry it past the end of what was drawn
    e.x += e.dir.x * m.speed * dt; e.z += e.dir.z * m.speed * dt;
    pushOut(e, e.k.body - 0.05, R.colliders);
    const ahead = (hero.x - e.x) * e.dir.x + (hero.z - e.z) * e.dir.z > 0;   // it cannot run down what is behind it
    if (!e.hit && ahead && Math.hypot(hero.x - e.x, hero.z - e.z) < 0.4 + (m.broad || 1.2) / 2) { e.hit = true; hurtHero(e.dmg * m.hurt); }
    if (e.t >= e.dur) rest(e, m);
  },
  // cut down, not carved apart
  down(e) {
    const left = e.dur - e.t;
    e.ring.material.opacity = 0.3 + 0.4 * (e.t / e.dur) * (0.6 + 0.4 * Math.sin(e.t * (left < 2 ? 14 : 6)));
    if (e.t > 1.2) R.events.once('down');
    if ((e.twitch -= e.stepped) < 0) { e.twitch = left < 2 ? 0.3 : rand(0.8, 1.8); e.shiver = 0.22; spray(e.x, 0.2, e.z, '#8b7a64', 3, 1.7); sfx('crack', {at: e, vol: 0.35, rate: 1.3}); }
    if (left > 0) return;
    dropRing(e);
    e.hp = e.maxHp * 0.6;
    getUp(e, 2.1, 0);   // no blend: the two clips lie in different places, and it lies in the same one
  },
  // under loose earth, waiting for a footstep
  under(e, s) {
    if (s.over) return;
    if (s.d < (hero.sneak ? 0.9 : 2.2)) {
      go(e, 'burst', MOVES.burst.wind); e.move = MOVES.burst; e.dir.x = 0; e.dir.z = 1;
      telegraph(e, e.move);
      sfx('burrow', {at: e});
    } else if (s.d < 9 && (e.twitch -= s.dt) < 0) { e.twitch = rand(1.5, 3); e.shiver = 0.3; spray(e.x, 0.1, e.z, '#5b4636', 4, 1.7); sfx('scratch', {at: e}); }
  },
  burst(e, s) {
    e.shiver = 0.2;
    if (e.tele) aimTele(e, Math.min(1, e.t / e.dur));
    if (Math.random() < s.dt * 30) spray(e.x + rand(-1, 1), 0.1, e.z + rand(-1, 1), '#5b4636', 2, 2.6);
    if (e.t < e.dur) return;
    e.swing = null;
    strike(e);
    if (e.earth) { R.root.remove(e.earth); e.earth = null; }
    e.cd = rand(0.2, 0.7);
    climb(e, 2.6);
  },
  sink(e) {
    if (Math.random() < e.stepped * 30) spray(e.x, 0.2, e.z, '#5b4636', 3, 3);
    if (e.t < e.dur) return;
    go(e, 'burrow', rand(1.9, 3.1));
    e.earth = dig(e);
  },
  burrow(e, s) {   // earth on the move, straight for you
    if (s.d > 0.5) { e.x += s.dx / s.d * 4.9 * s.dt; e.z += s.dz / s.d * 4.9 * s.dt; pushOut(e, 0.5, R.colliders); }
    e.earth.position.set(e.x, 0, e.z); e.shiver = 0.2;
    if (Math.random() < s.dt * 24) spray(e.x, 0.1, e.z, '#5b4636', 2, 2.4);
    if ((e.twitch -= s.dt) < 0) { e.twitch = 0.32; sfx('burrow', {at: e}); }
    if (e.t < e.dur && !(e.t > 0.9 && s.d < 0.7)) return;
    go(e, 'burst', MOVES.spade.wind); e.move = MOVES.spade; e.dir.x = 0; e.dir.z = 1;
    telegraph(e, e.move);
  },
  still(e, s) {   // stands like a post until you look away
    e.frozen = true;
    if (s.over || (!e.near && s.d > 10)) return;
    e.near = true;
    if (s.d > 17) return;
    if (watched(e, s)) {
      if (e.moved > 0.4) { sfx('creak', {at: e}); if (s.d < 5 && !R.told) { R.told = true; say('It was not there before.', e.x, 2.8, e.z, 'bad'); } }
      e.moved = 0;
      return;
    }
    e.moved = (e.moved || 0) + s.dt;
    if (e.moved < 0.25) return;   // a glance over the shoulder will not catch it
    come(e, e.k.speed * 1.25, s.dt);
    if ((e.jerk = (e.jerk || 0) + s.dt) > 0.13) { e.actor.mixer.update(e.jerk); e.jerk = 0; }   // it moves in fits
    if (s.d < 1.7) { e.frozen = false; stirHusk(e); go(e, 'chase'); e.cd = 0; }
  },
  rounds(e, s) {   // from grave to grave, all night
    if (!s.over && sees(e, s)) { notice(e, true); return; }
    const [x, z] = e.stops[e.stop % e.stops.length];
    if (!e.way || e.wayTo !== e.stop) { e.way = stepsTo(x, z); e.wayTo = e.stop; }
    follow(e, e.way, x, z, e.k.speed * 0.5, s.dt);
    if (Math.hypot(x - e.x, z - e.z) < 1 || e.t > 40) go(e, 'digging', rand(5, 8));
  },
  digging(e, s) {
    if (!s.over && sees(e, s)) { notice(e, true); return; }
    const digs = e.kind === 'sexton';
    e.actor.play(digs ? '1H_Melee_Attack_Chop' : 'Interact', {speed: 0.75});
    if (digs && (e.twitch -= s.dt) < 0) { e.twitch = 1.45; sfx('dig', {at: e, vol: 1.6}); spray(e.x + Math.sin(e.yaw), 0.2, e.z + Math.cos(e.yaw), '#5b4636', 10, 2.6); }
    if (e.t < e.dur) return;
    if (digs && (e.planted = e.planted || 0) < 2 && s.d > 5) { e.planted++; makeEnemy('minion', e.x + Math.sin(e.yaw) * 1.2, e.z + Math.cos(e.yaw) * 1.2, {state: 'under'}); }   // he puts them back. They do not stay
    e.stop++;
    go(e, 'rounds');
  },
  hunt(e, s) {   // it knows where you are
    if (s.over) { e.actor.play('Idle_Combat'); return; }
    if (s.d < 8 && !blocked(e.x, e.z, hero.x, hero.z)) { go(e, 'chase'); e.unseen = 0; if (e.name && !e.met) { e.met = true; say('!', e.x, e.k.height + 0.3, e.z, 'bad'); sfx('dread'); sfx('scream', {at: e, wait: 0.2}); } return; }
    come(e, e.k.speed * 0.95, s.dt);
    if (e.t > 3) {   // caught on something: come from somewhere else instead, if nobody is looking
      if (Math.hypot(e.x - (e.wx || 0), e.z - (e.wz || 0)) < 1.2 && !inView(e.x, e.z, 2)) { const to = outOfSight(12, 22); if (to) { e.x = to.x; e.z = to.z; } }
      e.wx = e.x; e.wz = e.z; e.t = 0;
    }
  },
  slip(e, s) {   // away into the dark
    follow(e, e.way, e.to.x, e.to.z, e.k.speed * 1.35, s.dt);
    if (e.t < e.dur && Math.hypot(e.to.x - e.x, e.to.z - e.z) > 1.4) return;
    go(e, 'hidden', rand(4, 8));
  },
  hidden(e) {
    if (e.t < e.dur) return;
    const to = outOfSight(10, 18);
    if (to) { e.x = to.x; e.z = to.z; }
    go(e, 'hunt'); e.met = false;
  },
  drink(e) { if (e.t >= e.dur) { e.hp = Math.min(e.maxHp, e.hp + e.maxHp * 0.3); spray(e.x, 1.5, e.z, '#7ee08a', 16, 2); go(e, 'chase'); } },
  chase(e, s) {
    const k = e.k, {dx, dz, d, dt} = s;
    if (s.over) { e.actor.play('Idle_Combat'); return; }
    const clear = !blocked(e.x, e.z, hero.x, hero.z);
    e.unseen = clear ? 0 : e.unseen + dt;
    if (giveUp(e, d) || (MIND[e.kind] && MIND[e.kind](e, s))) return;
    const mine = e.name || turns() < 2;   // no more than two come at once. The others wait, and get around behind you
    if (clear && e.cd <= 0 && mine && inView(e.x, e.z, -0.4)) { const m = choose(e, d); if (m) { startAttack(e, m); return; } }
    if (!clear || d > 9) { come(e, k.speed * e.phase, dt); return; }
    if ((e.sideT -= dt) < 0) { e.sideT = rand(1.2, 3.4); if (Math.random() < 0.4) e.side = -e.side; }
    const ring = e.cd <= 0.25 && mine && k.ring < 5 ? 0.9 : k.ring, ax = dz / d * e.side, az = -dx / d * e.side;
    if (d > ring + 0.5) { const bow = Math.min(2.2, Math.max(0, d - 2.4)); stepToward(e, hero.x + ax * bow, hero.z + az * bow, k.speed * e.phase, dt); }   // not in a straight line
    else if (d < ring - 1.2 && k.ring > 3) stepToward(e, e.x - dx + ax * d * 0.6, e.z - dz + az * d * 0.6, k.speed * 0.8, dt, hero);
    else if (ring > 1) stepToward(e, e.x + ax * 2 + dx * 0.1 * (d - ring), e.z + az * 2 + dz * 0.1 * (d - ring), k.speed * 0.5, dt, hero);
    else { e.actor.play('Idle_Combat'); e.yaw = turn(e.yaw, Math.atan2(dx, dz), dt * 8); }
  },
};
export function updateEnemy(e, dt) {
  const dx = hero.x - e.x, dz = hero.z - e.z;
  e.t += dt; e.cd -= dt; e.wary -= dt; e.stepped = dt;
  e.held = Math.max(0, e.held - dt); e.burn = Math.max(0, e.burn - dt);
  e.frozen = false;
  if (e.state !== 'sleep' && e.state !== 'down' && e.state !== 'still' && !buried(e) && (e.voice -= dt) <= 0) { e.voice = rand(5, 12); speak(e, e.k.voice, awake(e) ? 0.8 : 0.55); }
  DOING[e.state](e, {dx, dz, d: Math.hypot(dx, dz) || 0.001, dt, over: R.hp <= 0 || R.over});
}

/* ---------- on the screen ---------- */
export function showEnemy(e, near, dt) {
  const g = e.actor.group;
  g.visible = near && !(buried(e) && e.state !== 'sink');
  if (e.earth) e.earth.position.y = e.shiver > 0 ? rand(0, 0.07) : 0;
  if (e.lamp) {
    const on = !buried(e);
    e.lamp.x = e.x + Math.sin(e.yaw + 0.6) * 0.7; e.lamp.z = e.z + Math.cos(e.yaw + 0.6) * 0.7; e.lamp.i = on ? 15 : 0;
    e.lamp.glow.position.set(e.lamp.x, 1.1, e.lamp.z); e.lamp.glow.visible = on;
  }
  e.shiver = Math.max(0, (e.shiver || 0) - dt);
  if (!g.visible) return;
  const s = e.state === 'down' && e.shiver > 0 ? 0.05 : 0, u = e.state === 'down' ? Math.min(1, e.t / 0.7) : 0;
  g.position.set(e.x + rand(-s, s), 0, e.z + rand(-s, s));
  if (e.state === 'down') { g.position.x += e.lag.x + (e.lag.sx - e.lag.x) * u; g.position.z += e.lag.z + (e.lag.sz - e.lag.z) * u; }
  g.rotation.y = e.yaw + rand(-s, s) * 2;
  if (!e.frozen) e.actor.mixer.update(dt);
  e.flash = Math.max(0, e.flash - dt);
  const glowing = e.actor.mat.emissive;
  if (e.flash > 0) glowing.setRGB(0.32, 0.09, 0.04);
  else if (e.burn > 0) glowing.setRGB(0.17, 0.055 + 0.03 * Math.sin(R.t * 23 + e.phase * 40), 0);
  else if (e.state === 'blind') glowing.setRGB(0.13, 0.08, 0.02);
  else glowing.setRGB(0, 0, 0);
}
export function putAway(e) {   // everything it brought besides its body
  endTele(e); dropRing(e);
  if (e.earth) { e.earth.parent && e.earth.parent.remove(e.earth); e.earth = null; }
  if (e.lamp) { const i = R.lights.indexOf(e.lamp); if (i >= 0) R.lights.splice(i, 1); e.lamp.glow.parent && e.lamp.glow.parent.remove(e.lamp.glow); e.lamp.glow.material.dispose(); e.lamp = null; }
}
