// A raid: walk a hand-made place, open things, fight what guards them, get home.
import {renderer, THREE, V3, $, rand, irand, pick, clamp, turn, seeded, scene, camera, Actor, PROPS, MATS, TEX, prop, bakeStatic, disposeTree,
  glow, blob, groundTexture, lightPool, lamp, aim, shake, say, spray, stain, slash, streak, clearFx, pushOut, toScreen} from './core.js';
import {G, SLOTS, persist, stats, wornGear, setWorn, trimStash, rollGear, makeGear, RARITY, WEAPONS, NOTES, MAT_NAMES, MAT_COLOR} from './items.js';
import {gainXp, levelOf} from './skills.js';
import * as Arts from './abilities.js';
import {sfx, soundscape, bossMusic, hushMusic, fightNear} from './audio.js';
import {hero, spawnHero, walk, locomotion, place, confine, equip} from './hero.js';
import {AREAS} from './areas.js';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';

export const R = {on: false, events: {banner() {}, note() {}, gear() {}, level() {}, end() {}}};

/* ---------- what walks here ---------- */
// xp: what it teaches you. voice: how it sounds idling, and cry: when it goes for you (sound, pitch)
const KIND = {
  minion: {model: 'minion', tint: '#bfb49c', height: 1.95, hp: 3, speed: 2.7, sight: 7.5, walk: 'Walking_D_Skeletons', ref: 1.5, atk: 'Unarmed_Melee_Attack_Punch_A', type: 'arc', windup: 0.55, reach: 1.6, dmg: 11, cd: 0.9, bone: 1, weight: 1, xp: 4, voice: ['groan', 1], cry: ['groan', 1.15]},
  runner: {model: 'runner', tint: '#93a276', height: 1.9, hp: 2.6, speed: 3.9, sight: 8.5, walk: 'Running_C', ref: 4.2, atk: '1H_Melee_Attack_Stab', type: 'dash', windup: 0.55, reach: 3.8, dmg: 12, cd: 1.6, bone: 1, weight: 1, xp: 5, voice: ['snarl', 0.8], cry: ['snarl', 1.05]},
  brute:  {model: 'brute', tint: '#a07c6c', height: 2.95, hp: 17, speed: 2.1, sight: 7.5, walk: 'Walking_D_Skeletons', ref: 1.9, atk: '2H_Melee_Attack_Chop', type: 'slam', windup: 0.95, reach: 2.7, radius: 2.3, dmg: 28, cd: 1.3, bone: 5, weight: 3, heart: 1, xp: 20, voice: ['groan', 0.68], cry: ['roar', 1]},
  caster: {model: 'caster', tint: '#948fc4', height: 2.05, hp: 3.2, speed: 2.4, sight: 9.5, walk: 'Walking_D_Skeletons', ref: 1.5, atk: 'Spellcast_Shoot', type: 'orb', windup: 0.8, reach: 8.5, dmg: 13, cd: 2.3, bone: 2, weight: 1, xp: 7, voice: ['groan', 1.3], cry: ['cast', 1]},
  miller: {model: 'brute', tint: '#6f93a0', height: 4.1, hp: 100, speed: 2.4, sight: 12, walk: 'Walking_D_Skeletons', ref: 2.4, atk: '2H_Melee_Attack_Chop', type: 'boss', windup: 1.05, reach: 3.4, radius: 3.3, dmg: 32, cd: 1.0, bone: 14, weight: 8, xp: 150, voice: ['groan', 0.5], cry: ['roar', 0.72]},
};
const TIER = [{hp: 1, dmg: 1, xp: 1}, {hp: 1.45, dmg: 1.4, xp: 1.5}, {hp: 1.8, dmg: 1.5, xp: 2}];
const LIMBS = ['ArmLeft', 'ArmRight', 'Head', 'LegLeft', 'LegRight'];

/* ---------- building the place ---------- */
let treeGeos = null;
function treeGeometry(seed) {
  const r = seeded(seed), bits = [], up = new V3(0, 1, 0);
  (function limb(start, dir, len, rad, depth) {
    const end = start.clone().addScaledVector(dir, len);
    const g = new THREE.CylinderGeometry(rad * 0.58, rad, len, 6, 1, true);
    g.translate(0, len / 2, 0);
    g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(up, dir));
    g.translate(start.x, start.y, start.z);
    bits.push(g);
    if (depth <= 0) return;
    const n = depth === 3 ? 3 : 2;
    for (let i = 0; i < n; i++) {
      const a = (i / n + r() * 0.35) * Math.PI * 2;
      const d = dir.clone().multiplyScalar(0.7).add(new V3(Math.cos(a) * 0.85, r() * 0.45 - 0.08, Math.sin(a) * 0.85)).normalize();
      limb(end, d, len * (0.66 + r() * 0.18), rad * 0.56, depth - 1);
    }
  })(new V3(), new V3(r() * 0.3 - 0.15, 1, r() * 0.3 - 0.15).normalize(), 1.55, 0.33, 3);
  const out = mergeGeometries(bits);
  bits.forEach(g => g.dispose());
  return out;
}
const bark = new THREE.MeshLambertMaterial({color: '#4a362b'});
const fruitMat = new THREE.MeshBasicMaterial({color: '#e2512f'});
const fruitGeo = new THREE.SphereGeometry(0.13, 8, 6);
const paperMat = new THREE.MeshBasicMaterial({color: '#f1e3bd'});
const paperGeo = new THREE.BoxGeometry(0.5, 0.04, 0.66);
const ringGeo = new THREE.RingGeometry(1.5, 1.75, 44).rotateX(-Math.PI / 2);
const starMap = (() => {
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const g = c.getContext('2d');
  for (const [w, h] of [[60, 5], [5, 60], [22, 22]]) {
    const gr = g.createRadialGradient(32, 32, 0, 32, 32, Math.max(w, h) / 2);
    gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.beginPath(); g.ellipse(32, 32, w / 2, h / 2, 0, 0, 7); g.fill();
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
})();
function glint(x, z, y = 1.7) {
  const s = new THREE.Sprite(new THREE.SpriteMaterial({map: starMap, color: '#ffe2a0', transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, depthTest: false}));
  s.position.set(x, y, z);
  s.scale.setScalar(0.85);
  s.renderOrder = 6;
  R.root.add(s);
  return s;
}
const moundGeo = new THREE.SphereGeometry(1, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2).scale(0.62, 0.3, 1.0);
const moundMat = new THREE.MeshLambertMaterial({color: '#6b4a34'});
const holeGeo = new THREE.CircleGeometry(1, 16).rotateX(-Math.PI / 2).scale(0.6, 1, 0.95);
const holeMat = new THREE.MeshBasicMaterial({color: '#140b08'});

function featureLayer(area) {
  const {x0, x1, z0, z1} = area.bounds, W = 1024, k = W / (x1 - x0), H = Math.round((z1 - z0) * k);
  const c = document.createElement('canvas');
  c.width = W; c.height = H;
  const g = c.getContext('2d');
  const X = x => (x - x0) * k, Z = z => (z - z0) * k;
  g.lineCap = 'round'; g.lineJoin = 'round';
  area.paint(g, {
    path(pts, width, color) {
      // a worn track: many soft dabs with ragged edges, then loose grit
      const soft = color.replace(/[\d.]+\)$/, m => (parseFloat(m) * 0.2).toFixed(3) + ')');
      for (let i = 1; i < pts.length; i++) {
        const [ax, az] = pts[i - 1], [bx, bz] = pts[i], len = Math.hypot(bx - ax, bz - az);
        for (let n = 0; n < len * 9; n++) {
          const t = n / (len * 9), x = ax + (bx - ax) * t + rand(-0.4, 0.4) * width, z = az + (bz - az) * t + rand(-0.4, 0.4) * width;
          g.fillStyle = soft; g.beginPath(); g.arc(X(x), Z(z), rand(0.18, 0.42) * width * k, 0, 7); g.fill();
        }
        for (let n = 0; n < len * 6; n++) {
          const t = Math.random(), x = ax + (bx - ax) * t + rand(-0.6, 0.6) * width, z = az + (bz - az) * t + rand(-0.6, 0.6) * width;
          g.fillStyle = `rgba(206,188,156,${rand(0.06, 0.2)})`; g.beginPath(); g.ellipse(X(x), Z(z), rand(2, 5), rand(1.5, 3.5), rand(0, 3), 0, 7); g.fill();
        }
      }
    },
    patch(x, z, rad, color) {
      const gr = g.createRadialGradient(X(x), Z(z), 1, X(x), Z(z), rad * k);
      gr.addColorStop(0, color); gr.addColorStop(1, color.replace(/[\d.]+\)$/, '0)'));
      g.fillStyle = gr; g.beginPath(); g.arc(X(x), Z(z), rad * k, 0, 7); g.fill();
    },
    floor(x, z, w, d, color) {
      R.paved.push([x, z, x + w, z + d]);
      g.fillStyle = color; g.fillRect(X(x), Z(z), w * k, d * k);
      const size = 1.6;
      g.strokeStyle = 'rgba(8,6,8,.5)'; g.lineWidth = 2;
      for (let row = 0, zz = z; zz < z + d - 0.01; row++, zz += size) {
        const h = Math.min(size, z + d - zz);
        for (let xx = x - (row % 2 ? size / 2 : 0); xx < x + w - 0.01; xx += size) {
          const left = Math.max(x, xx), wide = Math.min(x + w, xx + size) - left;
          g.fillStyle = `rgba(${Math.random() < 0.5 ? '255,240,230' : '0,0,0'},${rand(0.02, 0.09)})`;
          g.fillRect(X(left), Z(zz), wide * k, h * k);
          g.strokeRect(X(left), Z(zz), wide * k, h * k);
        }
      }
    },
  });
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(x1 - x0, z1 - z0).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({map: tex, transparent: true, depthWrite: false}));
  mesh.position.set((x0 + x1) / 2, 0.015, (z0 + z1) / 2);
  mesh.userData.tex = tex;
  return mesh;
}

