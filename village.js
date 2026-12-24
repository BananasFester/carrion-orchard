// The village: walls, main gate, villagers, and everything you can move or build. What can be built, and what comes of it, is in build.js.
import {THREE, V3, $, rand, clamp, turn, scene, camera, view, renderer, Actor, MATS, TEX, ROOF, prop, bakeStatic, disposeTree, dropTexture, faint, forgetFaint, glow, blob,
  groundTexture, seeded, lightPool, lamp, aim, toScreen, spray, pushOut} from './core.js';
import {G, FOLK, ROOFS, persist, pay, canPay, wornGear} from './items.js';
import {BUILD_BY_ID, partsOf, wallsNow, landCost, nextCost, priceOf, refund, company, beside, liked, levelOf, saved, hands, planMet, SIDE} from './build.js';
import {burden, heap} from './things.js';
import {sfx} from './audio.js';
import {hero, spawnHero, walk, locomotion, place} from './hero.js';

export let WALL = wallsNow();   // it moves as the village grows. The gate stays where it is
const inside = () => ({x0: WALL.x0 + 1.1, x1: WALL.x1 - 1.1, z0: -18.2, z1: WALL.z1 - 1.1});

let root = null, items = [], folk = [], walls = [], lights = [], doors = null, doorOpen = 0, low = null, stamp = 0;
export const build = {on: false, ghost: null, sel: -1, cam: {x: 0, z: 0}, mark: null, ok: true};

/* ---------- making things ---------- */
// A house can have a roof of its own colour. The rest have the one the village has
const roofs = {};
const roofMat = name => (!name || name === ROOF ? MATS.hex : roofs[name] || (roofs[name] = new THREE.MeshLambertMaterial({map: TEX['hex_' + name]})));
// what was brought home from under the ground, and a few things no pack has
const plank = new THREE.MeshLambertMaterial({color: '#5d4532'}), shingle = new THREE.MeshLambertMaterial({color: '#4c3a34', flatShading: true}), sharp = o => { o.traverse(m => { m.userData.shared = true; }); return o; };
const postGeo = new THREE.BoxGeometry(0.17, 1.75, 0.17), beamGeo = new THREE.BoxGeometry(1.9, 0.16, 0.16), capGeo = new THREE.ConeGeometry(1.55, 1.05, 4).rotateY(Math.PI / 4);
function belfry() {
  const g = new THREE.Group(), put = (geo, mat, x, y, z, ry = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.y = ry; g.add(m); };
  for (const a of [-1, 1]) for (const b of [-1, 1]) put(postGeo, plank, a * 0.78, 0.87, b * 0.78);
  for (const b of [-1, 1]) { put(beamGeo, plank, 0, 1.7, b * 0.78); put(beamGeo, plank, b * 0.78, 1.7, 0, Math.PI / 2); }
  put(beamGeo, plank, 0, 1.62, 0); put(capGeo, shingle, 0, 2.3, 0);
  const bell = burden('bell', 0.85); bell.position.y = 0.42; g.add(bell);
  return sharp(g);
}
const OWN = {'x-belfry': belfry, 'x-coal': () => heap('coal'), 'x-salt': () => heap('salt'), 'x-rope': () => heap('rope'), 'x-rune': () => heap('rune')};
const piece = (name, s) => { if (!name.startsWith('x-')) return prop(name, s); const o = OWN[name] ? OWN[name]() : burden(name.slice(2)); o.scale.multiplyScalar(s); return o; };
export function makeObject(what) {   // an id, or a thing from the save
  const it = typeof what === 'string' ? {t: what} : what, def = BUILD_BY_ID[it.t], g = new THREE.Group();
  for (const [name, x, z, s, y, ry, lean] of partsOf(def, it)) {
    const o = piece(name, s);
    o.position.set(x, y || 0, z);
    o.rotation.set(lean || 0, ry || 0, 0, 'YXZ');
    if (def.roof && it.roof && name.startsWith('m-')) o.traverse(m => { if (m.isMesh && m.material === MATS.hex) m.material = roofMat(it.roof); });
    g.add(o);
  }
  if (it.wip && it.lv > 0) { const o = prop('m-building_scaffolding', Math.max(def.fp[0], def.fp[1]) * 1.22); g.add(o); }   // they are at it
  if (def.solid !== false && def.fp[0] > 0.6 && def.h < 2.4) g.add(shade(def.fp));
  return g;
}
function shade(fp) { const b = blob(1); b.scale.set(fp[0] * 3, 1, fp[1] * 3); b.userData.shade = true; return b; }
function local(it, x, z) {   // item space to world
  const c = Math.cos(it.r), s = Math.sin(it.r);
  return {x: it.x + x * c + z * s, z: it.z - x * s + z * c};
}
function addItem(it) {
  const def = BUILD_BY_ID[it.t];
  const obj = makeObject(it);
  obj.position.set(it.x, 0, it.z);
  obj.rotation.y = it.r;
  root.add(obj);
  const entry = {it, def, obj, faded: false, glow: null, spot: null};
  if (def.light && !(def.levels && levelOf(it) < 1)) {
    const [lx, ly, lz] = def.light, p = local(it, lx, lz), c = def.c || '#ffab4a', weak = def.dim || def.id === 'lamp';
    entry.glow = glow(p.x, ly, p.z, def.dim ? 1.4 : 2.3, c, 0.5);
    root.add(entry.glow);
    entry.spot = {x: p.x, y: ly + 0.6, z: p.z + 0.2, i: weak ? 5 : 11, c: def.c};
  }
  items.push(entry);
  return entry;
}
function removeEntry(e) {
  root.remove(e.obj);
  if (e.glow) { root.remove(e.glow); e.glow.material.dispose(); }
  items.splice(items.indexOf(e), 1);
}
// Whatever is low never has to turn faint, so while nobody is building it is all drawn as a few large pieces
function settle() {
  unsettle();
  const flat = items.filter(e => e.def.h <= 2.2 && !e.it.wip && partsOf(e.def, e.it).every(p => !p[0].startsWith('x-') && !p[6]));
  if (flat.length < 6) return;
  low = bakeStatic(flat.flatMap(e => partsOf(e.def, e.it).map(([n, x, z, s, y, ry]) => { const p = local(e.it, x, z); return {n, x: p.x, z: p.z, s, y, ry: e.it.r + (ry || 0)}; })));
  root.add(low);
  for (const e of flat) { e.flat = true; for (const o of e.obj.children) o.visible = !!o.userData.shade; }   // only its shadow is left of it
}
function unsettle() {
  if (!low) return;
  root.remove(low); low.traverse(m => { if (m.isMesh) m.geometry.dispose(); }); low = null;
  for (const e of items) if (e.flat) { e.flat = false; for (const o of e.obj.children) o.visible = true; }
}
function collider(e) {
  if (e.def.solid === false) return null;
  return {x: e.it.x, z: e.it.z, hw: e.def.fp[0], hd: e.def.fp[1], a: e.it.r};
}
const solids = () => items.map(collider).filter(Boolean).concat(walls, folk.filter(f => !f.walks).map(f => ({x: f.x, z: f.z, r: 0.45})));

