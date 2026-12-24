// A raid: walk a place, open things, go down into what lies under it, fight what guards them, get home.
import {renderer, THREE, V3, chance, rand, irand, pick, shuffled, drawFrom, clamp, seeded, scene, weather, sky, Actor, TEX, prop, bakeStatic, disposeTree, dropTexture, faint,
  tinted, glow, groundTexture, lightPool, lamp, aim, shake, say, spray, stain, slash, streak, clearFx, pushOut} from './core.js';
import {G, BELT, persist, stats, wornGear, takeHome, fetchHome, rollGear, makeGear, gradeAt, drawOmens, RARITY, WEAPONS, NOTES, MAT_NAMES, FINDS, BURDENS, FOLK, weigh, wanted} from './items.js';
import {heap, bit, burden} from './things.js';
import {whileAway} from './build.js';
import {gainXp, levelOf} from './skills.js';
import * as Arts from './abilities.js';
import {go, makeEnemy, updateEnemy, showEnemy, letGo, putAway, embody, dropTele, endTele, survey, stepsTo, square, solids, awake, buried, unaware, hittable, girth, notice, noise, flinch, willRise, lieDown, blockedBy, fallen, updateBolts, brings} from './dead.js';
import {updateZones, clearZones} from './bosses.js';
import {tonight, stir, updateNight} from './night.js';
import {sfx, soundscape, bossMusic, hushMusic, fightNear, dread} from './audio.js';
import {hero, spawnHero, walk, locomotion, place, confine, dress} from './hero.js';
import {AREAS} from './areas.js';
import {TIER, HOURS} from './kinds.js';
import {SPOTS} from './spots.js';
import {openFloor, DUNGEONS} from './floors.js';
import {wornIn, putBack, packPlace, backAsItWas, comeAfter} from './kept.js';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';

export const R = {on: false, events: {banner() {}, note() {}, gear() {}, level() {}, end() {}, once() {}, dip() {}, freed() {}, named() {}}};

const LIMBS = ['ArmLeft', 'ArmRight', 'Head', 'LegLeft', 'LegRight'];

/* ---------- building the place ---------- */
let treeGeos = null;
const HOUSE = /^m-building_(home|tower|watermill|windmill|scaffolding|stage|tavern|church|lumbermill)/;   // tall enough to stand in front of you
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

const DIG = new Set(['hole', 'hatch', 'cave', 'steps', 'barrow']);   // ways down that you look into
function featureLayer(area) {
  const {x0, x1, z0, z1} = area.bounds, k = Math.min(19, 2048 / Math.max(x1 - x0, z1 - z0)), W = Math.round((x1 - x0) * k), H = Math.round((z1 - z0) * k);
  const c = document.createElement('canvas');
  c.width = W; c.height = H;
  const g = c.getContext('2d');
  const X = x => (x - x0) * k, Z = z => (z - z0) * k;
  g.lineCap = 'round'; g.lineJoin = 'round';
  const map = {
    X, Z, k,
    // steps going down into the dark, painted the way they look from where you stand
    steps(x, z, w, d, stone = '126,116,106') {
      g.fillStyle = 'rgba(0,0,0,.55)'; g.beginPath(); g.ellipse(X(x), Z(z), (w / 2 + 0.7) * k, (d / 2 + 0.6) * k, 0, 0, 7); g.fill();
      g.fillStyle = '#020202'; g.fillRect(X(x - w / 2), Z(z - d / 2), w * k, d * k);
      const n = 7;
      for (let i = 0; i < n; i++) {
        const u = i / n, light = Math.pow(1 - u, 1.5), h = d / n * (1.25 - u * 0.5), y = z + d / 2 - d * (1 - Math.pow(1 - u, 1.25)) * 0.98, inset = w * 0.05 * i / 2.2;
        g.fillStyle = `rgba(${stone},${0.75 * light})`; g.fillRect(X(x - w / 2 + inset), Z(y - h), (w - inset * 2) * k, h * 0.62 * k);
        g.fillStyle = `rgba(0,0,0,${0.55 + 0.4 * u})`; g.fillRect(X(x - w / 2 + inset), Z(y - h * 0.4), (w - inset * 2) * k, h * 0.42 * k);
      }
    },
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
          const t = chance(), x = ax + (bx - ax) * t + rand(-0.6, 0.6) * width, z = az + (bz - az) * t + rand(-0.6, 0.6) * width;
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
          g.fillStyle = `rgba(${chance() < 0.5 ? '255,240,230' : '0,0,0'},${rand(0.02, 0.09)})`;
          g.fillRect(X(left), Z(zz), wide * k, h * k);
          g.strokeRect(X(left), Z(zz), wide * k, h * k);
        }
      }
    },
  };
  area.paint(g, map);
  for (const w of area.ways || []) if (DIG.has(w.look)) map.steps(w.x, w.z, w.w || 2.8, w.d || 3.4, w.stone);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(x1 - x0, z1 - z0).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({map: tex, transparent: true, depthWrite: false}));
  mesh.position.set((x0 + x1) / 2, 0.015, (z0 + z1) / 2);
  mesh.userData.tex = tex;
  return mesh;
}