function builder(area) {
  const statics = [], trees = [[], [], [], []], fruit = [];
  const root = R.root, B = area.bounds;
  const solid = c => R.colliders.push(c);
  const near = (x, z, d) => R.colliders.some(c => Math.hypot(c.x - x, c.z - z) < (c.r || Math.min(c.hw, c.hd)) + d) || R.acts.some(a => Math.hypot(a.x - x, a.z - z) < d + 1);
  const object = (name, x, z, s, ry) => { const o = prop(name, s); o.position.set(x, 0, z); o.rotation.y = ry || 0; root.add(o); return o; };
  const act = a => { R.acts.push({reach: 2.1, used: false, star: a.kind === 'exit' ? null : glint(a.x, a.z, a.gy), ...a}); return R.acts[R.acts.length - 1]; };
  const spot = (x, y, z, i, size, c) => {
    const g = glow(x, y, z, size, c || '#ffab4a', 0.5);
    root.add(g);
    R.lights.push({x, y: y + 0.7, z: z + 0.2, i, c, glow: g});
  };
  const A = {
    rand: seeded(area.tier * 991 + 17),
    prop(name, x, z, s = 1, ry = 0, o = {}) {
      statics.push({n: name, x, z, s, ry, y: o.y, rz: o.rz, sy: o.sy});
      if (o.r) solid({x, z, r: o.r});
      if (o.box) solid({x, z, hw: o.box[0], hd: o.box[1], a: ry});
    },
    scatter(name, x, z, s, ry) { if (!near(x, z, 0.3)) statics.push({n: name, x, z, s, ry}); },
    wild(x, z, s) {
      if (near(x, z, 2.2) || Math.hypot(x - area.start.x, z - area.start.z) < 7 || R.pois.some(p => Math.hypot(p.x - x, p.z - z) < p.r)) return;
      trees[irand(0, 3)].push({x, z, s, ry: rand(0, 6.3)});
      solid({x, z, r: 0.45 * s});
    },
    tree(x, z, s, red) {
      trees[irand(0, 3)].push({x, z, s, ry: rand(0, 6.3)});
      solid({x, z, r: 0.45 * s});
      if (red) for (let i = 0; i < 4; i++) fruit.push({x: x + rand(-0.9, 0.9), y: rand(1.9, 3.2) * s, z: z + rand(-0.8, 0.8), s: rand(0.7, 1.3)});
    },
    rim(names) {
      const r = seeded(area.tier + 41);
      for (let i = 0; i < 170; i++) {
        const side = i % 4;
        let x = B.x0 + r() * (B.x1 - B.x0), z = B.z0 + r() * (B.z1 - B.z0);
        const out = 1.2 + r() * 8;
        if (side === 0) z = B.z0 - out; else if (side === 1) z = B.z1 + out; else if (side === 2) x = B.x0 - out; else x = B.x1 + out;
        statics.push({n: names[i % names.length], x, z, s: 0.65 + r() * 0.45, ry: r() * 6.3});
      }
    },
    run(x0, z0, x1, z1, name = 'd-wall') {
      const len = Math.hypot(x1 - x0, z1 - z0), ry = Math.atan2(-(z1 - z0), x1 - x0);
      const n = Math.max(1, Math.round(len / 3)), piece = len / n, stone = name === 'd-wall';
      for (let i = 0; i < n; i++) {
        const t = (i + 0.5) / n;
        const v = stone && Math.random() < 0.22 ? pick(['d-wall_cracked', 'd-wall_broken']) : name;
        statics.push({n: v, x: x0 + (x1 - x0) * t, z: z0 + (z1 - z0) * t, ry, s: piece / 4, sy: stone ? 2.1 / piece : 1});
      }
      const hd = stone ? 0.45 : 0.25;
      solid({x: (x0 + x1) / 2, z: (z0 + z1) / 2, hw: len / 2, hd, a: ry, wall: true});
    },
    water(x, z, w, d) {
      const draw = fn => { const c = document.createElement('canvas'); c.width = c.height = 256; fn(c.getContext('2d')); return new THREE.CanvasTexture(c); };
      const shape = draw(g => {
        g.fillStyle = '#000'; g.fillRect(0, 0, 256, 256);
        g.filter = 'blur(6px)'; g.fillStyle = '#fff';
        g.beginPath();
        for (let i = 0; i <= 28; i++) { const a = i / 28 * Math.PI * 2, k = 0.86 + Math.random() * 0.1; const px = 128 + Math.sign(Math.cos(a)) * Math.pow(Math.abs(Math.cos(a)), 0.55) * 124 * k, py = 128 + Math.sign(Math.sin(a)) * Math.pow(Math.abs(Math.sin(a)), 0.55) * 124 * k; i ? g.lineTo(px, py) : g.moveTo(px, py); }
        g.fill();
      });
      const skin = draw(g => {
        g.fillStyle = '#1f4a58'; g.fillRect(0, 0, 256, 256);
        const gr = g.createRadialGradient(128, 128, 20, 128, 128, 150);
        gr.addColorStop(0, 'rgba(4,14,20,.75)'); gr.addColorStop(1, 'rgba(90,150,150,.35)');
        g.fillStyle = gr; g.fillRect(0, 0, 256, 256);
        g.strokeStyle = 'rgba(170,215,215,.3)'; g.lineWidth = 1.5;
        for (let i = 0; i < 70; i++) { const px = Math.random() * 256, py = Math.random() * 256, len = 6 + Math.random() * 22; g.beginPath(); g.moveTo(px, py); g.lineTo(px + len, py); g.stroke(); }
      });
      skin.colorSpace = THREE.SRGBColorSpace;
      R.textures.push(shape, skin);
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w * 1.04, d * 1.04).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({map: skin, transparent: true, alphaMap: shape, depthWrite: false}));
      m.position.set(x, 0.035, z);
      root.add(m);
      for (let i = 0; i < w * d / 9; i++) {
        const s = glow(x + rand(-w, w) * 0.34, 0.12, z + rand(-d, d) * 0.34, rand(0.25, 0.6), '#9fe0e6', 0.3);
        root.add(s);
        R.ripples.push({s, p: rand(0, 6)});
      }
      solid({x, z, hw: w * 0.43, hd: d * 0.43, a: 0, water: true});
    },
    light(x, y, z, {i = 10, size = 2, c} = {}) { spot(x, y, z, i, size, c); },
    exit(x, z) {
      R.exit = {x, z};
      const post = object('h-post_lantern', x + 2.1, z, 1.1, 3.6);
      solid({x: x + 2.1, z, r: 0.25});
      const ring = new THREE.Mesh(ringGeo, new THREE.MeshBasicMaterial({color: '#e9a13c', transparent: true, opacity: 0.55, depthWrite: false}));
      ring.position.set(x, 0.06, z);
      root.add(ring);
      spot(x + 1.6, 2.6, z - 0.6, 18, 3.2);
      act({kind: 'exit', x, z, reach: 2.2, label: 'Head home', time: 1.1});
    },
    poi(id, name, x, z, r) { R.pois.push({id, name, x, z, r, seen: false}); },
    chest(x, z, ry, loot, note) {
      const o = object('d-chest', x, z, 0.95, ry);
      solid({x, z, r: 0.75});
      act({kind: 'chest', x, z, label: 'Open', time: 0.8, obj: o, lid: o.getObjectByName('chest_lid'), loot, note});
    },
    trunk(x, z, ry, loot, note) {
      const o = object('d-trunk_large_A', x, z, 0.9, ry);
      solid({x, z, r: 0.7});
      act({kind: 'trunk', x, z, label: 'Search', time: 0.8, obj: o, loot, note});
    },
    grave(x, z, ry, loot, note) {
      statics.push({n: 'h-grave_A', x, z, ry, s: 0.85});
      solid({x, z: z - 0.35, hw: 0.75, hd: 0.25, a: ry});
      const mound = new THREE.Mesh(moundGeo, moundMat);
      mound.position.set(x + Math.sin(ry) * 0.75, 0, z + Math.cos(ry) * 0.75);
      mound.rotation.y = ry;
      mound.userData.shared = true;
      root.add(mound);
      act({kind: 'grave', x: mound.position.x, z: mound.position.z, label: 'Dig', time: 1.7, loot, note, obj: mound, gy: 1.3});
    },
    coffin(x, z, ry, loot, note) {
      const o = object('h-coffin', x, z, 0.72, ry);
      solid({x, z, hw: 0.75, hd: 1.1, a: ry});
      act({kind: 'coffin', x, z, reach: 2.3, label: 'Pry open', time: 1.1, obj: o, lid: o.getObjectByName('coffin_lid'), loot, note});
    },
    node(res, x, z) {
      const g = new THREE.Group();
      const add = (n, dx, dz, s, ry, y) => { const o = prop(n, s); o.position.set(dx, y || 0, dz); o.rotation.y = ry; g.add(o); };
      if (res === 'timber') { add('m-resource_lumber', 0, 0, 3.4, rand(0, 3)); add('m-resource_lumber', 0.1, 0.2, 2.6, rand(0, 3), 0.5); }
      else if (res === 'stone') { add('m-resource_stone', 0, 0, 3.2, rand(0, 6)); add('m-rock_single_E', 0.8, 0.3, 2.2, rand(0, 6)); }
      else { add('h-ribcage', 0, 0, 1.3, rand(0, 6), 0.45); add('h-bone_C', 0.5, 0.4, 1, rand(0, 6), 0.1); add('h-bone_A', -0.6, 0.2, 1, rand(0, 6), 0.1); add('h-skull', -0.2, -0.5, 0.5, rand(-1, 1)); }
      g.position.set(x, 0, z);
      root.add(g);
      const col = {x, z, r: 0.7};
      solid(col);
      const tint = res === 'timber' ? '#d7a56a' : res === 'stone' ? '#b7bdc9' : '#e6dcc3';
      act({kind: 'node', res, x, z, label: res === 'timber' ? 'Chop' : res === 'stone' ? 'Break' : 'Gather', time: 1.25, obj: g, col, tint});
    },
    remains(x, z, ry, loot, note) {
      const a = new Actor('minion', {height: 1.9, tint: '#7d7266'});
      a.group.position.set(x, 0, z); a.group.rotation.y = ry;
      a.play('Skeletons_Inactive_Floor_Pose', {fade: 0});
      a.mixer.update(0.1);
      root.add(a.group);
      R.props.push(a);
      const sack = object('m-sack', x + 0.8, z + 0.3, 7, ry);
      const mark = glow(x + 0.8, 0.7, z + 0.3, 1.2, '#ffd9a0', 0.3);
      root.add(mark);
      act({kind: 'remains', x: x + 0.3, z: z + 0.2, label: 'Search', time: 0.7, loot, note, obj: mark, sack});
    },
    note(id, x, z) {
      const m = new THREE.Mesh(paperGeo, paperMat);
      m.position.set(x, 0.12, z); m.rotation.y = rand(-0.6, 0.6);
      root.add(m);
      const g = glow(x, 0.45, z, 1.5, '#ffe9b0', 0.4);
      root.add(g);
      act({kind: 'note', x, z, label: 'Read', time: 0.25, obj: m, halo: g, note: id});
    },
    shrine(x, z) {
      object('h-shrine_candles', x, z, 1.5, 0);
      solid({x, z, r: 0.8});
      spot(x, 1.6, z + 0.8, 10, 2.4, '#ffc06a');
      act({kind: 'shrine', x, z, reach: 2.4, label: 'Pray', time: 1.3});
    },
    crypt(x, z, ry, spec) {
      statics.push({n: 'h-crypt', x, z, ry, s: 0.82});
      solid({x, z, hw: 2.5, hd: 3.2, a: ry});
      spot(x - 1.9, 2.4, z + 3.5, 9, 1.8);
      spot(x + 1.9, 2.4, z + 3.5, 9, 1.8);
      act({kind: 'crypt', x, z: z + 4.1, reach: 2.6, label: 'Open crypt', time: 1.6, spec});
    },
    enemy(kind, x, z, o = {}) { R.pending.push({kind, x, z, o}); },
    boss(x, z, spec) {
      if (G.save.bossDead) { R.pending.push({kind: 'brute', x, z, o: {state: 'guard', name: 'What is left of him'}}); A.chest(x + 3, z - 3, 0, {gear: 2, h: 1, c: [30, 50]}); return; }
      R.pending.push({kind: 'miller', x, z, o: {state: 'guard', face: 0, name: 'The Miller', spec}});
    },
  };
  A.finish = () => {
    root.add(bakeStatic(statics));
    if (!treeGeos) treeGeos = [0, 1, 2, 3].map(i => treeGeometry(11 + i * 97));
    const d = new THREE.Object3D();
    const inst = (geo, mat, list) => {
      if (!list.length) return;
      const m = new THREE.InstancedMesh(geo, mat, list.length);
      list.forEach((p, i) => { d.position.set(p.x, p.y || 0, p.z); d.rotation.set(0, p.ry || 0, 0); d.scale.setScalar(p.s); d.updateMatrix(); m.setMatrixAt(i, d.matrix); });
      m.computeBoundingSphere();
      m.userData.shared = true;
      root.add(m);
    };
    trees.forEach((l, i) => inst(treeGeos[i], bark, l));
    inst(fruitGeo, fruitMat, fruit);
  };
  return A;
}