/* ---------- the place itself ---------- */
let ownGround = [];   // textures made fresh on each visit, freed on leaving
function buildGround() {
  const look = {base: '#4b3c30', dark: '22,15,11', light: '112,92,66', tuft: 'rgba(138,122,76,.3)'};
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(130, 130).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({map: groundTexture(look, [13, 13])}));
  ground.position.z = 10;
  root.add(ground);
  ownGround = [ground.material.map];
  // packed earth where people walk
  const earth = new THREE.MeshLambertMaterial({color: '#776150', transparent: true, opacity: 0.55, depthWrite: false});
  const soft = (w, d, x, z) => {
    const c = document.createElement('canvas'); c.width = c.height = 64;
    const g = c.getContext('2d'), gr = g.createRadialGradient(32, 32, 8, 32, 32, 32);
    gr.addColorStop(0, '#fff'); gr.addColorStop(1, '#000'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
    const m = earth.clone(); m.alphaMap = new THREE.CanvasTexture(c);
    ownGround.push(m.alphaMap);
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2), m);
    mesh.position.set(x, 0.012, z); root.add(mesh);
  };
  soft(7, 26, 0, -9);
  soft(17, 13, 0, -0.5);
  soft(8, 16, -2.5, 6);
  // and where the village has grown
  const L = G.save.land;
  if (L.w) soft(8 + 14 * L.w, 9, -12 - 3.5 * L.w, 1); if (L.e) soft(8 + 14 * L.e, 9, 12 + 3.5 * L.e, 1); if (L.s) soft(9, 10 + 14 * L.s, 0, 13 + 3.5 * L.s);
}
function buildWalls() {
  const list = [], r = seeded(5), {x0, x1, z0, z1} = WALL;
  const seg = (x, z, ry) => list.push({n: 'm-wall_straight', x, z, ry, s: 2.05});
  for (let x = 4.9; x < x1; x += 4) seg(x + 0.6, z0, 0);
  for (let x = 4.9; x < -x0; x += 4) seg(-x - 0.6, z0, 0);
  const n = Math.round((z1 - z0 - 3.8) / 3.8);
  for (let i = 0; i <= n; i++) {
    const z = z0 + 1.9 + i * (z1 - z0 - 3.8) / n;
    seg(x0, z, Math.PI / 2); seg(x1, z, -Math.PI / 2);
  }
  for (let x = x0 + 1.4; x < x1; x += 2.85) list.push({n: 'm-fence_wood_straight', x, z: z1, ry: Math.PI / 2, s: 2.6});
  // towers by the gate
  for (const sx of [-1, 1]) list.push({n: 'm-building_tower_A', x: sx * 4.6, z: z0 - 0.2, s: 2.7});
  // the land outside
  const wild = ['h-tree_dead_large', 'h-tree_dead_medium', 'h-tree_pine_orange_medium', 'h-tree_pine_yellow_medium', 'h-tree_dead_large_decorated'], w = x1 - x0, d = z1 - z0;
  for (let i = 0; i < Math.round(90 * (w + d) / 64); i++) {
    const side = Math.floor(r() * 4);
    let x = x0 - 13 + r() * (w + 26), z = z0 - 12 + r() * (d + 24);
    if (side === 0) z = z0 - 4 - r() * 12;
    else if (side === 1) x = x1 + 2.5 + r() * 9;
    else if (side === 2) x = x0 - 2.5 - r() * 9;
    else z = z1 + 3 + r() * 9;
    if (z < z0 && Math.abs(x) < 4.5) continue;
    list.push({n: wild[Math.floor(r() * wild.length)], x, z, ry: r() * 6.3, s: 0.6 + r() * 0.35});
  }
  for (let i = 0; i < 26; i++) {
    const x = r() * 2 - 1, z = z0 - 2.5 - i * 0.55;
    list.push({n: i % 5 === 0 ? 'h-gravemarker_A' : 'm-rock_single_C', x: (i % 2 ? 4.5 : -4.5) + x, z, ry: r() * 6.3, s: i % 5 === 0 ? 1 : 2.4});
  }
  root.add(bakeStatic(list));
  const mid = (z0 + z1) / 2, east = (x1 - 2.8) / 2, west = (-x0 - 2.8) / 2;
  walls = [
    {x: -2.8 - west, z: z0, hw: west, hd: 0.9}, {x: 2.8 + east, z: z0, hw: east, hd: 0.9},
    {x: x0, z: mid, hw: 0.9, hd: d / 2 + 1}, {x: x1, z: mid, hw: 0.9, hd: d / 2 + 1},
    {x: (x0 + x1) / 2, z: z1 + 0.2, hw: w / 2 + 1, hd: 0.3},
  ];
}
function buildGate() {
  const gate = prop('h-arch_gate', 1.45);
  gate.position.set(0, 0, WALL.z0);
  root.add(gate);
  doors = {left: gate.getObjectByName('arch_gate_left'), right: gate.getObjectByName('arch_gate_right')};
  doorOpen = 0;
  for (const sx of [-1, 1]) {
    const post = prop('h-post_lantern', 1.15);
    post.position.set(sx * 3.3, 0, WALL.z0 + 2.3);
    root.add(post);
    const g = glow(sx * 3.3, 3.05, WALL.z0 + 3.05, 3.2, '#ffab4a', 0.55);
    root.add(g);
    lights.push({x: sx * 3.0, y: 3.4, z: WALL.z0 + 3.4, i: 15});
    walls.push({x: sx * 3.3, z: WALL.z0 + 2.3, r: 0.3});
    walls.push({x: sx * 3.1, z: WALL.z0, r: 0.55});
  }
  const worn = MATS.hal.clone();
  worn.color.set('#8d7f74');
  for (let i = 0; i < 6; i++) {
    const s = prop(i % 2 ? 'h-path_B' : 'h-path_C', 1.25);
    s.traverse(o => { if (o.isMesh) o.material = worn; });
    s.position.set(rand(-0.35, 0.35), -0.04, WALL.z0 + 1 + i * 2.1);
    s.rotation.y = rand(0, 6.3);
    root.add(s);
  }
}