const beamMat = new THREE.MeshLambertMaterial({color: '#5d4532'}), voidMat = new THREE.MeshBasicMaterial({color: '#030203'});
const stemGeo = new THREE.CylinderGeometry(0.05, 0.09, 1, 5).translate(0, 0.5, 0), capGeo = new THREE.ConeGeometry(0.34, 0.3, 7).translate(0, 1.02, 0);
const shaftGeo = new THREE.CylinderGeometry(0.9, 1.5, 6, 14, 1, true).translate(0, 3, 0);
const moundBig = new THREE.SphereGeometry(1, 18, 8, 0, Math.PI * 2, 0, Math.PI / 2), earths = {};
const earthen = color => earths[color] || (earths[color] = new THREE.MeshLambertMaterial({color, flatShading: true}));
const gapTo = (c, x, z) => {   // from a point to the side of something solid
  if (c.field || c.off) return 99;
  const dx = x - c.x, dz = z - c.z;
  if (c.r) return Math.hypot(dx, dz) - c.r;
  const cos = Math.cos(c.a || 0), sin = Math.sin(c.a || 0);
  return Math.hypot(Math.max(Math.abs(dx * cos - dz * sin) - c.hw, 0), Math.max(Math.abs(dx * sin + dz * cos) - c.hd, 0));
};
// Nothing may be walled in. Whatever cannot be reached gets a way through: what stands in it is taken away again
function clearWays() {
  const doors = R.acts.filter(a => (a.kind === 'door' || a.kind === 'crack') && !a.used).map(a => a.col), loose = R.colliders.filter(c => c.it || c.act || c.wet), gone = new Set(), never = new Set();
  const gridWith = set => { for (const c of loose) c.off = gone.has(c) || !set; survey(); return R.grid; };
  for (const c of doors) c.off = true;
  for (let round = 0; round < 8; round++) {
    const {free, w, h} = gridWith(true), steps = stepsTo(R.door.x, R.door.z), near = (x, z, ok) => { const c = square(x, z); for (let r = 0; r < 3; r++) for (let b = -r; b <= r; b++) for (let a = -r; a <= r; a++) { const n = c + b * w + a; if (n >= 0 && n < w * h && ok(n)) return n; } return -1; };
    const lost = [...R.acts, ...R.pending].filter(a => !never.has(a) && near(a.x, a.z, n => steps[n] >= 0) < 0);
    if (!lost.length) break;
    // the shortest way there that goes through as little as possible
    const bare = gridWith(false).free, cost = new Int32Array(w * h).fill(1e9), back = new Int32Array(w * h).fill(-1), line = [square(R.door.x, R.door.z)];
    cost[line[0]] = 0;
    while (line.length) {
      const c = line.shift(), i = c % w;
      for (const n of [i ? c - 1 : -1, i < w - 1 ? c + 1 : -1, c - w, c + w]) {
        if (n < 0 || n >= w * h || !bare[n]) continue;
        const to = cost[c] + (free[n] ? 1 : 40);
        if (to < cost[n]) { cost[n] = to; back[n] = c; line.push(n); }
      }
    }
    const ends = lost.map(a => near(a.x, a.z, n => cost[n] < 1e9));
    lost.forEach((a, i) => {
      if (ends[i] >= 0) return;
      never.add(a);
      if (a.kind === 'node') gone.add(a.col); else if (!a.o) console.warn('Walled in: ' + a.kind + ' in ' + (R.at || R.id) + ' ' + R.night.seed);
    });
    for (const c of loose) c.off = false;   // or nobody could say how near they are
    for (let c = Math.max(...ends); c >= 0; c = back[c]) if (!free[c]) for (const o of loose) if (gapTo(o, R.grid.x0 + c % w + 0.5, R.grid.z0 + Math.floor(c / w) + 0.5) < 0.55) gone.add(o);
  }
  for (const c of [...loose, ...doors]) delete c.off;
  R.colliders = R.colliders.filter(c => !gone.has(c));
  R.pending = R.pending.filter(p => !never.has(p));   // nobody stands inside the rock
  for (const {act: a} of gone) if (a) { R.acts.splice(R.acts.indexOf(a), 1); for (const o of [a.obj, a.halo, a.star]) if (o) o.removeFromParent(); }
  for (const {wet} of gone) if (wet) { wet.forEach(o => o.removeFromParent()); R.ripples = R.ripples.filter(r => !wet.includes(r.s)); }
  return new Set([...gone].map(c => c.it));
}
function builder(area) {
  const statics = [], trees = [], fruit = [], beams = [];
  const root = R.root, B = area.bounds;
  const solid = c => { R.colliders.push(c); return c; };
  const near = (x, z, d) => R.colliders.some(c => gapTo(c, x, z) < d) || R.acts.some(a => Math.hypot(a.x - x, a.z - z) < d + 1);
  const object = (name, x, z, s, ry) => { const o = prop(name, s); o.position.set(x, 0, z); o.rotation.y = ry || 0; root.add(o); return o; };
  const act = a => { R.acts.push({reach: 2.1, used: false, star: a.kind === 'exit' ? null : glint(a.x, a.z, a.gy), ...a}); return R.acts[R.acts.length - 1]; };
  const spot = (x, y, z, i, size, c) => {
    const g = glow(x, y, z, size, c || '#ffab4a', 0.5);
    root.add(g);
    R.lights.push({x, y: y + 0.7, z: z + 0.2, i, c, glow: g});
  };
  const still = (name, x, z, s, ry = 0, o = {}) => statics.push({n: name, x, z, s, ry, ...o});
  // How each way up or down looks. Returns where you act and where you stand when you have come through it: [x, z, x, z]
  const WAYS = {
    stairs(x, z) { still('d-stairs', x, z, 0.62); solid({x, z: z + 1.25, hw: 1.6, hd: 1.25}); spot(x, 2.7, z + 0.9, 14, 3.2, '#b9c8ff'); return [x, z + 3.1, x, z + 4.1]; },
    ladder(x, z) { still('d-stairs_wood', x, z, 0.55, 0, {tint: '#93a08a'}); solid({x, z: z + 1.5, hw: 1, hd: 1.6}); spot(x, 2.4, z + 0.9, 14, 3.2, '#b9c8ff'); return [x, z + 3.7, x, z + 4.6]; },
    shaft(x, z) {
      object('m-ladder', x, z + 0.3, 4.4, 0);
      const m = new THREE.Mesh(shaftGeo, new THREE.MeshBasicMaterial({color: '#b9c8ff', transparent: true, opacity: 0.09, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide}));
      m.position.set(x, 0, z + 1.2); m.userData.shared = true; root.add(m);
      solid({x, z: z + 0.2, r: 0.45}); spot(x, 3, z + 1, 15, 3, '#b9c8ff');
      return [x, z + 1.9, x, z + 2.9];
    },
    hole(x, z) {
      const rock = !!area.theme && area.theme.walls === 'rock';
      if (rock) for (const [a, b, s] of [[-2, -1.4, 5], [2, -1.2, 4.6], [0, -2.3, 5.4], [-2.1, 0.7, 4], [2.1, 0.9, 4.2]]) still('m-rock_single_E', x + a, z + b, s, a + b);
      else { still('d-barrier', x, z - 2.1, 0.86); for (const s of [-1, 1]) still('d-barrier', x + s * 1.72, z - 0.35, 0.84, Math.PI / 2); }
      solid({x, z: z - 0.1, hw: 1.75, hd: 2});
      return [x, z + 2.75, x, z + 3.7];
    },
    steps(x, z) { const p = WAYS.hole(x, z); for (const s of [-1, 1]) still('h-candle_triple', x + s * 2.2, z + 1.8, 0.9, s); spot(x - 2.2, 0.9, z + 1.9, 9, 1.6, '#ffb060'); return p; },
    hatch(x, z) {   // two boards thrown back
      for (const s of [-1, 1]) { still('m-pallet', x + s * 2.6, z - 0.2, 7.5, Math.PI / 2, {rz: s * 0.12}); still('h-post', x + s * 1.7, z - 1.9, 0.42); }
      still('d-barrier', x, z - 2, 0.8, 0, {tint: '#b98d66'});
      solid({x, z: z - 0.1, hw: 1.6, hd: 1.95}); for (const s of [-1, 1]) solid({x: x + s * 2.6, z: z - 0.2, hw: 0.8, hd: 0.8});
      return [x, z + 2.75, x, z + 3.7];
    },
    cave(x, z) {
      for (const [n, a, b, s, r] of [['m-mountain_A', -2.7, -1.3, 2, 1], ['m-mountain_C', 2.8, -1.1, 1.9, 2.2], ['m-mountain_B', 0.2, -3.2, 2.2, 0.4], ['m-rock_single_E', -2.4, 1.3, 5, 0], ['m-rock_single_E', 2.5, 1.5, 4.4, 2]]) { still(n, x + a, z + b, s, r); solid({x: x + a, z: z + b, r: /mount/.test(n) ? s * 0.8 : 0.8}); }
      solid({x, z: z - 0.1, hw: 1.6, hd: 1.95});
      return [x, z + 2.75, x, z + 3.7];
    },
    mine(x, z) { still('m-building_mine', x, z, 3.5); solid({x, z: z - 0.2, hw: 2.6, hd: 2.9}); spot(x, 2.2, z + 3.4, 12, 2.4); return [x, z + 3.7, x, z + 4.7]; },
    well(x, z) { still('m-building_well', x, z, 3.7, 1.57); solid({x, z, r: 1.35}); spot(x + 1.3, 1.2, z + 1, 9, 1.8); return [x, z + 2.3, x, z + 3.2]; },
    barrow(x, z) {
      const m = new THREE.Mesh(moundBig, earthen(area.look.mound || '#6f7a86'));
      m.position.set(x, -0.1, z - 3.6); m.scale.set(6, 3.4, 5.2); m.userData.shared = true; root.add(m);
      const dark = new THREE.Mesh(new THREE.PlaneGeometry(2, 2.1), voidMat); dark.position.set(x, 1.05, z + 1.62); root.add(dark);
      for (const s of [-1, 1]) still('h-pillar', x + s * 1.35, z + 1.5, 0.52, 0);
      still('h-pillar', x - 1.75, z + 1.5, 0.75, 0, {y: 2.75, rz: -Math.PI / 2});
      solid({x, z: z - 2.6, r: 4.6}); solid({x, z: z + 0.9, hw: 2, hd: 1});
      return [x, z + 2.9, x, z + 3.8];
    },
  };
  const A = {
    rand: seeded(area.tier * 991 + 17), tier: area.tier, chance,
    // a way to another floor. to: which. Coming from there, you stand in front of it
    way(x, z, {to, label = 'Go down', look}) {
      const [ax, az, fx, fz] = WAYS[look](x, z);
      act({kind: 'way', x: ax, z: az, reach: 2.2, label, time: 0.5, to, front: [fx, fz], gy: 2.2});
    },
    free: (x, z, d) => !near(x, z, d),
    walls(field) { R.colliders.unshift({field, wall: true}); },
    rock(mesh) { root.add(mesh); },
    litter(name, x, z, s) { statics.push({n: name, x, z, s, ry: rand(0, 6.3)}); },
    beam(x, z, ry, half) {   // what holds the roof up
      const add = (w, h, dx, y, tilt = 0) => { const g = new THREE.BoxGeometry(w, h, 0.26); g.rotateZ(tilt); g.translate(dx, y, 0); g.rotateY(ry); g.translate(x, 0, z); beams.push(g); };
      add(0.26, 2.5, -half, 1.25, rand(-0.05, 0.05)); add(0.26, 2.5, half, 1.25, rand(-0.05, 0.05)); add(half * 2 + 0.7, 0.28, 0, 2.55, rand(-0.03, 0.03));
      for (const s of [-1, 1]) solid({x: x + Math.cos(ry) * half * s, z: z - Math.sin(ry) * half * s, r: 0.18});
    },
    fungus(x, z, c) {   // it glows, and nobody eats it
      const g = new THREE.Group(), cap = new THREE.MeshBasicMaterial({color: c});
      for (let i = 0; i < 4; i++) { const s = rand(0.35, 0.95), dx = rand(-0.45, 0.45), dz = rand(-0.3, 0.3); for (const [geo, mat] of [[stemGeo, moundMat], [capGeo, cap]]) { const m = new THREE.Mesh(geo, mat); m.position.set(dx, 0, dz); m.scale.setScalar(s); m.userData.shared = true; g.add(m); } }
      g.position.set(x, 0, z); root.add(g);
      spot(x, 0.8, z + 0.1, 9, 1.9, c);
    },
    // the passage at e is shut. door: it opens. crack: a wall somebody put up in a hurry
    door(e, kind) {
      const ry = e.side % 2 ? Math.PI / 2 : 0, cos = Math.cos(ry), sin = Math.sin(ry), tint = area.theme && area.theme.tint;
      if (kind === 'crack') {
        const o = object('d-wall_cracked', e.x, e.z, 1, ry); o.scale.y = 0.64;
        if (tint) o.traverse(m => { if (m.isMesh) m.material = tinted(m.material, tint); });
        act({kind: 'crack', x: e.x, z: e.z, reach: 2.4, label: 'Break through', time: 2.4, obj: o, col: solid({x: e.x, z: e.z, hw: 2, hd: 0.5, a: ry, wall: true}), gy: 1.4});
        return;
      }
      still('d-doorframe', e.x, e.z, 1, ry, {sy: 0.64, tint});
      for (const s of [-1, 1]) solid({x: e.x + cos * 1.42 * s, z: e.z - sin * 1.42 * s, hw: 0.58, hd: 0.5, a: ry, wall: true});
      const hinge = new THREE.Group(), leaf = prop('d-door', 1);
      leaf.position.set(0, 0, 0); hinge.add(leaf); hinge.scale.y = 0.64;
      hinge.position.set(e.x - cos * 0.82, 0, e.z + sin * 0.82); hinge.rotation.y = ry; root.add(hinge);
      act({kind: 'door', x: e.x, z: e.z, reach: 2.4, label: 'Open', time: 0.45, obj: hinge, yaw: ry, col: solid({x: e.x, z: e.z, hw: 0.84, hd: 0.25, a: ry, wall: true}), gy: 1.5});
    },
    spikes(x, z) {
      still('d-spikeplate', x, z, 0.62, 0, {tint: area.theme && area.theme.tint});
      const o = object('d-spikes', x, z, 0.62, 0); o.position.y = -1.4;
      R.traps.push({x, z, half: 1.25, obj: o, t: 0, state: 'wait'});
    },
    find(id, x, z) {   // something the village has a use for
      const F = FINDS[id], g = heap(id);
      g.position.set(x, 0, z); g.rotation.y = rand(-0.5, 0.5); root.add(g);
      const halo = glow(x, 0.9, z, 1.7, F.color, 0.3); root.add(halo);
      const col = solid({x, z, r: 0.6});
      col.act = act({kind: 'node', res: id, x, z, label: F.take, time: 1.1, obj: g, halo, col, tint: F.color});
    },
    freed(id, x, z) {   // somebody is alive down here
      if (R.night.gone[id]) { A.note(R.night.gone[id] > 1 ? 'shut' : 'empty', x, z); return; }
      const F = FOLK[id], a = new Actor(F.model, {tint: F.tint, height: F.height, hide: F.hide});
      a.group.position.set(x, 0, z); a.play('Idle', {fade: 0}); a.mixer.update(rand(0, 1));
      root.add(a.group); R.props.push(a); a.lives = true;
      const col = solid({x, z, r: 0.45});
      spot(x + 0.8, 1, z + 0.3, 11, 2, '#ffd9a0');
      act({kind: 'freed', who: id, x, z, reach: 2.4, label: 'Speak', time: 0.3, obj: a, col, gy: 2.6});
    },
    named(x, z, dead) { R.pending.push({kind: 'named', x, z, o: {}}); },
    guard(x, z, G, chest, note) {
      const o = {state: 'guard', face: 0, name: G.name, guard: area.dungeon.id, spec: {chest, note, falls: G.falls}};
      if (!G.twin) { R.pending.push({kind: G.kind, x, z, o}); return; }
      R.pending.push({kind: G.kind, x: x - 1.6, z, o: {...o, brother: true}}, {kind: G.kind, x: x + 1.6, z, o: {...o, name: G.twin, brother: true}});   // whoever falls last pays
    },
    prop(name, x, z, s = 1, ry = 0, o = {}) {
      const it = {n: name, x, z, s, ry, y: o.y, rz: o.rz, sy: o.sy, tint: o.tint};
      statics.push(it);
      if (o.r) solid({x, z, r: o.r, it});
      if (o.box) solid({x, z, hw: o.box[0], hd: o.box[1], a: ry, it});
    },
    scatter(name, x, z, s, ry) { if (!near(x, z, 0.3)) statics.push({n: name, x, z, s, ry}); },
    wild(x, z, s) {
      if (near(x, z, 1.8) || Math.hypot(x - R.door.x, z - R.door.z) < 7 || R.pois.some(p => Math.hypot(p.x - x, p.z - z) < p.r)) return;
      const it = {g: irand(0, 3), x, z, s, ry: rand(0, 6.3)};
      trees.push(it); solid({x, z, r: 0.45 * s, it});
    },
    tree(x, z, s, red) {
      trees.push({g: irand(0, 3), x, z, s, ry: rand(0, 6.3)});
      solid({x, z, r: 0.45 * s});
      if (red) for (let i = 0; i < 4; i++) fruit.push({x: x + rand(-0.9, 0.9), y: rand(1.9, 3.2) * s, z: z + rand(-0.8, 0.8), s: rand(0.7, 1.3)});
    },
    // small scenes on n of these spots, no two of them the same (spots.js)
    slots(list, n) {
      const able = shuffled(SPOTS.filter(s => (s.tier || 0) <= area.tier && (!s.only || s.only.includes(area.id))));
      for (const [x, z] of shuffled(list).slice(0, n)) {
        const s = able.shift();
        if (!s) return;
        R.pois.push({id: s.id, name: s.name, says: s.says, x, z, r: 4.6, seen: false, small: true});
        s.put(A, x, z);
      }
    },
    // rock too steep to climb, along a line
    ridge(pts, s = 1) {
      for (let i = 1; i < pts.length; i++) {
        const [ax, az] = pts[i - 1], [bx, bz] = pts[i], len = Math.hypot(bx - ax, bz - az), n = Math.max(1, Math.round(len / (2.5 * s)));
        for (let k = 0; k <= n; k++) { const u = k / n; statics.push({n: pick(['m-mountain_A', 'm-mountain_B', 'm-mountain_C']), x: ax + (bx - ax) * u + rand(-0.3, 0.3), z: az + (bz - az) * u + rand(-0.3, 0.3), s: s * rand(1.7, 2.3), ry: rand(0, 6.3)}); }
        solid({x: (ax + bx) / 2, z: (az + bz) / 2, hw: len / 2 + 0.7 * s, hd: 1.35 * s, a: Math.atan2(-(bz - az), bx - ax), wall: true});
      }
    },
    mound(x, z, s) {   // somebody lies under it
      const m = new THREE.Mesh(moundBig, earthen(area.look.mound || '#6f7a86'));
      m.position.set(x, -0.1, z); m.scale.set(6 * s, 3 * s, 5 * s); m.rotation.y = x; m.userData.shared = true; root.add(m);
      solid({x, z, r: 4.7 * s});
    },
    rim(names, big = 1) {   // big: how much larger than a tree the hills are drawn
      const r = seeded(area.tier + 41), round = (B.x1 - B.x0 + B.z1 - B.z0) * 2;
      for (let i = 0; i < round * 0.73; i++) {
        const side = i % 4;
        let x = B.x0 + r() * (B.x1 - B.x0), z = B.z0 + r() * (B.z1 - B.z0);
        const out = 1.2 + r() * 8;
        if (side === 0) z = B.z0 - out; else if (side === 1) z = B.z1 + out; else if (side === 2) x = B.x0 - out; else x = B.x1 + out;
        const n = names[i % names.length], hill = /mountain/.test(n) ? (side === 1 ? Math.min(big, 1.7) : big) : 1;   // lower on the side you look from, or they would stand in front of you
        statics.push({n, x, z, s: (0.65 + r() * 0.45) * hill, ry: r() * 6.3});
      }
    },
    run(x0, z0, x1, z1, name = 'd-wall') {
      const len = Math.hypot(x1 - x0, z1 - z0), ry = Math.atan2(-(z1 - z0), x1 - x0);
      const n = Math.max(1, Math.round(len / 3)), piece = len / n, stone = name === 'd-wall';
      for (let i = 0; i < n; i++) {
        const t = (i + 0.5) / n;
        const v = stone && chance() < 0.22 ? pick(['d-wall_cracked', 'd-wall_broken']) : name;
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
        for (let i = 0; i <= 28; i++) { const a = i / 28 * Math.PI * 2, k = 0.86 + chance() * 0.1; const px = 128 + Math.sign(Math.cos(a)) * Math.pow(Math.abs(Math.cos(a)), 0.55) * 124 * k, py = 128 + Math.sign(Math.sin(a)) * Math.pow(Math.abs(Math.sin(a)), 0.55) * 124 * k; i ? g.lineTo(px, py) : g.moveTo(px, py); }
        g.fill();
      });
      const skin = draw(g => {
        g.fillStyle = '#1f4a58'; g.fillRect(0, 0, 256, 256);
        const gr = g.createRadialGradient(128, 128, 20, 128, 128, 150);
        gr.addColorStop(0, 'rgba(4,14,20,.75)'); gr.addColorStop(1, 'rgba(90,150,150,.35)');
        g.fillStyle = gr; g.fillRect(0, 0, 256, 256);
        g.strokeStyle = 'rgba(170,215,215,.3)'; g.lineWidth = 1.5;
        for (let i = 0; i < 70; i++) { const px = chance() * 256, py = chance() * 256, len = 6 + chance() * 22; g.beginPath(); g.moveTo(px, py); g.lineTo(px + len, py); g.stroke(); }
      });
      skin.colorSpace = THREE.SRGBColorSpace;
      R.textures.push(shape, skin);
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w * 1.04, d * 1.04).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({map: skin, transparent: true, alphaMap: shape, depthWrite: false}));
      m.position.set(x, 0.035, z);
      root.add(m);
      const wet = [m];
      for (let i = 0; i < w * d / 9; i++) {
        const s = glow(x + rand(-w, w) * 0.34, 0.12, z + rand(-d, d) * 0.34, rand(0.25, 0.6), '#9fe0e6', 0.3);
        root.add(s); wet.push(s);
        R.ripples.push({s, p: rand(0, 6)});
      }
      solid({x, z, hw: w * 0.43, hd: d * 0.43, a: 0, water: true, ...(R.at ? {wet} : {})});   // a pool under the ground may turn out to be in the way
    },
    light(x, y, z, {i = 10, size = 2, c} = {}) { spot(x, y, z, i, size, c); },
    exit() {
      const x = R.door.x + R.door.out[0], z = R.door.z + R.door.out[1], [px, pz] = R.door.post || [2.1, 0];
      R.exit = {x, z};
      object('h-post_lantern', x + px, z + pz, 1.1, 3.6);
      solid({x: x + px, z: z + pz, r: 0.25});
      const ring = new THREE.Mesh(ringGeo, new THREE.MeshBasicMaterial({color: '#e9a13c', transparent: true, opacity: 0.55, depthWrite: false}));
      ring.position.set(x, 0.06, z);
      root.add(ring);
      spot(x + px * 0.76, 2.6, z + pz - 0.6, 18, 3.2);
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
      const col = solid({x, z, hw: 0.75, hd: 1.1, a: ry}), it = act({kind: 'coffin', x, z, reach: 2.3, label: 'Pry open', time: 1.1, obj: o, lid: o.getObjectByName('coffin_lid'), loot, note});
      if (!note && R.at) col.act = it;   // under the ground it may have to make way
    },
    node(res, x, z) {
      const g = new THREE.Group();
      const add = (n, dx, dz, s, ry, y) => { const o = prop(n, s); o.position.set(dx, y || 0, dz); o.rotation.y = ry; g.add(o); };
      if (res === 'timber') { add('m-resource_lumber', 0, 0, 3.4, rand(0, 3)); add('m-resource_lumber', 0.1, 0.2, 2.6, rand(0, 3), 0.5); }
      else if (res === 'stone') { add('m-resource_stone', 0, 0, 3.2, rand(0, 6)); add('m-rock_single_E', 0.8, 0.3, 2.2, rand(0, 6)); }
      else { add('h-ribcage', 0, 0, 1.3, rand(0, 6), 0.45); add('h-bone_C', 0.5, 0.4, 1, rand(0, 6), 0.1); add('h-bone_A', -0.6, 0.2, 1, rand(0, 6), 0.1); add('h-skull', -0.2, -0.5, 0.5, rand(-1, 1)); }
      g.position.set(x, 0, z);
      root.add(g);
      const col = solid({x, z, r: 0.7});
      const tint = res === 'timber' ? '#d7a56a' : res === 'stone' ? '#b7bdc9' : '#e6dcc3';
      col.act = act({kind: 'node', res, x, z, label: res === 'timber' ? 'Chop' : res === 'stone' ? 'Break' : 'Gather', time: 1.25, obj: g, col, tint});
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
    crypt(x, z, ry, to) {   // locked, until you have the key. Then there are steps behind the door
      statics.push({n: 'h-crypt', x, z, ry, s: 0.82});
      solid({x, z, hw: 2.5, hd: 3.2, a: ry});
      spot(x - 1.9, 2.4, z + 3.5, 9, 1.8);
      spot(x + 1.9, 2.4, z + 3.5, 9, 1.8);
      act({kind: 'crypt', x, z: z + 4.1, reach: 2.6, label: 'Open crypt', time: 1.6, to});
    },
    enemy(kind, x, z, o = {}) { R.pending.push({kind, x, z, o}); },
    // one of several arrangements, all laid out by hand. Never the one that stood here last time
    oneOf(place, list) {
      const N = R.night, was = N.was[place];
      let i = N.force[place];
      if (i === undefined) do i = irand(0, list.length - 1); while (i === was && list.length > 1);
      N.scenes[place] = i;
      list[i]();
    },
    // so many of a longer list
    some(n, list) { for (const f of shuffled(list).slice(0, n)) f(); },
    // what lies in a grave or a coffin tonight. If it knocks, somebody is in there with better things
    lot(loot) {
      const x = chance();
      if (x < 0.42) return {...loot, c: [(loot.c ? loot.c[0] : 4) + 6, (loot.c ? loot.c[1] : 8) + 10], ...(chance() < 0.35 ? {gear: R.area.tier} : {}), ...(chance() < 0.4 ? {finds: {linen: 1}} : {}), riser: chance() < 0.3 ? 'runner' : 'minion'};
      return x < 0.86 ? loot : {b: [1, 2]};
    },
    boss(x, z, spec) {
      if (!R.night.boss) { R.pending.push({kind: 'brute', x, z, o: {state: 'guard', name: 'What is left of him'}}); A.chest(x + 3, z - 3, 0, {gear: 2, h: 1, c: [30, 50]}); return; }
      R.pending.push({kind: 'miller', x, z, o: {state: 'guard', face: 0, name: 'The Miller', spec}});
    },
  };
  A.finish = () => {
    const away = clearWays(), kept = list => (away.size ? list.filter(o => !away.has(o)) : list);
    const houses = kept(statics).filter(it => HOUSE.test(it.n));
    root.add(bakeStatic(kept(statics).filter(it => !HOUSE.test(it.n))));
    for (const it of houses) {   // each on its own, so that it can turn faint when you are behind it
      const obj = bakeStatic([it]), box = new THREE.Box3().setFromObject(obj);
      obj.name = 'house'; root.add(obj);
      R.houses.push({obj, faded: false, x0: box.min.x - 0.4, x1: box.max.x + 0.4, z0: box.min.z - 0.7 * (box.max.y - 0.6) - 0.3, z1: (box.min.z + box.max.z) / 2});
    }
    if (beams.length) { root.add(new THREE.Mesh(mergeGeometries(beams), beamMat)); beams.forEach(g => g.dispose()); }
    if (!trees.length) return;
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
    // in squares, so that what is far behind you is not drawn
    const sorted = (list, key) => { const m = new Map(); for (const p of list) { const k = key(p) + ':' + Math.floor(p.x / 26) + ':' + Math.floor(p.z / 26); if (!m.has(k)) m.set(k, []); m.get(k).push(p); } return m; };
    for (const l of sorted(kept(trees), p => p.g).values()) inst(treeGeos[l[0].g], bark, l);
    for (const l of sorted(fruit, () => 0).values()) inst(fruitGeo, fruitMat, l);
  };
  return A;
}

