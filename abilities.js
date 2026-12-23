// What the abilities do in a raid. Their names, cooldowns and strength are in skills.js.
import {THREE, V3, CHARS, TEX, canvasTexture, prop, glow, blob, rand, clamp, calm, say, spray, stain, slash, shake} from './core.js';
import {G} from './items.js';
import {SKILLS, rank} from './skills.js';
import {hero} from './hero.js';
import {R, blocked, hurtEnemy, bake} from './raid.js';
import {awake, hittable, girth, blind, grip} from './dead.js';
import {sfx, hold} from './audio.js';

// cd: seconds until each ability is back. busy: the hands are taken, so the blade waits
export const fresh = () => ({cd: {}, busy: 0, flash: 0, spin: null, bits: [], flasks: [], fires: [], graves: [], rings: [], ward: null});
export const waitFor = id => R.arts.cd[id] || 0;
export const fullWait = id => SKILLS[id].cd * R.st.cool;

/* ---------- shapes, made once and shared ---------- */
const flameGeo = new THREE.PlaneGeometry(1, 1).translate(0, 0.44, 0);
const flameMat = new THREE.MeshBasicMaterial({transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, map: canvasTexture(128, g => {
  g.globalCompositeOperation = 'lighter';
  for (let i = 0; i <= 26; i++) {   // soft dabs, narrowing toward the tip
    const u = i / 26, y = 104 - u * 92, r = 34 * (1 - u) ** 0.75 * (0.6 + 0.4 * Math.sin(Math.min(1, u * 5) * Math.PI / 2)) + 3;
    for (const [size, colour, a] of [[1, '255,64,12', 0.1], [0.62, '255,96,18', 0.1], [0.34, '255,168,84', 0.13 * (1 - u)]]) {
      const x = 64 + Math.sin(u * 5) * 5 * u, gr = g.createRadialGradient(x, y, 0, x, y, r * size);
      gr.addColorStop(0, `rgba(${colour},${a})`); gr.addColorStop(1, `rgba(${colour},0)`);
      g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
    }
  }
})});
const FACE = THREE.MathUtils.degToRad(-53);   // the camera never turns, so a flame leaned back this far always faces it
const ringGeo = new THREE.RingGeometry(0.86, 1, 48).rotateX(-Math.PI / 2);
let armGeo = null, armMat = null;
function armShape() {   // an arm of the dead, standing on its shoulder with the hand up
  if (armGeo) return armGeo;
  let mesh = null;
  CHARS.minion.scene.updateMatrixWorld(true);
  CHARS.minion.scene.traverse(o => { if (!mesh && o.isMesh && /ArmRight/.test(o.name)) mesh = o; });
  const g = bake(mesh), box = new THREE.Box3().setFromBufferAttribute(g.attributes.position), mid = box.getCenter(new V3());
  g.translate(-mid.x, -mid.y, -mid.z);
  g.rotateZ(mid.x < 0 ? -Math.PI / 2 : Math.PI / 2);   // it rests pointing sideways, away from the body
  g.computeBoundingBox();
  const tall = g.boundingBox.max.y - g.boundingBox.min.y;
  g.translate(0, -g.boundingBox.min.y, 0);
  g.scale(2.1 / tall, 1.35 / tall, 2.1 / tall);   // a little thicker than life, to read from above
  armMat = new THREE.MeshLambertMaterial({map: TEX.bones, color: '#d8ccb0'});
  return armGeo = g;
}
const still = new THREE.Object3D();
still.rotation.order = 'YXZ';   // turn first, then lean that way
function many(geo, mat, list) {   // one mesh for many copies
  const m = new THREE.InstancedMesh(geo, mat, list.length);
  m.frustumCulled = false;
  m.userData.shared = true;
  R.root.add(m);
  return m;
}
const unclipped = s => { s.material.depthTest = false; return s; };   // a wide glow would otherwise be cut off by the ground
const shadow = (x, z, size) => { const b = blob(size); b.position.set(x, 0.05, z); b.userData.shared = true; R.root.add(b); return b; };
const drop = (o, free) => { R.root && R.root.remove(o); if (free) o.traverse(c => { if (c.isSprite) c.material.dispose(); if (c.isInstancedMesh) c.dispose(); }); };