/* ---------- villagers ---------- */
function folkSpot(e, side = 0) {
  // stand between the house and the middle of the village, a little toward the camera
  let dx = -e.it.x * 0.55, dz = -e.it.z + 4;
  if (e.def.fixed === 'tally') { dx = -0.6; dz = 1; }
  if (side) { dx = side; dz = 1.2; }
  const d = Math.hypot(dx, dz) || 1, B = inside();
  dx /= d; dz /= d;
  const reach = Math.max(e.def.fp[0], e.def.fp[1]) + 0.9;
  return {x: clamp(e.it.x + dx * reach, B.x0, B.x1), z: clamp(e.it.z + dz * reach, -15.5, B.z1), yaw: Math.atan2(dx * 0.6, Math.max(0.5, dz))};
}
// where somebody who was brought home stands: at their work if it is there, else by the well
const post = id => items.find(e => e.def.id === FOLK[id].place && levelOf(e.it) > 0) || items.find(e => e.def.fixed === 'well');
function addFolk(id, home, spot) {
  const f = FOLK[id], actor = new Actor(f.model, {height: f.height, tint: f.tint, hide: f.hide});
  actor.group.position.set(spot.x, 0, spot.z);
  actor.group.rotation.y = spot.yaw;
  actor.play('Idle', {fade: 0});
  actor.mixer.update(rand(0, 1.5));
  root.add(actor.group);
  folk.push({id, def: f, actor, x: spot.x, z: spot.z, yaw: spot.yaw, home, next: rand(2, 8), tag: null});
}
const clear = s => { const at = {x: s.x, z: s.z}; pushOut(at, 0.6, solids()); return {...s, ...at}; };
function buildFolk() {
  folk = [];
  for (const e of [...items]) if (FOLK[e.def.fixed]) addFolk(e.def.fixed, e, folkSpot(e));
  saved().forEach((id, i) => { const e = post(id); addFolk(id, e, clear(folkSpot(e, FOLK[id].place === e.def.id ? 0.7 : [-1, 1, -0.3, 0.4, -2, 2][i]))); });
  // the others have no names yet, only something to do
  const plain = [['barbarian', ['Barbarian_Hat', 'Barbarian_Cape'], '#b79a86'], ['rogue', ['Rogue_Cape'], '#a89a8c'], ['mage', ['Mage_Hat', 'Mage_Cape'], '#b0a69a'], ['knight', ['Knight_Helmet', 'Knight_Cape'], '#9c948c']];
  for (let i = 0; i < Math.min(4, Math.ceil(hands() / 2)); i++) {
    const [model, hide, tint] = plain[i], actor = new Actor(model, {height: 1.85 + i % 2 * 0.15, tint, hide}), at = clear({x: rand(-6, 6), z: rand(-6, 9), yaw: 0});
    actor.play('Idle', {fade: 0}); actor.group.position.set(at.x, 0, at.z); root.add(actor.group);
    folk.push({id: '', walks: true, actor, x: at.x, z: at.z, yaw: rand(0, 6), next: rand(1, 5), to: null, tag: null});
  }
}
function moveFolk(e, was) {   // their house has moved, or their work
  for (const f of folk) if (f.home === was) {
    f.home = e;
    const s = clear(folkSpot(e, FOLK[f.id].plea && FOLK[f.id].place !== e.def.id ? 1 : FOLK[f.id].plea ? 0.7 : 0));
    Object.assign(f, {x: s.x, z: s.z, yaw: s.yaw});
    f.actor.group.position.set(s.x, 0, s.z);
    f.actor.group.rotation.y = s.yaw;
  }
}
function wander(f, dt) {   // from one thing to the next, with something to do at each
  f.next -= dt;
  if (f.to) {
    const dx = f.to.x - f.x, dz = f.to.z - f.z, d = Math.hypot(dx, dz);
    if (d < 0.5 || f.next < 0) { f.to = null; f.next = rand(3, 9); f.actor.play(Math.random() < 0.6 ? 'Interact' : 'Idle', {fade: 0.25}); return; }
    f.yaw = Math.atan2(dx, dz);
    f.x += dx / d * 1.25 * dt; f.z += dz / d * 1.25 * dt;
    pushOut(f, 0.4, f.solid);
    f.actor.play('Walking_A', {fade: 0.25, speed: 0.72});
    f.actor.group.position.set(f.x, 0, f.z);
  } else if (f.next < 0) {
    const e = items[Math.floor(Math.random() * items.length)];
    f.solid = solids(); f.to = clear({x: e.it.x + rand(-3, 3), z: e.it.z + 2.4}); f.next = 16;
  }
}