/* ---------- start and stop ---------- */
// A raid is one night in one area: the surface, and every floor under it. Only the place you stand in is there. The others are kept
// as kept.js writes them, and laid out again when you go back
const numberOf = key => { let n = 0; for (const c of key) n = Math.imul(n, 31) + c.charCodeAt(0) | 0; return R.night.seed + Math.abs(n % 1e6); };
// force: one night in particular, for the tests. kept: a raid that was left half way (kept.js)
export function startRaid(id, force, kept) {
  stopRaid();
  if (kept) kept = JSON.parse(JSON.stringify(kept));
  const area = AREAS[id];
  const worn = kept ? wornIn(kept) : wornGear(), st = stats(worn), night = tonight(id, area, st, force, kept && kept.night);
  const doors = area.doors;
  let door = kept ? kept.door : night.force.door ?? (night.first ? 0 : irand(0, doors.length - 1));
  if (!kept && night.force.door === undefined && doors.length > 1 && door === night.was.door) door = (door + 1) % doors.length;   // never in by the same way twice running
  night.scenes.door = door;
  Object.assign(R, {
    on: true, id, home: area, night, told: false,
    st, worn, brought: wornGear(), hp: st.maxHp, charges: st.charges, recharge: 0, swing: null, swingCd: 0, lunge: null, unhurt: 9, hurtGlow: 0, alt: 0, slow: 0,
    arts: Arts.fresh(), spared: false, guard: 0, xp0: G.save.xp,
    bag: {t: 0, s: 0, b: 0, c: 0, h: 0, tonics: 0, finds: {}, big: [], gear: [], notes: [], keys: []},
    free: st.tonics, drunk: 0, action: null, t: 0, wentOut: false, over: false, result: null, carved: 0, newPlaces: [], letters: [], saidFull: false, keep: false, hitStop: 0,
    places: {}, after: [], laid: [], cleared: [], rescued: [], opened: 0, horned: false, belled: false, stolen: null,
  });
  if (kept) putBack(kept); else enter('');
  const keeper = R.enemies.find(e => (e.kind === 'miller' || e.guard) && awake(e));
  if (keeper) bossMusic(brings(keeper));
  if (!kept) G.save.rest = 0;   // once laid to rest, they are quiet for one night
  persist();
}
// The place you stand in from now on. key: '' above ground, 'crypt/2' for a floor. from: the place you come from. was: what kept.js wrote of this one, if you have been here
export function enter(key, from, was) {
  const N = R.night;
  Object.assign(R, {
    at: key, root: new THREE.Group(), colliders: [], acts: [], pois: [], lights: [], ripples: [], props: [], houses: [], pending: [], enemies: [], corpses: [], gibs: [], pickups: [], orbs: [], teles: [], zones: [], bolts: [],
    opening: [], rising: [], textures: [], paved: [], traps: [], exit: null, mouth: null, grid: null, way: null,
  });
  if (key) {
    drawFrom(numberOf(key) + 2);
    try { R.area = openFloor(key, R.home); } finally { drawFrom(); }
  } else R.area = R.home;
  const area = R.area;
  R.door = key ? area.doors[0] : area.doors[N.scenes.door];
  scene.add(R.root);
  renderer.toneMappingExposure = 1.12 * (key ? 1 : N.omen.bright || 1);
  if (key) weather(0.8, area.theme.dark); else weather(N.omen.haze ?? area.haze, N.omen.color || area.dark);
  sky(key ? area.theme.sky : area.sky);
  try { layOut(area, !was && !key); } finally { drawFrom(); }
  if (was && was.print !== R.print) { if (was.me) throw new Error('This is not the place it was'); was = null; }
  const {x0, x1, z0, z1} = R.bounds;
  R.cell = 2;
  R.fw = Math.ceil((x1 - x0) / R.cell);
  R.fh = Math.ceil((z1 - z0) / R.cell);
  R.fog = new Uint8Array(R.fw * R.fh);
  R.mouth = {x: hero.x, z: hero.z};
  if (was) backAsItWas(was);
  // you stand where you came through
  const id = (from || '').split('/')[0], ways = R.acts.filter(a => a.kind === 'way'), gate = from === undefined ? null : ways.find(a => a.to === from) || ways.find(a => id && a.to.split('/')[0] === id) || (key ? ways.find(a => a.to === '' || Number(a.to.split('/')[1]) < area.depth) : null);
  if (gate) { [hero.x, hero.z] = gate.front; hero.yaw = 0; place(); }
  if (gate) R.mouth = {x: hero.x, z: hero.z};
  if (!was) for (const p of R.pending) if (Math.hypot(p.x - hero.x, p.z - hero.z) > 7) {   // nothing waits right where you come in
    const e = makeEnemy(p.kind, p.x, p.z, p.o);
    for (let i = 0; i < 4; i++) pushOut(e, e.k.body - 0.05, solids(e.x, e.z));   // and nobody stands in a stone
    e.hx = e.x; e.hz = e.z;
  }
  R.pending = [];
  reveal();
  aim(hero.x, hero.z - 1.6, 1, 1, true);
  updateRaid(0.001, {x: 0, y: 0});
  soundscape(key ? area.dungeon.theme : R.id);
  dread(N.stage);
}
// Down a hole, up a stair. Whoever is at your heels comes after you
export function travel(to) {
  const from = R.at;
  for (const e of [...R.enemies]) {
    if (R.after.length >= 3) break;
    if (!awake(e) || e.guard || e.kind === 'miller' || !['chase', 'recover', 'windup', 'hunt', 'alert', 'stagger'].includes(e.state) || Math.hypot(e.x - hero.x, e.z - hero.z) > 11) continue;
    comeAfter(e);
    R.enemies.splice(R.enemies.indexOf(e), 1); letGo(e);
  }
  R.places[from] = packPlace();
  clearPlace();
  const was = R.places[to];
  delete R.places[to];
  R.events.dip();
  enter(to, from, was);
  R.guard = Math.max(R.guard, 0.8);
  if (to) {
    const D = R.area.dungeon, list = G.save.found[R.id], first = !list.includes('u-' + D.id);
    if (first) { list.push('u-' + D.id); R.newPlaces.push(D.name); gain(12); sfx('discover'); } else sfx('gate', {rate: 0.8});
    R.events.banner(R.area.name, R.area.sub);
    R.events.once('way');
  } else sfx('gate', {rate: 1.1});
  persist();
}
// the place itself, all of it drawn from one number. That number is all a save needs to lay it out again
function layOut(area, fresh) {
  const number = numberOf(R.at), size = area.bounds, w = size.x1 - size.x0, h = size.z1 - size.z0, more = area.under ? 0 : 50;
  drawFrom(number);
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(w + more, h + more).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({map: groundTexture(area.look, [(w + more) / 10.4, (h + more) / 10.2])}));
  ground.position.set((size.x0 + size.x1) / 2, 0, (size.z0 + size.z1) / 2);
  R.root.add(ground);
  R.ground = ground;
  R.features = featureLayer(area);
  R.root.add(R.features);
  drawFrom(number + 1);   // apart from the painting, so that a change to that moves nothing here
  const A = builder(area);
  for (const v of area.ways || []) A.way(v.x, v.z, {to: v.to + '/1', look: v.look, label: v.label});
  area.build(A);
  if (R.night.hour) names(area);
  R.bounds = {x0: size.x0, x1: size.x1, z0: size.z0, z1: size.z1};
  A.finish();
  R.print = R.acts.reduce((n, a) => Math.imul(n, 31) + a.kind.charCodeAt(0) + Math.round(a.x * 10) * 7 + Math.round(a.z * 10) | 0, R.acts.length);   // to tell whether it is still the same place
  spawnHero(R.door.x, R.door.z, R.door.yaw, R.worn);
  survey();
  if (fresh) walkers(area); else if (!area.under) robbed();
}
// the later it is, the more of those who are up have a name
function names(area) {
  const plain = shuffled(R.pending.filter(p => ['guard', 'patrol'].includes(p.o.state) && !p.o.name && !p.o.spec && !p.o.hunter && ['minion', 'runner', 'caster', 'shield', 'archer', 'fresh'].includes(p.kind)));
  for (const p of plain.slice(0, area.under ? (chance() < 0.4 * R.night.hour ? 1 : 0) : R.night.hour)) { p.kind = 'named'; p.o = {state: 'guard', face: p.o.face}; }
}
// who else is out tonight
function walkers(area) {
  const N = R.night;
  const far = list => pick(list.map((p, i) => i).filter(i => Math.hypot(list[i][0] - hero.x, list[i][1] - hero.z) > 15));   // not on your doorstep
  if (N.walker === 'sexton' && area.rounds) {
    const i = far(area.rounds), [x, z] = area.rounds[i];
    R.pending.push({kind: 'sexton', x, z, o: {state: 'digging', stops: area.rounds, stop: i}});
    keyless();
  } else if (N.walker === 'carver') {   // he got here first. What was in the chests is on him now
    N.met = true;
    const stops = [];
    for (const a of R.acts) {
      if (!['chest', 'trunk', 'coffin'].includes(a.kind) || a.note || !a.loot || a.loot.riser || a.loot.key) continue;
      stops.push([a.x, a.z]);
      if (stops.length % 3 === 0) continue;   // he has not found them all yet
      N.stolen.push(a.loot); use(a, true);
    }
    const i = far(stops), [x, z] = stops[i];
    R.pending.push({kind: 'carver', x, z: z + 1.6, o: {state: 'digging', stops, stop: i, hunter: true}});
  }
}
// on his belt
const keyless = () => { for (const a of R.acts) if (a.loot && a.loot.key === 'crypt') { a.loot = {...a.loot, key: undefined}; a.says = 'The key is gone. He carries it.'; } };
const robbed = () => { if (R.night.walker === 'sexton') keyless(); };   // back above ground: that much has to be said again
// everything that belongs to the place you stand in goes. The raid itself goes on
function clearPlace() {
  if (!R.root) return;
  for (const e of R.enemies) letGo(e);
  for (const c of R.corpses) c.actor.dispose();
  for (const a of R.props) a.dispose();
  for (const g of R.gibs) dropGib(g);
  for (const t of R.teles) dropTele(t);
  clearZones();
  for (const t of [...R.textures, ...R.features ? [R.features.userData.tex] : [], ...R.ground ? [R.ground.material.map] : []]) dropTexture(t);
  const wait = R.arts && R.arts.cd;
  Arts.clear();
  if (wait) R.arts.cd = wait;   // what is burning goes out, but nothing comes back sooner for it
  disposeTree(R.root);
  Object.assign(R, {root: null, features: null, ground: null, enemies: [], corpses: [], gibs: [], pickups: [], orbs: [], teles: [], bolts: [], props: [], houses: [], traps: [], lights: [], colliders: [], acts: [], action: null, lunge: null, swing: null});
  clearFx();
}
export function stopRaid() {
  if (!R.root) return;   // it may be only half built, if laying it out went wrong
  fightNear(false); dread(0);
  weather(); sky();
  clearPlace();
  R.on = false;
}

