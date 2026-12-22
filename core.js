// Shared engine: renderer, camera, lights, models, characters, effects, sound.
import * as THREE from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {clone as cloneSkinned} from 'three/addons/utils/SkeletonUtils.js';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';

export {THREE};
export const V3 = THREE.Vector3;
export const $ = id => document.getElementById(id);
export const rand = (a, b) => a + Math.random() * (b - a);
export const irand = (a, b) => Math.floor(rand(a, b + 1));
export const pick = a => a[Math.floor(Math.random() * a.length)];
export const clamp = THREE.MathUtils.clamp;
export const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
export function turn(cur, to, k) {
  const d = Math.atan2(Math.sin(to - cur), Math.cos(to - cur));
  return cur + d * Math.min(1, k);
}
export function seeded(seed) { let s = seed % 2147483646 + 1; return () => (s = s * 16807 % 2147483647) / 2147483647; }

/* ---------- renderer, camera, light ---------- */
export const canvas = $('view');
export const renderer = new THREE.WebGLRenderer({canvas, antialias: true, powerPreference: 'high-performance'});
renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.08;
export const scene = new THREE.Scene();
scene.background = new THREE.Color('#1b1517');
scene.fog = new THREE.Fog('#1b1517', 36, 62);
export const camera = new THREE.PerspectiveCamera(38, 1, 1, 220);
const PITCH = THREE.MathUtils.degToRad(53);
export const view = {base: 26, zoom: 1, at: new V3(), shake: 0};

export function resize() {
  const w = window.innerWidth, h = window.innerHeight;
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  const t = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
  view.base = Math.max(11.4 / (2 * t * camera.aspect), 19);
  camera.updateProjectionMatrix();
}
export function aim(tx, tz, dt, zoom = 1, snap = false) {
  const k = snap ? 1 : Math.min(1, dt * 7);
  view.at.x += (tx - view.at.x) * k;
  view.at.z += (tz - view.at.z) * k;
  view.zoom += (zoom - view.zoom) * (snap ? 1 : Math.min(1, dt * 5));
  const d = view.base * view.zoom, s = calm ? 0 : view.shake;
  const sx = s > 0 ? rand(-s, s) : 0, sz = s > 0 ? rand(-s, s) : 0;
  camera.position.set(view.at.x + sx, Math.sin(PITCH) * d, view.at.z + Math.cos(PITCH) * d + sz);
  camera.lookAt(view.at.x + sx, 0.6, view.at.z + sz);
  view.shake = Math.max(0, view.shake - dt * 1.6);
  scene.fog.near = d + 8;
  scene.fog.far = d + 34;
}
export const shake = v => { view.shake = Math.max(view.shake, v); };

export const hemi = new THREE.HemisphereLight('#93a2cc', '#2a1c13', 1.65);
export const moon = new THREE.DirectionalLight('#b8c6ff', 2.0);
moon.position.set(-7, 13, 6);
export const lamp = new THREE.PointLight('#ff9d45', 17, 13, 1.4);
export const pool = [0, 1, 2, 3].map(() => new THREE.PointLight('#ffab57', 0, 12, 1.5));
scene.add(hemi, moon, lamp, ...pool);
// only four real lights for lanterns and candles: hand them to the nearest ones
export function lightPool(spots, x, z) {
  const near = spots.map(s => [s, (s.x - x) ** 2 + (s.z - z) ** 2]).sort((a, b) => a[1] - b[1]);
  pool.forEach((l, i) => {
    const s = near[i] && near[i][0];
    if (!s) { l.intensity = 0; return; }
    l.position.set(s.x, s.y, s.z);
    l.color.set(s.c || '#ffab57');
    l.intensity = s.i || 14;
  });
}