/* ---------- where it goes ---------- */
// at the nearest of the dead, waking ones first. Without one, straight ahead
function target(range) {
  let best = null, least = 1e9;
  for (const e of R.enemies) {
    const d = Math.hypot(e.x - hero.x, e.z - hero.z), score = d + (awake(e) ? 0 : 20);
    if (d > range || score > least || !hittable(e) || blocked(hero.x, hero.z, e.x, e.z)) continue;
    least = score; best = e;
  }
  return best;
}
function spot(range, ahead) {
  const e = target(range);
  if (e) hero.yaw = Math.atan2(e.x - hero.x, e.z - hero.z);
  return e ? {x: e.x, z: e.z} : {x: hero.x + Math.sin(hero.yaw) * ahead, z: hero.z + Math.cos(hero.yaw) * ahead};
}
const deaf = new Set(['sleep', 'rise', 'down']);   // a flare or a hand on the ankle means nothing to these
const within = (x, z, r) => R.enemies.filter(e => hittable(e) && Math.hypot(e.x - x, e.z - z) < r + girth(e));
const act = (clip, speed, busy) => { hero.actor.play(clip, {part: 'up', once: true, speed, fade: 0.05, restart: true}); R.arts.busy = busy; };

/* ---------- the six ---------- */
const DO = {
  spin(power) {
    const A = R.arts;
    A.spin = {t: 0, turned: 0, from: hero.yaw, r: R.st.reach + 0.9, power, hit: new Set(), kills: 0, drawn: 0};
    act(R.st.w.two ? '2H_Melee_Attack_Slice' : 'Dualwield_Melee_Attack_Slice', 1.7, 0.5);
    sfx('spin');
  },
  splinter(count) {
    const e = target(9);
    if (e) hero.yaw = Math.atan2(e.x - hero.x, e.z - hero.z);
    act('Spellcast_Shoot', 2.2, 0.35);
    for (let i = 0; i < count; i++) {
      const a = hero.yaw + (i - (count - 1) / 2) * 0.17, o = prop('h-bone_A', 0.85);
      o.position.set(hero.x + Math.sin(a) * 0.5, 1.05, hero.z + Math.cos(a) * 0.5);
      o.rotation.set(Math.PI / 2, 0, -a);
      R.root.add(o);
      R.arts.bits.push({o, vx: Math.sin(a) * 17, vz: Math.cos(a) * 17, t: 0});
    }
    sfx('splinter');
  },
  flare(seconds) {
    const A = R.arts;
    act('Spellcast_Raise', 2.4, 0.4);
    A.flash = calm ? 0.3 : 1;
    const ring = new THREE.Mesh(ringGeo, new THREE.MeshBasicMaterial({color: '#ffdf9a', transparent: true, blending: THREE.AdditiveBlending, depthWrite: false}));
    ring.userData.shared = true;
    ring.position.set(hero.x, 0.09, hero.z);
    const light = unclipped(glow(hero.x, 1.7, hero.z, 2, '#ffe2a0', calm ? 0.35 : 0.9));
    R.root.add(ring, light);
    A.rings.push({ring, light, t: 0, r: 5.5, bright: light.material.opacity});
    for (const e of within(hero.x, hero.z, 5.5)) if (!deaf.has(e.state) && !blocked(hero.x, hero.z, e.x, e.z)) blind(e, seconds);
    sfx('flare');
  },
  oil(power) {
    const to = spot(7.5, 3.6), o = prop('h-lantern_standing', 0.55);
    act('1H_Melee_Attack_Chop', 2.3, 0.4);
    R.root.add(o);
    R.arts.flasks.push({o, x0: hero.x, z0: hero.z, x1: to.x, z1: to.z, t: 0, power});
    sfx('swing');
  },
  hands(seconds) {
    const {x, z} = spot(7.5, 3);
    act('Spellcast_Raise', 1.9, 0.5);
    const arms = Array.from({length: 11}, (_, i) => {   // they all reach for the middle
      const a = i * 2.4, d = Math.sqrt((i + 0.6) / 11) * 2.35, ax = Math.cos(a) * d + rand(-0.2, 0.2), az = Math.sin(a) * d + rand(-0.2, 0.2);
      return {x: x + ax, z: z + az, ry: Math.atan2(-ax, -az), lean: rand(0.25, 0.75), s: rand(0.75, 1.15), wait: rand(0, 0.16), p: rand(0, 6)};
    });
    const m = many(armShape(), armMat, arms), ground = shadow(x, z, 8);
    for (const a of arms) spray(a.x, 0.1, a.z, '#5b4636', 3, 2.8);
    R.arts.graves.push({x, z, m, ground, arms, t: 0, life: seconds, held: new Set()});
    shake(0.2);
    sfx('hands', {at: {x, z}});
  },
  ward(amount) {
    endWard();
    act('Spellcast_Raise', 2, 0.4);
    const g = new THREE.Group();
    for (let i = 0; i < 6; i++) g.add(prop(i % 2 ? 'h-bone_A' : 'h-bone_B', 1.05));
    g.add(unclipped(glow(0, 1, 0, 3.4, '#e8dcc0', 0.22)));
    R.root.add(g);
    R.arts.ward = {g, left: amount, full: amount, t: 0};
    sfx('ward');
  },
};
export function cast(slot) {
  const id = G.save.slots[slot], A = R.arts;
  if (!R.on || R.over || !id || !rank(id) || R.lunge || A.spin) return false;
  if (A.cd[id] > 0) { sfx('no', {vol: 0.5}); return false; }
  R.action = null; R.swing = null;
  DO[id](SKILLS[id].power[rank(id) - 1]);
  A.cd[id] = fullWait(id);
  return true;
}
export function refresh() { R.arts.cd = {}; }