export function enterVillage(spawn) {
  leaveVillage();
  WALL = wallsNow();
  root = new THREE.Group();
  scene.add(root);
  items = []; lights = []; walls = [];
  buildGround();
  buildWalls();
  buildGate();
  for (const it of G.save.layout) addItem(it);
  settle();
  buildFolk();
  const at = spawn === 'gate' ? {x: 0, z: -12.5, yaw: 0} : spawn === 'title' ? {x: 0.5, z: 3.5, yaw: 0.2} : spawn && spawn.x !== undefined ? spawn : {x: 0, z: 6, yaw: Math.PI};
  spawnHero(at.x, at.z, at.yaw, wornGear());
  hero.floor = 'step';
  build.on = false; build.ghost = null; build.sel = -1;
  renderer.toneMappingExposure = 1.42;   // home is easier on the eyes than the orchard
}
export function leaveVillage() {
  if (!root) return;
  for (const f of folk) { f.actor.dispose(); f.tag && f.tag.remove(); }
  folk = [];
  clearGhost();
  disposeTree(root);
  for (const t of ownGround) dropTexture(t);
  root = null; items = []; lights = []; low = null;
  $('tags').textContent = '';
}

/* ---------- what is near the hero ---------- */
export function nearby() {
  if (!root || build.on) return null;
  if (hero.z < -13.2 && Math.abs(hero.x) < 3) return {kind: 'gate', label: 'Go out', d: 0};
  let best = null;
  const consider = (o, d, reach) => { if (d < reach && (!best || d < best.d)) best = {...o, d}; };
  for (const f of folk) if (!f.walks) consider({kind: 'folk', id: f.id, label: 'Talk', f}, Math.hypot(f.x - hero.x, f.z - hero.z), 2.3);
  for (const e of items) {
    const id = e.def.fixed;
    if (id !== 'home' && id !== 'elias' && id !== 'well' && !e.def.levels) continue;
    const d = Math.hypot(e.it.x - hero.x, e.it.z - hero.z) - Math.max(e.def.fp[0], e.def.fp[1]);
    consider({kind: e.def.levels ? 'work' : id, label: e.def.levels ? 'Look' : id === 'home' ? 'Stash' : id === 'well' ? 'Drink' : 'Kneel', it: e.it}, d + (e.def.levels ? 0.4 : 0), 1.5);
  }
  return best;
}
export function greet(f) {
  f.actor.play('Interact', {once: true, fade: 0.15, restart: true});
  f.next = 2.2;
  f.yaw = Math.atan2(hero.x - f.x, hero.z - f.z);
  hero.yaw = Math.atan2(f.x - hero.x, f.z - hero.z);
}