/* ---------- textures made here ---------- */
export function canvasTexture(size, draw, repeat) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  draw(c.getContext('2d'), size);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(repeat[0], repeat[1]); t.anisotropy = 4; }
  return t;
}
export function groundTexture(look, repeat) {
  return canvasTexture(512, (g, S) => {
    g.fillStyle = look.base; g.fillRect(0, 0, S, S);
    const wrap = fn => { const x = Math.random() * S, y = Math.random() * S; for (const ox of [-S, 0, S]) for (const oy of [-S, 0, S]) fn(x + ox, y + oy); };
    for (let i = 0; i < 380; i++) {
      const r = rand(8, 44), c = Math.random() < 0.55 ? look.dark : look.light, a = rand(0.04, 0.11);
      wrap((x, y) => { g.fillStyle = `rgba(${c},${a})`; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); });
    }
    if (look.tiles) {
      g.strokeStyle = 'rgba(10,8,8,.45)'; g.lineWidth = 3;
      const step = S / 8;
      for (let r = 0; r < 8; r++) for (let c = 0; c < 8; c++) {
        g.strokeRect(c * step + (r % 2 ? step / 2 : 0) + rand(-3, 3), r * step + rand(-3, 3), step, step);
      }
    }
    for (let i = 0; i < 900; i++) { g.fillStyle = `rgba(212,196,165,${rand(0.06, 0.22)})`; g.fillRect(Math.random() * S, Math.random() * S, rand(1, 3), rand(1, 3)); }
    g.strokeStyle = look.tuft; g.lineWidth = 1.2;
    for (let i = 0; i < (look.tufts ?? 180); i++) {
      const x = Math.random() * S, y = Math.random() * S;
      for (let k = 0; k < 4; k++) { g.beginPath(); g.moveTo(x + k * 2, y); g.lineTo(x + k * 2 + rand(-6, 6), y - rand(4, 12)); g.stroke(); }
    }
  }, repeat);
}
export const glowMap = canvasTexture(128, g => {
  const gr = g.createRadialGradient(64, 64, 2, 64, 64, 62);
  gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.25, 'rgba(255,255,255,.45)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
});
export function glow(x, y, z, size, color = '#ffab4a', opacity = 0.55) {
  const s = new THREE.Sprite(new THREE.SpriteMaterial({map: glowMap, color, transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false}));
  s.position.set(x, y, z);
  s.scale.setScalar(size);
  return s;
}
const blobMap = canvasTexture(64, g => {
  const gr = g.createRadialGradient(32, 32, 4, 32, 32, 31);
  gr.addColorStop(0, 'rgba(0,0,0,.7)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
});
const blobGeo = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
const blobMat = new THREE.MeshBasicMaterial({map: blobMap, transparent: true, depthWrite: false});
export function blob(size) { const m = new THREE.Mesh(blobGeo, blobMat); m.scale.setScalar(size); m.position.y = 0.025; return m; }

/* ---------- models ---------- */
export const PROPS = {};     // name -> object, shared geometry
export const BOX = {};       // name -> bounding box at scale 1
export const CHARS = {};     // name -> {scene, clips, height, map}
export const TEX = {};
export const MATS = {};
export let ROOF = 'rust';
export function setRoof(name) {
  ROOF = name;
  if (MATS.hex) { MATS.hex.map = TEX['hex_' + name]; MATS.hex.needsUpdate = true; }
}

const PACKS = ['hal', 'dun', 'hex', 'wpn'];
const PEOPLE = {hero: 'hero', minion: 'bones', runner: 'bones', brute: 'bones', caster: 'bones', barbarian: 'barbarian', knight: 'knight', mage: 'mage', rogue: 'rogue'};
const SHEETS = ['hal', 'dun', 'hex_rust', 'hex_slate', 'hex_moss', 'hex_ash', 'hero', 'bones', 'barbarian', 'knight', 'mage', 'rogue'];

export async function loadAssets(progress) {
  const loader = new GLTFLoader(), textures = new THREE.TextureLoader();
  let done = 0;
  const total = SHEETS.length + PACKS.length + Object.keys(PEOPLE).length;
  const tick = () => progress(++done, total);
  await Promise.all(SHEETS.map(async n => {
    const t = await textures.loadAsync('./m/' + n + '.png');
    t.flipY = false; t.colorSpace = THREE.SRGBColorSpace;
    TEX[n] = t; tick();
  }));
  MATS.hal = new THREE.MeshLambertMaterial({map: TEX.hal});
  MATS.dun = new THREE.MeshLambertMaterial({map: TEX.dun});
  MATS.hex = new THREE.MeshLambertMaterial({map: TEX['hex_' + ROOF]});
  const weaponMats = {};
  await Promise.all(PACKS.map(async p => {
    const g = await loader.loadAsync('./m/' + p + '.glb');
    g.scene.updateMatrixWorld(true);
    for (const node of [...g.scene.children]) {
      const [name, sheet] = node.name.split('@');
      let mat = MATS[p];
      if (p === 'wpn') {
        const key = /bones|skeleton/.test(sheet || '') || /skeleton/.test(name) ? 'bones' : (TEX[sheet] ? sheet : 'knight');
        mat = weaponMats[key] || (weaponMats[key] = new THREE.MeshLambertMaterial({map: TEX[key]}));
      }
      node.traverse(o => { o.userData.shared = true; if (o.isMesh) o.material = mat; });
      PROPS[name] = node;
      BOX[name] = new THREE.Box3().setFromObject(node);
    }
    tick();
  }));
  await Promise.all(Object.entries(PEOPLE).map(async ([n, sheet]) => {
    const g = await loader.loadAsync('./m/' + n + '.glb');
    g.scene.updateMatrixWorld(true);
    const box = new THREE.Box3();
    g.scene.traverse(o => {
      if (!o.isMesh) return;
      const eyes = o.material.name === 'Glow';
      o.material = eyes ? new THREE.MeshBasicMaterial({color: '#ff5b2e', name: 'Glow'}) : new THREE.MeshLambertMaterial({map: TEX[sheet], name: 'skin'});
      if (/(Body|Head|Leg|Arm|Skull)/.test(o.name)) { o.geometry.computeBoundingBox(); box.union(o.geometry.boundingBox.clone().applyMatrix4(o.matrixWorld)); }
    });
    const clips = {};
    for (const c of g.animations) clips[c.name] = c;
    CHARS[n] = {scene: g.scene, clips, height: box.isEmpty() ? 2.4 : box.max.y - Math.min(0, box.min.y)};
    tick();
  }));
}

export function prop(name, s = 1) {
  const o = PROPS[name].clone(true);
  o.scale.setScalar(s);
  return o;
}

// bake many still props into a few meshes (one per material and map square)
export function bakeStatic(items, cell = 14) {
  const bins = new Map(), m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
  for (const it of items) {
    const src = PROPS[it.n];
    e.set(it.rx || 0, it.ry || 0, it.rz || 0);
    const s = it.s || 1;
    m.compose(new V3(it.x, it.y || 0, it.z), q.setFromEuler(e), new V3(s, s * (it.sy || 1), s));
    src.updateMatrixWorld(true);
    src.traverse(o => {
      if (!o.isMesh) return;
      const g = o.geometry, out = new THREE.BufferGeometry();
      for (const [key, size] of [['position', 3], ['normal', 3], ['uv', 2]]) {
        const a = g.attributes[key], arr = new Float32Array(g.attributes.position.count * size);
        if (a) for (let i = 0; i < a.count; i++) { arr[i * size] = a.getX(i); arr[i * size + 1] = a.getY(i); if (size === 3) arr[i * size + 2] = a.getZ(i); }
        out.setAttribute(key, new THREE.BufferAttribute(arr, size));
      }
      out.setIndex(g.index ? Array.from(g.index.array) : Array.from({length: g.attributes.position.count}, (_, i) => i));
      out.applyMatrix4(o.matrixWorld);
      out.applyMatrix4(m);
      const key = o.material.uuid + ':' + Math.floor(it.x / cell) + ':' + Math.floor(it.z / cell);
      let bin = bins.get(key);
      if (!bin) bins.set(key, bin = {mat: o.material, list: []});
      bin.list.push(out);
    });
  }
  const group = new THREE.Group();
  for (const {mat, list} of bins.values()) {
    const merged = mergeGeometries(list);
    list.forEach(g => g.dispose());
    merged.computeBoundingSphere();
    group.add(new THREE.Mesh(merged, mat));
  }
  return group;
}
export function disposeTree(o) {
  scene.remove(o);
  o.traverse(c => { if (c.isMesh && c.userData.own !== false && c.geometry && !c.userData.shared) c.geometry.dispose(); if (c.isSprite) c.material.dispose(); });
}

/* ---------- characters ---------- */
const UPPER = /^(spine|chest|upperarm|lowerarm|wrist|hand|head|elbowIK|handIK)/;
export class Actor {
  constructor(key, {tint = '#ffffff', height = 2, hide = [], shadow = true} = {}) {
    const src = CHARS[key];
    this.key = key;
    this.clips = src.clips;
    this.root = cloneSkinned(src.scene);
    this.root.scale.setScalar(height / src.height);
    this.group = new THREE.Group();
    this.group.add(this.root);
    if (shadow) { const b = blob(height * 0.78); b.userData.shared = true; this.group.add(b); }
    this.mat = null;
    this.limbs = {};
    this.root.traverse(o => {
      if (!o.isMesh) return;
      o.userData.shared = true;
      if (hide.includes(o.name)) o.visible = false;
      if (o.material.name !== 'Glow') {
        if (!this.mat) { this.mat = o.material.clone(); this.mat.color.set(tint); }
        o.material = this.mat;
      }
      if (o.isSkinnedMesh) o.boundingSphere = new THREE.Sphere(new V3(0, 1, 0), 3.2);
      const re = /(ArmLeft|ArmRight|LegLeft|LegRight|Head|Jaw|Eyes|Helmet|Hood|Skull|Hat)/;
      const label = re.exec(o.name) || re.exec(o.parent.name);
      if (label) {
        const k = /Arm|Leg/.test(label[1]) ? label[1] : 'Head';
        (this.limbs[k] || (this.limbs[k] = [])).push(o);
      }
    });
    this.mixer = new THREE.AnimationMixer(this.root);
    this.cur = {};
    this.cache = {};
  }
  clip(name, part) {
    if (!part) return this.clips[name];
    const key = name + ':' + part;
    if (!this.clips[key]) {
      const full = this.clips[name];
      this.clips[key] = new THREE.AnimationClip(key, full.duration, full.tracks.filter(t => UPPER.test(t.name) === (part === 'up')));
    }
    return this.clips[key];
  }
  play(name, {part = '', once = false, speed = 1, fade = 0.14, restart = false} = {}) {
    const a = this.cache[name + part] || (this.cache[name + part] = this.mixer.clipAction(this.clip(name, part)));
    const prev = this.cur[part];
    if (prev === a && !restart) { a.timeScale = speed; return a; }
    a.reset();
    a.timeScale = speed;
    a.setLoop(once ? THREE.LoopOnce : THREE.LoopRepeat, once ? 1 : Infinity);
    a.clampWhenFinished = once;
    a.setEffectiveWeight(1);
    a.play();
    if (prev && prev !== a) { if (fade) prev.crossFadeTo(a, fade, false); else prev.stop(); }
    this.cur[part] = a;
    return a;
  }
  stopAll() { this.mixer.stopAllAction(); this.cur = {}; }
  bone(name) { return this.root.getObjectByName(name); }
  dispose() {
    this.group.parent && this.group.parent.remove(this.group);
    this.mixer.stopAllAction();
    if (this.mat) this.mat.dispose();
    this.root.traverse(o => { if (o.isSkinnedMesh) o.skeleton.dispose(); });   // each copy owns a bone texture
  }
}

/* ---------- collisions ---------- */
export function pushOut(o, rad, list) {
  for (const c of list) {
    if (c.off) continue;
    const dx = o.x - c.x, dz = o.z - c.z;
    if (c.r) {
      const min = c.r + rad;
      if (Math.abs(dx) > min || Math.abs(dz) > min) continue;
      const d = Math.hypot(dx, dz) || 0.001;
      if (d < min) { o.x = c.x + dx / d * min; o.z = c.z + dz / d * min; }
    } else {
      const reach = c.hw + c.hd + rad;
      if (Math.abs(dx) > reach || Math.abs(dz) > reach) continue;
      const cos = Math.cos(c.a || 0), sin = Math.sin(c.a || 0);
      let lx = dx * cos - dz * sin, lz = dx * sin + dz * cos;
      const px = c.hw + rad - Math.abs(lx), pz = c.hd + rad - Math.abs(lz);
      if (px <= 0 || pz <= 0) continue;
      if (px < pz) lx += Math.sign(lx || 1) * px; else lz += Math.sign(lz || 1) * pz;
      o.x = c.x + lx * cos + lz * sin;
      o.z = c.z - lx * sin + lz * cos;
    }
  }
}

/* ---------- effects ---------- */
const PN = 420, dummy = new THREE.Object3D(), color = new THREE.Color();
const chips = new THREE.InstancedMesh(new THREE.TetrahedronGeometry(0.1), new THREE.MeshBasicMaterial(), PN);
chips.frustumCulled = false;
const chip = Array.from({length: PN}, () => ({life: 0, p: new V3(), v: new V3(), s: 1}));
let chipAt = 0;
for (let i = 0; i < PN; i++) { dummy.scale.setScalar(0); dummy.updateMatrix(); chips.setMatrixAt(i, dummy.matrix); chips.setColorAt(i, color.set('#fff')); }
export function spray(x, y, z, col, n, speed, dx = 0, dz = 0) {
  for (let i = 0; i < n; i++) {
    const c = chip[chipAt];
    c.p.set(x, y, z);
    c.v.set(rand(-1, 1) * speed * 0.6 + dx * speed, rand(0.2, 1.1) * speed, rand(-1, 1) * speed * 0.6 + dz * speed);
    c.life = rand(0.35, 0.85); c.s = rand(0.6, 1.5);
    chips.setColorAt(chipAt, color.set(col));
    chipAt = (chipAt + 1) % PN;
  }
  chips.instanceColor.needsUpdate = true;
}
const DN = 110;
const stains = new THREE.InstancedMesh(new THREE.CircleGeometry(1, 9).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({color: '#2e0705', transparent: true, opacity: 0.6, depthWrite: false}), DN);
stains.frustumCulled = false;
let stainAt = 0;
export function stain(x, z, s) {
  dummy.position.set(x, 0.03 + (stainAt % 9) * 0.0008, z); dummy.rotation.set(0, rand(0, 6.3), 0); dummy.scale.set(s, 1, s * rand(0.5, 0.9));
  dummy.updateMatrix(); stains.setMatrixAt(stainAt, dummy.matrix); stains.instanceMatrix.needsUpdate = true;
  stainAt = (stainAt + 1) % DN;
}
dummy.scale.setScalar(0); dummy.updateMatrix();
for (let i = 0; i < DN; i++) stains.setMatrixAt(i, dummy.matrix);
dummy.scale.setScalar(1);
scene.add(chips, stains);

const flashes = [];
function flashShape(geo, col, opacity, life) {
  const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({color: col, transparent: true, opacity, vertexColors: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide}));
  scene.add(m);
  flashes.push({m, t: 0, life, opacity});
  return m;
}
const arcGeo = new THREE.RingGeometry(0.62, 1, 28, 1, -1.35, 2.7);
{
  const pos = arcGeo.attributes.position, col = [];
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i);
    const along = clamp((Math.atan2(y, x) + 1.35) / 2.7, 0, 1), out = clamp((Math.hypot(x, y) - 0.62) / 0.38, 0, 1);
    const v = along * along * (0.2 + 0.8 * out);
    col.push(v, v, v);
  }
  arcGeo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  arcGeo.rotateX(-Math.PI / 2);
}
const trailGeo = new THREE.BufferGeometry();
trailGeo.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, -0.5, 0, 0.8, 0.5, 0, 0.8, 0, 0, 1], 3));
trailGeo.setAttribute('color', new THREE.Float32BufferAttribute([0, 0, 0, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 1, 1, 1], 3));
trailGeo.setIndex([0, 1, 3, 0, 3, 2]);
export function slash(x, z, yaw, reach, col = '#f1e4c8') {
  const a = flashShape(arcGeo, col, 0.9, 0.16);
  a.position.set(x, 0.9, z); a.rotation.y = yaw - Math.PI / 2; a.scale.setScalar(reach);
}
export function streak(x0, z0, yaw, len) {
  const t = flashShape(trailGeo, '#ff9a36', 0.9, 0.3);
  t.position.set(x0, 0.55, z0); t.rotation.y = yaw; t.scale.set(1.1, 1, len);
}