/* ---------- the ward ---------- */
export function absorb(damage) {   // returns what still gets through
  const w = R.arts.ward;
  if (!w) return damage;
  const took = Math.min(w.left, damage);
  w.left -= took;
  spray(hero.x, 1.1, hero.z, '#e8dcc0', 9, 3.2);
  shake(0.12);
  if (w.left > 0) sfx('block'); else { sfx('shatter'); spray(hero.x, 1.1, hero.z, '#e8dcc0', 22, 4.2); say('the ward breaks', hero.x, 2.6, hero.z, 'bad'); endWard(); }
  return damage - took;
}
function endWard() { const w = R.arts.ward; if (w) { drop(w.g, true); R.arts.ward = null; } }

/* ---------- every frame ---------- */
export function update(dt) {
  const A = R.arts;
  A.busy = Math.max(0, A.busy - dt);
  A.flash = Math.max(0, A.flash - dt * 2.2);
  for (const id in A.cd) if (A.cd[id] > 0) { A.cd[id] = Math.max(0, A.cd[id] - dt); if (!A.cd[id] && !R.over && G.save.slots.includes(id)) sfx('ready'); }

  if (A.spin) {
    const s = A.spin;
    s.t += dt;
    const u = Math.min(1, s.t / 0.36), turned = u * (2 - u) * Math.PI * 2;
    hero.twist = turned;
    for (; s.drawn < turned; s.drawn += Math.PI / 2) slash(hero.x, hero.z, s.from + s.drawn, s.r);
    for (const e of within(hero.x, hero.z, s.r)) {
      const dx = e.x - hero.x, dz = e.z - hero.z, d = Math.hypot(dx, dz) || 0.001;
      const where = ((Math.atan2(dx, dz) - s.from) % 6.2832 + 6.2832) % 6.2832;
      if (s.hit.has(e) || where > turned + 0.5 || blocked(hero.x, hero.z, e.x, e.z)) continue;
      s.hit.add(e);
      if (hurtEnemy(e, s.power * R.st.dmg, dx / d, dz / d, true)) s.kills++;
    }
    if (u >= 1) { if (s.kills > 1) say(s.kills + ' in one turn', hero.x, 2.6, hero.z, 'good'); A.spin = null; hero.twist = 0; }
  }

  for (const b of A.bits) {
    const x = b.o.position.x, z = b.o.position.z, nx = x + b.vx * dt, nz = z + b.vz * dt;
    b.t += dt;
    if (b.t > 0.55 || blocked(x, z, nx, nz)) b.done = true;
    b.o.position.x = nx; b.o.position.z = nz;
    b.o.rotation.x += dt * 22;
    const e = b.done ? null : within(nx, nz, 0.5)[0];
    if (e) { b.done = true; hurtEnemy(e, 0.9 * R.st.dmg, b.vx / 17, b.vz / 17, false); }
    if (b.done) { spray(nx, 1, nz, '#e8dcc0', 5, 2.6); drop(b.o); }
  }
  A.bits = A.bits.filter(b => !b.done);

  for (const r of A.rings) {
    r.t += dt;
    const u = Math.min(1, r.t / 0.42), out = 1 - (1 - u) ** 3;
    r.ring.scale.setScalar(0.4 + r.r * out); r.ring.material.opacity = 0.95 * (1 - u);
    r.light.scale.setScalar(2 + 11 * out); r.light.material.opacity = r.bright * (1 - u);
    if (u >= 1) { r.done = true; r.ring.material.dispose(); drop(r.ring); drop(r.light, true); }
  }
  A.rings = A.rings.filter(r => !r.done);

  for (const f of A.flasks) {
    f.t += dt;
    const u = Math.min(1, f.t / 0.36);
    f.o.position.set(f.x0 + (f.x1 - f.x0) * u, 1.3 + Math.sin(u * Math.PI) * 1.5 - u * 1.2, f.z0 + (f.z1 - f.z0) * u);
    f.o.rotation.x += dt * 13;
    if (u >= 1) { f.done = true; drop(f.o); light(f.x1, f.z1, f.power); }
  }
  A.flasks = A.flasks.filter(f => !f.done);
  for (const f of A.fires) burn(f, dt);
  A.fires = A.fires.filter(f => !f.done);
  for (const g of A.graves) reach(g, dt);
  A.graves = A.graves.filter(g => !g.done);

  if (A.ward) {
    const w = A.ward;
    w.t += dt;
    const share = w.left / w.full, n = Math.ceil(share * 6);
    w.g.position.set(hero.x, 0, hero.z);
    w.g.children.forEach((o, i) => {
      if (i === 6) { o.material.opacity = 0.1 + 0.16 * share; return; }
      const a = w.t * 2.4 + i * Math.PI / 3;
      o.visible = i < n && (w.t < 8.5 || Math.sin(w.t * 18) > -0.2);   // it flickers before it goes
      o.position.set(Math.cos(a) * 1.25, 0.95 + Math.sin(w.t * 3 + i) * 0.14, Math.sin(a) * 1.25);
      o.rotation.set(0.25, -a, 0.3);
    });
    if (w.t >= 10) endWard();
  }
}

