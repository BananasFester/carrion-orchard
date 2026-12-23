// The carver: model, carried weapon and walking.
import {Actor, CHARS, PROPS, scene, clamp, turn, pushOut} from './core.js';
import {WEAPONS} from './items.js';
import {sfx} from './audio.js';

// floor: which footstep to use. twist: extra turn on top of the heading, for the Reaping Turn
export const hero = {actor: null, x: 0, z: 0, yaw: Math.PI, twist: 0, moving: false, sneak: false, weapon: null, floor: 'step', stride: 0};
const LENT = {caster: ['Spellcast_Shoot', 'Spellcast_Raise']};   // moves the carver learned from the dead: every model shares one skeleton

export function spawnHero(x, z, yaw, weapon) {
  if (hero.actor) hero.actor.dispose();
  for (const [from, names] of Object.entries(LENT)) for (const n of names) CHARS.hero.clips[n] = CHARS[from].clips[n];
  hero.actor = new Actor('hero', {height: 2.05});
  Object.assign(hero, {x, z, yaw, twist: 0, moving: false, sneak: false, held: null, stride: 0});
  scene.add(hero.actor.group);
  equip(weapon);
  hero.actor.play('Idle', {part: 'lo', fade: 0});
  hero.actor.play('Idle', {part: 'up', fade: 0});
  place();
}
export function equip(weapon) {
  hero.weapon = weapon;
  const a = hero.actor;
  if (!a) return;
  const def = weapon ? WEAPONS[weapon.base] : WEAPONS.knives;
  for (const n of ['Knife', 'Knife_Offhand']) { const o = a.root.getObjectByName(n); if (o) o.visible = !def.model; }
  const hand = a.bone('handslotr');
  if (hero.held) { hero.held.parent.remove(hero.held); hero.held = null; }
  if (def.model && hand && PROPS[def.model]) {
    hero.held = PROPS[def.model].clone(true);
    hero.held.traverse(o => { o.userData.shared = true; });
    hand.add(hero.held);
  }
}
export function place() {
  hero.actor.group.position.set(hero.x, 0, hero.z);
  hero.actor.group.rotation.y = hero.yaw + hero.twist;
}
// stick is {x, y} with length up to 1; a light push walks, a full push runs
export function walk(dt, stick, speed, colliders, bounds, creep = 1) {
  const mag = Math.min(1, Math.hypot(stick.x, stick.y)), px = hero.x, pz = hero.z;
  hero.moving = mag > 0.12;
  hero.sneak = hero.moving && mag < 0.62;
  if (hero.moving) {
    const sp = speed * (hero.sneak ? 0.5 * creep : 0.6 + 0.4 * mag);
    hero.x += stick.x / mag * sp * dt;
    hero.z += stick.y / mag * sp * dt;
    hero.yaw = turn(hero.yaw, Math.atan2(stick.x, stick.y), dt * 14);
  }
  confine(colliders, bounds);
  hero.stride += Math.hypot(hero.x - px, hero.z - pz);
  if (hero.stride > (hero.sneak ? 1.05 : 1.6)) { hero.stride = 0; sfx(hero.floor, {vol: hero.sneak ? 0.35 : 1}); }
}
export function confine(colliders, bounds) {
  hero.x = clamp(hero.x, bounds.x0, bounds.x1);
  hero.z = clamp(hero.z, bounds.z0, bounds.z1);
  pushOut(hero, 0.38, colliders);
}
export function locomotion(speedScale = 1, busy = false) {
  const a = hero.actor;
  const want = !hero.moving ? 'Idle' : hero.sneak ? 'Walking_A' : 'Running_A';
  const speed = !hero.moving ? 1 : (hero.sneak ? 0.95 : 1.1) * speedScale;
  const wasDodge = a.cur.lo && a.cur.lo.getClip().name.startsWith('Dodge');
  a.play(want, {part: 'lo', speed, restart: wasDodge});
  if (!busy) a.play(want, {part: 'up', speed});
}