export function updateFx(dt) {
  for (let i = 0; i < PN; i++) {
    const c = chip[i];
    if (c.life > 0) {
      c.life -= dt; c.v.y -= 15 * dt; c.p.addScaledVector(c.v, dt);
      if (c.p.y < 0.05) { c.p.y = 0.05; c.v.set(0, 0, 0); }
      dummy.position.copy(c.p); dummy.rotation.set(c.life * 9, c.life * 7, 0); dummy.scale.setScalar(c.life > 0 ? c.s * Math.min(1, c.life * 3) : 0);
    } else { dummy.position.set(0, -5, 0); dummy.scale.setScalar(0); }
    dummy.updateMatrix(); chips.setMatrixAt(i, dummy.matrix);
  }
  chips.instanceMatrix.needsUpdate = true;
  for (const f of flashes) {
    f.t += dt;
    f.m.material.opacity = f.opacity * Math.max(0, 1 - f.t / f.life);
    if (f.t >= f.life) { scene.remove(f.m); f.m.material.dispose(); f.done = true; }
  }
  for (let i = flashes.length - 1; i >= 0; i--) if (flashes[i].done) flashes.splice(i, 1);
}
export function clearFx() {
  for (const c of chip) c.life = 0;
  for (const f of flashes) { scene.remove(f.m); f.m.material.dispose(); }
  flashes.length = 0;
  dummy.scale.setScalar(0); dummy.updateMatrix();
  for (let i = 0; i < DN; i++) stains.setMatrixAt(i, dummy.matrix);
  stains.instanceMatrix.needsUpdate = true;
  updateFx(0);
  $('fx').textContent = '';
}