/* ---------- burning oil ---------- */
const FIRE = 2.3;
function light(x, z, power) {
  const flames = Array.from({length: 34}, (_, i) => {   // tall in the middle, licking at the rim
    const a = i * 2.4 + rand(-0.3, 0.3), d = Math.sqrt((i + 0.4) / 34) * FIRE * 0.92, tall = 1.3 - d / FIRE * 0.6;
    return {x: x + Math.cos(a) * d, z: z + Math.sin(a) * d, s: rand(1, 1.7), h: rand(1.3, 2.5) * tall, p: rand(0, 6.3)};
  });
  const m = many(flameGeo, flameMat, flames), ground = shadow(x, z, FIRE * 2.9), haze = unclipped(glow(x, 0.7, z, FIRE * 3.2, '#ff7a22', 0.5));
  R.root.add(haze);
  const lamp = {x, y: 1.5, z, i: 26, c: '#ff8a3a', glow: haze};
  R.lights.push(lamp);
  R.arts.fires.push({x, z, power, m, ground, haze, lamp, flames, t: 0, next: 0, hush: hold('fire', {at: {x, z}, vol: 0.9})});
  spray(x, 0.4, z, '#ffb13d', 26, 4.6);
  stain(x, z, FIRE * 0.8);
  shake(0.18);
  sfx('oil', {at: {x, z}});
}
function burn(f, dt) {
  f.t += dt;
  const k = clamp(Math.min(f.t * 5, (4.2 - f.t) * 2.2), 0, 1);
  f.flames.forEach((l, i) => {
    still.position.set(l.x + Math.sin(f.t * 5 + l.p) * 0.05, 0, l.z);
    still.rotation.set(FACE, 0, Math.sin(f.t * 7 + l.p) * 0.16);
    still.scale.set(l.s * k, l.h * k * (0.8 + 0.35 * Math.sin(f.t * 12 + l.p) + 0.15 * Math.sin(f.t * 29 + l.p * 3)), l.s * k);
    still.updateMatrix(); f.m.setMatrixAt(i, still.matrix);
  });
  f.m.instanceMatrix.needsUpdate = true;
  f.lamp.i = 26 * k;
  f.next -= dt;
  if (f.next <= 0 && f.t < 4) {   // four bites a second
    f.next = 0.25;
    spray(f.x + rand(-1.6, 1.6), 0.6, f.z + rand(-1.6, 1.6), '#ffb13d', 2, 3);
    for (const e of within(f.x, f.z, FIRE)) { hurtEnemy(e, f.power * R.st.dmg * 0.25, 0, 0, false, true); e.burn = 0.6; }
  }
  if (f.t >= 4.2) endFire(f);
}
function endFire(f) {
  f.done = true;
  f.hush();
  R.lights.splice(R.lights.indexOf(f.lamp), 1);
  drop(f.m, true); drop(f.ground); drop(f.haze, true);
}

