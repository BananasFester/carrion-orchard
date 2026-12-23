// The village: walls, main gate, villagers, and everything you can move or build.
import {THREE, V3, $, rand, clamp, turn, scene, camera, renderer, Actor, PROPS, MATS, prop, bakeStatic, disposeTree, glow, blob,
  groundTexture, seeded, lightPool, lamp, aim, toScreen, spray, pushOut} from './core.js';
import {G, BUILD_BY_ID, FOLK, persist, pay, canPay, wornGear} from './items.js';
import {sfx} from './audio.js';
import {hero, spawnHero, walk, locomotion, place} from './hero.js';

export const WALL = {x: 15, z0: -17, z1: 17};
const BOUNDS = {x0: -WALL.x + 1.1, x1: WALL.x - 1.1, z0: -18.2, z1: WALL.z1 - 1.1};

let root = null, items = [], folk = [], walls = [], lights = [], doors = null, doorOpen = 0, flames = [];
export const build = {on: false, ghost: null, sel: -1, cam: {x: 0, z: 0}, mark: null, ok: true};

/* ---------- making things ---------- */
export function makeObject(typeId) {
  const def = BUILD_BY_ID[typeId], g = new THREE.Group();
  for (const [name, x, z, s, y] of def.parts) {
    const o = prop(name, s);
    o.position.set(x, y || 0, z);
    g.add(o);
  }
  if (def.solid !== false && def.fp[0] > 0.6 && def.h < 2.4) g.add(shade(def.fp));
  return g;
}
function shade(fp) { const b = blob(1); b.scale.set(fp[0] * 3, 1, fp[1] * 3); return b; }
function local(it, x, z) {   // item space to world
  const c = Math.cos(it.r), s = Math.sin(it.r);
  return {x: it.x + x * c + z * s, z: it.z - x * s + z * c};
}
function addItem(it) {
  const def = BUILD_BY_ID[it.t];
  const obj = makeObject(it.t);
  obj.position.set(it.x, 0, it.z);
  obj.rotation.y = it.r;
  root.add(obj);
  const entry = {it, def, obj, faded: false, glow: null, spot: null};
  if (def.light) {
    const [lx, ly, lz] = def.light, p = local(it, lx, lz);
    entry.glow = glow(p.x, ly, p.z, def.id === 'candles' ? 1.4 : 2.3, '#ffab4a', 0.5);
    root.add(entry.glow);
    entry.spot = {x: p.x, y: ly + 0.6, z: p.z + 0.2, i: def.id === 'candles' || def.id === 'lamp' ? 5 : 11};
  }
  items.push(entry);
  return entry;
}
function removeEntry(e) {
  root.remove(e.obj);
  if (e.glow) { root.remove(e.glow); e.glow.material.dispose(); }
  items.splice(items.indexOf(e), 1);
}
function collider(e) {
  if (e.def.solid === false) return null;
  return {x: e.it.x, z: e.it.z, hw: e.def.fp[0], hd: e.def.fp[1], a: e.it.r};
}
const solids = () => items.map(collider).filter(Boolean).concat(walls, folk.map(f => ({x: f.x, z: f.z, r: 0.45})));