/* ---------- start and stop ---------- */
export function startRaid(id) {
  stopRaid();
  const area = AREAS[id];
  const worn = wornGear(), st = stats(worn);
  Object.assign(R, {
    on: true, id, area, root: new THREE.Group(), colliders: [], acts: [], pois: [], lights: [], ripples: [], props: [], pending: [],
    enemies: [], corpses: [], gibs: [], pickups: [], orbs: [], teles: [], opening: [], rising: [], textures: [], paved: [], exit: null,
    st, worn, brought: {...worn}, hp: st.maxHp, charges: st.charges, recharge: 0, swing: null, swingCd: 0, lunge: null, unhurt: 9, hurtGlow: 0, alt: 0,
    arts: Arts.fresh(), spared: false, guard: 0, xp0: G.save.xp,
    bag: {t: 0, s: 0, b: 0, c: 0, h: 0, tonics: 0, gear: [], notes: [], keys: []},
    free: st.tonics, action: null, t: 0, wentOut: false, over: false, result: null, carved: 0, newPlaces: [], saidFull: false, mapT: 0, hitStop: 0,
  });
  scene.add(R.root);
  renderer.toneMappingExposure = 1.12;
  const size = area.bounds, cx = (size.x0 + size.x1) / 2, cz = (size.z0 + size.z1) / 2;
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(size.x1 - size.x0 + 50, size.z1 - size.z0 + 50).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({map: groundTexture(area.look, [10, 11])}));
  ground.position.set(cx, 0, cz);
  R.root.add(ground);
  R.ground = ground;
  R.features = featureLayer(area);
  R.root.add(R.features);
  const A = builder(area);
  area.build(A);
  A.finish();
  spawnHero(area.start.x, area.start.z, Math.PI, worn.weapon);
  for (const p of R.pending) makeEnemy(p.kind, p.x, p.z, p.o);
  R.bounds = {x0: size.x0, x1: size.x1, z0: size.z0, z1: size.z1};
  R.cell = 2;
  R.fw = Math.ceil((size.x1 - size.x0) / R.cell);
  R.fh = Math.ceil((size.z1 - size.z0) / R.cell);
  R.fog = new Uint8Array(R.fw * R.fh);
  reveal();
  aim(hero.x, hero.z - 1.6, 1, 1, true);
  updateRaid(0.001, {x: 0, y: 0});
  soundscape(id);
}
export function stopRaid() {
  if (!R.root) return;
  fightNear(false);
  Arts.clear();
  for (const e of R.enemies) e.actor.dispose();
  for (const c of R.corpses) c.actor.dispose();
  for (const a of R.props) a.dispose();
  for (const g of R.gibs) dropGib(g);
  for (const t of R.teles) dropTele(t);
  R.features.userData.tex.dispose();
  for (const t of R.textures) t.dispose();
  R.ground.material.map.dispose();
  disposeTree(R.root);
  Object.assign(R, {root: null, on: false, enemies: [], corpses: [], gibs: [], pickups: [], orbs: [], teles: [], props: [], action: null});
  clearFx();
}

/* ---------- enemies ---------- */
function makeEnemy(kind, x, z, o = {}) {
  const k = KIND[kind], tier = TIER[R.area.tier];
  const actor = new Actor(k.model, {tint: k.tint, height: k.height});
  const give = (model, s = 1) => { const hand = actor.bone('handslotr'); if (hand && PROPS[model]) { const w = PROPS[model].clone(true); w.scale.setScalar(s); w.traverse(m => { m.userData.shared = true; if (m.isMesh) m.material = actor.mat; }); hand.add(w); } };
  if (k.model === 'brute') give('w-skeleton_axe');
  if (k.model === 'caster') give('w-skeleton_staff');
  const hp = k.hp * tier.hp;
  // held: seconds it is held by the feet. burn: seconds it is still alight
  const e = {held: 0, burn: 0, xp: k.xp * tier.xp, voice: rand(2, 9), kind, k, actor, limbs: actor.limbs, x, z, hx: x, hz: z, to: o.to || null, leg: 1, kx: 0, kz: 0, yaw: o.face || 0, hp, maxHp: hp, dmg: k.dmg * tier.dmg,
    state: o.state || 'guard', t: 0, cd: rand(0.2, 0.8), flash: 0, lost: new Set(), phase: rand(0.92, 1.08), name: o.name || null, spec: o.spec || null, move: 'slam', summoned: false, dir: {x: 0, z: 1}};
  R.root.add(actor.group);
  actor.group.position.set(x, 0, z);
  actor.group.rotation.y = e.yaw;
  if (e.state === 'sleep') { actor.play('Skeletons_Inactive_Floor_Pose', {fade: 0}); actor.mixer.update(0.1); e.yaw = rand(0, 6.3); actor.group.rotation.y = e.yaw; }
  else if (e.state === 'rise') {
    const a = actor.play('Spawn_Ground_Skeletons', {once: true, speed: 1.6, fade: 0, restart: true});
    e.dur = a.getClip().duration / 1.6;
    spray(x, 0.2, z, '#5b4636', 18, 3);
    sfx('rise', {at: e});
  } else { actor.play('Idle_Combat', {fade: 0}); actor.mixer.update(rand(0, 1)); }
  R.enemies.push(e);
  return e;
}
export const awake = e => e.state !== 'sleep' && e.state !== 'rise' && e.state !== 'guard' && e.state !== 'patrol' && e.state !== 'return';
const speak = (e, [name, rate], vol = 1) => sfx(name, {at: e, rate, vol});
function wake(e) {
  if (e.state !== 'sleep') return;
  e.state = 'wake'; e.t = 0;
  const a = e.actor.play('Skeletons_Awaken_Floor', {once: true, speed: 1.6, fade: 0.05, restart: true});
  e.dur = a.getClip().duration / 1.6;
  spray(e.x, 0.3, e.z, '#8b7a64', 12, 2.4);
  sfx('rise', {at: e});
}
export function notice(e, alone) {   // alone: it tells nobody
  if (e.state === 'sleep') { wake(e); return; }
  if (e.state !== 'guard' && e.state !== 'patrol' && e.state !== 'return') return;
  e.state = 'alert'; e.t = 0;
  say('!', e.x, e.k.height + 0.3, e.z, 'bad');
  e.actor.play('Idle_Combat');
  sfx('notice', {at: e, rate: e.k.weight > 2 ? 0.75 : 1});
  if (e.kind === 'miller') { bossMusic(true); sfx('miller'); } else if (e.name) { sfx('dread'); sfx('scream', {at: e, wait: 0.25}); }
  if (alone) return;
  for (const o of R.enemies) {
    if (o === e) continue;
    const d = Math.hypot(o.x - e.x, o.z - e.z);
    if (o.state === 'sleep' && d < 3.5) wake(o);
    else if (d < 5 && (o.state === 'guard' || o.state === 'patrol')) { o.state = 'alert'; o.t = -rand(0, 0.3); }
  }
}
function sees(e, dx, dz, d) {
  let sight = e.k.sight * (1 - R.st.quiet) * (hero.sneak ? 0.55 : 1);
  if ((Math.sin(e.yaw) * dx + Math.cos(e.yaw) * dz) / d < -0.25) sight *= hero.sneak ? 0.25 : 0.55;
  return d < sight && !blocked(e.x, e.z, hero.x, hero.z);
}
// is there a wall between two points?
export function blocked(ax, az, bx, bz) {
  for (const c of R.colliders) {
    if (!c.wall) continue;
    const cos = Math.cos(c.a), sin = Math.sin(c.a);
    const lx0 = (ax - c.x) * cos - (az - c.z) * sin, lz0 = (ax - c.x) * sin + (az - c.z) * cos;
    const lx1 = (bx - c.x) * cos - (bz - c.z) * sin, lz1 = (bx - c.x) * sin + (bz - c.z) * cos;
    if (lz0 * lz1 >= 0) continue;
    const t = lz0 / (lz0 - lz1), x = lx0 + (lx1 - lx0) * t;
    if (Math.abs(x) < c.hw) return true;
  }
  return false;
}
function stepToward(e, tx, tz, sp, dt, anim = true) {
  const dx = tx - e.x, dz = tz - e.z, d = Math.hypot(dx, dz) || 0.001;
  if (e.held > 0) { e.yaw = turn(e.yaw, Math.atan2(dx, dz), dt * 5); e.actor.play('Idle_Combat', {speed: 1.7}); return; }   // it pulls, and goes nowhere
  const px = e.x, pz = e.z;
  e.x += dx / d * sp * dt; e.z += dz / d * sp * dt;
  pushOut(e, e.kind === 'miller' ? 1.1 : e.kind === 'brute' ? 0.7 : 0.4, R.colliders);
  // slide around whatever is in the way
  if (Math.hypot(e.x - px, e.z - pz) < sp * dt * 0.35) {
    const s = e.side || (e.side = Math.random() < 0.5 ? 1 : -1);
    e.x += -dz / d * s * sp * dt; e.z += dx / d * s * sp * dt;
    pushOut(e, 0.45, R.colliders);
  }
  e.yaw = turn(e.yaw, Math.atan2(dx, dz), dt * 9);
  if (anim) e.actor.play(e.k.walk, {speed: sp / e.k.ref});
}