/* ---------- every frame ---------- */
export function updateVillage(dt, stick) {
  if (!root) return false;
  let atGate = false;
  if (!build.on) {
    walk(dt, stick, 5.6, solids(), inside());
    // the gate is solid at the sides; only the middle lets you through
    if (hero.z < WALL.z0 + 0.6) hero.x = clamp(hero.x, -1.7, 1.7);
    locomotion();
    atGate = hero.z <= WALL.z0 - 0.5;
    aim(clamp(hero.x, WALL.x0 + 5.5, WALL.x1 - 5.5), clamp(hero.z - 1.4, -13.5, WALL.z1 - 5), dt);
  } else {
    const snap = v => Math.round(v * 2) / 2;
    if (build.ghost) {
      build.ghost.it.x = snap(build.cam.x);
      build.ghost.it.z = snap(build.cam.z);
      showGhost();
    }
    aim(build.cam.x, build.cam.z + 2.2, dt, 1.3);
    hero.moving = false; locomotion();
  }
  place();
  hero.actor.mixer.update(dt);
  const near = !build.on && hero.z < WALL.z0 + 7 && Math.abs(hero.x) < 5;
  if (near && doorOpen === 0) sfx('gate', {at: {x: 0, z: WALL.z0}});
  doorOpen = clamp(doorOpen + (near ? dt * 1.4 : -dt * 1.4), 0, 1);
  if (doors.left) { doors.left.rotation.y = doorOpen * 1.75; doors.right.rotation.y = -doorOpen * 1.75; }

  const centre = build.on ? build.cam : hero;
  for (const f of folk) {
    const far = Math.abs(f.x - centre.x) > 14 || Math.abs(f.z - centre.z) > 20;
    if (f.walks) wander(f, dt);
    else {
      f.next -= dt;
      if (f.next <= 0) {
        f.next = rand(4, 10);
        f.actor.play('Interact', {once: true, fade: 0.2, restart: true});
        if (f.id === 'smith') sfx('anvil', {at: f, wait: 0.35});
      } else if (f.actor.cur[''] && !f.actor.cur[''].isRunning()) f.actor.play('Idle', {fade: 0.25});
    }
    f.actor.group.visible = !far;
    if (far) continue;
    f.actor.group.rotation.y = turn(f.actor.group.rotation.y, f.yaw, dt * 6);
    f.actor.mixer.update(dt);
  }
  fadeInFront();
  const t = performance.now() / 1000;
  for (let i = 0; i < items.length; i++) if (items[i].glow) items[i].glow.material.opacity = 0.42 + Math.sin(t * 7 + i * 2.3) * 0.05 + Math.sin(t * 3.1 + i) * 0.04;
  lightPool(lights.concat(items.map(e => e.spot).filter(Boolean)), centre.x, centre.z);
  lamp.position.set(hero.x, 3.8, hero.z + 0.9);
  lamp.intensity = build.on ? 0 : 12;
  lamp.distance = 13;
  drawTags();
  return atGate;
}

function fadeInFront() {
  for (const e of items) {
    if (e.def.h <= 2.2) continue;
    const dz = e.it.z - hero.z, dx = Math.abs(e.it.x - hero.x);
    faint(e, !build.on && dz > 0.4 && dz < e.def.h * 0.8 + e.def.fp[1] && dx < e.def.fp[0] + 0.5);
  }
}

const AFFORD = () => {
  const out = {};
  for (const [id, f] of Object.entries(FOLK)) if (f.up) { const c = f.up.costs[G.save.up[id]]; out[id] = !!c && canPay(c); }
  return out;
};
const meets = (a, b) => a.right > b.left && a.left < b.right && a.bottom > b.top && a.top < b.bottom;
function drawTags() {
  const box = $('tags'), can = AFFORD(), title = $('title');
  for (const f of folk) {
    if (f.walks) continue;
    if (!f.tag) { f.tag = document.createElement('div'); f.tag.className = 'tag'; box.appendChild(f.tag); }
    const p = toScreen(f.x, f.def.height + 0.75, f.z);
    f.tag.hidden = build.on || p.y < 76 || p.y > view.h - 40 || p.x < -20 || p.x > view.w + 20;
    if (f.tag.hidden) continue;
    const text = (f.def.short || f.def.name.split(',')[0]) + (can[f.id] ? ' ▲' : '');
    if (f.tag.textContent !== text) f.tag.textContent = text;
    f.tag.classList.toggle('can', !!can[f.id]);
    f.tag.style.left = p.x + 'px';
    f.tag.style.top = p.y + 'px';
  }
  // on the title, a name that would run through the words stays away
  const words = title.hidden ? [] : [...title.firstElementChild.children].map(e => e.getBoundingClientRect());
  for (const f of folk) if (f.tag) f.tag.style.visibility = words.some(b => meets(f.tag.getBoundingClientRect(), b)) ? 'hidden' : '';
}