/* ---------- the place itself ---------- */
let ownGround = [];   // textures made fresh on each visit, freed on leaving
function buildGround() {
  const look = {base: '#4b3c30', dark: '22,15,11', light: '112,92,66', tuft: 'rgba(138,122,76,.3)'};
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(90, 90).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({map: groundTexture(look, [9, 9])}));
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
}
function buildWalls() {
  const list = [], r = seeded(5);
  const seg = (x, z, ry) => list.push({n: 'm-wall_straight', x, z, ry, s: 2.05});
  for (let x = 4.9; x < WALL.x; x += 4) { seg(x + 0.6, WALL.z0, 0); seg(-x - 0.6, WALL.z0, 0); }
  for (let i = 0; i < 9; i++) {
    const z = WALL.z0 + 1.9 + i * (WALL.z1 - WALL.z0 - 3.8) / 8;
    seg(-WALL.x, z, Math.PI / 2); seg(WALL.x, z, -Math.PI / 2);
  }
  for (let x = -WALL.x + 1.4; x < WALL.x; x += 2.85) list.push({n: 'm-fence_wood_straight', x, z: WALL.z1, ry: Math.PI / 2, s: 2.6});
  // towers by the gate
  for (const sx of [-1, 1]) list.push({n: 'm-building_tower_A', x: sx * 4.6, z: WALL.z0 - 0.2, s: 2.7});
  // the land outside
  const wild = ['h-tree_dead_large', 'h-tree_dead_medium', 'h-tree_pine_orange_medium', 'h-tree_pine_yellow_medium', 'h-tree_dead_large_decorated'];
  for (let i = 0; i < 90; i++) {
    const side = Math.floor(r() * 4);
    let x = r() * 56 - 28, z = r() * 58 - 29;
    if (side === 0) z = WALL.z0 - 4 - r() * 12;
    else if (side === 1) x = WALL.x + 2.5 + r() * 9;
    else if (side === 2) x = -WALL.x - 2.5 - r() * 9;
    else z = WALL.z1 + 3 + r() * 9;
    if (z < WALL.z0 && Math.abs(x) < 4.5) continue;
    list.push({n: wild[Math.floor(r() * wild.length)], x, z, ry: r() * 6.3, s: 0.6 + r() * 0.35});
  }
  for (let i = 0; i < 26; i++) {
    const x = r() * 2 - 1, z = WALL.z0 - 2.5 - i * 0.55;
    list.push({n: i % 5 === 0 ? 'h-gravemarker_A' : 'm-rock_single_C', x: (i % 2 ? 4.5 : -4.5) + x, z, ry: r() * 6.3, s: i % 5 === 0 ? 1 : 2.4});
  }
  root.add(bakeStatic(list));
  walls = [
    {x: -9.4, z: WALL.z0, hw: 6.6, hd: 0.9}, {x: 9.4, z: WALL.z0, hw: 6.6, hd: 0.9},
    {x: -WALL.x, z: 0, hw: 0.9, hd: 18}, {x: WALL.x, z: 0, hw: 0.9, hd: 18},
    {x: 0, z: WALL.z1 + 0.2, hw: 16, hd: 0.3},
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
function folkSpot(e) {
  // stand between the house and the middle of the village, a little toward the camera
  let dx = -e.it.x * 0.55, dz = -e.it.z + 4;
  if (e.def.fixed === 'tally') { dx = -0.6; dz = 1; }
  const d = Math.hypot(dx, dz) || 1;
  dx /= d; dz /= d;
  const reach = Math.max(e.def.fp[0], e.def.fp[1]) + 0.9;
  return {x: clamp(e.it.x + dx * reach, BOUNDS.x0, BOUNDS.x1), z: clamp(e.it.z + dz * reach, -15.5, BOUNDS.z1), yaw: Math.atan2(dx * 0.6, Math.max(0.5, dz))};
}
function buildFolk() {
  folk = [];
  for (const e of items) {
    const id = e.def.fixed;
    if (!FOLK[id]) continue;
    const f = FOLK[id];
    const actor = new Actor(f.model, {height: f.height, tint: f.tint, hide: f.hide});
    const spot = folkSpot(e);
    actor.group.position.set(spot.x, 0, spot.z);
    actor.group.rotation.y = spot.yaw;
    actor.play('Idle', {fade: 0});
    actor.mixer.update(rand(0, 1.5));
    root.add(actor.group);
    folk.push({id, def: f, actor, x: spot.x, z: spot.z, yaw: spot.yaw, home: e, next: rand(2, 8), tag: null});
  }
}
function moveFolk(e) {
  const f = folk.find(x => x.home === e);
  if (!f) return;
  const s = folkSpot(e);
  Object.assign(f, {x: s.x, z: s.z, yaw: s.yaw});
  f.actor.group.position.set(s.x, 0, s.z);
  f.actor.group.rotation.y = s.yaw;
}

export function enterVillage(spawn) {
  leaveVillage();
  root = new THREE.Group();
  scene.add(root);
  items = []; lights = []; walls = [];
  buildGround();
  buildWalls();
  buildGate();
  for (const it of G.save.layout) addItem(it);
  buildFolk();
  const at = spawn === 'gate' ? {x: 0, z: -12.5, yaw: 0} : spawn === 'title' ? {x: 0.5, z: 3.5, yaw: 0.2} : {x: 0, z: 6, yaw: Math.PI};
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
  for (const t of ownGround) t.dispose();
  root = null; items = []; lights = [];
  $('tags').textContent = '';
}

/* ---------- what is near the hero ---------- */
export function nearby() {
  if (!root || build.on) return null;
  if (hero.z < -13.2 && Math.abs(hero.x) < 3) return {kind: 'gate', label: 'Go out', d: 0};
  let best = null;
  const consider = (o, d, reach) => { if (d < reach && (!best || d < best.d)) best = {...o, d}; };
  for (const f of folk) consider({kind: 'folk', id: f.id, label: 'Talk', f}, Math.hypot(f.x - hero.x, f.z - hero.z), 2.3);
  for (const e of items) {
    const id = e.def.fixed;
    if (id !== 'home' && id !== 'elias' && id !== 'well') continue;
    const d = Math.hypot(e.it.x - hero.x, e.it.z - hero.z) - Math.max(e.def.fp[0], e.def.fp[1]);
    consider({kind: id, label: id === 'home' ? 'Stash' : id === 'well' ? 'Drink' : 'Kneel'}, d, 1.5);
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
    walk(dt, stick, 5.6, solids(), BOUNDS);
    // the gate is solid at the sides; only the middle lets you through
    if (hero.z < WALL.z0 + 0.6) hero.x = clamp(hero.x, -1.7, 1.7);
    locomotion();
    atGate = hero.z <= WALL.z0 - 0.5;
    aim(clamp(hero.x, -9.5, 9.5), clamp(hero.z - 1.4, -13.5, 12), dt);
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

  for (const f of folk) {
    f.next -= dt;
    if (f.next <= 0) {
      f.next = rand(4, 10);
      f.actor.play('Interact', {once: true, fade: 0.2, restart: true});
      if (f.id === 'smith') sfx('anvil', {at: f, wait: 0.35});
    } else if (f.actor.cur[''] && !f.actor.cur[''].isRunning()) f.actor.play('Idle', {fade: 0.25});
    f.actor.group.rotation.y = turn(f.actor.group.rotation.y, f.yaw, dt * 6);
    f.actor.mixer.update(dt);
  }
  fadeInFront();
  const t = performance.now() / 1000;
  for (let i = 0; i < items.length; i++) if (items[i].glow) items[i].glow.material.opacity = 0.42 + Math.sin(t * 7 + i * 2.3) * 0.05 + Math.sin(t * 3.1 + i) * 0.04;
  const centre = build.on ? build.cam : hero;
  lightPool(lights.concat(items.map(e => e.spot).filter(Boolean)), centre.x, centre.z);
  lamp.position.set(hero.x, 3.8, hero.z + 0.9);
  lamp.intensity = build.on ? 0 : 12;
  lamp.distance = 13;
  drawTags();
  return atGate;
}

// a house between the camera and the carver turns faint
const faded = new Map();
function fadedMat(m) {
  let f = faded.get(m.uuid);
  if (!f) { f = m.clone(); f.transparent = true; f.opacity = 0.28; f.depthWrite = false; faded.set(m.uuid, f); }
  f.map = m.map;
  return f;
}
function setFaded(e, on) {
  if (e.faded === on) return;
  e.faded = on;
  e.obj.traverse(o => {
    if (!o.isMesh || !(o.material.isMeshLambertMaterial)) return;
    if (on) { o.userData.full = o.material; o.material = fadedMat(o.material); }
    else if (o.userData.full) o.material = o.userData.full;
  });
}
function fadeInFront() {
  for (const e of items) {
    const dz = e.it.z - hero.z, dx = Math.abs(e.it.x - hero.x);
    setFaded(e, !build.on && e.def.h > 2.2 && dz > 0.4 && dz < e.def.h * 0.8 + e.def.fp[1] && dx < e.def.fp[0] + 0.5);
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
    if (!f.tag) { f.tag = document.createElement('div'); f.tag.className = 'tag'; box.appendChild(f.tag); }
    const p = toScreen(f.x, f.def.height + 0.75, f.z);
    f.tag.hidden = build.on || p.y < 76 || p.y > window.innerHeight - 40 || p.x < -20 || p.x > window.innerWidth + 20;
    if (f.tag.hidden) continue;
    const text = f.def.name.split(',')[0] + (can[f.id] ? ' ▲' : '');
    if (f.tag.textContent !== text) f.tag.textContent = text;
    f.tag.classList.toggle('can', !!can[f.id]);
    f.tag.style.left = p.x + 'px';
    f.tag.style.top = p.y + 'px';
  }
  // on the title, a name that would run through the words stays away
  const words = title.hidden ? [] : [...title.firstElementChild.children].map(e => e.getBoundingClientRect());
  for (const f of folk) f.tag.style.visibility = words.some(b => meets(f.tag.getBoundingClientRect(), b)) ? 'hidden' : '';
}

/* ---------- building ---------- */
function outline(fp, color) {
  const w = fp[0] + 0.15, d = fp[1] + 0.15;
  const pts = [[-w, -d], [w, -d], [w, d], [-w, d]];
  const g = new THREE.Group(), mat = new THREE.MeshBasicMaterial({color, transparent: true, opacity: 0.9, depthTest: false});
  for (let i = 0; i < 4; i++) {
    const [ax, az] = pts[i], [bx, bz] = pts[(i + 1) % 4];
    const len = Math.hypot(bx - ax, bz - az);
    const m = new THREE.Mesh(new THREE.BoxGeometry(len + 0.1, 0.02, 0.1), mat);
    m.position.set((ax + bx) / 2, 0.08, (az + bz) / 2);
    m.rotation.y = -Math.atan2(bz - az, bx - ax);
    m.renderOrder = 5;
    g.add(m);
  }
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
  if (Math.abs(it.x) + ex > WALL.x - 0.5 || it.z - ez < WALL.z0 + 0.6 || it.z + ez > WALL.z1 - 0.15) return false;
  if (overlap(it, def.fp, {x: 0, z: WALL.z0 + 2, r: 0}, [2.4, 3])) return false;
  const thin = d => d.cat === 'Fences';
  for (const e of items) {
    if (e === ignore) continue;
    if (e.def.solid === false && def.solid === false) { if (Math.hypot(e.it.x - it.x, e.it.z - it.z) < 0.6) return false; continue; }
    if (e.def.solid === false || def.solid === false) continue;
    const trim = thin(def) && thin(e.def) ? 0.22 : 0.04;
    if (overlap(it, [def.fp[0] - trim, def.fp[1] - trim], e.it, [e.def.fp[0] - trim, e.def.fp[1] - trim])) return false;
  }
  return true;
}
function showGhost() {
  const g = build.ghost;
  g.obj.position.set(g.it.x, 0.12, g.it.z);
  g.obj.rotation.y = g.it.r;
  build.ok = fits(g.it, g.def, g.from);
  dropMark();
  build.mark = outline(g.def.fp, build.ok ? '#9fe08a' : '#ff6a55');
  build.mark.position.set(g.it.x, 0, g.it.z);
  build.mark.rotation.y = g.it.r;
  root.add(build.mark);
}
export function startBuild() {
  build.on = true;
  build.cam.x = clamp(hero.x, -10, 10);
  build.cam.z = clamp(hero.z - 1, -13, 13);
  clearGhost();
}
export function stopBuild() {
  cancelGhost();
  clearGhost();
  build.on = false;
  persist();
}
export function pan(dx, dy) {
  const unit = 2 * camera.position.distanceTo(new V3(build.cam.x, 0.6, build.cam.z + 2.2)) * Math.tan(THREE.MathUtils.degToRad(19)) / window.innerHeight;
  build.cam.x = clamp(build.cam.x - dx * unit, -WALL.x + 1, WALL.x - 1);
  build.cam.z = clamp(build.cam.z - dy * unit / 0.8, WALL.z0 + 1, WALL.z1 - 1);
}
export function beginNew(typeId) {
  cancelGhost();
  clearGhost();
  const def = BUILD_BY_ID[typeId];
  const obj = makeObject(typeId);
  root.add(obj);
  const it = {t: typeId, x: 0, z: 0, r: build.lastRot || 0};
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
  setFaded(e, false);
  e.obj.visible = false;
  if (e.glow) e.glow.visible = false;
  const obj = makeObject(e.it.t);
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
export function confirmGhost() {
  const g = build.ghost;
  if (!g || !build.ok) return false;
  if (g.isNew) {
    if (!canPay(g.def.cost)) return false;
    pay(g.def.cost);
    const it = {...g.it};
    G.save.layout.push(it);
    addItem(it);
  } else {
    const e = g.from, f = folk.find(x => x.home === e);
    Object.assign(e.it, {x: g.it.x, z: g.it.z, r: g.it.r});
    removeEntry(e);
    const fresh = addItem(e.it);
    if (f) { f.home = fresh; moveFolk(fresh); }
  }
  sfx('place');
  if (g.isNew && g.def.bonus) sfx('built', {wait: 0.2});
  spray(g.it.x, 0.3, g.it.z, '#8a7460', 26, 3.2);
  const again = g.isNew && g.def.cat === 'Fences' && canPay(g.def.cost) ? {t: g.def.id, x: g.it.x, z: g.it.z, r: g.it.r, len: Math.max(...g.def.fp) * 2} : null;
  clearGhost();
  persist();
  if (again) {   // fences keep coming, end to end
    beginNew(again.t);
    build.ghost.it.r = again.r;
    const alongZ = BUILD_BY_ID[again.t].fp[1] > BUILD_BY_ID[again.t].fp[0];
    const dx = alongZ ? Math.sin(again.r) : Math.cos(again.r), dz = alongZ ? Math.cos(again.r) : -Math.sin(again.r);
    build.cam.x = again.x + dx * again.len; build.cam.z = again.z + dz * again.len;
  }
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
  pay(e.def.cost, 1);
  G.save.layout.splice(G.save.layout.indexOf(e.it), 1);
  spray(e.it.x, 0.5, e.it.z, '#8a7460', 20, 3);
  removeEntry(e);
  sfx('apart');
  clearGhost();
  persist();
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
    const lx = dx * c - dz * s, lz = dx * s + dz * c;
    if (Math.abs(lx) < e.def.fp[0] + 0.45 && Math.abs(lz) < e.def.fp[1] + 0.45 && e.def.fp[0] * e.def.fp[1] < area) { best = i; area = e.def.fp[0] * e.def.fp[1]; }
  });
  if (best < 0) {
    const hits = ray.intersectObjects(items.map(e => e.obj), true);
    if (hits.length) best = items.findIndex(e => { let o = hits[0].object; while (o && o !== e.obj) o = o.parent; return !!o; });
  }
  dropMark();
  build.sel = best;
  if (best >= 0) {
    const e = items[best];
    build.mark = outline(e.def.fp, '#ffc46b');
    build.mark.position.set(e.it.x, 0, e.it.z);
    build.mark.rotation.y = e.it.r;
    root.add(build.mark);
  }
}
export const selected = () => build.sel >= 0 ? items[build.sel] : null;
export const solidsNow = () => solids();
export const folkList = () => folk;
export const itemList = () => items;
export function refreshRoofs() {
  for (const e of items) setFaded(e, false);
  faded.clear();
}