/* warnings drawn on the ground before a blow lands */
const teleMat = () => new THREE.MeshBasicMaterial({color: '#ff3b2f', transparent: true, opacity: 0.12, depthWrite: false, side: THREE.DoubleSide});
function telegraph(e, type, dur) {
  let geo;
  if (type === 'arc') geo = new THREE.CircleGeometry(e.k.reach + 0.25, 20, -Math.PI / 2 - 1.1, 2.2).rotateX(-Math.PI / 2);
  else if (type === 'dash') geo = new THREE.PlaneGeometry(1.2, e.len || 4.6).rotateX(-Math.PI / 2).translate(0, 0, (e.len || 4.6) / 2);
  else geo = new THREE.CircleGeometry(e.k.radius, 32).rotateX(-Math.PI / 2);
  const m = new THREE.Mesh(geo, teleMat());
  m.renderOrder = 2;
  R.root.add(m);
  const t = {m, e, type, t: 0, dur};
  R.teles.push(t);
  aimTele(t);
  return t;
}
function aimTele(t) {
  const e = t.e, yaw = Math.atan2(e.dir.x, e.dir.z);
  if (t.type === 'slam') t.m.position.set(e.x + e.dir.x * 1.6, 0.07, e.z + e.dir.z * 1.6);
  else t.m.position.set(e.x, 0.07, e.z);
  t.m.rotation.y = yaw;
}
function dropTele(t) { t.m.parent && t.m.parent.remove(t.m); t.m.geometry.dispose(); t.m.material.dispose(); }
function endTele(e) { if (e.tele) { dropTele(e.tele); R.teles.splice(R.teles.indexOf(e.tele), 1); e.tele = null; } }
const stout = e => e.kind === 'miller' ? 0.4 : e.kind === 'brute' ? 0.7 : 1;   // the big ones shake things off sooner
export function blind(e, seconds) {
  if (!awake(e)) notice(e, true);
  endTele(e);
  e.state = 'blind'; e.t = 0; e.dur = seconds * stout(e);
  e.actor.play('Idle_Combat', {speed: 0.4});
}
export function grip(e, seconds) {
  if (!awake(e)) notice(e);
  e.held = Math.max(e.held, seconds * stout(e));
  e.kx = e.kz = 0;
  if (e.state === 'dash' || (e.state === 'windup' && e.type === 'dash')) { endTele(e); e.state = 'recover'; e.t = 0; e.dur = 0.4; e.actor.play('Idle_Combat'); }
}

function startAttack(e, dx, dz, d) {
  const k = e.k;
  if (e.held > 0 && (k.type === 'dash' || (k.type === 'boss' && d > 4.2))) { stepToward(e, hero.x, hero.z, 0, 1 / 30); return; }   // nothing to push off from
  e.state = 'windup'; e.t = 0; e.hit = false;
  e.dir.x = dx / d; e.dir.z = dz / d;
  let type = k.type;
  if (type === 'boss') { e.move = d > 4.2 ? 'dash' : (e.move === 'slam' && !(e.held > 0) && Math.random() < 0.35 ? 'dash' : 'slam'); type = e.move; }
  e.windup = k.windup * (type === 'dash' && k.type === 'boss' ? 0.85 : 1);
  if (type === 'dash') e.len = k.type === 'boss' ? 9 : 4.6;
  const anim = type === 'dash' && k.type === 'boss' ? '2H_Melee_Attack_Spin' : k.atk;
  const clip = e.actor.clips[anim];
  e.actor.play(anim, {once: true, speed: clip.duration * 0.55 / e.windup, fade: 0.08, restart: true});
  speak(e, k.cry);
  if (type !== 'orb') e.tele = telegraph(e, type, e.windup);
  e.type = type;
}
function strike(e) {
  const dx = hero.x - e.x, dz = hero.z - e.z, d = Math.hypot(dx, dz) || 0.001;
  endTele(e);
  e.state = 'recover'; e.t = 0; e.dur = 0.55;
  if (e.type === 'arc') {
    sfx('swing', {at: e, rate: 0.8});
    if (d < e.k.reach + 0.45 && (dx * e.dir.x + dz * e.dir.z) / d > 0.4) hurtHero(e.dmg);
  } else if (e.type === 'slam') {
    const cx = e.x + e.dir.x * 1.6, cz = e.z + e.dir.z * 1.6;
    if (Math.hypot(hero.x - cx, hero.z - cz) < e.k.radius + 0.15) hurtHero(e.dmg);
    spray(cx, 0.2, cz, '#8b7a64', 34, 5.5);
    sfx('thud', {at: e, rate: e.kind === 'miller' ? 0.8 : 1}); shake(0.45);
    e.dur = 0.9;
  } else if (e.type === 'dash') {
    e.state = 'dash'; e.t = 0; e.hit = false;
    e.dashTime = e.kind === 'miller' ? 0.6 : 0.3;
    sfx('heave', {at: e, rate: e.kind === 'miller' ? 0.7 : 1});
  } else if (e.type === 'orb') {
    const m = new THREE.Mesh(new THREE.SphereGeometry(0.28, 10, 8), new THREE.MeshBasicMaterial({color: '#e8b8ff'}));
    m.add(glow(0, 0, 0, 1.9, '#a55cff', 0.9));
    m.position.set(e.x + e.dir.x * 0.8, 1.15, e.z + e.dir.z * 0.8);
    R.root.add(m);
    R.orbs.push({m, vx: e.dir.x * 6.4, vz: e.dir.z * 6.4, life: 2.2, dmg: e.dmg});
  }
  e.cd = e.k.cd;
}

function updateEnemy(e, dt) {
  const k = e.k, dx = hero.x - e.x, dz = hero.z - e.z, d = Math.hypot(dx, dz) || 0.001, dead = R.hp <= 0;
  e.t += dt; e.cd -= dt;
  e.held = Math.max(0, e.held - dt); e.burn = Math.max(0, e.burn - dt);
  if (e.state !== 'sleep' && (e.voice -= dt) <= 0) { e.voice = rand(5, 12); speak(e, k.voice, awake(e) ? 0.8 : 0.55); }
  switch (e.state) {
    case 'sleep': if (!dead && d < (hero.sneak ? 1.5 : 3.2) * (1 - R.st.quiet)) wake(e); return;
    case 'wake': case 'rise': if (e.t >= e.dur) { e.state = 'chase'; e.t = 0; } return;
    case 'guard':
      if (!dead && sees(e, dx, dz, d)) notice(e);
      else e.actor.play('Idle_Combat');
      return;
    case 'patrol': {
      if (!dead && sees(e, dx, dz, d)) { notice(e); return; }
      const [tx, tz] = e.leg ? e.to : [e.hx, e.hz];
      stepToward(e, tx, tz, k.speed * 0.45, dt);
      if (Math.hypot(tx - e.x, tz - e.z) < 0.7) e.leg = 1 - e.leg;
      return;
    }
    case 'return':
      if (!dead && d < 4 && sees(e, dx, dz, d)) { e.state = 'chase'; if (e.kind === 'miller') bossMusic(true); return; }
      stepToward(e, e.hx, e.hz, k.speed, dt);
      e.hp = Math.min(e.maxHp, e.hp + e.maxHp * dt * 0.2);
      if (Math.hypot(e.hx - e.x, e.hz - e.z) < 0.8) { e.state = e.to ? 'patrol' : 'guard'; e.hp = e.maxHp; }
      return;
    case 'alert':
      e.yaw = turn(e.yaw, Math.atan2(dx, dz), dt * 12);
      if (e.t > 0.4) e.state = 'chase';
      return;
    case 'stagger': if (e.t > 0.42) e.state = 'chase'; return;
    case 'blind': if (e.t >= e.dur) { e.state = 'chase'; e.t = 0; } return;
    case 'recover': if (e.t >= e.dur) { e.state = 'chase'; e.actor.play('Idle_Combat'); } return;
    case 'windup':
      if (e.t < e.windup * 0.45) { e.dir.x = dx / d; e.dir.z = dz / d; }
      e.yaw = turn(e.yaw, Math.atan2(e.dir.x, e.dir.z), dt * 12);
      if (e.tele) { aimTele(e.tele); e.tele.m.material.opacity = 0.1 + 0.42 * Math.min(1, e.t / e.windup); }
      if (e.t >= e.windup) strike(e);
      return;
    case 'dash': {
      const sp = e.kind === 'miller' ? 15 : 13;
      e.x += e.dir.x * sp * dt; e.z += e.dir.z * sp * dt;
      pushOut(e, e.kind === 'miller' ? 1 : 0.4, R.colliders);
      if (!e.hit && Math.hypot(hero.x - e.x, hero.z - e.z) < (e.kind === 'miller' ? 1.9 : 1.05)) { e.hit = true; hurtHero(e.dmg); }
      if (e.t >= e.dashTime) { e.state = 'recover'; e.t = 0; e.dur = e.kind === 'miller' ? 0.9 : 0.6; }
      return;
    }
    default: break;
  }
  // chasing
  if (dead) { e.actor.play('Idle_Combat'); return; }
  const far = Math.hypot(e.x - e.hx, e.z - e.hz);
  if ((far > 17 && d > 5) || d > 22) { e.state = 'return'; if (e.kind === 'miller') bossMusic(false); return; }
  if (e.kind === 'miller' && !e.summoned && e.hp < e.maxHp * 0.5) {
    e.summoned = true;
    say('"Draw your lots."', e.x, k.height, e.z, 'bad');
    sfx('toll'); sfx('miller', {at: e, wait: 0.4});
    for (const sx of [-1, 1]) makeEnemy('minion', e.x + sx * 3.2, e.z + 2, {state: 'rise'});
  }
  if (k.type === 'orb') {
    const seen = !blocked(e.x, e.z, hero.x, hero.z);
    if (e.cd <= 0 && d < k.reach && seen) startAttack(e, dx, dz, d);
    else if (d < 3.6) stepToward(e, e.x - dx, e.z - dz, k.speed * 0.8, dt);
    else if (d > 7 || !seen) stepToward(e, hero.x, hero.z, k.speed * e.phase, dt);
    else { e.actor.play('Idle_Combat'); e.yaw = turn(e.yaw, Math.atan2(dx, dz), dt * 8); }
    return;
  }
  const close = k.type === 'dash' ? k.reach : k.type === 'boss' ? 6.5 : k.reach * 0.85;
  if (d < close && e.cd <= 0 && !blocked(e.x, e.z, hero.x, hero.z)) startAttack(e, dx, dz, d);
  else if (d > (k.type === 'dash' ? 1.3 : k.reach * 0.6)) stepToward(e, hero.x, hero.z, k.speed * e.phase, dt);
  else { e.actor.play('Idle_Combat'); e.yaw = turn(e.yaw, Math.atan2(dx, dz), dt * 8); }
}