/* ---------- floating text ---------- */
const proj = new V3();
export function toScreen(x, y, z) {
  proj.set(x, y, z).project(camera);
  return {x: (proj.x + 1) / 2 * window.innerWidth, y: (1 - proj.y) / 2 * window.innerHeight, behind: proj.z > 1};
}
export function say(text, x, y, z, cls) {
  const fx = $('fx'), p = toScreen(x, y, z);
  const el = document.createElement('div');
  el.className = 'say ' + (cls || '');
  el.textContent = text;
  el.style.left = clamp(p.x, 80, window.innerWidth - 80) + 'px';
  el.style.top = clamp(p.y, 140, window.innerHeight - 190) + 'px';
  while (fx.querySelectorAll('.say').length > 4) fx.querySelector('.say').remove();
  fx.appendChild(el);
  setTimeout(() => el.remove(), 1300);
}

/* ---------- sound (all synthesised) ---------- */
let ac = null, noise = null;
export const audio = {muted: false};
export function audioInit() {
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  try {
    if (!ac) {
      ac = new AC();
      noise = ac.createBuffer(1, ac.sampleRate, ac.sampleRate);
      const d = noise.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      const src = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
      src.buffer = noise; src.loop = true; f.type = 'lowpass'; f.frequency.value = 220; g.gain.value = audio.muted ? 0 : 0.06;
      src.connect(f); f.connect(g); g.connect(ac.destination); src.start();
      ac.wind = g;
    }
    const r = ac.resume();
    if (r && r.catch) r.catch(() => {});
  } catch (e) { ac = null; }
}
export function setMuted(m) { audio.muted = m; if (ac && ac.wind) ac.wind.gain.value = m ? 0 : 0.06; if (!m) audioInit(); }
function hiss(type, f0, f1, dur, gain, q) {
  if (!ac || audio.muted) return;
  const t = ac.currentTime, src = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
  src.buffer = noise; f.type = type; f.Q.value = q || 1;
  f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + dur);
  g.gain.setValueAtTime(gain, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  src.connect(f); f.connect(g); g.connect(ac.destination);
  src.start(t, Math.random() * 0.4, dur + 0.05);
}
function tone(f0, f1, dur, gain, type, delay = 0) {
  if (!ac || audio.muted) return;
  const t = ac.currentTime + delay, o = ac.createOscillator(), g = ac.createGain();
  o.type = type || 'sine';
  o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + dur);
  g.gain.setValueAtTime(gain, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  o.connect(g); g.connect(ac.destination); o.start(t); o.stop(t + dur + 0.02);
}
const lastSound = {};
function throttled(name, gap, fn) { const n = performance.now(); if (n - (lastSound[name] || 0) > gap) { lastSound[name] = n; fn(); } }
export const sfx = {
  swing: () => hiss('bandpass', 900, 2600, 0.11, 0.13, 2),
  hit: () => throttled('hit', 50, () => { hiss('bandpass', 600, 240, 0.08, 0.34, 3); tone(140, 75, 0.09, 0.22); }),
  lunge: () => { hiss('bandpass', 500, 3200, 0.2, 0.32, 1.4); tone(120, 60, 0.18, 0.2); },
  carve: () => throttled('carve', 60, () => { hiss('highpass', 3200, 1500, 0.06, 0.4); hiss('lowpass', 2200, 260, 0.2, 0.5); tone(175, 48, 0.24, 0.55); }),
  hurt: () => throttled('hurt', 120, () => { tone(120, 40, 0.34, 0.65); hiss('lowpass', 560, 110, 0.26, 0.38); }),
  grab: () => throttled('grab', 45, () => tone(rand(420, 500), 880, 0.08, 0.12, 'triangle')),
  coin: () => throttled('coin', 60, () => { tone(1500, 1500, 0.07, 0.09, 'square'); tone(2100, 2100, 0.12, 0.08, 'square', 0.06); }),
  rise: () => throttled('rise', 500, () => { tone(58, 100, 0.5, 0.18); hiss('bandpass', 220, 480, 0.45, 0.18, 6); }),
  scream: () => { tone(880, 210, 0.9, 0.2, 'sawtooth'); hiss('bandpass', 1900, 500, 0.8, 0.18, 9); },
  open: () => { hiss('bandpass', 250, 700, 0.35, 0.3, 8); tone(90, 70, 0.2, 0.3, 'square'); },
  dig: () => throttled('dig', 180, () => hiss('lowpass', 900, 200, 0.16, 0.4)),
  chop: () => throttled('chop', 120, () => { hiss('bandpass', 1200, 500, 0.07, 0.35, 2); tone(220, 90, 0.1, 0.3); }),
  place: () => { tone(130, 60, 0.2, 0.45); hiss('lowpass', 700, 150, 0.2, 0.35); },
  rare: () => [523, 659, 784, 1046].forEach((f, i) => tone(f, f, 0.55, 0.13, 'triangle', i * 0.09)),
  bell: () => { tone(392, 390, 1.4, 0.16); tone(588, 586, 1.1, 0.08); tone(784, 780, 0.7, 0.05); },
  home: () => [392, 523, 659].forEach((f, i) => tone(f, f, 0.5, 0.16, 'triangle', i * 0.12)),
  cast: () => throttled('cast', 100, () => { tone(300, 900, 0.35, 0.12, 'sawtooth'); hiss('bandpass', 700, 2400, 0.35, 0.12, 8); }),
  thud: () => { tone(80, 30, 0.45, 0.8); hiss('lowpass', 500, 80, 0.4, 0.5); },
};