/* ---------- walls ---------- */
// is there a wall between two points?
export function blocked(ax, az, bx, bz) {
  for (const c of R.grid.walls) {
    if (c.off) continue;
    if (c.field) { if (c.field.between(ax, az, bx, bz)) return true; continue; }
    const cos = Math.cos(c.a), sin = Math.sin(c.a);
    const lx0 = (ax - c.x) * cos - (az - c.z) * sin, lz0 = (ax - c.x) * sin + (az - c.z) * cos;
    const lx1 = (bx - c.x) * cos - (bz - c.z) * sin, lz1 = (bx - c.x) * sin + (bz - c.z) * cos;
    if (lz0 * lz1 >= 0) continue;
    const t = lz0 / (lz0 - lz1), x = lx0 + (lx1 - lx0) * t;
    if (Math.abs(x) < c.hw) return true;
  }
  return false;
}

/* ---------- the carver's blows ---------- */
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
    .sort((a, b) => (a.e.state === 'down') - (b.e.state === 'down') || a.d - b.d).slice(0, w.hits);   // whoever stands comes first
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
  flinch(dx, dz);
  hero.actor.play('Dodge_Forward', {part: 'lo', once: true, speed: 1.6, fade: 0.04, restart: true});
  hero.actor.play(R.st.w.two ? '2H_Melee_Attack_Slice' : 'Dualwield_Melee_Attack_Slice', {part: 'up', once: true, speed: 2.6, fade: 0.04, restart: true});
  sfx('lunge');
  return true;
}
function lungeStep(dt) {
  const L = R.lunge, px = hero.x, pz = hero.z;
  L.t += dt;
  // in small steps, so a lunge never crosses a wall
  for (let i = 0; i < 4; i++) { hero.x += L.dx * 21 * dt / 4; hero.z += L.dz * 21 * dt / 4; confine(solids(hero.x, hero.z), R.bounds); }
  for (const e of [...R.enemies]) {
    if (!hittable(e) || L.hit.has(e)) continue;
    const vx = hero.x - px, vz = hero.z - pz, l2 = vx * vx + vz * vz || 1;
    const u = clamp(((e.x - px) * vx + (e.z - pz) * vz) / l2, 0, 1);
    if (Math.hypot(e.x - px - vx * u, e.z - pz - vz * u) > 1.05 + girth(e)) continue;
    L.hit.add(e);
    if (blockedBy(e, L.dx, L.dz, true)) { L.t = 9; break; }   // you ran into a shield. That is where you stop
    if (hurtEnemy(e, R.st.lungeDmg, L.dx, L.dz, true)) L.kills++;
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
  const asleep = unaware(e), heavy = e.k.weight > 2;
  embody(e);   // somebody far off may not have a body yet
  if (e.state === 'down') { kill(e, dx, dz, carve, true); return true; }   // this time it stays down
  if (!asleep && !burning && !carve && blockedBy(e, dx, dz)) return false;
  if (e.ward && !asleep && !burning) {   // the first blow never counts
    e.ward = false; e.wardAt = R.t + 6;
    sfx('block', {at: e}); spray(e.x, 1.2, e.z, '#d9b8ff', 16, 3.6); say('warded', e.x, e.k.height + 0.2, e.z, 'bad');
    return false;
  }
  if (asleep && !burning) { amount *= R.st.ambush; say('unawares', e.x, e.k.height + 0.2, e.z, 'good'); }
  if (e.thick) amount *= e.thick;
  if (e.state === 'blind' || e.held > 0 || e.burn > 0) amount *= R.st.expose;
  e.hp -= amount;
  e.flash = 0.1;
  const push = burning || e.held > 0 || e.nailed ? 0 : e.k.weight > 5 ? 0.3 : heavy ? 1.2 : carve ? 3 : 5;
  e.kx += dx * push; e.kz += dz * push;
  if (burning) spray(e.x, e.k.height * 0.4, e.z, '#ff9a36', 3, 2.6);
  else {
    spray(e.x, e.k.height * 0.55, e.z, '#b9ab8f', carve ? 8 : 5, 3.4, dx * 0.6, dz * 0.6);
    spray(e.x, e.k.height * 0.5, e.z, '#8c1a12', carve ? 16 : 5, 3.6, dx * 0.7, dz * 0.7);
  }
  if (carve) { R.hitStop = 0.055; shake(0.22); stain(e.x + dx * 0.6, e.z + dz * 0.6, rand(0.55, 0.95)); }
  if (e.hp <= 0) { kill(e, dx, dz, carve, burning); return true; }
  if (asleep || e.state === 'still' || e.state === 'kneel') notice(e);
  if (e.state === 'drink') { e.state = 'stagger'; e.t = 0; }   // that tonic is spilled
  if (e.state === 'mend' && !burning) { e.state = 'stagger'; e.t = 0; e.mendAt = R.t + 4; e.actor.play('Hit_A', {once: true, speed: 1.4, fade: 0.05, restart: true}); }
  if (R.st.w.bleed && !burning) { e.sore = 3; e.soreBy = R.st.dmg * R.st.w.bleed / 3; }
  if (burning) return false;
  const sever1 = () => {
    const left = ['ArmLeft', 'ArmRight'].filter(n => e.limbs[n] && !e.lost.has(n));
    if (left.length) { sever(e, pick(left), dx, dz); return true; }
    return false;
  };
  if (carve) {
    sfx('carve', {at: e});
    sever1();
    if (!heavy && !e.nailed) { endTele(e); if (e.state !== 'blind') { e.state = 'stagger'; e.t = 0; } e.actor.play('Hit_A', {once: true, speed: 1.4, fade: 0.05, restart: true}); }
  } else {
    sfx('hit', {at: e});
    if (R.st.w.sever && Math.random() < 0.3) sever1();
  }
  return false;
}
function kill(e, dx, dz, carve, final) {
  if (!carve && !final && willRise(e)) {   // cut down, but whole enough to get up again
    const arm = ['ArmLeft', 'ArmRight'].find(n => e.limbs[n] && !e.lost.has(n));
    if (arm) sever(e, arm, dx, dz);
    sfx('carve', {at: e}); sfx('moan', {at: e, rate: e.k.voice[1], wait: 0.05});
    stain(e.x, e.z, 0.7);
    lieDown(e);
    return;
  }
  R.enemies.splice(R.enemies.indexOf(e), 1);
  putAway(e);
  fallen(e);   // what its end does to whoever is near
  stir(1.5); noise(e.x, e.z, 7);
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
  const some = e.k.bone * 0.45, bones = Math.floor(some) + (Math.random() < some % 1 ? 1 : 0) + (R.night.omen.bone || 0) + (carve && Math.random() < 0.35 ? 1 : 0);   // most of what lies about out here is worth nothing to anybody
  drop('b', bones, e.x, e.z);
  if (e.k.heart && Math.random() < (e.k.heart < 1 ? e.k.heart : 1)) drop('h', Math.ceil(e.k.heart), e.x, e.z);
  if (R.st.heart && Math.random() < R.st.heart) drop('h', 1, e.x, e.z);
  if (Math.random() < 0.3) drop('c', irand(1, 4) + Math.ceil(R.area.tier / 2), e.x, e.z);
  if (R.st.leech) R.hp = Math.min(R.st.maxHp, R.hp + R.st.leech);
  stain(e.x, e.z, e.k.weight > 5 ? 2.6 : e.k.weight > 2 ? 1.5 : rand(0.7, 1.1));
  if (e.risen < 1 || e.state !== 'down') e.actor.play('Death_C_Skeletons', {once: true, speed: 1.5, fade: 0.08, restart: true});
  R.corpses.push({actor: e.actor, t: 0});
  if (e.winter) laid(e);
  if (e.guard) { guardDown(e); return; }
  if (e.kind === 'miller') {
    G.save.bossDead = true; soon();
    R.hitStop = 0.25; shake(0.6); bossMusic(false); sfx('down');
    R.events.banner('The Miller is still', 'He kept the cup. Something was under it.');
    loot(e.spec.chest, e.x, e.z);
    if (e.spec.note) later(e.spec.note);
    if (!G.save.unlocked.quarry) { G.save.unlocked.quarry = true; setTimeout(() => R.on && R.events.banner('The hill road', 'He kept the toll on it. The Low Quarry is open to you from the gate.'), 5200); }
  } else if (e.name === 'The Choirmaster') { sfx('toll'); R.events.banner('The Choirmaster falls', 'The singing stops.'); }
  else if (e.kind === 'sexton') {
    sfx('toll'); R.events.banner('The Gravedigger lies down', 'Nobody dug for him.');
    loot({key: R.bag.keys.includes('crypt') ? undefined : 'crypt', gear: 1, c: [18, 30]}, e.x, e.z);
    later('digger');
  } else if (e.kind === 'carver') {
    sfx('toll'); R.events.banner('The Last Carver', 'He was nearly home.');
    loot({gear: 1, c: [20, 34], tonic: 1}, e.x, e.z);
    for (const l of R.night.stolen.splice(0)) loot(l, e.x, e.z);
    later('before');
  }
}
// whoever kept the last floor of a place. With two of them, it is the second that counts
function guardDown(e) {
  if (e.brother && R.enemies.some(o => o.brother)) { sfx('toll'); say(e.name + ' is down', e.x, 3, e.z, 'good'); return; }
  const D = DUNGEONS[e.guard], hour = R.night.hour, s = G.save, before = s.deep[D.id] || 0;
  R.hitStop = 0.25; shake(0.6); bossMusic(false); sfx('down'); sfx('toll', {wait: 0.6});
  R.events.banner(...e.spec.falls);
  loot(e.spec.chest, e.x, e.z);
  if (e.spec.note) later(e.spec.note);
  s.deep[D.id] = Math.max(before, hour + 1);
  R.cleared.push(D.id);
  if (D.main && hour + 1 > (s.hours[D.area] || 0) && hour < 2) { s.hours[D.area] = hour + 1; R.opened = hour + 1; }
  soon();
}
// one of the two hundred has got its name back
function laid(e) {
  const s = G.save;
  sfx('pray');
  R.events.named(e);
  if (!s.names.includes(e.winter)) { s.names.push(e.winter); R.laid.push(e.winter); restat(); }   // enough of them, and they give you something
  loot({gear: R.area.tier, sure: 1, c: [10 + R.area.tier * 6, 20 + R.area.tier * 9], h: Math.random() < 0.2 ? 1 : 0}, e.x, e.z);
  gain(15 + R.area.tier * 6);
}
// a page found on a body, once the banner has gone and nobody is at your throat. Only the first time
function later(id) { if (!G.save.notes.includes(id)) R.letters.push({id, t: 2.2, now: false}); }
const soon = () => { R.keep = true; };   // saved at the end of this frame, once everything it led to has happened
// what you learn is yours at once, even if you never get home
function gain(xp) {
  const level = gainXp(xp * R.st.xp);
  soon();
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
  const look = e.actor.key + e.k.tint, mat = gibMats[look] || (gibMats[look] = new THREE.MeshLambertMaterial({map: TEX[e.actor.key] || TEX.bones, color: e.k.tint}));
  const group = new THREE.Group(), centre = new V3();
  let first = true;
  for (const m of meshes) {
    if (!m.visible) continue;
    const geo = bake(m);
    m.visible = false;
    if (first) { geo.computeBoundingBox(); geo.boundingBox.getCenter(centre); first = false; }
    geo.translate(-centre.x, -centre.y, -centre.z);
    group.add(new THREE.Mesh(geo, m.material.name === 'Glow' ? eyeMat : m.material === e.actor.mat ? mat : m.material));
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
  if (kind === 'find') { const g = new THREE.Group(); g.add(bit(extra), glow(0, 0.3, 0, 1.5, FINDS[extra].color, 0.5)); return g; }
  if (kind === 'big') {
    const g = new THREE.Group(), beam = new THREE.Mesh(beamGeo, new THREE.MeshBasicMaterial({color: '#ffd48d', transparent: true, opacity: 0.3, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide}));
    beam.position.y = 2.1; g.add(burden(extra, 0.8), beam, glow(0, 0.5, 0, 3.2, '#ffd48d', 0.6)); return g;
  }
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
// something on the ground. v: the way it is thrown, or nothing if it has been lying there
export function lay(kind, val, x, z, extra, v) {
  const obj = lootModel(kind, extra);
  obj.position.set(x, v ? 1 : 0.2, z);
  R.root.add(obj);
  R.pickups.push({kind, val, extra, obj, t: 0, mt: 0, v: v || new V3(), rest: !v, magnet: false});
}
function drop(kind, amount, x, z, extra) {
  if (amount <= 0) return;
  const one = kind === 'gear' || kind === 'key' || kind === 'big';
  const pieces = one || kind === 'h' || kind === 'tonic' || kind === 'find' ? amount : Math.min(amount, 6);
  let left = amount;
  for (let i = 0; i < pieces; i++) {
    const val = one ? 1 : Math.ceil(left / (pieces - i));
    left -= val;
    const a = rand(0, 6.3), sp = one ? 1.2 : rand(1.2, 3.2);
    lay(kind, val, x, z, extra, new V3(Math.cos(a) * sp, rand(3.5, 6), Math.sin(a) * sp));
  }
}
const PURSE = 0.7;   // how full the purses are out there. Silver should always be a little short
export function loot(spec, x, z) {
  if (!spec) return;
  const st = R.st;
  for (const k of ['t', 's', 'b']) if (spec[k]) drop(k, irand(spec[k][0], spec[k][1]), x, z);
  if (spec.c) drop('c', Math.round(irand(spec.c[0], spec.c[1]) * PURSE * st.silver * (R.night.omen.silver || 1)), x, z);
  if (spec.h) drop('h', spec.h, x, z);
  if (spec.tonic) drop('tonic', spec.tonic, x, z);
  if (spec.gear !== undefined) {
    const lv = gradeAt(R.area.tier, R.night.hour);
    const g = spec.relic ? makeGear('weapon', pick(['greataxe', 'greatsword', 'hatchet', 'sword']), 3, lv) : rollGear(spec.gear, st.luck + (R.night.omen.luck || 0) + 0.12 * R.night.hour, lv, spec.sure || 0);
    drop('gear', 1, x, z, g);
  }
  for (const [id, n] of Object.entries(spec.finds || {})) if (FINDS[id]) drop('find', (Array.isArray(n) ? irand(n[0], n[1]) : n) + (R.night.hour > 0 && Math.random() < 0.5 * R.night.hour ? 1 : 0), x, z, id);
  if (spec.big && !G.save.hauled[spec.big] && !R.bag.big.includes(spec.big)) drop('big', 1, x, z, spec.big);   // there is only one of it
  // a key already in hand is not found twice
  if (spec.key && !(spec.key !== 'crypt' && G.save.unlocked[spec.key])) drop('key', 1, x, z, spec.key);
}
const OPENS = {
  chapel: ['The Chapel key', 'Hollow Chapel is open to you from the gate.'], mill: ['The torn page', 'The Drowned Mill is open to you from the gate.'], quarry: ['The hill road', 'The Low Quarry is open to you from the gate.'],
  lowmere: ['Thirty-one tallies on a ring', 'One of these opens the road to Lowmere.'], barrows: ["The Reeve's seal", 'The White Barrows are open to you from the gate.'],
};
function collect(p) {
  const bag = R.bag, at = () => [hero.x, 2.5, hero.z];
  if (p.kind === 'h' || p.kind === 'key') stir(6);
  if (p.kind === 'find') { bag.finds[p.extra] = (bag.finds[p.extra] || 0) + p.val; sfx('clack', {rate: 0.8}); tally(p.extra, p.val); R.events.once('find', p.extra); return; }
  if (p.kind === 'big') { bag.big.push(p.extra); soon(); stir(12); sfx('find3'); R.events.banner(BURDENS[p.extra].name, BURDENS[p.extra].found); return; }
  if (p.kind === 'gear') { p.extra.fresh = true; bag.gear.push(p.extra); sfx(['find1', 'find1', 'find2', 'find3'][p.extra.rarity]); R.events.gear(p.extra); return; }
  if (p.kind === 'key') {
    bag.keys.push(p.extra);
    sfx('key');
    if (p.extra === 'crypt') R.events.banner('The crypt key', "It was buried with the gravedigger's things.");
    else {
      G.save.unlocked[p.extra] = true; soon();
      R.events.banner(...OPENS[p.extra]);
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
      pushOut(pos, 0.2, solids(pos.x, pos.z));
      if (pos.y < 0.2 && p.v.y < 0) { pos.y = 0.2; if (p.v.y > -3) p.rest = true; else { p.v.y *= -0.35; p.v.x *= 0.5; p.v.z *= 0.5; } }
    } else if (p.kind !== 't' && p.kind !== 's' && p.kind !== 'b' && p.kind !== 'c') p.obj.rotation.y += dt * (p.kind === 'big' ? 0.7 : 2);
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
  R.action = {a, t: 0, tick: 0, time: a.time * (a.kind === 'exit' ? (R.night.stage > 1 ? 2.4 : 1) : a.kind === 'shrine' ? 1 : R.st.work)};   // once you are hunted, leaving takes longer
  R.swing = null;
  hero.yaw = Math.atan2(a.x - hero.x, a.z - hero.z);
  const hacks = a.kind === 'grave' || a.kind === 'crack' || (a.kind === 'node' && !(FINDS[a.res] && !FINDS[a.res].hard));
  const anim = ['note', 'exit', 'way', 'freed'].includes(a.kind) ? null : hacks ? '1H_Melee_Attack_Chop' : a.kind === 'shrine' ? 'Use_Item' : 'Interact';
  if (anim) hero.actor.play(anim, {part: 'up', speed: hacks ? 1.6 : 1, restart: true});
  if (a.kind === 'door') sfx('creak');
  if (a.kind === 'chest' || a.kind === 'trunk') sfx('open');
  if (a.kind === 'coffin') sfx('pry');
  if (a.kind === 'remains') sfx('grab');
  if (a.kind === 'exit') sfx('bell');
  return true;
}
// the Reeve's horn, blown from the watchtower for whoever is still under the ground
export const canCall = () => R.on && !R.over && R.st.horn && !R.horned && !!R.at;
export function call() {
  if (!canCall() || R.action || R.lunge) return false;
  R.swing = null;
  R.action = {a: {kind: 'horn', label: 'Follow the horn', x: hero.x, z: hero.z}, t: 0, tick: 9, time: 3.2};
  sfx('horn');
  say('One long note, from far above.', hero.x, 2.9, hero.z, 'good');
  return true;
}
function actionStep(dt, mag) {
  const A = R.action, a = A.a;
  if (mag > 0.35) { R.action = null; return; }
  A.t += dt; A.tick -= dt;
  if (A.tick <= 0) {
    A.tick = 0.42;
    if (a.kind === 'grave') { noise(a.x, a.z, 6); sfx('dig'); spray(a.x, 0.2, a.z, '#5b4636', 12, 2.8); }
    if (a.kind === 'node') { const F = FINDS[a.res]; noise(a.x, a.z, F ? (F.hard ? 8 : 3) : a.res === 'bone' ? 4 : 9); sfx(F ? (F.hard ? 'mine' : 'grab') : a.res === 'timber' ? 'chop' : a.res === 'stone' ? 'mine' : 'clack'); spray(a.x, 0.6, a.z, a.tint, F && !F.hard ? 3 : 9, 2.6); }
    if (a.kind === 'crack') { noise(a.x, a.z, 11); sfx('mine'); spray(a.x, 1, a.z, '#9a9590', 12, 3); }
  }
  if (A.t >= A.time) { R.action = null; finishAct(a); }
}
// a thing that has been used, and how it looks from then on. old: it has been like that for a while, so nothing moves
export function use(a, old) {
  a.used = true;
  const lid = slide => { if (a.lid) R.opening.push({lid: a.lid, t: old ? 1 : 0, slide}); };
  if (a.kind === 'chest') lid(false);
  else if (a.kind === 'coffin') lid(true);
  else if (a.kind === 'trunk') a.obj.scale.y *= 0.92;
  else if (a.kind === 'node') { a.col.off = true; a.obj.visible = false; if (a.halo) a.halo.visible = false; }
  else if (a.kind === 'door') { a.col.off = true; R.opening.push({door: a.obj, from: a.yaw, t: old ? 1 : 0}); if (!old) survey(); }
  else if (a.kind === 'crack') {
    a.col.off = true; a.obj.visible = false;
    for (const s of [-1, 1]) { const o = prop('d-rubble_half', 0.2), c = Math.abs(a.col.a) > 1; o.position.set(a.x + (c ? 0 : s * 1.5) - 0.4, 0, a.z + (c ? s * 1.5 : 0)); o.userData.shared = true; R.root.add(o); }
    if (!old) survey();
  } else if (a.kind === 'freed') { a.col.off = true; a.obj.group.visible = false; }
  else if (a.kind === 'remains') a.obj.visible = a.sack.visible = false;
  else if (a.kind === 'note') a.obj.visible = a.halo.visible = false;
  else if (a.kind === 'grave') {
    a.obj.visible = false;
    const hole = new THREE.Mesh(holeGeo, holeMat);
    hole.position.set(a.x, 0.04, a.z); hole.rotation.y = a.obj.rotation.y; hole.userData.shared = true;
    R.root.add(hole);
  } else if (a.kind === 'crypt') R.acts.push({kind: 'way', x: a.x, z: a.z, reach: 2.5, label: 'Go down', time: 0.5, to: a.to, front: [a.x, a.z + 1], used: false, star: glint(a.x, a.z, 2.2)});   // the door stands open from now on
}
function finishAct(a) {
  if (a.kind === 'exit') return finish(true);
  if (a.kind === 'way') return travel(a.to);
  if (a.kind === 'freed') return R.events.freed(a);
  if (a.kind === 'horn') { R.horned = true; return travel(''); }
  use(a);
  if (['chest', 'trunk', 'coffin', 'grave', 'remains', 'crypt'].includes(a.kind)) gain(2);
  stir({node: 3, grave: 4, crypt: 20, shrine: 8, note: 0, door: 1, crack: 5}[a.kind] ?? 2);
  if (a.says) say(a.says, a.x, 2.4, a.z, 'bad');
  const front = {x: a.x + (hero.x - a.x) * 0.45, z: a.z + (hero.z - a.z) * 0.45};
  const rise = (x, z, kind) => { makeEnemy(kind, x, z, {state: 'rise'}); say('Not empty.', x, 2.6, z, 'bad'); };
  if (a.kind === 'chest' || a.kind === 'trunk' || a.kind === 'remains') loot(a.loot, front.x, front.z);
  else if (a.kind === 'coffin') {
    if (a.loot && a.loot.riser) rise(front.x, front.z, a.loot.riser);
    loot(a.loot, front.x, front.z);
  } else if (a.kind === 'grave') {
    spray(a.x, 0.3, a.z, '#5b4636', 26, 3.6);
    stain(a.x, a.z, 1);
    if (a.loot && a.loot.riser) rise(a.x, a.z + 0.4, a.loot.riser);
    loot(a.loot, a.x, a.z);
  } else if (a.kind === 'door') sfx('gate', {rate: 0.9});
  else if (a.kind === 'crack') { sfx('rubble'); sfx('thud'); shake(0.35); spray(a.x, 1, a.z, '#9a9590', 40, 4.5); say('There is something behind it.', a.x, 2.8, a.z, 'good'); }
  else if (a.kind === 'node' && FINDS[a.res]) {
    sfx(FINDS[a.res].hard ? 'rubble' : 'put');
    spray(a.x, 0.7, a.z, a.tint, 16, 3);
    drop('find', irand(1, 2), a.x, a.z, a.res);
  } else if (a.kind === 'node') {
    sfx(a.res === 'timber' ? 'snap' : a.res === 'stone' ? 'rubble' : 'crack');
    spray(a.x, 0.7, a.z, a.tint, 26, 3.8);
    drop(a.res === 'timber' ? 't' : a.res === 'stone' ? 's' : 'b', irand(4, 6) + R.area.tier, a.x, a.z);
  } else if (a.kind === 'shrine') {
    R.hp = R.st.maxHp; R.charges = R.st.charges; Arts.refresh();
    sfx('pray');
    say('Your wounds close.', hero.x, 2.8, hero.z, 'good');
    let woke = 0;
    for (const e of R.enemies) if (unaware(e) && Math.hypot(e.x - hero.x, e.z - hero.z) < 11) { notice(e); woke++; }
    if (woke) setTimeout(() => R.on && say('Something heard you.', hero.x, 2.8, hero.z, 'bad'), 700);
  } else if (a.kind === 'crypt') {
    sfx('thud', {rate: 0.8}); sfx('pry', {wait: 0.1}); shake(0.5);
    R.events.banner('The crypt is open', 'Cold air comes up. There are steps.');
    noise(a.x, a.z, 14);
  }
  if (a.note) { if (a.kind === 'note') readNote(a.note); else R.letters.push({id: a.note, t: 1.1, now: true}); }
}
function readNote(id) {
  if (!NOTES[id]) return;
  if (!G.save.notes.includes(id)) { G.save.notes.push(id); R.bag.notes.push(id); gain(5); }
  sfx('page');
  R.events.note(id);
}
export function drink() {
  if (!R.on || R.over || R.hp >= R.st.maxHp) return false;
  if (R.free > 0) R.free--;
  else if (R.bag.tonics > 0) R.bag.tonics--;
  else if (own() > 0) { G.save.tonics--; R.drunk++; persist(); }
  else return false;
  R.hp = Math.min(R.st.maxHp, R.hp + R.st.maxHp * 0.45 * R.st.tonic);
  spray(hero.x, 1.5, hero.z, '#7ee08a', 16, 2);
  sfx('drink');
  return true;
}
const own = () => Math.max(0, Math.min(G.save.tonics, BELT - R.drunk));   // of those you bought, only so many fit on the belt
export const tonicCount = () => R.free + R.bag.tonics + own();
export const load = () => weigh(R.bag);
export const speedMul = () => Math.max(0.62, 1 - Math.max(0, load() - R.st.capacity) * 0.012) * (R.slow > 0 ? 0.6 : 1);
// put something on, or null to take it off. Only yours to keep if you get home in it
export function wear(slot, g) {
  R.worn[slot] = g;
  restat();
  if (slot === 'weapon') R.swing = null;
  dress(R.worn);
}
export function restat() {   // after a change of gear or a new skill
  const part = R.hp / R.st.maxHp, had = R.st.charges;
  R.st = stats(R.worn);
  R.hp = R.st.maxHp * part;
  R.charges = Math.min(R.st.charges, R.charges + Math.max(0, R.st.charges - had));
}

/* ---------- hurt, die, leave ---------- */
export function hurtHero(dmg) {   // true: it went through
  if (R.over || R.lunge || R.guard > 0) return false;
  R.unhurt = 0;
  dmg = Arts.absorb(dmg);
  if (dmg <= 0) return false;
  R.hp -= dmg;
  R.guard = 0.3;   // two blows at once count as one
  R.hurtGlow = 1;
  shake(0.35);
  R.action = null;
  sfx('hurt');
  spray(hero.x, 1.2, hero.z, '#8c1a12', 10, 3);
  if (R.hp <= 0 && R.st.stubborn && !R.spared) {
    R.spared = true; R.hp = 1; R.guard = 2;
    say('Not yet.', hero.x, 2.8, hero.z, 'good');
    sfx('toll');
    return true;
  }
  if (R.hp <= 0) {
    R.hp = 0; R.swing = null;
    hero.actor.stopAll();
    hero.actor.play('Death_A', {once: true, fade: 0.05});
    finish(false);
  }
  return true;
}
export const giveUp = () => { if (R.on) finish(false, true); };
export function finish(home, gaveUp = false) {
  if (R.over) return;
  R.over = true;
  R.action = null;
  const bag = R.bag, s = G.save;
  const result = {home, gaveUp, area: R.home.name, id: R.id, t: bag.t, s: bag.s, b: bag.b, c: bag.c, h: bag.h, finds: {...bag.finds}, big: bag.big.slice(), gear: bag.gear, notes: bag.notes.slice(), carved: R.carved, places: R.newPlaces.slice(), found: s.found[R.id].length, total: R.home.places,
    laid: R.laid.slice(), cleared: R.cleared.slice(), rescued: R.rescued.slice(), opened: R.opened || 0, hour: R.night.hour,
    xp: s.xp - R.xp0, level: levelOf(s.xp), from: levelOf(R.xp0)};
  if (home) {
    result.sold = takeHome(bag, R.worn);
    sfx('home');
    hero.actor.stopAll();
    hero.actor.play('Cheer', {once: true});
    hero.yaw = 0;
  } else {   // the save still says what you left home in, so anything found and worn since is gone
    sfx(gaveUp ? 'gate' : 'death');
    if (gaveUp) { hero.actor.stopAll(); hero.actor.play('Idle'); }
    if (R.st.fetch) { const got = fetchHome(bag, R.st.fetch); if (Object.keys(got).length) result.fetched = got; }
  }
  if (R.carved > 4 || R.newPlaces.length || R.t > 180) result.back = whileAway();   // at home the night went by as well, unless you only put your head out
  hushMusic(); dread(0);
  Arts.clear();
  s.raids++;
  s.scenes[R.id] = {...R.night.was, ...R.night.scenes};
  drawOmens(s.omens);
  persist();
  R.result = result;
  R.endT = home ? 1.3 : gaveUp ? 0.6 : 2.2;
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
  const rock = R.area.field;
  if (rock) {   // under the ground only the rooms and passages themselves are drawn, and the walls around them
    for (let z = z0 + 0.5; z < z1; z++) for (let x = x0 + 0.5; x < x1; x++) {
      const d = rock.at(x, z);
      if (d < -0.9 || !seenAt(x, z)) continue;
      g.fillStyle = d > 0 ? '#55463a' : '#a99c88';
      g.fillRect(X(x - 0.5), Z(z - 0.5), k + 0.6, k + 0.6);
    }
  } else for (let j = 0; j < R.fh; j++) for (let i = 0; i < R.fw; i++) if (R.fog[j * R.fw + i]) g.fillRect(X(x0 + i * R.cell), Z(z0 + j * R.cell), R.cell * k + 0.6, R.cell * k + 0.6);
  for (const c of R.colliders) {
    if (c.off || c.field || (!c.wall && !c.water) || !seenAt(c.x, c.z) && !seenAt(c.x + Math.cos(c.a) * c.hw * 0.8, c.z - Math.sin(c.a) * c.hw * 0.8) && !seenAt(c.x - Math.cos(c.a) * c.hw * 0.8, c.z + Math.sin(c.a) * c.hw * 0.8)) continue;
    g.save(); g.translate(X(c.x), Z(c.z)); g.rotate(-c.a);
    g.fillStyle = c.water ? '#27505c' : '#b9ab95';
    g.fillRect(-c.hw * k, -c.hd * k, c.hw * 2 * k, c.hd * 2 * k);
    g.restore();
  }
  const u = W / 120, lv = G.save.up.widow, plan = wanted();
  const dot = (x, z, r, col) => { g.fillStyle = col; g.beginPath(); g.arc(X(x), Z(z), r * u, 0, 7); g.fill(); };
  const skip = new Set(['exit', 'way', 'door', 'crack', 'crypt']), told = R.st.scout;   // what whoever keeps the watchtower has seen from up there
  for (const a of R.acts) {
    if (a.used || skip.has(a.kind)) continue;
    if (told > 1 && (a.kind === 'chest' || a.kind === 'trunk')) { g.fillStyle = '#ffd36a'; g.fillRect(X(a.x) - 1.7 * u, Z(a.z) - 1.7 * u, 3.4 * u, 3.4 * u); continue; }
    if (!seenAt(a.x, a.z)) continue;
    const want = plan.has(a.kind === 'node' ? {timber: 't', stone: 's', bone: 'b'}[a.res] || a.res : '');   // what you have promised yourself to bring home is always marked
    if (lv < 1 && !want) continue;
    g.fillStyle = want ? '#9be87f' : '#ffd36a'; g.fillRect(X(a.x) - 1.5 * u, Z(a.z) - 1.5 * u, 3 * u, 3 * u);
  }
  for (const a of R.acts) if ((a.kind === 'way' || a.kind === 'crypt') && !a.used && (told > 0 || seenAt(a.x, a.z))) {   // stairs: a small ladder, pointing the way they go
    const x = X(a.x), z = Z(a.z), up = a.label !== 'Go down' && a.kind === 'way', s = 3.6 * u;
    g.fillStyle = up ? '#b9c8ff' : '#e9a13c'; g.strokeStyle = '#120c0b'; g.lineWidth = u;
    g.beginPath(); g.moveTo(x, z + (up ? -s : s)); g.lineTo(x + s, z + (up ? s * 0.6 : -s * 0.6)); g.lineTo(x - s, z + (up ? s * 0.6 : -s * 0.6)); g.closePath(); g.stroke(); g.fill();
  }
  for (const p of R.pois) if (p.seen && !p.small) { g.strokeStyle = '#e3d8c1'; g.lineWidth = 1.3 * u; g.beginPath(); g.arc(X(p.x), Z(p.z), 3 * u, 0, 7); g.stroke(); }
  if (lv >= 2) for (const e of R.enemies) if (!buried(e) && e.state !== 'hidden' && seenAt(e.x, e.z)) dot(e.x, e.z, e.k.weight > 2 ? 2.8 : 1.7, '#ff5a45');
  if (R.st.eye) for (const e of R.enemies) if (e.marks && e.marks.length && e.state !== 'hidden') { dot(e.x, e.z, 3.6, '#120c0b'); dot(e.x, e.z, 2.6, '#d9b3ff'); }
  if (R.exit) dot(R.exit.x, R.exit.z, 3.4, '#ffd48d');
  g.save(); g.translate(X(hero.x), Z(hero.z)); g.rotate(-hero.yaw);
  g.fillStyle = '#fff'; g.strokeStyle = '#000'; g.lineWidth = u;
  g.beginPath(); g.moveTo(0, 5 * u); g.lineTo(3.4 * u, -3.4 * u); g.lineTo(-3.4 * u, -3.4 * u); g.closePath(); g.stroke(); g.fill();
  g.restore();
}

// An error in one of them must not end the raid. It goes back to where it stood, and if that is not enough it is gone
function trip(e, err) {
  console.error(err);
  putAway(e);
  if (e.tripped) { R.enemies.splice(R.enemies.indexOf(e), 1); letGo(e); return; }
  e.tripped = true; e.to = e.back = null; e.x = e.hx; e.z = e.hz;
  go(e, 'guard');
}

/* ---------- spikes ---------- */
// What is drawn is what is struck, the dead included
const plateGeo = new THREE.PlaneGeometry(2.5, 2.5).rotateX(-Math.PI / 2);
function updateTraps(dt) {
  const on = (o, t) => Math.abs(o.x - t.x) < t.half && Math.abs(o.z - t.z) < t.half;
  for (const t of R.traps) {
    t.t += dt;
    if (t.state === 'wait') {
      if (t.t < 0.4 || Math.hypot(t.x - hero.x, t.z - hero.z) > 14) continue;
      if (!(on(hero, t) && !R.lunge) && !R.enemies.some(e => awake(e) && !buried(e) && on(e, t))) continue;
      t.state = 'warn'; t.t = 0; sfx('locked', {at: t, rate: 0.8});
      t.mark = new THREE.Mesh(plateGeo, new THREE.MeshBasicMaterial({color: '#ff3b2f', transparent: true, opacity: 0.2, depthWrite: false}));
      t.mark.position.set(t.x, 0.08, t.z); t.mark.userData.shared = true; t.mark.renderOrder = 2; R.root.add(t.mark);
    } else if (t.state === 'warn') {
      t.mark.material.opacity = 0.18 + 0.4 * Math.min(1, t.t / 0.6);
      if (t.t < 0.6) continue;
      t.state = 'up'; t.t = 0; R.root.remove(t.mark); t.mark.material.dispose(); t.mark = null;
      sfx('blade', {at: t}); sfx('thud', {at: t, rate: 1.5, vol: 0.5});
      if (on(hero, t)) hurtHero(16 * TIER[R.area.tier].dmg * HOURS[R.night.hour].dmg);
      for (const e of [...R.enemies]) if (hittable(e) && on(e, t)) hurtEnemy(e, 9 * TIER[R.area.tier].hp * HOURS[R.night.hour].hp * (1 + R.night.grown), 0, 0, false, false);
    } else if (t.t > 1.6) { t.state = 'wait'; t.t = -0.8; }
    t.obj.position.y = t.state === 'up' ? (t.t < 0.08 ? -1.4 + t.t * 17.5 : t.t > 1 ? -1.4 * (t.t - 1) / 0.6 : 0) : -1.4;
  }
}
// Those who saw you go down the hole
function updateAfter(dt) {
  for (const f of R.after) if ((f.t -= dt) <= 0) {
    f.done = true;
    const e = makeEnemy(f.b.kind, R.mouth.x + rand(-0.6, 0.6), R.mouth.z + rand(-0.4, 0.4), {...f.b, state: 'chase', to: null, hunter: true});
    e.hp = f.b.hp; e.cd = 0.9;
    if (R.after.filter(o => !o.done).length === 0) say('You were followed.', hero.x, 2.8, hero.z, 'bad');
    sfx('rise', {at: e});
  }
  if (R.after.some(f => f.done)) R.after = R.after.filter(f => !f.done);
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
    const fighting = R.enemies.some(e => awake(e) && e.state !== 'hidden' && Math.hypot(e.x - hero.x, e.z - hero.z) < 12);
    fightNear(fighting);
    updateNight(dt);
    hero.floor = R.area.under ? R.area.theme.step : R.paved.some(([x0, z0, x1, z1]) => hero.x > x0 && hero.x < x1 && hero.z > z0 && hero.z < z1) ? 'stone' : R.area.step || 'step';
    R.slow = Math.max(0, R.slow - dt);
    updateTraps(dt);
    updateAfter(dt);
    if (!fighting && R.unhurt > 4 && R.hp < R.st.maxHp * 0.7) R.hp = Math.min(R.st.maxHp * 0.7, R.hp + R.st.regen * dt);
    if (R.charges < R.st.charges) { R.recharge += dt; if (R.recharge >= R.st.recharge) { R.charges++; R.recharge = 0; } }
    const mag = Math.min(1, Math.hypot(stick.x, stick.y));
    if (R.lunge) lungeStep(dt);
    else {
      if (R.action) {
        hero.moving = false; hero.sneak = false;
        const root = R.root;
        actionStep(dt, mag);
        if (R.root !== root) return;   // that was a way down: this is another place now
      }
      else walk(dt, stick, 5.5 * speedMul() * R.st.speed, solids(hero.x, hero.z), R.bounds, R.st.creep);
      if (R.swing) {
        R.swing.t += dt;
        if (!R.swing.hit && R.swing.t > R.st.w.at * R.st.pace) { R.swing.hit = true; swingHit(); }
        if (R.swing && R.swing.t > R.st.w.len * R.st.pace) R.swing = null;
      } else if (R.swingCd <= 0 && !R.action && R.arts.busy <= 0) {
        let best = null, bd = 1e9;
        const busy = R.enemies.some(e => awake(e) && Math.hypot(e.x - hero.x, e.z - hero.z) < 6);   // while others stand, finishing a body is up to you
        for (const e of R.enemies) {
          if (!hittable(e) || (hero.sneak && (unaware(e) || e.state === 'still')) || (busy && e.state === 'down')) continue;
          const d = Math.hypot(e.x - hero.x, e.z - hero.z) - girth(e);
          if (d < R.st.reach && d < bd && !blocked(hero.x, hero.z, e.x, e.z)) { best = e; bd = d; }
        }
        if (best) startSwing(best);
      }
      if (!R.action && !R.lunge) locomotion(speedMul() * R.st.speed * (hero.sneak ? R.st.creep : 1), !!R.swing || R.arts.busy > 0);
    }
    if (!R.saidFull && load() > R.st.capacity) { R.saidFull = true; say('Your satchel is full. You are slowing.', hero.x, 2.8, hero.z, 'bad'); }
    reveal();
    for (const h of R.houses) faint(h, hero.x > h.x0 && hero.x < h.x1 && hero.z > h.z0 && hero.z < h.z1);
    if (!R.wentOut && R.exit && Math.hypot(hero.x - R.exit.x, hero.z - R.exit.z) > 4.5) R.wentOut = true;
    for (const p of R.pois) {
      if (p.seen || Math.hypot(p.x - hero.x, p.z - hero.z) > p.r) continue;
      p.seen = true;
      const list = G.save.found[R.id];
      if (p.small) R.events.banner(p.name, p.says || '');   // one of many such spots. It will be somewhere else tomorrow
      else if (!list.includes(p.id)) {
        list.push(p.id); R.newPlaces.push(p.name); soon();
        R.events.banner(p.name, 'Discovered · ' + list.length + ' of ' + R.home.places);
        sfx('discover');
        gain(8);
      } else R.events.banner(p.name, '');
    }
  }

  Arts.update(dt);
  updateZones(dt);
  updateBolts(dt);
  for (const e of [...R.enemies]) {
    if (!R.enemies.includes(e)) continue;   // somebody else's end was its own
    const dx = Math.abs(e.x - hero.x), dz = Math.abs(e.z - hero.z), near = dx < 26 && dz < 34;
    if (near || awake(e) || e.stops) {
      try { updateEnemy(e, dt); } catch (err) { trip(e, err); }
      if (!R.enemies.includes(e)) continue;
    }
    showEnemy(e, near, dt);
    if (e.actor && !near && !awake(e) && !e.stops && (dx > 44 || dz > 52)) letGo(e);   // it keeps its place, not its body
  }
  // keep bodies apart. Whoever is far off and not after you has not moved
  const about = R.enemies.filter(e => e.state !== 'sleep' && e.state !== 'down' && !buried(e) && (awake(e) || e.stops || (Math.abs(e.x - hero.x) < 26 && Math.abs(e.z - hero.z) < 34)));
  for (let i = 0; i < about.length; i++) {
    const a = about[i];
    const ra = a.k.body;
    for (let j = i + 1; j < about.length; j++) {
      const b = about[j];
      const dx = b.x - a.x, dz = b.z - a.z, min = ra + b.k.body;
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
    pushOut(a, a.thin > 0 ? Math.min(0.4, ra * 0.7) : ra * 0.7, solids(a.x, a.z));
  }
  for (const o of R.orbs) {
    o.life -= dt;
    o.m.position.x += o.vx * dt; o.m.position.z += o.vz * dt;
    const p = o.m.position;
    if (o.life > 0 && Math.hypot(p.x - hero.x, p.z - hero.z) < 0.65 && !R.lunge) { hurtHero(o.dmg); o.life = 0; }
    if (o.life > 0) for (const c of R.colliders) if (c.wall && !c.off) { const t = {x: p.x, z: p.z}; pushOut(t, 0.2, [c]); if (t.x !== p.x || t.z !== p.z) { o.life = 0; break; } }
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
  if (alive && R.letters.length && (R.letters[0].t -= dt) < 0 && (R.letters[0].now || R.unhurt > 2)) readNote(R.letters.shift().id);
  for (const o of R.opening) {
    o.t += dt;
    const u = Math.min(1, o.t / 0.45);
    if (o.door) o.door.rotation.y = o.from + 1.85 * u;
    else if (o.slide) { o.lid.position.x = u * 1.1; o.lid.position.y = Math.sin(u * 3) * 0.2; o.lid.rotation.y = u * 0.35; }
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
  // some graves are not empty, and say so. Once you are hunted, whoever is in there no longer waits to be let out
  if (alive) for (const a of R.acts) {
    if (a.used || !a.loot || !a.loot.riser) continue;
    const d = Math.hypot(a.x - hero.x, a.z - hero.z);
    if (R.night.stage > 1 && d < 2.9 && !blocked(hero.x, hero.z, a.x, a.z)) { if (R.action && R.action.a === a) R.action = null; finishAct(a); continue; }
    a.knock = (a.knock ?? rand(0, 2)) - dt;
    if (a.knock < -0.9) a.knock = rand(2.6, 4.5);
    const loud = a.knock < 0 && d < 6;
    if (loud && !a.knocked) { sfx('knocks', {at: a, vol: 2.4}); spray(a.x, 0.3, a.z, '#5b4636', 4, 1.6); }
    a.knocked = loud;
    a.obj.position.y = loud ? Math.abs(Math.sin(a.knock * 21)) * 0.05 : 0;
  }
  for (let i = 0; i < R.lights.length; i++) R.lights[i].glow.material.opacity = 0.42 + Math.sin(R.t * 7 + i * 2.3) * 0.05 + Math.sin(R.t * 3.1 + i) * 0.04;

  place();
  hero.actor.mixer.update(dt);
  R.hurtGlow = Math.max(0, R.hurtGlow - dt * 2.4);
  const {x0, x1, z0, z1} = R.bounds;
  aim(clamp(hero.x, x0 + 5, x1 - 5), clamp(hero.z - 1.6, z0 + 6, z1 - 4), dt);
  lightPool(R.lights, hero.x, hero.z);
  lamp.position.set(hero.x, 3.8, hero.z + 0.9);
  R.night.dim = Math.max(0, (R.night.dim || 0) - dt); R.dark = clamp((R.dark || 0) + (R.night.dim > 0 ? dt : -dt) * 1.5, 0, 1);   // some of them the lantern does not like
  const flicker = (R.night.gutter > 0 ? 0.25 + 0.75 * Math.abs(Math.sin(R.night.gutter * 17) * Math.sin(R.night.gutter * 7.3)) : 1) * (1 - 0.45 * R.dark), reach = R.st.light * (R.night.omen.lamp || 1) * (1 - 0.4 * R.dark);
  lamp.intensity = 17 * (reach / 14) * (1 + R.arts.flash * 3) * flicker;
  lamp.distance = reach;
  if (R.keep) { R.keep = false; persist(); }
  if (R.over) { R.endT -= dt; if (R.endT <= 0 && R.result) { const r = R.result; R.result = null; R.events.end(r); } }
}