/* ---------- the carver's blows ---------- */
export const hittable = e => e.state !== 'rise' || e.t > e.dur * 0.5;
export const girth = e => e.kind === 'miller' ? 1.1 : e.kind === 'brute' ? 0.55 : 0.15;
function startSwing(target) {
  const w = R.st.w;
  hero.yaw = Math.atan2(target.x - hero.x, target.z - hero.z);
  R.swingCd = R.st.cd;
  R.swing = {t: 0, hit: false};
  hero.actor.play(w.anim[R.alt++ % w.anim.length], {part: 'up', once: true, speed: w.speed / R.st.pace, fade: 0.05, restart: true});
}
function swingHit() {
  const st = R.st, w = st.w, fx = Math.sin(hero.yaw), fz = Math.cos(hero.yaw);
  slash(hero.x, hero.z, hero.yaw, st.reach);
  if (w.two) slash(hero.x, hero.z, hero.yaw + 0.7, st.reach * 0.92);
  sfx(w.two ? 'heave' : 'swing');
  const near = R.enemies.filter(hittable).map(e => ({e, d: Math.hypot(e.x - hero.x, e.z - hero.z)}))
    .filter(o => o.d < st.reach + girth(o.e) && ((o.e.x - hero.x) * fx + (o.e.z - hero.z) * fz) / (o.d || 1) > (w.two ? -0.25 : 0.15))
    .sort((a, b) => a.d - b.d).slice(0, w.hits);
  for (const {e, d} of near) hurtEnemy(e, st.dmg, (e.x - hero.x) / (d || 1), (e.z - hero.z) / (d || 1), false);
  for (const o of R.orbs) if (Math.hypot(o.m.position.x - hero.x, o.m.position.z - hero.z) < st.reach + 0.3) { o.life = 0; spray(o.m.position.x, 1.1, o.m.position.z, '#c79bff', 10, 3); }
}
export function lunge(dx, dz) {
  if (!R.on || R.over || R.lunge || R.charges < 1 || R.arts.spin) return false;
  let len = Math.hypot(dx || 0, dz || 0);
  if (len < 0.2) {
    const s = R.stick || {x: 0, y: 0};
    if (Math.hypot(s.x, s.y) > 0.2) { dx = s.x; dz = s.y; } else { dx = Math.sin(hero.yaw); dz = Math.cos(hero.yaw); }
    len = Math.hypot(dx, dz);
  }
  dx /= len; dz /= len;
  if (R.charges === R.st.charges) R.recharge = 0;
  R.charges--;
  R.action = null;
  hero.yaw = Math.atan2(dx, dz);
  R.lunge = {dx, dz, t: 0, hit: new Set(), kills: 0, x0: hero.x, z0: hero.z};
  R.swing = null;
  hero.actor.play('Dodge_Forward', {part: 'lo', once: true, speed: 1.6, fade: 0.04, restart: true});
  hero.actor.play(R.st.w.two ? '2H_Melee_Attack_Slice' : 'Dualwield_Melee_Attack_Slice', {part: 'up', once: true, speed: 2.6, fade: 0.04, restart: true});
  sfx('lunge');
  return true;
}
function lungeStep(dt) {
  const L = R.lunge, px = hero.x, pz = hero.z;
  L.t += dt;
  // in small steps, so a lunge never crosses a wall
  for (let i = 0; i < 4; i++) { hero.x += L.dx * 21 * dt / 4; hero.z += L.dz * 21 * dt / 4; confine(R.colliders, R.bounds); }
  for (const e of [...R.enemies]) {
    if (!hittable(e) || L.hit.has(e)) continue;
    const vx = hero.x - px, vz = hero.z - pz, l2 = vx * vx + vz * vz || 1;
    const u = clamp(((e.x - px) * vx + (e.z - pz) * vz) / l2, 0, 1);
    if (Math.hypot(e.x - px - vx * u, e.z - pz - vz * u) > 1.05 + girth(e)) continue;
    L.hit.add(e);
    if (hurtEnemy(e, 3 * R.st.dmg * R.st.lunge, L.dx, L.dz, true)) L.kills++;
  }
  if (L.t >= 0.2) {
    streak(L.x0, L.z0, Math.atan2(L.dx, L.dz), Math.hypot(hero.x - L.x0, hero.z - L.z0));
    if (L.kills > 1) say(L.kills + ' carved in one cut', hero.x, 2.6, hero.z, 'good');
    else if (L.kills === 1) say('carved clean', hero.x, 2.6, hero.z, 'good');
    R.lunge = null;
    locomotion(1);
  }
}
export function hurtEnemy(e, amount, dx, dz, carve, burning) {
  // a sleeper or an unaware guard takes a much harder cut
  const unaware = e.state === 'sleep' || e.state === 'guard' || e.state === 'patrol';
  if (unaware && !burning) { amount *= R.st.ambush; say('unawares', e.x, e.k.height + 0.2, e.z, 'good'); }
  if (e.state === 'blind' || e.held > 0 || e.burn > 0) amount *= R.st.expose;
  e.hp -= amount;
  e.flash = 0.1;
  const heavy = e.kind === 'brute' || e.kind === 'miller';
  const push = burning || e.held > 0 ? 0 : e.kind === 'miller' ? 0.3 : heavy ? 1.2 : carve ? 3 : 5;
  e.kx += dx * push; e.kz += dz * push;
  if (burning) spray(e.x, e.k.height * 0.4, e.z, '#ff9a36', 3, 2.6);
  else {
    spray(e.x, e.k.height * 0.55, e.z, '#b9ab8f', carve ? 8 : 5, 3.4, dx * 0.6, dz * 0.6);
    spray(e.x, e.k.height * 0.5, e.z, '#8c1a12', carve ? 16 : 5, 3.6, dx * 0.7, dz * 0.7);
  }
  if (carve) { R.hitStop = 0.055; shake(0.22); stain(e.x + dx * 0.6, e.z + dz * 0.6, rand(0.55, 0.95)); }
  if (e.hp <= 0) { kill(e, dx, dz, carve); return true; }
  if (unaware) notice(e);
  if (burning) return false;
  const sever1 = () => {
    const left = ['ArmLeft', 'ArmRight'].filter(n => e.limbs[n] && !e.lost.has(n));
    if (left.length) { sever(e, pick(left), dx, dz); return true; }
    return false;
  };
  if (carve) {
    sfx('carve', {at: e});
    sever1();
    if (!heavy) { endTele(e); if (e.state !== 'blind') { e.state = 'stagger'; e.t = 0; } e.actor.play('Hit_A', {once: true, speed: 1.4, fade: 0.05, restart: true}); }
  } else {
    sfx('hit', {at: e});
    if (R.st.w.sever && Math.random() < 0.3) sever1();
  }
  return false;
}
function kill(e, dx, dz, carve) {
  R.enemies.splice(R.enemies.indexOf(e), 1);
  endTele(e);
  e.actor.mat.emissive.set(0, 0, 0);
  R.carved++;
  const free = LIMBS.filter(n => e.limbs[n] && !e.lost.has(n)).sort(() => Math.random() - 0.5);
  free.sort((a, b) => (/Leg/.test(a) ? 1 : 0) - (/Leg/.test(b) ? 1 : 0));
  const cut = Math.min(free.length, carve ? 2 + (e.k.weight > 2 ? 2 : Math.random() < 0.4 ? 1 : 0) : 1);
  for (let i = 0; i < cut; i++) sever(e, free[i], dx, dz);
  sfx('carve', {at: e});
  sfx('moan', {at: e, rate: e.k.voice[1], wait: 0.05});
  shake(carve ? 0.3 : 0.15);
  gain(e.xp);
  let bones = e.k.bone + R.st.marrow + (carve && Math.random() < 0.6 ? 1 : 0);
  drop('b', bones, e.x, e.z);
  if (e.k.heart) drop('h', e.k.heart, e.x, e.z);
  if (Math.random() < 0.3) drop('c', irand(2, 6), e.x, e.z);
  if (R.st.leech) R.hp = Math.min(R.st.maxHp, R.hp + R.st.leech);
  stain(e.x, e.z, e.kind === 'miller' ? 2.6 : e.k.weight > 2 ? 1.5 : rand(0.7, 1.1));
  e.actor.play('Death_C_Skeletons', {once: true, speed: 1.5, fade: 0.08, restart: true});
  R.corpses.push({actor: e.actor, t: 0});
  if (e.kind === 'miller') {
    G.save.bossDead = true; persist();
    R.hitStop = 0.25; shake(0.6); bossMusic(false); sfx('down');
    R.events.banner('The Miller is still', 'He kept the cup. Something was under it.');
    loot(e.spec.chest, e.x, e.z);
    if (e.spec.note) setTimeout(() => R.on && readNote(e.spec.note), 2200);
  } else if (e.name === 'The Choirmaster') { sfx('toll'); R.events.banner('The Choirmaster falls', 'The singing stops.'); }
}
// what you learn is yours at once, even if you never get home
function gain(xp) {
  const level = gainXp(xp);
  persist();
  if (!level) return;
  sfx('level');
  for (let i = 0; i < 3; i++) spray(hero.x, 0.4 + i * 0.7, hero.z, '#ffd48d', 14, 3.4);
  R.events.level(level);
}

/* ---------- pieces that come off ---------- */
export function bake(mesh) {
  mesh.updateWorldMatrix(true, false);
  if (mesh.isSkinnedMesh) mesh.skeleton.update();
  const src = mesh.geometry, pos = src.attributes.position, out = new Float32Array(pos.count * 3), v = new V3();
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    if (mesh.isSkinnedMesh) mesh.applyBoneTransform(i, v);
    v.applyMatrix4(mesh.matrixWorld).toArray(out, i * 3);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(out, 3));
  if (src.attributes.uv) g.setAttribute('uv', src.attributes.uv.clone());
  if (src.index) g.setIndex(src.index.clone());
  g.computeVertexNormals();
  return g;
}
const eyeMat = new THREE.MeshBasicMaterial({color: '#ff5b2e'});
const gibMats = {};
function sever(e, name, dx, dz) {
  const meshes = e.limbs[name];
  if (!meshes || e.lost.has(name)) return;
  e.lost.add(name);
  e.actor.group.position.set(e.x, 0, e.z);
  e.actor.group.updateMatrixWorld(true);
  const mat = gibMats[e.kind] || (gibMats[e.kind] = new THREE.MeshLambertMaterial({map: TEX.bones, color: e.k.tint}));
  const group = new THREE.Group(), centre = new V3();
  let first = true;
  for (const m of meshes) {
    if (!m.visible) continue;
    const geo = bake(m);
    m.visible = false;
    if (first) { geo.computeBoundingBox(); geo.boundingBox.getCenter(centre); first = false; }
    geo.translate(-centre.x, -centre.y, -centre.z);
    group.add(new THREE.Mesh(geo, m.material.name === 'Glow' ? eyeMat : mat));
  }
  if (first) return;
  sfx('crack', {at: e});
  group.position.copy(centre);
  R.root.add(group);
  R.gibs.push({obj: group, t: 0, rest: false,
    v: new V3(dx * rand(2.5, 5.5) + rand(-2.5, 2.5), rand(3.5, 7), dz * rand(2.5, 5.5) + rand(-2.5, 2.5)),
    spin: new V3(rand(-9, 9), rand(-9, 9), rand(-9, 9))});
  if (R.gibs.length > 34) dropGib(R.gibs.shift());
}
function dropGib(g) { g.obj.parent && g.obj.parent.remove(g.obj); g.obj.traverse(o => { if (o.isMesh) o.geometry.dispose(); }); }
function updateGibs(dt) {
  for (const g of R.gibs) {
    g.t += dt;
    const p = g.obj.position;
    if (!g.rest) {
      g.v.y -= 19 * dt;
      p.addScaledVector(g.v, dt);
      g.obj.rotation.x += g.spin.x * dt; g.obj.rotation.y += g.spin.y * dt; g.obj.rotation.z += g.spin.z * dt;
      if (p.y < 0.24 && g.v.y < 0) {
        p.y = 0.24;
        if (g.v.y > -3.2) g.rest = true;
        else { g.v.y *= -0.34; g.v.x *= 0.5; g.v.z *= 0.5; g.spin.multiplyScalar(0.45); stain(p.x, p.z, 0.3); }
      }
    }
    if (g.t > 4) p.y -= dt * 0.45;
    if (g.t > 5.2) { g.done = true; dropGib(g); }
  }
  R.gibs = R.gibs.filter(g => !g.done);
}