/* ---------- building ---------- */
const bar = (ax, az, bx, bz, w, mat) => {
  const len = Math.hypot(bx - ax, bz - az), m = new THREE.Mesh(new THREE.BoxGeometry(len + 0.1, 0.02, w), mat);
  m.position.set((ax + bx) / 2, 0.08, (az + bz) / 2);
  m.rotation.y = -Math.atan2(bz - az, bx - ax);
  m.renderOrder = 5;
  return m;
};
function outline(fp, color) {
  const w = fp[0] + 0.15, d = fp[1] + 0.15;
  const pts = [[-w, -d], [w, -d], [w, d], [-w, d]];
  const g = new THREE.Group(), mat = new THREE.MeshBasicMaterial({color, transparent: true, opacity: 0.9, depthTest: false});
  for (let i = 0; i < 4; i++) g.add(bar(...pts[i], ...pts[(i + 1) % 4], 0.1, mat));
  const fill = new THREE.Mesh(new THREE.PlaneGeometry(w * 2, d * 2).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({color, transparent: true, opacity: 0.2, depthWrite: false}));
  fill.position.y = 0.05;
  g.add(fill);
  g.userData.mats = [mat, fill.material];
  return g;
}
function dropMark() {
  if (!build.mark) return;
  root.remove(build.mark);
  build.mark.traverse(o => { if (o.isMesh) o.geometry.dispose(); });
  build.mark.userData.mats.forEach(m => m.dispose());
  build.mark = null;
}
// Which buildings are glad of this one here, and which of the things it likes itself stand beside it
export function pairs(it, from) {
  const def = BUILD_BY_ID[it.t], out = [], fresh = like => !items.some(e => e.it.t === like && e !== from && e.it !== it);
  for (const host of liked(def.id)) for (const e of items) {
    if (e === from || e.def !== host || (host.levels && levelOf(e.it) < 1) || !beside(it, e.it)) continue;
    if (!items.some(o => o !== from && o.it !== it && o.it.t === def.id && beside(e.it, o.it))) out.push({e, host, each: host.each});   // the first of its kind there
  }
  const mine = def.likes ? company(it, null) : [];
  for (const like of mine) { const e = items.find(o => o !== from && o.it.t === like && beside(it, o.it)); if (e) out.push({e, host: def, each: def.each, mine: true}); }
  return out;
}
function join(it, from) {   // drawn as threads from one to the other
  const list = pairs(it, from);
  if (!list.length) return;
  const mat = new THREE.MeshBasicMaterial({color: '#ffc46b', transparent: true, opacity: 0.85, depthTest: false}), g = new THREE.Group();
  for (const {e} of list) g.add(bar(it.x, it.z, e.it.x, e.it.z, 0.12, mat));
  g.position.set(-it.x, 0, -it.z);
  const back = new THREE.Group(); back.rotation.y = -it.r; back.add(g);
  build.mark.add(back); build.mark.userData.mats.push(mat);
}
function clearGhost() {
  dropMark();
  if (build.ghost) { root && root.remove(build.ghost.obj); build.ghost = null; }
  build.sel = -1;
}
function overlap(a, afp, b, bfp) {   // two turned rectangles
  const axes = [];
  for (const r of [a.r, b.r]) axes.push([Math.cos(r), -Math.sin(r)], [Math.sin(r), Math.cos(r)]);
  const half = (r, fp, ax) => Math.abs(Math.cos(r) * ax[0] - Math.sin(r) * ax[1]) * fp[0] + Math.abs(Math.sin(r) * ax[0] + Math.cos(r) * ax[1]) * fp[1];
  for (const ax of axes) {
    const gap = Math.abs((b.x - a.x) * ax[0] + (b.z - a.z) * ax[1]);
    if (gap > half(a.r, afp, ax) + half(b.r, bfp, ax)) return false;
  }
  return true;
}
export function fits(it, def, ignore) {
  const c = Math.abs(Math.cos(it.r)), s = Math.abs(Math.sin(it.r));
  const ex = c * def.fp[0] + s * def.fp[1], ez = s * def.fp[0] + c * def.fp[1];
  if (it.x - ex < WALL.x0 + 0.5 || it.x + ex > WALL.x1 - 0.5 || it.z - ez < WALL.z0 + 0.6 || it.z + ez > WALL.z1 - 0.15) return false;
  if (overlap(it, def.fp, {x: 0, z: WALL.z0 + 2, r: 0}, [2.4, 3])) return false;
  const thin = d => d.cat === 'Fences', flat = d => d.cat === 'Paths';
  for (const e of items) {
    if (e === ignore) continue;
    if (e.def.solid === false && def.solid === false) { if (flat(e.def) === flat(def) && Math.hypot(e.it.x - it.x, e.it.z - it.z) < 0.6) return false; continue; }
    if (e.def.solid === false || def.solid === false) continue;
    const trim = thin(def) && thin(e.def) ? 0.22 : 0.04;
    if (overlap(it, [def.fp[0] - trim, def.fp[1] - trim], e.it, [e.def.fp[0] - trim, e.def.fp[1] - trim])) return false;
  }
  return true;
}
function showGhost() {
  const g = build.ghost, key = [g.it.x, g.it.z, g.it.r, stamp].join();
  if (key === g.key && build.mark) return;
  g.key = key;
  g.obj.position.set(g.it.x, 0.12, g.it.z);
  g.obj.rotation.y = g.it.r;
  build.ok = fits(g.it, g.def, g.from);
  dropMark();
  build.mark = outline(g.def.fp, build.ok ? '#9fe08a' : '#ff6a55');
  build.mark.position.set(g.it.x, 0, g.it.z);
  build.mark.rotation.y = g.it.r;
  root.add(build.mark);
  if (build.ok) join(g.it, g.from);
}
export function startBuild(at) {
  unsettle();
  build.on = true;
  build.cam.x = clamp(at ? at.x : hero.x, WALL.x0 + 5, WALL.x1 - 5);
  build.cam.z = clamp(at ? at.z : hero.z - 1, -13, WALL.z1 - 4);
  clearGhost();
}
export function stopBuild() {
  cancelGhost();
  clearGhost();
  build.on = false;
  settle();
  if (hero.actor) { const at = {x: hero.x, z: hero.z}; pushOut(at, 0.45, solids()); hero.x = at.x; hero.z = at.z; }   // nobody is built into a wall
  persist();
}
export function pan(dx, dy) {
  const unit = 2 * camera.position.distanceTo(new V3(build.cam.x, 0.6, build.cam.z + 2.2)) * Math.tan(THREE.MathUtils.degToRad(19)) / window.innerHeight;
  build.cam.x = clamp(build.cam.x - dx * unit, WALL.x0 + 1, WALL.x1 - 1);
  build.cam.z = clamp(build.cam.z - dy * unit / 0.8, WALL.z0 + 1, WALL.z1 - 1);
}
const asBuilt = (def, it) => (def.levels ? {...it, lv: it.lv || 1, wip: undefined} : it);   // held over the ground it looks the way it will
export function beginNew(typeId, like = {}) {
  cancelGhost();
  clearGhost();
  const def = BUILD_BY_ID[typeId], it = {t: typeId, x: 0, z: 0, r: like.r ?? (build.lastRot || 0)};
  if (like.v) it.v = like.v;
  const obj = makeObject(asBuilt(def, it));
  root.add(obj);
  build.ghost = {it, def, obj, from: null, isNew: true};
  // start on a free spot near where you are looking
  for (let ring = 0; ring < 14; ring++) {
    const a = ring * 2.4, r = ring * 0.7;
    const x = Math.round((build.cam.x + Math.cos(a) * r) * 2) / 2, z = Math.round((build.cam.z + Math.sin(a) * r) * 2) / 2;
    if (fits({...it, x, z}, def)) { build.cam.x = x; build.cam.z = z; break; }
  }
  build.ghost.it.x = build.cam.x; build.ghost.it.z = build.cam.z;
  showGhost();
}
export function moveSelected() {
  const e = items[build.sel];
  if (!e) return;
  dropMark();
  faint(e, false);
  e.obj.visible = false;
  if (e.glow) e.glow.visible = false;
  const obj = makeObject(e.it);
  root.add(obj);
  build.cam.x = e.it.x; build.cam.z = e.it.z;
  build.ghost = {it: {...e.it}, def: e.def, obj, from: e, isNew: false};
  showGhost();
}
export function rotateGhost() {
  const g = build.ghost;
  if (!g) return;
  g.it.r = (g.it.r + Math.PI / 4) % (Math.PI * 2);
  build.lastRot = g.def.cat === 'Fences' ? g.it.r : 0;
  showGhost();
}
function rebuildGhost() { const g = build.ghost; root.remove(g.obj); g.obj = makeObject(asBuilt(g.def, g.it)); root.add(g.obj); stamp++; showGhost(); }
// another way for it to look
export function nextLook() {
  const g = build.ghost, e = items[build.sel], def = g ? g.def : e && e.def;
  if (!def || !def.looks) return;
  const turnOver = it => { it.v = ((it.v || 0) + 1) % (def.looks.length + 1); if (!it.v) delete it.v; };
  if (g) { turnOver(g.it); rebuildGhost(); } else { turnOver(e.it); remake(e); persist(); }
}
export function nextRoof() {
  const e = items[build.sel];
  if (!e || !e.def.roof) return;
  e.it.roof = ROOFS[(ROOFS.indexOf(e.it.roof || G.save.roof) + 1) % ROOFS.length];
  if (e.it.roof === G.save.roof) delete e.it.roof;
  remake(e); persist();
}
function remake(e) {   // the same thing again, as it is now
  const i = items.indexOf(e);
  removeEntry(e);
  const fresh = addItem(e.it);
  items.splice(items.indexOf(fresh), 1); items.splice(i, 0, fresh);
  for (const f of folk) if (f.home === e) f.home = fresh;
  if (build.sel === i) pickOut(i);
  return fresh;
}
export function confirmGhost() {
  const g = build.ghost;
  if (!g || !build.ok) return false;
  const cost = g.isNew ? priceOf(g.def) : null, thanks = g.isNew ? pairs(g.it, null).length : 0;
  if (g.isNew) {
    if (!canPay(cost)) return false;
    pay(cost);
    const it = {...g.it};
    if (g.def.levels) { it.lv = 0; it.wip = 1; }   // it is there by the time you are home again
    G.save.layout.push(it);
    addItem(it);
    planMet('t', it.t);
  } else {
    const e = g.from;
    Object.assign(e.it, {x: g.it.x, z: g.it.z, r: g.it.r});
    if (g.it.v) e.it.v = g.it.v; else delete e.it.v;
    removeEntry(e);
    moveFolk(addItem(e.it), e);
  }
  sfx('place');
  if (g.isNew && (g.def.levels || g.def.beds || thanks)) sfx('built', {wait: 0.2});
  spray(g.it.x, 0.3, g.it.z, '#8a7460', 26, 3.2);
  const again = g.isNew && g.def.chain && canPay(priceOf(g.def)) ? {t: g.def.id, x: g.it.x, z: g.it.z, r: g.it.r, v: g.it.v, len: Math.max(...g.def.fp) * 2} : null;
  clearGhost();
  persist();
  if (again) {   // fences and paths keep coming, end to end, the way they were going
    const last = build.chain, def = BUILD_BY_ID[again.t], alongZ = def.fp[1] > def.fp[0];
    let dx = alongZ ? Math.sin(again.r) : Math.cos(again.r), dz = alongZ ? Math.cos(again.r) : -Math.sin(again.r);
    if (last && last.t === again.t && Math.hypot(again.x - last.x, again.z - last.z) < again.len * 1.5) {
      const along = (again.x - last.x) * dx + (again.z - last.z) * dz;
      if (Math.abs(def.fp[0] - def.fp[1]) < 0.3) { dx = again.x - last.x; dz = again.z - last.z; const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l; } else if (along < 0) { dx = -dx; dz = -dz; }
    }
    build.chain = {t: again.t, x: again.x, z: again.z};
    beginNew(again.t, again);
    build.cam.x = clamp(again.x + dx * again.len, WALL.x0 + 1, WALL.x1 - 1); build.cam.z = clamp(again.z + dz * again.len, WALL.z0 + 1, WALL.z1 - 1);
  } else build.chain = null;
  return true;
}
export function cancelGhost() {
  const g = build.ghost;
  if (g && g.from) { g.from.obj.visible = true; if (g.from.glow) g.from.glow.visible = true; }
  clearGhost();
}
export function removeSelected() {
  const e = items[build.sel];
  if (!e || e.def.fixed) return;
  pay(refund(e.it), 1);
  G.save.layout.splice(G.save.layout.indexOf(e.it), 1);
  spray(e.it.x, 0.5, e.it.z, '#8a7460', 20, 3);
  removeEntry(e);
  for (const f of folk) if (f.home === e) moveFolk(post(f.id), e);
  sfx('apart');
  clearGhost();
  persist();
}
// A work is raised by one: paid now, done by the time you come home again
export function raise(it) {
  const cost = nextCost(it);
  if (!cost || it.wip || !canPay(cost)) return false;
  pay(cost);
  it.wip = levelOf(it) + 1;
  planMet('t', it.t);
  const e = items.find(o => o.it === it);
  if (e) { if (!build.on) unsettle(); remake(e); if (!build.on) settle(); spray(it.x, 0.5, it.z, '#8a7460', 26, 3.2); }
  sfx('built');
  persist();
  return true;
}
// The wall is moved out by a stretch. The place is laid out again around you, as you left it
export function widen(side) {
  const cost = landCost(side);
  if (!cost || !canPay(cost)) return false;
  pay(cost);
  G.save.land[side]++;
  planMet('land', side);
  const at = {x: hero.x, z: hero.z, yaw: hero.yaw}, was = build.on;
  enterVillage(at);
  if (was) startBuild({x: side === 'w' ? WALL.x0 + 7 : side === 'e' ? WALL.x1 - 7 : 0, z: side === 's' ? WALL.z1 - 7 : 0});
  sfx('rubble'); sfx('built', {wait: 0.4});
  persist();
  return true;
}
const ray = new THREE.Raycaster();
export function tapAt(px, py) {
  if (!build.on || build.ghost) return;
  ray.setFromCamera({x: px / window.innerWidth * 2 - 1, y: -(py / window.innerHeight) * 2 + 1}, camera);
  const t = -ray.ray.origin.y / ray.ray.direction.y;
  const gx = ray.ray.origin.x + ray.ray.direction.x * t, gz = ray.ray.origin.z + ray.ray.direction.z * t;
  let best = -1, area = 1e9;
  items.forEach((e, i) => {
    const c = Math.cos(e.it.r), s = Math.sin(e.it.r), dx = gx - e.it.x, dz = gz - e.it.z;
    const lx = dx * c - dz * s, lz = dx * s + dz * c, size = e.def.fp[0] * e.def.fp[1] + (e.def.cat === 'Paths' ? 9 : 0);   // what stands on a path comes first
    if (Math.abs(lx) < e.def.fp[0] + 0.45 && Math.abs(lz) < e.def.fp[1] + 0.45 && size < area) { best = i; area = size; }
  });
  if (best < 0) {
    const hits = ray.intersectObjects(items.map(e => e.obj), true);
    if (hits.length) best = items.findIndex(e => { let o = hits[0].object; while (o && o !== e.obj) o = o.parent; return !!o; });
  }
  pickOut(best);
}
function pickOut(i) {
  dropMark();
  build.sel = i;
  if (i < 0) return;
  const e = items[i];
  build.mark = outline(e.def.fp, '#ffc46b');
  build.mark.position.set(e.it.x, 0, e.it.z);
  build.mark.rotation.y = e.it.r;
  root.add(build.mark);
  join(e.it, e);
}
export const pickItem = it => { const i = items.findIndex(e => e.it === it); if (i >= 0) { build.cam.x = it.x; build.cam.z = it.z; pickOut(i); } };
export const selected = () => build.sel >= 0 ? items[build.sel] : null;
export const solidsNow = () => solids();
export const folkList = () => folk.filter(f => !f.walks);
export const itemList = () => items;
export {SIDE};
export function refreshRoofs() {
  for (const e of items) faint(e, false);
  forgetFaint();
  for (const e of [...items]) if (e.it.roof) remake(e);
}