/* ---------- grave hands ---------- */
function reach(g, dt) {
  g.t += dt;
  const left = g.life - g.t;
  g.arms.forEach((a, i) => {
    const up = clamp(Math.min((g.t - a.wait) * 6, left * 3), 0, 1);
    still.position.set(a.x, -1.3 * (1 - up), a.z);
    still.rotation.set(a.lean + Math.sin(g.t * 4 + a.p) * 0.2, a.ry + Math.sin(g.t * 2.3 + a.p) * 0.25, Math.cos(g.t * 3.4 + a.p) * 0.16);
    still.scale.setScalar(a.s);
    still.updateMatrix(); g.m.setMatrixAt(i, still.matrix);
  });
  g.m.instanceMatrix.needsUpdate = true;
  if (left > 0.1) for (const e of within(g.x, g.z, 2.5)) {   // whoever walks in is caught as well, once
    if (g.held.has(e) || deaf.has(e.state)) continue;
    g.held.add(e);
    grip(e, left);
  }
  if (left <= 0) { g.done = true; drop(g.m, true); drop(g.ground); }
}

/* ---------- leaving ---------- */
export function clear() {
  const A = R.arts;
  if (!A) return;
  for (const b of A.bits) drop(b.o);
  for (const f of A.flasks) drop(f.o);
  for (const r of A.rings) { r.ring.material.dispose(); drop(r.ring); drop(r.light, true); }
  for (const f of A.fires) endFire(f);
  for (const g of A.graves) { drop(g.m, true); drop(g.ground); }
  endWard();
  hero.twist = 0;
  R.arts = fresh();
}