/* ---------- loot on the ground ---------- */
const heartGeo = new THREE.OctahedronGeometry(0.32);
const heartMat = new THREE.MeshBasicMaterial({color: '#ff3b2f'});
const tonicMat = new THREE.MeshBasicMaterial({color: '#7ee08a'});
const tonicGeo = new THREE.SphereGeometry(0.22, 10, 8);
const neckGeo = new THREE.CylinderGeometry(0.07, 0.09, 0.22, 8);
const charmGeo = new THREE.IcosahedronGeometry(0.28), beamGeo = new THREE.CylinderGeometry(0.16, 0.34, 4.5, 10, 1, true);
function lootModel(kind, extra) {
  if (kind === 't') return prop('m-resource_lumber', 1.1);
  if (kind === 's') return prop('m-rock_single_B', 2.0);
  if (kind === 'b') return prop('h-bone_A', 0.8);
  if (kind === 'c') return prop('d-coin_stack_medium', 0.42);
  if (kind === 'h') { const m = new THREE.Mesh(heartGeo, heartMat); m.add(glow(0, 0, 0, 1.6, '#ff3b2f', 0.6)); return m; }
  if (kind === 'tonic') { const g = new THREE.Group(), b = new THREE.Mesh(tonicGeo, tonicMat), n = new THREE.Mesh(neckGeo, tonicMat); n.position.y = 0.25; g.add(b, n, glow(0, 0, 0, 1.2, '#6dff8a', 0.4)); return g; }
  if (kind === 'key') { const g = new THREE.Group(), o = prop('d-key', 1.1); o.position.y = 0.2; g.add(o, glow(0, 0.3, 0, 2.2, '#ffe08a', 0.7)); return g; }
  const g = new THREE.Group(), col = RARITY[extra.rarity].color;
  if (extra.type === 'weapon' && WEAPONS[extra.base].model) { const o = prop(WEAPONS[extra.base].model, 1); o.rotation.z = 0.5; o.position.y = 0.2; g.add(o); }
  else if (extra.type === 'weapon') { const o = prop('w-dagger', 1.2); o.rotation.z = 0.5; o.position.y = 0.2; g.add(o); }
  else if (extra.type !== 'charm') { const o = prop('m-sack', 5); o.rotation.z = 0.25; o.position.y = 0.05; g.add(o); }   // clothes come as a bundle
  else { const m = new THREE.Mesh(charmGeo, new THREE.MeshBasicMaterial({color: col})); m.position.y = 0.3; g.add(m); }
  const beam = new THREE.Mesh(beamGeo, new THREE.MeshBasicMaterial({color: col, transparent: true, opacity: 0.26, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide}));
  beam.position.y = 2.1;
  g.add(beam, glow(0, 0.4, 0, 2.4, col, 0.7));
  return g;
}
function drop(kind, amount, x, z, extra) {
  if (amount <= 0) return;
  const pieces = kind === 'gear' || kind === 'key' || kind === 'h' || kind === 'tonic' ? amount : Math.min(amount, 6);
  let left = amount;
  for (let i = 0; i < pieces; i++) {
    const val = kind === 'gear' || kind === 'key' ? 1 : Math.ceil(left / (pieces - i));
    left -= val;
    const obj = lootModel(kind, extra);
    obj.position.set(x, 1.0, z);
    R.root.add(obj);
    const a = rand(0, 6.3), sp = kind === 'gear' || kind === 'key' ? 1.2 : rand(1.2, 3.2);
    R.pickups.push({kind, val, extra, obj, t: 0, mt: 0, v: new V3(Math.cos(a) * sp, rand(3.5, 6), Math.sin(a) * sp), rest: false, magnet: false});
  }
}
export function loot(spec, x, z) {
  if (!spec) return;
  const st = R.st;
  for (const k of ['t', 's', 'b']) if (spec[k]) drop(k, irand(spec[k][0], spec[k][1]), x, z);
  if (spec.c) drop('c', Math.round(irand(spec.c[0], spec.c[1]) * st.silver), x, z);
  if (spec.h) drop('h', spec.h, x, z);
  if (spec.tonic) drop('tonic', spec.tonic, x, z);
  if (spec.gear !== undefined) {
    const g = spec.gear === 3 ? makeGear('weapon', pick(['greataxe', 'greatsword', 'hatchet', 'sword']), 3) : rollGear(spec.gear, st.luck);
    drop('gear', 1, x, z, g);
  }
  // a key already in hand is not found twice
  if (spec.key && !(spec.key !== 'crypt' && G.save.unlocked[spec.key])) drop('key', 1, x, z, spec.key);
}
function collect(p) {
  const bag = R.bag, at = () => [hero.x, 2.5, hero.z];
  if (p.kind === 'gear') { p.extra.fresh = true; bag.gear.push(p.extra); sfx(['find1', 'find1', 'find2', 'find3'][p.extra.rarity]); R.events.gear(p.extra); return; }
  if (p.kind === 'key') {
    bag.keys.push(p.extra);
    sfx('key');
    if (p.extra === 'crypt') R.events.banner('The crypt key', "It was buried with the gravedigger's things.");
    else {
      G.save.unlocked[p.extra] = true; persist();
      R.events.banner(p.extra === 'chapel' ? 'The Chapel key' : "The Tallyman's page", (p.extra === 'chapel' ? 'Hollow Chapel' : 'The Drowned Mill') + ' is open to you from the gate.');
    }
    return;
  }
  if (p.kind === 'tonic') { bag.tonics += p.val; sfx('pluck'); tally('tonic', p.val); return; }
  bag[p.kind] += p.val;
  sfx(p.kind === 'c' ? 'coin' : p.kind === 'h' ? 'gem' : 'clack');
  tally(p.kind, p.val);
}
// gather small pickups into one floating line
let pending = {}, pendingT = 0;
function tally(kind, n) { pending[kind] = (pending[kind] || 0) + n; pendingT = 0.35; }
function flushTally(dt) {
  if (pendingT <= 0) return;
  pendingT -= dt;
  if (pendingT > 0) return;
  const text = Object.entries(pending).map(([k, n]) => '+' + n + ' ' + (k === 'tonic' ? 'tonic' : MAT_NAMES[k])).join('  ');
  pending = {};
  say(text, hero.x, 2.7, hero.z, 'loot');
}
function updatePickups(dt) {
  const grab = R.st.grab;
  for (const p of R.pickups) {
    p.t += dt;
    const pos = p.obj.position;
    const d = Math.hypot(hero.x - pos.x, hero.z - pos.z);
    if (!p.magnet && p.t > 0.55 && d < grab && R.hp > 0) p.magnet = true;
    if (p.magnet) {
      p.mt += dt;
      const tx = hero.x - pos.x, ty = 1.1 - pos.y, tz = hero.z - pos.z, len = Math.hypot(tx, ty, tz), step = (7 + p.mt * 40) * dt;
      if (len <= step + 0.3) { p.done = true; R.root.remove(p.obj); collect(p); }
      else { pos.x += tx / len * step; pos.y += ty / len * step; pos.z += tz / len * step; }
    } else if (!p.rest) {
      p.v.y -= 19 * dt;
      pos.addScaledVector(p.v, dt);
      pushOut(pos, 0.2, R.colliders);
      if (pos.y < 0.2 && p.v.y < 0) { pos.y = 0.2; if (p.v.y > -3) p.rest = true; else { p.v.y *= -0.35; p.v.x *= 0.5; p.v.z *= 0.5; } }
    } else if (p.kind === 'gear' || p.kind === 'key' || p.kind === 'h' || p.kind === 'tonic') p.obj.rotation.y += dt * 2;
  }
  R.pickups = R.pickups.filter(p => !p.done);
}

/* ---------- things you do ---------- */
export function nearAct() {
  if (!R.on || R.over) return null;
  let best = null, bd = 1e9;
  for (const a of R.acts) {
    if (a.used || (a.kind === 'exit' && !R.wentOut)) continue;
    const d = Math.hypot(a.x - hero.x, a.z - hero.z);
    if (d < a.reach && d < bd && !blocked(hero.x, hero.z, a.x, a.z)) { best = a; bd = d; }
  }
  return best;
}
export function doAct() {
  const a = nearAct();
  if (!a || R.action || R.lunge) return false;
  if (a.kind === 'crypt' && !R.bag.keys.includes('crypt')) {
    say('Locked. Someone kept the key.', hero.x, 2.8, hero.z, 'bad');
    sfx('locked');
    return false;
  }
  R.action = {a, t: 0, tick: 0, time: a.time * (a.kind === 'exit' || a.kind === 'shrine' ? 1 : R.st.work)};
  R.swing = null;
  hero.yaw = Math.atan2(a.x - hero.x, a.z - hero.z);
  const anim = a.kind === 'note' || a.kind === 'exit' ? null : a.kind === 'node' || a.kind === 'grave' ? '1H_Melee_Attack_Chop' : a.kind === 'shrine' ? 'Use_Item' : 'Interact';
  if (anim) hero.actor.play(anim, {part: 'up', speed: a.kind === 'node' || a.kind === 'grave' ? 1.6 : 1, restart: true});
  if (a.kind === 'chest' || a.kind === 'trunk') sfx('open');
  if (a.kind === 'coffin') sfx('pry');
  if (a.kind === 'remains') sfx('grab');
  if (a.kind === 'exit') sfx('bell');
  return true;
}
function actionStep(dt, mag) {
  const A = R.action, a = A.a;
  if (mag > 0.35) { R.action = null; return; }
  A.t += dt; A.tick -= dt;
  if (A.tick <= 0) {
    A.tick = 0.42;
    if (a.kind === 'grave') { sfx('dig'); spray(a.x, 0.2, a.z, '#5b4636', 12, 2.8); }
    if (a.kind === 'node') { sfx(a.res === 'timber' ? 'chop' : a.res === 'stone' ? 'mine' : 'clack'); spray(a.x, 0.6, a.z, a.tint, 9, 2.6); }
  }
  if (A.t >= A.time) { R.action = null; finishAct(a); }
}
function finishAct(a) {
  if (a.kind === 'exit') return finish(true);
  a.used = true;
  if (['chest', 'trunk', 'coffin', 'grave', 'remains', 'crypt'].includes(a.kind)) gain(2);
  const front = {x: a.x + (hero.x - a.x) * 0.45, z: a.z + (hero.z - a.z) * 0.45};
  const rise = (x, z, kind = 'minion') => { makeEnemy(kind, x, z, {state: 'rise'}); say('Not empty.', x, 2.6, z, 'bad'); };
  if (a.kind === 'chest') { R.opening.push({lid: a.lid, t: 0}); loot(a.loot, front.x, front.z); }
  else if (a.kind === 'trunk') { a.obj.scale.y *= 0.92; loot(a.loot, front.x, front.z); }
  else if (a.kind === 'coffin') {
    if (a.lid) R.opening.push({lid: a.lid, t: 0, slide: true});
    if (a.loot === 'skeleton') { rise(front.x, front.z, R.area.tier > 1 ? 'runner' : 'minion'); drop('c', irand(8, 14), front.x, front.z); }
    else loot(a.loot, front.x, front.z);
  } else if (a.kind === 'grave') {
    a.obj.visible = false;
    const hole = new THREE.Mesh(holeGeo, holeMat);
    hole.position.set(a.x, 0.04, a.z); hole.rotation.y = a.obj.rotation.y; hole.userData.shared = true;
    R.root.add(hole);
    spray(a.x, 0.3, a.z, '#5b4636', 26, 3.6);
    stain(a.x, a.z, 1);
    if (a.loot === 'skeleton') { rise(a.x, a.z + 0.4); drop('b', irand(2, 3), a.x, a.z); }
    else loot(a.loot, a.x, a.z);
  } else if (a.kind === 'node') {
    a.col.off = true;
    a.obj.visible = false;
    sfx(a.res === 'timber' ? 'snap' : a.res === 'stone' ? 'rubble' : 'crack');
    spray(a.x, 0.7, a.z, a.tint, 26, 3.8);
    drop(a.res === 'timber' ? 't' : a.res === 'stone' ? 's' : 'b', irand(4, 6) + R.area.tier, a.x, a.z);
  } else if (a.kind === 'remains') {
    a.obj.visible = false; a.sack.visible = false;
    loot(a.loot, front.x, front.z);
  } else if (a.kind === 'note') { a.obj.visible = false; a.halo.visible = false; }
  else if (a.kind === 'shrine') {
    R.hp = R.st.maxHp; R.charges = R.st.charges; Arts.refresh();
    sfx('pray');
    say('Your wounds close.', hero.x, 2.8, hero.z, 'good');
    let woke = 0;
    for (const e of R.enemies) if (Math.hypot(e.x - hero.x, e.z - hero.z) < 11) { if (e.state === 'sleep') { wake(e); woke++; } else if (e.state === 'guard' || e.state === 'patrol') { notice(e); woke++; } }
    if (woke) setTimeout(() => R.on && say('Something heard you.', hero.x, 2.8, hero.z, 'bad'), 700);
  } else if (a.kind === 'crypt') {
    sfx('thud', {rate: 0.8}); sfx('pry', {wait: 0.1}); shake(0.5);
    R.events.banner('The crypt gives up its dead', 'What they buried with them comes too.');
    for (const sx of [-1, 1]) rise(a.x + sx * 3, a.z + 0.5);
    const o = prop('d-chest_gold', 1.05);
    o.position.set(a.x, -1.4, a.z - 0.4);
    R.root.add(o);
    R.rising.push({o, t: 0});
    R.acts.push({kind: 'chest', x: a.x, z: a.z - 0.4, reach: 2.2, label: 'Open', time: 0.9, obj: o, lid: o.getObjectByName('chest_gold_lid'), loot: a.spec.chest, note: a.spec.note, used: false, star: glint(a.x, a.z - 0.4)});
  }
  if (a.note) {
    const id = a.note;
    if (a.kind === 'note') readNote(id);
    else setTimeout(() => R.on && !R.over && readNote(id), 1100);
  }
}
function readNote(id) {
  if (!NOTES[id]) return;
  if (!G.save.notes.includes(id)) { G.save.notes.push(id); R.bag.notes.push(id); persist(); gain(5); }
  sfx('page');
  R.events.note(id);
}
export function drink() {
  if (!R.on || R.over || R.hp >= R.st.maxHp) return false;
  if (R.free > 0) R.free--;
  else if (R.bag.tonics > 0) R.bag.tonics--;
  else if (G.save.tonics > 0) { G.save.tonics--; persist(); }
  else return false;
  R.hp = Math.min(R.st.maxHp, R.hp + R.st.maxHp * 0.45 * R.st.tonic);
  spray(hero.x, 1.5, hero.z, '#7ee08a', 16, 2);
  sfx('drink');
  return true;
}
export const tonicCount = () => R.free + R.bag.tonics + G.save.tonics;
export const load = () => R.bag.t + R.bag.s + R.bag.b;
export const speedMul = () => Math.max(0.62, 1 - Math.max(0, load() - R.st.capacity) * 0.012);
// put something on, or null to take it off. Only yours to keep if you get home in it
export function wear(slot, g) {
  R.worn[slot] = g;
  restat();
  if (slot === 'weapon') { R.swing = null; equip(g); }
}
export function restat() {   // after a change of gear or a new skill
  const part = R.hp / R.st.maxHp, had = R.st.charges;
  R.st = stats(R.worn);
  R.hp = R.st.maxHp * part;
  R.charges = Math.min(R.st.charges, R.charges + Math.max(0, R.st.charges - had));
}

/* ---------- hurt, die, leave ---------- */
function hurtHero(dmg) {
  if (R.over || R.lunge || R.guard > 0) return;
  R.unhurt = 0;
  dmg = Arts.absorb(dmg);
  if (dmg <= 0) return;
  R.hp -= dmg;
  R.hurtGlow = 1;
  shake(0.35);
  R.action = null;
  sfx('hurt');
  spray(hero.x, 1.2, hero.z, '#8c1a12', 10, 3);
  if (R.hp <= 0 && R.st.stubborn && !R.spared) {
    R.spared = true; R.hp = 1; R.guard = 2;
    say('Not yet.', hero.x, 2.8, hero.z, 'good');
    sfx('toll');
    return;
  }
  if (R.hp <= 0) {
    R.hp = 0; R.swing = null;
    hero.actor.stopAll();
    hero.actor.play('Death_A', {once: true, fade: 0.05});
    finish(false);
  }
}
export function finish(home) {
  if (R.over) return;
  R.over = true;
  R.action = null;
  const bag = R.bag, s = G.save;
  const result = {home, area: R.area.name, id: R.id, t: bag.t, s: bag.s, b: bag.b, c: bag.c, h: bag.h, gear: bag.gear, notes: bag.notes.slice(), carved: R.carved, places: R.newPlaces.slice(), found: s.found[R.id].length, total: R.pois.length,
    xp: s.xp - R.xp0, level: levelOf(s.xp), from: levelOf(R.xp0)};
  if (home) {
    s.mats.t += bag.t; s.mats.s += bag.s; s.mats.b += bag.b; s.silver += bag.c; s.hearts += bag.h; s.tonics += bag.tonics;
    s.gear.push(...bag.gear);
    for (const {id} of SLOTS) setWorn(id, R.worn[id]);
    result.sold = trimStash();
    sfx('home');
    hero.actor.stopAll();
    hero.actor.play('Cheer', {once: true});
    hero.yaw = 0;
  } else sfx('death');   // the save still says what you left home in, so anything found and worn since is gone
  hushMusic();
  Arts.clear();
  s.raids++;
  persist();
  R.result = result;
  R.endT = home ? 1.3 : 2.2;
}

/* ---------- map ---------- */
function reveal() {
  const {x0, z0} = R.area.bounds, c = R.cell, rad = 10.5;
  const i0 = Math.max(0, Math.floor((hero.x - rad - x0) / c)), i1 = Math.min(R.fw - 1, Math.floor((hero.x + rad - x0) / c));
  const j0 = Math.max(0, Math.floor((hero.z - rad - z0) / c)), j1 = Math.min(R.fh - 1, Math.floor((hero.z + rad - z0) / c));
  for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
    const x = x0 + (i + 0.5) * c, z = z0 + (j + 0.5) * c;
    if ((x - hero.x) ** 2 + (z - hero.z - -1.5) ** 2 < rad * rad) R.fog[j * R.fw + i] = 1;
  }
}
const seenAt = (x, z) => {
  const {x0, z0} = R.area.bounds, i = Math.floor((x - x0) / R.cell), j = Math.floor((z - z0) / R.cell);
  return i >= 0 && j >= 0 && i < R.fw && j < R.fh && R.fog[j * R.fw + i] === 1;
};
export function drawMap(canvas) {
  const g = canvas.getContext('2d'), W = canvas.width, H = canvas.height;
  const {x0, x1, z0, z1} = R.area.bounds;
  const k = Math.min(W / (x1 - x0), H / (z1 - z0)), ox = (W - (x1 - x0) * k) / 2, oz = (H - (z1 - z0) * k) / 2;
  const X = x => ox + (x - x0) * k, Z = z => oz + (z - z0) * k;
  g.clearRect(0, 0, W, H);
  g.fillStyle = 'rgba(14,10,10,.86)'; g.fillRect(0, 0, W, H);
  g.fillStyle = '#55463a';
  for (let j = 0; j < R.fh; j++) for (let i = 0; i < R.fw; i++) if (R.fog[j * R.fw + i]) g.fillRect(X(x0 + i * R.cell), Z(z0 + j * R.cell), R.cell * k + 0.6, R.cell * k + 0.6);
  for (const c of R.colliders) {
    if ((!c.wall && !c.water) || !seenAt(c.x, c.z) && !seenAt(c.x + Math.cos(c.a) * c.hw * 0.8, c.z - Math.sin(c.a) * c.hw * 0.8) && !seenAt(c.x - Math.cos(c.a) * c.hw * 0.8, c.z + Math.sin(c.a) * c.hw * 0.8)) continue;
    g.save(); g.translate(X(c.x), Z(c.z)); g.rotate(-c.a);
    g.fillStyle = c.water ? '#27505c' : '#b9ab95';
    g.fillRect(-c.hw * k, -c.hd * k, c.hw * 2 * k, c.hd * 2 * k);
    g.restore();
  }
  const u = W / 120, lv = G.save.up.widow;
  const dot = (x, z, r, col) => { g.fillStyle = col; g.beginPath(); g.arc(X(x), Z(z), r * u, 0, 7); g.fill(); };
  if (lv >= 1) for (const a of R.acts) if (!a.used && a.kind !== 'exit' && seenAt(a.x, a.z)) { g.fillStyle = '#ffd36a'; g.fillRect(X(a.x) - 1.5 * u, Z(a.z) - 1.5 * u, 3 * u, 3 * u); }
  for (const p of R.pois) if (p.seen) { g.strokeStyle = '#e3d8c1'; g.lineWidth = 1.3 * u; g.beginPath(); g.arc(X(p.x), Z(p.z), 3 * u, 0, 7); g.stroke(); }
  if (lv >= 2) for (const e of R.enemies) if (seenAt(e.x, e.z)) dot(e.x, e.z, e.k.weight > 2 ? 2.8 : 1.7, '#ff5a45');
  dot(R.exit.x, R.exit.z, 3.4, '#e9a13c');
  g.save(); g.translate(X(hero.x), Z(hero.z)); g.rotate(-hero.yaw);
  g.fillStyle = '#fff'; g.strokeStyle = '#000'; g.lineWidth = u;
  g.beginPath(); g.moveTo(0, 5 * u); g.lineTo(3.4 * u, -3.4 * u); g.lineTo(-3.4 * u, -3.4 * u); g.closePath(); g.stroke(); g.fill();
  g.restore();
}

/* ---------- every frame ---------- */
export function updateRaid(dt, stick) {
  if (!R.on) return;
  R.stick = stick;
  if (R.hitStop > 0) { R.hitStop -= dt; return; }
  R.t += dt;
  const alive = R.hp > 0 && !R.over;
  if (alive) {
    R.swingCd -= dt;
    R.unhurt += dt;
    R.guard = Math.max(0, R.guard - dt);
    const fighting = R.enemies.some(e => awake(e) && Math.hypot(e.x - hero.x, e.z - hero.z) < 12);
    fightNear(fighting);
    hero.floor = R.paved.some(([x0, z0, x1, z1]) => hero.x > x0 && hero.x < x1 && hero.z > z0 && hero.z < z1) ? 'stone' : 'step';
    if (!fighting && R.unhurt > 4 && R.hp < R.st.maxHp * 0.7) R.hp = Math.min(R.st.maxHp * 0.7, R.hp + R.st.regen * dt);
    if (R.charges < R.st.charges) { R.recharge += dt; if (R.recharge >= R.st.recharge) { R.charges++; R.recharge = 0; } }
    const mag = Math.min(1, Math.hypot(stick.x, stick.y));
    if (R.lunge) lungeStep(dt);
    else {
      if (R.action) { hero.moving = false; hero.sneak = false; actionStep(dt, mag); }
      else walk(dt, stick, 5.5 * speedMul() * R.st.speed, R.colliders, R.bounds, R.st.creep);
      if (R.swing) {
        R.swing.t += dt;
        if (!R.swing.hit && R.swing.t > R.st.w.at * R.st.pace) { R.swing.hit = true; swingHit(); }
        if (R.swing && R.swing.t > R.st.w.len * R.st.pace) R.swing = null;
      } else if (R.swingCd <= 0 && !R.action && R.arts.busy <= 0) {
        let best = null, bd = 1e9;
        for (const e of R.enemies) {
          if (!hittable(e) || (hero.sneak && (e.state === 'sleep' || e.state === 'guard' || e.state === 'patrol'))) continue;
          const d = Math.hypot(e.x - hero.x, e.z - hero.z) - girth(e);
          if (d < R.st.reach && d < bd && !blocked(hero.x, hero.z, e.x, e.z)) { best = e; bd = d; }
        }
        if (best) startSwing(best);
      }
      if (!R.action && !R.lunge) locomotion(speedMul() * R.st.speed * (hero.sneak ? R.st.creep : 1), !!R.swing || R.arts.busy > 0);
    }
    if (!R.saidFull && load() > R.st.capacity) { R.saidFull = true; say('Your satchel is full. You are slowing.', hero.x, 2.8, hero.z, 'bad'); }
    reveal();
    if (!R.wentOut && Math.hypot(hero.x - R.exit.x, hero.z - R.exit.z) > 4.5) R.wentOut = true;
    for (const p of R.pois) {
      if (p.seen || Math.hypot(p.x - hero.x, p.z - hero.z) > p.r) continue;
      p.seen = true;
      const list = G.save.found[R.id];
      if (!list.includes(p.id)) {
        list.push(p.id); R.newPlaces.push(p.name); persist();
        R.events.banner(p.name, 'Discovered · ' + list.length + ' of ' + R.pois.length);
        sfx('discover');
        gain(8);
      } else R.events.banner(p.name, '');
    }
  }

  Arts.update(dt);
  for (const e of [...R.enemies]) {
    const near = Math.abs(e.x - hero.x) < 26 && Math.abs(e.z - hero.z) < 34;
    if (near || awake(e)) updateEnemy(e, dt);
    e.actor.group.visible = near;
  }
  // keep bodies apart
  for (let i = 0; i < R.enemies.length; i++) {
    const a = R.enemies[i];
    const ra = a.kind === 'miller' ? 1.3 : a.kind === 'brute' ? 0.8 : 0.45;
    if (a.state === 'sleep') continue;
    for (let j = i + 1; j < R.enemies.length; j++) {
      const b = R.enemies[j];
      if (b.state === 'sleep') continue;
      const dx = b.x - a.x, dz = b.z - a.z, min = ra + (b.kind === 'miller' ? 1.3 : b.kind === 'brute' ? 0.8 : 0.45);
      if (Math.abs(dx) > min || Math.abs(dz) > min) continue;
      const d = Math.hypot(dx, dz) || 0.001;
      if (d >= min) continue;
      const push = (min - d) / 2;
      a.x -= dx / d * push; a.z -= dz / d * push; b.x += dx / d * push; b.z += dz / d * push;
    }
    if (!(a.held > 0)) { a.x += a.kx * dt; a.z += a.kz * dt; }
    const drag = Math.pow(0.0008, dt);
    a.kx *= drag; a.kz *= drag;
    if (R.hp > 0 && !R.lunge && a.state !== 'dash') {
      const hx = a.x - hero.x, hz = a.z - hero.z, hd = Math.hypot(hx, hz) || 0.001, min = ra + 0.35;
      if (hd < min) { a.x = hero.x + hx / hd * min; a.z = hero.z + hz / hd * min; }
    }
    pushOut(a, ra * 0.7, R.colliders);
  }
  for (const e of R.enemies) {
    if (!e.actor.group.visible) continue;
    e.actor.group.position.set(e.x, 0, e.z);
    e.actor.group.rotation.y = e.yaw;
    e.actor.mixer.update(dt);
    e.flash = Math.max(0, e.flash - dt);
    if (e.flash > 0) e.actor.mat.emissive.setRGB(0.32, 0.09, 0.04);
    else if (e.burn > 0) e.actor.mat.emissive.setRGB(0.17, 0.055 + 0.03 * Math.sin(R.t * 23 + e.phase * 40), 0);
    else if (e.state === 'blind') e.actor.mat.emissive.setRGB(0.13, 0.08, 0.02);
    else e.actor.mat.emissive.setRGB(0, 0, 0);
  }
  for (const o of R.orbs) {
    o.life -= dt;
    o.m.position.x += o.vx * dt; o.m.position.z += o.vz * dt;
    const p = o.m.position;
    if (o.life > 0 && Math.hypot(p.x - hero.x, p.z - hero.z) < 0.65 && !R.lunge) { hurtHero(o.dmg); o.life = 0; }
    if (o.life > 0) for (const c of R.colliders) if (c.wall) { const t = {x: p.x, z: p.z}; pushOut(t, 0.2, [c]); if (t.x !== p.x || t.z !== p.z) { o.life = 0; break; } }
    if (o.life <= 0) { spray(p.x, p.y, p.z, '#c79bff', 8, 2.4); sfx('bolt', {at: p}); R.root.remove(o.m); o.m.geometry.dispose(); o.m.material.dispose(); o.done = true; }
  }
  R.orbs = R.orbs.filter(o => !o.done);
  for (const c of R.corpses) {
    c.t += dt;
    c.actor.mixer.update(dt);
    if (c.t > 2.2) c.actor.group.position.y -= dt * 0.55;
    if (c.t > 3.8) { c.actor.dispose(); c.done = true; }
  }
  R.corpses = R.corpses.filter(c => !c.done);
  updateGibs(dt);
  updatePickups(dt);
  flushTally(dt);
  for (const o of R.opening) {
    o.t += dt;
    const u = Math.min(1, o.t / 0.45);
    if (o.slide) { o.lid.position.x = u * 1.1; o.lid.position.y = Math.sin(u * 3) * 0.2; o.lid.rotation.y = u * 0.35; }
    else o.lid.rotation.x = -1.9 * u;
    if (u >= 1) o.done = true;
  }
  R.opening = R.opening.filter(o => !o.done);
  for (const o of R.rising) { o.t += dt; o.o.position.y = Math.min(0, -1.4 + o.t * 1.3); if (o.o.position.y >= 0) o.done = true; else spray(o.o.position.x + rand(-1, 1), 0.1, o.o.position.z + rand(-1, 1), '#5b4636', 1, 2); }
  R.rising = R.rising.filter(o => !o.done);
  for (const r of R.ripples) r.s.material.opacity = 0.16 + 0.2 * (1 + Math.sin(R.t * 1.4 + r.p));
  // a glint over anything still untouched nearby
  for (let i = 0; i < R.acts.length; i++) {
    const a = R.acts[i];
    if (!a.star) continue;
    const near = !a.used && Math.hypot(a.x - hero.x, a.z - hero.z) < 13;
    a.star.visible = near;
    if (near) { const w = Math.max(0, Math.sin(R.t * 2.6 + i * 1.7)); a.star.material.opacity = 0.2 + 0.75 * w * w; a.star.scale.setScalar(0.55 + 0.45 * w); }
  }
  for (let i = 0; i < R.lights.length; i++) R.lights[i].glow.material.opacity = 0.42 + Math.sin(R.t * 7 + i * 2.3) * 0.05 + Math.sin(R.t * 3.1 + i) * 0.04;

  place();
  hero.actor.mixer.update(dt);
  R.hurtGlow = Math.max(0, R.hurtGlow - dt * 2.4);
  const {x0, x1, z0, z1} = R.bounds;
  aim(clamp(hero.x, x0 + 5, x1 - 5), clamp(hero.z - 1.6, z0 + 6, z1 - 4), dt);
  lightPool(R.lights, hero.x, hero.z);
  lamp.position.set(hero.x, 3.8, hero.z + 0.9);
  lamp.intensity = 17 * (R.st.light / 14) * (1 + R.arts.flash * 3);
  lamp.distance = R.st.light;
  if (R.over) { R.endT -= dt; if (R.endT <= 0 && R.result) { const r = R.result; R.result = null; R.events.end(r); } }
}
