// Under the ground: crypts, cellars, caves, mines and barrows. None of them is drawn by hand. The raid's own number decides where the
// rooms lie, what joins them and what waits in each, so a floor can be left and found again as it was. The surface is in areas.js
import {THREE, chance, rand, irand, pick, shuffled} from './core.js';

/* ---------- walls ---------- */
// How far it is from anywhere to the nearest wall, as a grid of numbers. Below zero is rock
export class Field {
  constructor(x0, z0, w, h, step, far) {
    Object.assign(this, {x0, z0, step, nx: Math.round(w / step) + 1, nz: Math.round(h / step) + 1});
    this.d = new Float32Array(this.nx * this.nz);
    for (let j = 0; j < this.nz; j++) for (let i = 0; i < this.nx; i++) this.d[j * this.nx + i] = far(x0 + i * step, z0 + j * step);
  }
  at(x, z) {
    const u = (x - this.x0) / this.step, v = (z - this.z0) / this.step, i = Math.floor(u), j = Math.floor(v);
    if (i < 0 || j < 0 || i >= this.nx - 1 || j >= this.nz - 1) return -4;
    const a = u - i, b = v - j, k = j * this.nx + i, d = this.d;
    return (d[k] * (1 - a) + d[k + 1] * a) * (1 - b) + (d[k + this.nx] * (1 - a) + d[k + this.nx + 1] * a) * b;
  }
  slope(x, z) {   // which way is away from the wall
    const e = 0.35, gx = this.at(x + e, z) - this.at(x - e, z), gz = this.at(x, z + e) - this.at(x, z - e), l = Math.hypot(gx, gz);
    return l < 1e-4 ? {x: 0, z: 0, steep: 0} : {x: gx / l, z: gz / l, steep: l / (2 * e)};
  }
  push(o, rad) {
    for (let i = 0; i < 4; i++) {
      const d = this.at(o.x, o.z);
      if (d >= rad - 0.001) return;
      const s = this.slope(o.x, o.z);
      if (!s.steep) return;
      const go = Math.min(1.2, (rad - d) / Math.max(0.6, s.steep));
      o.x += s.x * go; o.z += s.z * go;
    }
  }
  between(ax, az, bx, bz) {   // is there rock on the straight line?
    const dx = bx - ax, dz = bz - az, len = Math.hypot(dx, dz);
    for (let t = 0; t < len;) {
      const d = this.at(ax + dx / len * t, az + dz / len * t);
      if (d < 0.04) return true;
      t += Math.max(0.25, d * 0.8);
    }
    return false;
  }
}

/* ---------- rooms of brick ---------- */
const C = 4, WAY = 100;   // rooms are made of squares of four steps. WAY: a passage
const SIDES = [[0, -1], [1, 0], [0, 1], [-1, 0]];   // north, east, south, west
const reachOf = (links, from) => {   // steps from one room to every other
  const far = new Map([[from, 0]]), line = [from];
  while (line.length) { const a = line.shift(); for (const [b, d] of links.get(a)) if (!far.has(b) || far.get(b) > far.get(a) + d) { far.set(b, far.get(a) + d); line.push(b); } }
  return far;
};
function join(rooms, loops) {   // in the shortest way, and then a few more, so there is more than one way round
  const gap = (a, b) => Math.hypot(a.x - b.x, a.z - b.z) - (a.r + b.r) * 0.6, inn = [rooms[0]], out = rooms.slice(1), pairs = [];
  while (out.length) {
    let best = null;
    for (const a of inn) for (const b of out) { const d = gap(a, b); if (!best || d < best[2]) best = [a, b, d]; }
    pairs.push(best); inn.push(best[1]); out.splice(out.indexOf(best[1]), 1);
  }
  const more = [];
  for (const a of rooms) for (const b of rooms) if (a.n < b.n && !pairs.some(p => p.includes(a) && p.includes(b))) more.push([a, b, gap(a, b)]);
  pairs.push(...more.sort((a, b) => a[2] - b[2]).slice(0, loops + 2).filter((_, i) => i < loops || chance() < 0.3));
  return pairs;
}
function bricks({n, want, sizes, big, loops}) {
  let best = null;
  for (let tries = 0; tries < 24 && !(best && best.good); tries++) {
    const cell = new Int16Array(n * n).fill(-1), rooms = [], x0 = -n * C / 2;
    const put = (w, h) => {
      for (let t = 0; t < 24; t++) {
        const i = irand(1, n - 1 - w), j = irand(1, n - 1 - h);
        let clear = true;
        for (let b = j - 1; b <= j + h; b++) for (let a = i - 1; a <= i + w; a++) if (cell[b * n + a] >= 0) clear = false;
        if (!clear) continue;
        const r = {n: rooms.length, i, j, w, h, x: x0 + (i + w / 2) * C, z: x0 + (j + h / 2) * C, hw: w * C / 2, hd: h * C / 2, r: Math.min(w, h) * C / 2};
        for (let b = j; b < j + h; b++) for (let a = i; a < i + w; a++) cell[b * n + a] = r.n;
        rooms.push(r);
        return true;
      }
      return false;
    };
    const lanes = [];
    put(...big);
    for (let miss = 0; rooms.length < want && miss < 14;) if (!put(...pick(sizes))) miss++;
    const links = new Map(rooms.map(r => [r, []]));
    for (const [a, b, d] of join(rooms, loops)) {
      links.get(a).push([b, d + 4]); links.get(b).push([a, d + 4]);
      // two ways to go round a corner: take the one that runs into less
      const [ai, aj, bi, bj] = [irand(a.i, a.i + a.w - 1), irand(a.j, a.j + a.h - 1), irand(b.i, b.i + b.w - 1), irand(b.j, b.j + b.h - 1)];
      const leg = (i0, j0, i1, j1) => { const l = []; for (let i = i0, j = j0; ; i += Math.sign(i1 - i), j += Math.sign(j1 - j)) { l.push(j * n + i); if (i === i1 && j === j1) return l; } };
      const price = way => way.reduce((s, c) => {
        const was = cell[c];
        if (was === a.n || was === b.n) return s;
        if (was === WAY) return s + 0.5;
        if (was >= 0) return s + 6;
        return s + 1 + (SIDES.some(([x, z]) => { const o = cell[c + z * n + x]; return o >= 0 && o !== WAY && o !== a.n && o !== b.n; }) ? 3 : 0);
      }, 0);
      const one = [...leg(ai, aj, bi, aj), ...leg(bi, aj, bi, bj)], two = [...leg(ai, aj, ai, bj), ...leg(ai, bj, bi, bj)];
      const first = price(one) <= price(two), mid = c => x0 + (c + 0.5) * C, turn = first ? [mid(bi), mid(aj)] : [mid(ai), mid(bj)];
      for (const c of first ? one : two) if (cell[c] < 0) cell[c] = WAY;
      lanes.push([a.x, a.z, mid(ai), mid(aj)], [mid(ai), mid(aj), ...turn], [...turn, mid(bi), mid(bj)], [mid(bi), mid(bj), b.x, b.z]);
    }
    // you come in at one end, and what matters is at the other
    const far = reachOf(links, rooms[0]), first = rooms.slice(1).filter(r => r.w * r.h <= 6 && r.w > 1 && r.h > 1).sort((a, b) => far.get(b) - far.get(a))[0];
    if (!first) continue;
    const plan = {kind: 'brick', n, cell, rooms, lanes, x0, first, last: rooms[0], far: reachOf(links, first)};
    // Two squares that meet at a corner only look like a way through and are none. Whoever hunts you would press into it, a hand's breadth away and out of reach
    const dug = (i, j) => cell[j * n + i] >= 0;
    let corner = false;
    for (let j = 1; j < n; j++) for (let i = 1; i < n; i++) if (dug(i, j) === dug(i - 1, j - 1) && dug(i - 1, j) === dug(i, j - 1) && dug(i, j) !== dug(i, j - 1)) corner = true;
    plan.score = far.get(first) + rooms.length * 2 - (corner ? 999 : 0);
    plan.good = !corner && rooms.length >= want - 1 && far.get(first) > n * 3.1;
    if (!best || plan.score > best.score) best = plan;
  }
  const {cell, rooms, x0} = best, open = (i, j) => i >= 0 && j >= 0 && i < n && j < n && cell[j * n + i] >= 0;
  best.open = open;
  best.edges = []; best.posts = [];
  for (const r of rooms) { r.walls = []; r.gates = []; }
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    if (!open(i, j)) continue;
    const x = x0 + (i + 0.5) * C, z = x0 + (j + 0.5) * C, own = rooms[cell[j * n + i]];
    SIDES.forEach(([a, b], side) => {
      const e = {x: x + a * C / 2, z: z + b * C / 2, nx: -a, nz: -b, side};
      if (!open(i + a, j + b)) { best.edges.push(e); if (own) own.walls.push(e); } else if (own && cell[(j + b) * n + i + a] !== own.n) own.gates.push(e);
      const [c, d] = SIDES[(side + 1) % 4];   // the notch between two walls that meet
      if (!open(i + a, j + b) && !open(i + c, j + d) && !open(i + a + c, j + b + d)) best.posts.push({x: x + (a + c) * (C / 2 + 0.5), z: z + (b + d) * (C / 2 + 0.5), low: (b + d) > 0});
    });
  }
  const S = n * C;
  best.field = new Field(x0, x0, S, S, 0.5, (x, z) => {   // to the nearest square of the other kind
    const u = (x - x0) / C, v = (z - x0) / C, i = Math.min(n - 1, Math.floor(u)), j = Math.min(n - 1, Math.floor(v)), inside = open(i, j);
    let d = 6;
    for (let b = -2; b <= 2; b++) for (let a = -2; a <= 2; a++) {
      if (open(i + a, j + b) === inside) continue;
      const lx = x0 + (i + a) * C, lz = x0 + (j + b) * C;
      d = Math.min(d, Math.hypot(Math.max(lx - x, 0, x - lx - C), Math.max(lz - z, 0, z - lz - C)));
    }
    return inside ? d : -d;
  });
  best.bounds = {x0: x0 - 0.5, x1: x0 + S + 0.5, z0: x0 - 0.5, z1: x0 + S + 0.5};
  return best;
}

/* ---------- caves ---------- */
const smax = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.max(a, b) + h * h * k / 4; };
function hollow({half, want, size: [lo, hi], big, wide, loops, square}) {
  let best = null;
  for (let tries = 0; tries < 24 && !(best && best.good); tries++) {
    const rooms = [];
    const put = r => {
      for (let t = 0; t < 40; t++) {
        const w = square ? r * rand(0.75, 1.15) : r, h = square ? r * rand(0.75, 1.15) : r, x = rand(-half + w + 2, half - w - 2), z = rand(-half + h + 2, half - h - 2);
        if (rooms.some(o => Math.hypot(o.x - x, o.z - z) < (o.r + r) * 1.08 + 3)) continue;
        rooms.push({n: rooms.length, x, z, r, hw: w, hd: h, w1: rand(0, 6.3), w2: rand(0, 6.3), w3: rand(0, 6.3)});
        return true;
      }
      return false;
    };
    put(big);
    for (let miss = 0; rooms.length < want && miss < 5;) if (!put(rand(lo, hi))) miss++;
    if (rooms.length < 4) continue;
    const links = new Map(rooms.map(r => [r, []])), ways = [];
    for (const [a, b, d] of join(rooms, loops)) {
      links.get(a).push([b, d + 4]); links.get(b).push([a, d + 4]);
      const pts = [[a.x, a.z]], bends = square ? 1 : 2;
      for (let i = 1; i <= bends; i++) {
        const t = i / (bends + 1), side = square ? 0 : rand(-3.4, 3.4), l = Math.hypot(b.x - a.x, b.z - a.z) || 1;
        pts.push((square ? (chance() < 0.5 ? [a.x, b.z] : [b.x, a.z]) : [a.x + (b.x - a.x) * t - (b.z - a.z) / l * side, a.z + (b.z - a.z) * t + (b.x - a.x) / l * side]).map(v => Math.max(3.6 - half, Math.min(half - 3.6, v))));
      }
      pts.push([b.x, b.z]);
      for (let i = 1; i < pts.length; i++) ways.push([...pts[i - 1], ...pts[i], rand(wide[0], wide[1]), a, b]);
    }
    const far = reachOf(links, rooms[0]), first = rooms.slice(1).sort((a, b) => far.get(b) - far.get(a))[0];
    const plan = {kind: 'cave', rooms, ways, first, last: rooms[0], far: reachOf(links, first), links};
    plan.score = far.get(first) + rooms.length * 2;
    plan.good = rooms.length >= want - 1 && far.get(first) > half * 1.5;
    if (!best || plan.score > best.score) best = plan;
  }
  for (const r of best.rooms) r.gates = best.links.get(r);
  best.lanes = best.ways;
  for (const [r, least] of [[best.first, 5.6], [best.last, 7]]) { r.r = Math.max(r.r, least); r.hw = Math.max(r.hw, least); r.hd = Math.max(r.hd, least); r.calm = 0.5; }   // there have to be stairs in these
  const wall = (x, z) => {
    let d = -9;
    for (const r of best.rooms) {
      const dx = x - r.x, dz = z - r.z;
      if (Math.abs(dx) > r.r * 1.4 + 6 || Math.abs(dz) > r.r * 1.4 + 6) continue;
      const a = Math.atan2(dz, dx), l = Math.hypot(dx, dz);
      d = smax(d, square ? Math.min(r.hw - Math.abs(dx), r.hd - Math.abs(dz)) + 0.25 * Math.sin(a * 5 + r.w1) : r.r * (1 + (r.calm || 1) * (0.13 * Math.sin(2 * a + r.w1) + 0.09 * Math.sin(3 * a + r.w2) + 0.05 * Math.sin(6 * a + r.w3))) - l, 1.5);
    }
    for (const [ax, az, bx, bz, w] of best.ways) {
      const vx = bx - ax, vz = bz - az, u = Math.min(1, Math.max(0, ((x - ax) * vx + (z - az) * vz) / (vx * vx + vz * vz || 1)));
      d = smax(d, w + (square ? 0 : 0.35 * Math.sin(u * 9 + w * 40)) - Math.hypot(x - ax - vx * u, z - az - vz * u), 1.5);
    }
    return Math.min(d, 6, half - 0.8 - Math.max(Math.abs(x), Math.abs(z)));
  };
  best.field = new Field(-half, -half, half * 2, half * 2, 0.5, wall);
  best.bounds = {x0: -half, x1: half, z0: -half, z1: half};
  return best;
}
// The rock itself: where the field crosses zero, a wall is raised in rough steps and leans away from you
const hash = (x, z, k) => { const s = Math.sin(x * 127.1 + z * 311.7 + k * 74.7) * 43758.5453; return s - Math.floor(s); };
export function rockWalls(field, bounds, tone) {
  const step = 1, nx = Math.round((bounds.x1 - bounds.x0) / step), nz = Math.round((bounds.z1 - bounds.z0) / step), next = new Map(), pts = new Map();
  const v = new Float32Array((nx + 1) * (nz + 1));
  for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) v[j * (nx + 1) + i] = i === 0 || j === 0 || i === nx || j === nz ? -1 : field.at(bounds.x0 + i * step, bounds.z0 + j * step) || 0.001;
  const cut = (i, j, a, b) => {   // the point on one edge of the grid
    const key = `${i},${j},${a}`, p = v[j * (nx + 1) + i], q = v[(j + b) * (nx + 1) + i + a], t = p / (p - q);
    if (!pts.has(key)) pts.set(key, [bounds.x0 + (i + a * t) * step, bounds.z0 + (j + b * t) * step]);
    return key;
  };
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    const nw = v[j * (nx + 1) + i] > 0, ne = v[j * (nx + 1) + i + 1] > 0, sw = v[(j + 1) * (nx + 1) + i] > 0, se = v[(j + 1) * (nx + 1) + i + 1] > 0;
    const N = () => cut(i, j, 1, 0), S = () => cut(i, j + 1, 1, 0), W = () => cut(i, j, 0, 1), E = () => cut(i + 1, j, 0, 1), go = (a, b) => next.set(a, b);
    // walked with the open side on the right hand
    const kind = (nw ? 8 : 0) | (ne ? 4 : 0) | (se ? 2 : 0) | (sw ? 1 : 0);
    if (kind === 8) go(N(), W()); else if (kind === 4) go(E(), N()); else if (kind === 2) go(S(), E()); else if (kind === 1) go(W(), S());
    else if (kind === 12) go(E(), W()); else if (kind === 6) go(S(), N()); else if (kind === 3) go(W(), E()); else if (kind === 9) go(N(), S());
    else if (kind === 7) go(W(), N()); else if (kind === 11) go(N(), E()); else if (kind === 13) go(E(), S()); else if (kind === 14) go(S(), W());
    else if (kind === 10) { go(N(), W()); go(S(), E()); } else if (kind === 5) { go(E(), N()); go(W(), S()); }
  }
  const LAYERS = [[-0.12, 0, 0.78], [0.22, 0.34, 1], [0.5, 0.72, 0.72], [1.25, 1, 0.34], [2.6, 1.08, 0.08], [5, 1.02, 0.02]];   // how far out, how high, how light
  const pos = [], col = [], idx = [], seen = new Set(), base = new THREE.Color(tone);
  for (const start of next.keys()) {
    if (seen.has(start)) continue;
    const loop = [];
    for (let k = start; k !== undefined && !seen.has(k); k = next.get(k)) { seen.add(k); loop.push(pts.get(k)); }
    if (loop.length < 3) continue;
    const at = pos.length / 3;
    for (const [x, z] of loop) {
      const s = field.slope(x, z), face = (s.z + 1) / 2, high = 0.55 + 2.3 * face * face * (3 - 2 * face);
      let room = 5;   // not so far back that it hangs over the next passage
      for (let o = 0.6; o <= 5; o += 0.4) if (field.at(x - s.x * o, z - s.z * o) > -o * 0.55 + 0.2) { room = o * 0.8; break; }
      LAYERS.forEach(([out, up, light], k) => {
        const o = Math.min(room, out + (k && k < 4 ? hash(x, z, k) * 0.34 : 0)), y = up * high * (k ? 0.86 + hash(x, z, k + 9) * 0.3 : 1), l = light * (0.88 + 0.24 * hash(x, z, k + 20));
        pos.push(x - s.x * o, y, z - s.z * o);
        col.push(base.r * l, base.g * l, base.b * l);
      });
    }
    const L = LAYERS.length;
    for (let i = 0; i < loop.length; i++) {
      const a = at + i * L, b = at + (i + 1) % loop.length * L;
      for (let k = 0; k < L - 1; k++) idx.push(a + k, a + k + 1, b + k, b + k, a + k + 1, b + k + 1);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return new THREE.Mesh(g, ROCK);
}
const ROCK = new THREE.MeshLambertMaterial({vertexColors: true, flatShading: true, side: THREE.DoubleSide});

/* ---------- what it looks like down there ---------- */
// dead: [from which tier, who]. wall: things that stand against a wall [model, size, how far out, how high, how wide]. mid: things in the open. loose: small things underfoot
const THEMES = {
  crypt: {
    walls: 'brick', dark: '#0a0809', slab: '#3e393d', slabs: ['#39343a', '#443d3f'], size: 2, sky: {up: '#7f86a8', down: '#1d1512', soft: 1.15, hard: 0.75}, light: '#ffb060', step: 'stone',
    pieces: ['d-wall_arched', 'd-wall_pillar', 'd-wall_archedwindow_gated', 'd-wall_broken'],
    wall: [['d-pillar', 0.62, 0.55, 0, 0.6], ['h-plaque_candles', 0.7, 0.8, 0, 0.6, 1], ['h-pillar', 0.6, 0.45, 0, 0.45], ['h-shrine', 0.9, 0.7, 0, 0.5]], hang: ['d-banner_brown', 'd-shelf_small_candles', 'd-sword_shield_broken'],
    mid: [['d-column', 0.9, 0.45], ['h-coffin_decorated', 0.62, 1], ['h-grave_A_destroyed', 0.75, 0.8]], loose: ['h-bone_A', 'h-bone_B', 'h-skull', 'd-rubble_half', 'm-rock_single_A'],
    nodes: ['bone', 'stone'], finds: ['linen', 'wax', 'iron'], scenes: ['service', 'coffins', 'watch', 'ring', 'spikes'],
    dead: [[0, 'minion minion minion'], [0, 'caster minion'], [0, 'runner minion'], [1, 'shield minion'], [1, 'shield caster'], [1, 'brute'], [2, 'mender minion minion'], [2, 'shield archer'], [3, 'mender brute'], [3, 'shield shield caster']],
  },
  ossuary: {
    walls: 'brick', tint: '#d8cdb8', dark: '#0b0908', slab: '#4a4338', slabs: ['#443d33', '#514837'], size: 2, sky: {up: '#8d8674', down: '#20170f', soft: 1.15, hard: 0.7}, light: '#ff9a50', step: 'stone',
    pieces: ['d-wall_broken', 'd-wall_arched', 'd-wall_archedwindow_open'],
    wall: [['h-ribcage', 1.4, 0.8, 0.35, 0.7], ['h-skull_candle', 1.1, 0.6, 0, 0.4, 1], ['h-pillar', 0.6, 0.45, 0, 0.45]], hang: ['d-shelf_small_candles'],
    mid: [['h-ribcage', 1.7, 0.8], ['h-skull_candle', 1.3, 0.5]], loose: ['h-bone_A', 'h-bone_B', 'h-bone_C', 'h-skull', 'h-bone_C', 'h-skull'], litter: 2.4,
    nodes: ['bone', 'bone'], finds: ['linen', 'iron', 'linen'], scenes: ['heaps', 'ring', 'watch', 'coffins', 'service'],
    dead: [[0, 'minion minion runner'], [0, 'runner runner'], [1, 'caster minion minion'], [1, 'brute'], [2, 'mender minion runner'], [2, 'shield mender'], [3, 'brute runner'], [3, 'shield archer minion']],
  },
  cellar: {
    walls: 'brick', tint: '#c9a88c', dark: '#0b0807', planks: '#4a3322', slab: '#4a3322', size: 1, sky: {up: '#8b7a72', down: '#24160d', soft: 1.2, hard: 0.7}, light: '#ffad55', step: 'step',
    pieces: ['d-wall_shelves', 'd-wall_pillar', 'd-wall_shelves', 'd-wall_window_open'],
    wall: [['d-keg', 0.62, 0.75, 0, 0.7], ['d-barrel_large', 0.62, 0.7, 0, 0.6], ['d-crates_stacked', 0.62, 0.75, 0, 0.75], ['d-box_stacked', 0.5, 0.95, 0, 0.9], ['d-barrel_small_stack', 0.75, 0.6, 0, 0.65], ['d-barrel_large_decorated', 0.62, 0.7, 0, 0.6, 1]], hang: ['d-shelves', 'd-keyring_hanging'],
    mid: [['d-table_long', 0.75, 1.3], ['d-table_medium_broken', 0.8, 0.9], ['d-box_large', 0.7, 0.6], ['d-table_long_decorated_C', 0.7, 1.3]], loose: ['m-bucket_empty', 'd-bottle_A_green', 'd-bottle_B_brown', 'm-crate_long_empty', 'd-stool'], small: {'m-bucket_empty': 5, 'm-crate_long_empty': 3, 'd-bottle_A_green': 0.5, 'd-bottle_B_brown': 0.5, 'd-stool': 0.8},
    nodes: ['timber', 'timber'], finds: ['seed', 'rope', 'glass'], scenes: ['table', 'stores', 'watch', 'ring'],
    dead: [[0, 'minion minion'], [0, 'husk husk'], [0, 'runner runner'], [1, 'minion caster'], [1, 'brute'], [2, 'archer minion'], [2, 'shield runner'], [3, 'fresh fresh fresh'], [3, 'fresh mender fresh'], [3, 'archer shield fresh']],
  },
  cells: {
    walls: 'brick', tint: '#a9adb8', dark: '#08090b', slab: '#33353b', slabs: ['#2f3137', '#393b41'], size: 2, sky: {up: '#6f7f9c', down: '#14141a', soft: 1.1, hard: 0.7}, light: '#ffca8a', step: 'stone',
    pieces: ['d-wall_gated', 'd-wall_archedwindow_gated', 'd-wall_gated'],
    wall: [['d-bed_frame', 0.62, 1.1, 0, 0.8], ['d-stool', 0.9, 0.7, 0, 0.4], ['m-bucket_water', 6, 0.6, 0, 0.4], ['d-bed_floor', 0.62, 1.1, 0, 0.8]], hang: ['d-keyring_hanging', 'd-shelf_small_candles'],
    mid: [['d-table_small_decorated_A', 0.9, 0.6], ['d-column', 0.8, 0.4]], loose: ['h-bone_A', 'h-bone_C', 'm-rock_single_A'],
    nodes: ['stone', 'bone'], finds: ['iron', 'linen', 'wax'], scenes: ['watch', 'service', 'spikes'],
    dead: [[0, 'minion minion'], [1, 'shield minion'], [1, 'caster caster'], [1, 'runner minion'], [2, 'shield mender'], [3, 'fresh fresh mender'], [3, 'shield shield']],
  },
  drowned: {
    walls: 'brick', tint: '#9db3a6', dark: '#060a0a', slab: '#2f3b38', slabs: ['#2a3633', '#36443f'], size: 2, sky: {up: '#6f9592', down: '#0f1614', soft: 1.15, hard: 0.65}, light: '#ffc27a', step: 'stone', wet: true,
    pieces: ['d-wall_broken', 'd-wall_archedwindow_gated', 'd-wall_arched'],
    wall: [['d-barrel_large', 0.6, 0.7, 0, 0.6], ['d-pillar', 0.62, 0.55, 0, 0.6], ['m-crate_long_empty', 4, 0.6, 0, 0.6], ['d-crates_stacked', 0.6, 0.75, 0, 0.75]], hang: ['d-torch_mounted'],
    mid: [['d-column', 0.9, 0.45], ['d-barrel_small', 0.8, 0.45]], loose: ['m-waterplant_A', 'm-waterplant_B', 'm-rock_single_A', 'h-bone_A'], small: {'m-waterplant_A': 6, 'm-waterplant_B': 6},
    nodes: ['timber', 'stone'], finds: ['rope', 'iron', 'glass'], scenes: ['pool', 'watch', 'pool', 'coffins'],
    dead: [[0, 'minion minion'], [1, 'runner caster'], [2, 'archer runner'], [2, 'mender minion minion'], [2, 'brute'], [2, 'shield caster'], [3, 'shield mender archer']],
  },
  cave: {
    walls: 'rock', dark: '#080706', rock: '#6b5a49', look: {base: '#3c3026', dark: '15,10,8', light: '92,76,56', tuft: 'rgba(120,150,96,.16)', tufts: 40}, sky: {up: '#7c86a0', down: '#1b130d', soft: 1.05, hard: 0.6}, light: '#9fe0a8', step: 'step', fungus: '#8fe6a0',
    wall: [['m-mountain_A', 1.1, 0.7, -0.15, 0.8], ['m-mountain_C', 0.9, 0.7, -0.1, 0.7], ['m-rock_single_E', 5, 0.7, 0, 0.8]], hang: [],
    mid: [['m-mountain_B', 0.8, 0.8], ['m-rock_single_C', 6, 0.8]], loose: ['m-rock_single_A', 'm-rock_single_B', 'm-rock_single_D', 'h-bone_A', 'h-bone_C'],
    nodes: ['stone', 'bone', 'stone'], finds: ['coal', 'rope', 'iron'], scenes: ['nest', 'ring', 'lone', 'watch', 'pool'],
    dead: [[0, 'runner runner'], [0, 'minion minion minion'], [0, 'husk husk'], [1, 'runner caster'], [1, 'brute'], [2, 'mender runner'], [2, 'archer minion'], [3, 'brute runner'], [3, 'mender archer runner']],
  },
  mine: {
    walls: 'rock', dark: '#070707', rock: '#69686d', look: {base: '#35322f', dark: '10,9,9', light: '90,86,82', tuft: 'rgba(0,0,0,0)', tufts: 0}, sky: {up: '#7f8794', down: '#17120f', soft: 1.05, hard: 0.6}, light: '#ffb45e', step: 'step', beams: true,
    wall: [['m-resource_stone', 3.4, 0.9, 0, 0.8], ['m-crate_open', 5, 0.7, 0, 0.6], ['m-wheelbarrow', 4.6, 0.9, 0, 0.8], ['m-mountain_A', 1, 0.7, -0.15, 0.8], ['d-box_large', 0.7, 0.7, 0, 0.6], ['m-ladder', 3, 0.4, 0, 0.3]], hang: [],
    mid: [['m-resource_stone', 3.6, 0.9], ['m-wheelbarrow', 5, 0.8], ['m-crate_long_B', 4, 0.8]], loose: ['m-rock_single_A', 'm-rock_single_B', 'm-rock_single_D', 'm-bucket_empty'], small: {'m-bucket_empty': 5},
    nodes: ['stone', 'stone', 'timber'], finds: ['coal', 'iron', 'coal'], scenes: ['fall', 'camp', 'watch', 'lone', 'nest'],
    dead: [[0, 'minion minion minion'], [1, 'shield minion'], [1, 'brute'], [2, 'archer minion minion'], [2, 'shield mender'], [3, 'brute archer'], [3, 'shield shield minion'], [3, 'mender minion minion minion']],
  },
  barrow: {
    walls: 'rock', square: true, dark: '#07090c', rock: '#8b97a8', look: {base: '#4b5158', dark: '20,24,32', light: '150,162,178', tuft: 'rgba(200,214,230,.1)', tufts: 30}, sky: {up: '#8ea4cc', down: '#1a1c22', soft: 1.15, hard: 0.7, tint: '#cfdcff'}, light: '#a9d4ff', step: 'stone', stones: true,
    wall: [['h-gravemarker_B', 1.4, 0.55, 0, 0.5], ['h-pillar', 0.55, 0.5, 0, 0.45], ['h-gravestone', 1.05, 0.5, 0, 0.6], ['h-plaque', 0.7, 0.8, 0, 0.6]], hang: [],
    mid: [['h-coffin', 0.7, 1], ['h-grave_B', 0.8, 0.7]], loose: ['m-rock_single_A', 'h-bone_A', 'm-rock_single_D', 'h-skull'],
    nodes: ['stone', 'bone'], finds: ['rune', 'linen', 'rune'], scenes: ['coffins', 'service', 'watch', 'ring', 'lone'],
    dead: [[0, 'minion minion minion'], [1, 'shield minion'], [2, 'shield caster'], [2, 'mender brute'], [3, 'shield shield mender'], [3, 'archer archer shield'], [3, 'caster caster brute'], [3, 'runner runner mender']],
  },
  ice: {
    walls: 'brick', tint: '#b9cbe0', dark: '#070a0e', slab: '#4a5966', slabs: ['#43525f', '#55656f'], size: 2, sky: {up: '#8fb0d6', down: '#121821', soft: 1.2, hard: 0.8, tint: '#cfe4ff'}, light: '#a9dcff', step: 'stone',
    pieces: ['d-wall_arched', 'd-wall_broken'],
    wall: [['h-coffin', 0.6, 0.75, 0, 0.7], ['d-crates_stacked', 0.62, 0.75, 0, 0.75], ['d-bed_floor', 0.62, 1.1, 0, 0.8]], hang: [],
    mid: [['h-coffin', 0.68, 1], ['d-column', 0.9, 0.45]], loose: ['m-rock_single_A', 'm-rock_single_D', 'h-bone_A'],
    nodes: ['stone', 'bone'], finds: ['salt', 'linen', 'salt'], scenes: ['coffins', 'watch', 'coffins', 'lone'],
    dead: [[0, 'fresh fresh'], [0, 'fresh minion'], [2, 'fresh fresh fresh'], [2, 'shield mender'], [3, 'brute fresh fresh'], [3, 'archer fresh fresh'], [3, 'mender fresh fresh']],
  },
};

/* ---------- which places there are ---------- */
// floors: how each one is drawn. guard: who keeps the last of them. big: the heavy thing, of which there is only one. who: somebody still alive
const small = {n: 9, want: 6, sizes: [[2, 2], [3, 2], [2, 3]], big: [3, 3], loops: 1}, plain = {n: 11, want: 8, sizes: [[2, 2], [3, 2], [2, 3], [3, 3]], big: [3, 3], loops: 2}, wide = {n: 13, want: 10, sizes: [[2, 2], [3, 2], [2, 3], [3, 3], [4, 2]], big: [4, 4], loops: 2};
const den = {half: 21, want: 6, size: [4.2, 5.6], big: 7, wide: [1.6, 2.1], loops: 1}, cave = {half: 25, want: 8, size: [4.4, 6.4], big: 8, wide: [1.7, 2.3], loops: 2}, deep = {half: 29, want: 10, size: [4.4, 6.8], big: 9.5, wide: [1.7, 2.4], loops: 2};
export const DUNGEONS = {
  crypt: {area: 'orchard', name: 'The Old Crypt', theme: 'crypt', floors: [small, plain], main: true, key: 'chapel',
    guard: {kind: 'elder', name: 'The Founder', falls: ['The Founder lies down', 'He laid the first stone, and the first man under it.']}, note: 'founder', finds: {linen: 2, wax: 1}},
  cellar: {area: 'orchard', name: 'The Press House Cellar', theme: 'cellar', floors: [plain], who: 'maud', big: 'press',
    guard: {kind: 'brute', name: 'The Presser', falls: ['The Presser stops', 'The barrels are quiet now.']}, note: 'cider', finds: {seed: 2, glass: 1}},
  holes: {area: 'orchard', name: 'The Root Holes', theme: 'cave', floors: [den, cave],
    guard: {kind: 'rooted', name: 'What the Roots Kept', falls: ['The roots let go', 'There was a person at the bottom of it.']}, note: 'roots', finds: {rope: 1, coal: 1}},
  undercroft: {area: 'chapel', name: 'The Undercroft', theme: 'crypt', floors: [plain, plain, wide], main: true, key: 'mill', big: 'bell',
    guard: {kind: 'elder', name: 'Father Amias', falls: ['Father Amias stops counting', 'He had got as far as your house.']}, note: 'amias', finds: {wax: 3, glass: 1}},
  stair: {area: 'chapel', name: 'The Bone Stair', theme: 'ossuary', floors: [small, plain],
    guard: {kind: 'keeper', name: 'The Bone-Keeper', falls: ['The Bone-Keeper comes apart', 'Everybody he was made of can rest.']}, note: 'keeper', finds: {linen: 3, iron: 1}},
  cells: {area: 'chapel', name: "The Penitents' Cells", theme: 'cells', floors: [plain], who: 'novice',
    guard: {kind: 'brute', name: 'The Turnkey', falls: ['The Turnkey drops the ring', 'Eleven doors. Ten of them were locked from outside.']}, note: 'cells', finds: {iron: 2, wax: 1}},
  race: {area: 'mill', name: 'The Mill Race', theme: 'drowned', floors: [plain, wide], main: true, big: 'millstone',
    guard: {kind: 'drowned', name: "The Miller's Wife", falls: ["The Miller's Wife sinks", 'She cut the straws. He only held them.']}, note: 'wife', finds: {rope: 2, iron: 2}},
  lots: {area: 'mill', name: 'Under the House of Lots', theme: 'cellar', floors: [plain], who: 'jory',
    guard: {kind: 'keeper', name: 'The Bailiff', falls: ['The Bailiff is served', 'He carried the cup from door to door.']}, note: 'bailiff', finds: {glass: 2, seed: 2}},
  eels: {area: 'mill', name: 'The Eel Caves', theme: 'cave', floors: [den, cave], wet: true,
    guard: {kind: 'rooted', name: 'Old Nock', falls: ['Old Nock slides under', 'The eels will not miss him.']}, note: 'eels', finds: {coal: 3, rope: 1}},
  gallery: {area: 'quarry', name: 'The Ninth Gallery', theme: 'mine', floors: [cave, cave, deep], main: true, key: 'lowmere', big: 'winch',
    guard: {kind: 'foreman', name: 'The Foreman', falls: ['The Foreman puts down his keys', 'Thirty-one men. He had them all by name.']}, note: 'foreman', finds: {iron: 3, coal: 2}},
  gut: {area: 'quarry', name: 'The Gut', theme: 'cave', floors: [cave, deep],
    guard: {kind: 'rooted', name: 'The One Who Dug Back', falls: ['It stops digging', 'It had a pick once, and a number.']}, note: 'gut', finds: {coal: 4, rope: 1}},
  powder: {area: 'quarry', name: 'The Powder Store', theme: 'cells', floors: [plain], who: 'edda',
    guard: {kind: 'keeper', name: 'The Watchman', falls: ['The Watchman is relieved', 'Nobody had come to tell him.']}, note: 'powder', finds: {iron: 3, coal: 2}},
  reeve: {area: 'lowmere', name: "The Reeve's Cellars", theme: 'cellar', floors: [plain, wide, wide], main: true, key: 'barrows', big: 'horn',
    guard: {kind: 'reeve', name: 'The Reeve', falls: ['The Reeve puts her hand down', 'The vote is over.']}, note: 'reeve', finds: {salt: 2, glass: 3}},
  icehouse: {area: 'lowmere', name: 'The Ice House', theme: 'ice', floors: [plain, wide],
    guard: {kind: 'keeper', name: 'The Ice Warden', falls: ['The Ice Warden thaws', 'He kept them all. He could not keep them warm.']}, note: 'ice', finds: {salt: 4, linen: 2}},
  well: {area: 'lowmere', name: 'The Dry Well', theme: 'cave', floors: [cave], who: 'sefa',
    guard: {kind: 'drowned', name: 'The Well-Wife', falls: ['The Well-Wife lets go', 'She was only holding on to somebody.']}, note: 'well', finds: {rope: 3, salt: 1}},
  long: {area: 'barrows', name: 'The Long Barrow', theme: 'barrow', floors: [{...cave, square: true, wide: [1.8, 2.1]}, {...cave, square: true, wide: [1.8, 2.1]}, {...deep, square: true, wide: [1.8, 2.1]}], main: true, big: 'first',
    guard: {kind: 'given', name: 'The First Given', falls: ['The First Given sleeps', 'Two hundred winters. He only wanted somebody to lift the stone.']}, note: 'first', finds: {rune: 4, linen: 2}},
  twins: {area: 'barrows', name: 'The Twin Barrows', theme: 'barrow', floors: [{...den, square: true, wide: [1.8, 2.1]}, {...cave, square: true, wide: [1.8, 2.1]}],
    guard: {kind: 'carver', name: 'The Elder Brother', twin: 'The Younger Brother', falls: ['Both brothers lie still', 'One was given. The other would not let go of his hand.']}, note: 'twins', finds: {rune: 3, linen: 2}},
  cold: {area: 'barrows', name: 'The Cold Stair', theme: 'ice', floors: [plain, wide],
    guard: {kind: 'elder', name: 'The Winter Warden', falls: ['The Winter Warden melts', 'Somebody had to choose the days.']}, note: 'cold', finds: {rune: 2, salt: 3}},
};
for (const [id, d] of Object.entries(DUNGEONS)) d.id = id;
export const under = area => Object.values(DUNGEONS).filter(d => d.area === area);
export const themeOf = key => THEMES[DUNGEONS[key.split('/')[0]].theme];
const ORDINAL = ['', 'First floor down', 'Second floor down', 'Third floor down'];

/* ---------- one floor, as a place like any other ---------- */
// how far it is to the nearest of the lines that people walk
function laneGap(lanes, x, z) {
  let d = 99;
  for (const [ax, az, bx, bz] of lanes) {
    const vx = bx - ax, vz = bz - az, u = Math.min(1, Math.max(0, ((x - ax) * vx + (z - az) * vz) / (vx * vx + vz * vz || 1)));
    d = Math.min(d, Math.hypot(x - ax - vx * u, z - az - vz * u));
  }
  return d;
}
export function openFloor(key, home) {   // drawn from the lots as they stand. home: the area above
  const [id, d] = key.split('/'), D = DUNGEONS[id], depth = Number(d), T = THEMES[D.theme], last = depth === D.floors.length, spec = D.floors[depth - 1];
  const plan = T.walls === 'brick' ? bricks(spec) : hollow({...spec, square: !!T.square}), {field, rooms, first} = plan;
  const side = (x, z) => Math.min(4, laneGap(plan.lanes, x, z + 1.2), laneGap(plan.lanes, x, z + 3));
  const north = m => {   // where the stairs lean against the far wall of a room, out of everybody's way
    const at = plan.kind === 'brick' ? (l => l.length ? l : [m])(m.walls.filter(e => e.side === 0)).map(e => ({x: e.x, z: m.z - m.hd, score: side(e.x, m.z - m.hd)}))
      : [0, 0.2, -0.2, 0.4, -0.4].map(d => {
        const x = m.x + d * m.hw;
        let z = m.z;
        while (field.at(x, z) > 0.4 && m.z - z < 14) z -= 0.25;
        return {x, z, score: side(x, z) - Math.abs(d) - (m.z - z > m.hd * 1.3 ? 9 : 0)};
      });
    return at.reduce((a, b) => (b.score > a.score ? b : a));
  };
  const pit = m => {   // a hole in the floor takes up more, and may lie anywhere in the room
    const at = [];
    for (let x = m.x - m.hw + 2.25; x <= m.x + m.hw - 2.2; x += 1.25) for (let z = m.z - m.hd; z <= m.z + m.hd - 6.6; z++) at.push({x, z, score: Math.min(1.2, ...[-1.75, 0, 1.75].flatMap(a => [0.3, 2.3, 4.3].map(b => laneGap(plan.lanes, x + a, z + b)))) - (z - m.z + m.hd) * 0.05});
    return at.reduce((a, b) => (b.score > a.score ? b : a), at[0] || north(m));
  };
  const dig = plan.kind === 'brick' && !last, pits = dig ? [plan.last, ...rooms.filter(m => m !== first && m !== plan.last).sort((a, b) => plan.far.get(b) - plan.far.get(a))].map(m => [m, pit(m)]) : [];
  const dug = pits.find(p => p[1].score > 0.9) || pits.reduce((a, b) => (a && a[1].score >= b[1].score ? a : b), null);
  const end = dig ? dug[0] : plan.last, up = north(first), down = dig ? dug[1] : north(end);
  // what each room is for. The far one is the end of it, dead ends hide something, and somebody may be left in one
  const others = shuffled(rooms.filter(m => m !== first && m !== end)), dead = others.filter(m => m.gates.length === 1), open = others.filter(m => m.gates.length !== 1);
  const take = (...lists) => { for (const l of lists) if (l.length) return l.shift(); return null; };
  first.role = 'in'; end.role = last ? 'lair' : 'down';
  if (last && D.who) { const m = take(dead, open); if (m) m.role = 'cell'; }
  const hoard = take(dead, open); if (hoard) hoard.role = 'hoard';
  if (depth === 1 || D.floors.length > 2 && depth === 2 || chance() < 0.4) { const m = take(open, dead); if (m && depth > 1 || m && chance() < 0.35) m.role = 'rest'; else if (m) open.push(m); }
  const lone = take(dead); if (lone) lone.role = 'work';
  for (const m of [...open, ...dead]) m.role = 'scene';
  const shape = plan.kind === 'brick' ? T.slab : null;
  return {
    id: home.id, key, home, dungeon: D, depth, last, under: true, name: D.name, sub: D.floors.length === 1 ? 'Under ' + home.name.replace(/^The/, 'the') : last ? 'The bottom' : ORDINAL[depth],
    tier: home.tier, theme: T, plan, field, bounds: plan.bounds, look: T.look || {base: T.dark, dark: '0,0,0', light: '20,18,18', tuft: 'rgba(0,0,0,0)', tufts: 0}, stairs: {up, down: last ? null : down, out: last ? down : null},
    doors: [{x: up.x, z: up.z + 4.1, out: [0, 0], yaw: 0}, {x: down.x, z: down.z + 5.6, out: [0, 0], yaw: 0}],
    paint(g, map) { if (shape) paintBricks(g, map, plan, T); else paintRock(g, map, plan, T); if (!last) map.steps(down.x, down.z + 2.4, 2.9, 3.6); },
    build(A) { dressFloor(A, this); },
  };
}
function paintBricks(g, map, plan, T) {
  const {X, Z, k} = map, {n, cell, x0} = plan;
  g.save(); g.beginPath();
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) if (cell[j * n + i] >= 0) g.rect(X(x0 + i * C) - 1, Z(x0 + j * C) - 1, C * k + 2, C * k + 2);
  g.clip();
  g.fillStyle = T.slab; g.fillRect(0, 0, 9999, 9999);
  const s = T.size, B = plan.bounds;
  if (T.planks) for (let z = B.z0 + 0.5, row = 0; z < B.z1; z += 0.5, row++) for (let x = B.x0 + (row % 3) * 1.3 - 4; x < B.x1; x += 4) {
    const l = rand(-0.12, 0.1);
    g.fillStyle = l > 0 ? `rgba(255,214,170,${l})` : `rgba(0,0,0,${-l * 2})`; g.fillRect(X(x), Z(z), 4 * k, 0.5 * k);
    g.strokeStyle = 'rgba(10,6,4,.6)'; g.lineWidth = 1.4; g.strokeRect(X(x), Z(z), 4 * k, 0.5 * k);
  } else for (let z = B.z0 + 0.5, row = 0; z < B.z1; z += s, row++) for (let x = B.x0 + 0.5 - (row % 2 ? s / 2 : 0); x < B.x1; x += s) {
    g.fillStyle = pick(T.slabs); g.fillRect(X(x), Z(z), s * k, s * k);
    g.fillStyle = `rgba(${chance() < 0.5 ? '255,240,230' : '0,0,0'},${rand(0.01, 0.1)})`; g.fillRect(X(x), Z(z), s * k, s * k);
    g.strokeStyle = 'rgba(6,5,7,.6)'; g.lineWidth = 2; g.strokeRect(X(x), Z(z), s * k, s * k);
    if (chance() < 0.12) { g.strokeStyle = 'rgba(6,5,7,.45)'; g.lineWidth = 1.2; g.beginPath(); g.moveTo(X(x + rand(0.2, s)), Z(z)); g.lineTo(X(x + rand(0.3, s * 0.8)), Z(z + s * 0.5)); g.lineTo(X(x + rand(0.2, s)), Z(z + s)); g.stroke(); }
  }
  for (const m of plan.rooms) map.patch(m.x + rand(-2, 2), m.z + rand(-2, 2), rand(2.5, 5), 'rgba(4,3,4,.3)');
  for (const e of plan.edges) { g.fillStyle = 'rgba(0,0,0,.28)'; if (e.side % 2) g.fillRect(X(e.x) - (e.nx < 0 ? 0.7 * k : 0), Z(e.z - C / 2), 0.7 * k, C * k); else g.fillRect(X(e.x - C / 2), Z(e.z) - (e.nz < 0 ? 0.7 * k : 0), C * k, 0.7 * k); }
  g.restore();
}
function paintRock(g, map, plan, T) {
  const {X, Z, k} = map, B = plan.bounds, s = 0.5, f = plan.field;
  for (const m of plan.rooms) for (let i = 0; i < 4; i++) map.patch(m.x + rand(-1, 1) * m.r, m.z + rand(-1, 1) * m.r, rand(1.5, 4), pick(['rgba(4,3,4,.3)', 'rgba(150,130,104,.12)', 'rgba(4,3,4,.22)']));
  if (T.beams) for (const [ax, az, bx, bz] of plan.ways) map.path([[ax, az], [bx, bz]], 1.5, 'rgba(120,104,84,.3)');
  for (let z = B.z0; z < B.z1; z += s) for (let x = B.x0; x < B.x1; x += s) {
    const d = f.at(x + s / 2, z + s / 2);
    if (d > 1.1) continue;
    g.fillStyle = d < -0.3 ? T.dark : `rgba(0,0,0,${0.4 - d * 0.33})`;
    g.fillRect(X(x) - 0.5, Z(z) - 0.5, s * k + 1, s * k + 1);
  }
}

/* ---------- what stands in it ---------- */
const FACE = [0, -Math.PI / 2, Math.PI, Math.PI / 2];   // a wall with its good side to the room: north, east, south, west
function dressFloor(A, F) {
  const {plan, theme: T, field, stairs, dungeon: D, last, tier, depth} = F, brick = plan.kind === 'brick';
  A.walls(field);
  if (brick) {
    for (const e of plan.edges) {
      const low = e.side === 2, plainly = chance() < 0.72 || low;
      A.prop(low ? 'd-wall_low' : plainly ? 'd-wall' : pick(T.pieces), e.x - e.nx * 0.5, e.z - e.nz * 0.5, 1, FACE[e.side], {sy: low ? 0.8 : 0.64, tint: T.tint});
    }
    for (const p of plan.posts) A.prop(p.low ? 'd-cap_low' : 'd-wall_endcap', p.x - 0.53, p.z, 1, 0, {sy: p.low ? 0.8 : 0.64, tint: T.tint});
  } else A.rock(rockWalls(field, plan.bounds, T.rock));

  // up, down, and out
  const {up, down, out} = stairs;
  A.way(up.x, up.z, {to: depth > 1 ? D.id + '/' + (depth - 1) : '', from: depth > 1 ? 1 : 'back', label: 'Go up', look: brick ? 'stairs' : 'ladder'});
  if (down) A.way(down.x, down.z + 2.4, {to: D.id + '/' + (depth + 1), from: 0, label: 'Go down', look: 'hole'});
  const roomy = [];   // where nothing should stand: the way in, the way on
  roomy.push([up.x, up.z + 3.4, 3.4], [(down || out).x, (down || out).z + 3.4, 3.6]);
  const clear = (x, z, r) => roomy.every(([a, b, c]) => Math.hypot(a - x, b - z) > c + r);
  const aside = (x, z, r) => laneGap(plan.lanes, x, z) > r + 1.15;   // something this big can stand here, and people still get by

  const reach = m => {   // from the middle of a room to its nearest wall
    let least = Math.min(m.hw, m.hd) - (plan.kind === 'brick' ? 0.5 : 0);   // or the mouth of a passage would count as part of the room
    for (let i = 0; i < 16; i++) { const a = i / 16 * Math.PI * 2, dx = Math.cos(a), dz = Math.sin(a); let l = 0.5; while (l < least && field.at(m.x + dx * l, m.z + dz * l) > 0) l += 0.2; least = Math.min(least, l); }
    return least;
  };
  // places along the walls of a room, and in the open
  const spots = m => {
    if (brick) return shuffled(m.walls.filter(e => e.side !== 2).flatMap(e => [-1, 1].map(s => ({...e, x: e.x + e.nz * s, z: e.z - e.nx * s}))));
    const all = [], turn = rand(0, 1);
    for (let i = 0; i < 12; i++) {
      const a = (i + turn) / 12 * Math.PI * 2, dx = Math.cos(a), dz = Math.sin(a);
      let l = 1;
      while (l < m.r * 1.5 && field.at(m.x + dx * l, m.z + dz * l) > 0.1) l += 0.25;
      if (l >= m.r * 1.35 || dz > 0.75) continue;   // that is a passage, or right in front of the camera
      const x = m.x + dx * l, z = m.z + dz * l, s = field.slope(x, z);
      all.push({x, z, nx: s.x, nz: s.z, side: -1});
    }
    return shuffled(all);
  };
  const against = (m, out, wide, fn, count = 1) => {   // put something at the wall, if there is room for it
    for (const w of m.spots) {
      if (w.taken || count < 1) continue;
      const x = w.x + w.nx * out, z = w.z + w.nz * out;
      if (!clear(x, z, wide) || !A.free(x, z, wide) || (wide > 0 && !aside(x, z, wide))) continue;
      w.taken = true; count--;
      fn(x, z, Math.atan2(w.nx, w.nz), w);
    }
    return count < 1;
  };
  const within = (m, gap, apart = 0.8, wide = 0) => {   // somewhere in the open. wide: how much room it takes up
    for (let t = 0; t < 40; t++) {
      const x = m.x + rand(-1, 1) * (m.hw - 0.5), z = m.z + rand(-1, 1) * (m.hd - 0.5);
      if (field.at(x, z) > gap && clear(x, z, gap * 0.4) && A.free(x, z, apart) && (!wide || aside(x, z, wide))) return [x, z];
    }
    return null;
  };
  const beside = (m, x, z) => [x < m.x ? 1 : -1, z < m.z ? 1 : -1];
  const torch = (m, n = 1) => {   // a light on the wall, or something that glows by itself
    if (!brick && T.fungus) {
      against(m, 0.5, 0.3, (x, z) => { A.fungus(x, z, T.fungus); }, n);
    } else if (!brick) against(m, 0.7, 0.3, (x, z) => { A.prop('h-lantern_standing', x, z, 1.2, rand(0, 6), {r: 0.25}); A.light(x, 1.2, z + 0.2, {i: 12, size: 2.2, c: T.light}); }, n);
    else against(m, 0, -1, (x, z, ry, w) => { A.prop('d-torch_mounted', x + w.nx * 0.02, z + w.nz * 0.02, 1, ry, {y: 1.5}); A.light(x + w.nx * 0.6, 1.9, z + w.nz * 0.6, {i: 12, size: 1.9, c: T.light}); }, n);
  };
  const stands = (m, n) => against(m, 0, 0, () => {}, 0) || shuffled(T.wall).slice(0, n).forEach(([name, s, o, y, w, lit]) => against(m, o, w, (x, z, ry) => { A.prop(name, x, z, s, ry + (y < 0 ? rand(0, 6) : 0), {y, r: w}); if (lit) A.light(x, 1, z + 0.2, {i: 8, size: 1.6, c: T.light}); }));
  const hangs = (m, n) => { if (T.hang.length) against(m, 0, -1, (x, z, ry, w) => { const h = pick(T.hang); A.prop(h, x + w.nx * 0.03, z + w.nz * 0.03, /banner/.test(h) ? 0.72 : /shelves/.test(h) ? 0.8 : 1, ry, {y: /banner/.test(h) ? 0.15 : /shelves/.test(h) ? 0 : 1.35}); if (/torch/.test(h)) A.light(x + w.nx * 0.6, 1.8, z + w.nz * 0.6, {i: 11, size: 1.8, c: T.light}); }, n); };
  const nodes = (m, n) => { for (let i = 0; i < n; i++) against(m, 1.1, 0.9, (x, z) => A.node(pick(T.nodes), x, z)); };
  const finds = (m, n) => { for (let i = 0; i < n; i++) against(m, 0.9, 0.7, (x, z) => A.find(pick(T.finds), x, z)); };
  const coffins = (m, n, better) => against(m, 1.25, 1.1, (x, z, ry) => A.coffin(x, z, ry, A.lot(better || pick([{b: [2, 4]}, {c: [6, 12]}, {b: [1, 2], c: [4, 9]}, {gear: 0}]))), n);

  /* the dead: who, and what they are at */
  const party = (m, how, list) => {
    const who = (list || pick(T.dead.filter(([t]) => t <= tier && t >= Math.min(tier, 3) - 2))[1]).split(' ');
    const mood = how || pick(['sleep', 'guard', 'guard', 'walk', 'under', 'sleep']);
    const [cx, cz] = within(m, 1.6, 0.8) || [m.x, m.z];
    for (const kind of who) {
      const p = within(m, kind === 'brute' ? 1.3 : 0.9, 0.5);
      if (!p) continue;
      const [x, z] = p, face = Math.atan2(cx - x, cz - z);
      if (kind === 'husk') A.enemy(kind, x, z, {state: 'still', face: rand(0, 6.3)});
      else if (mood === 'under' && (kind === 'minion' || kind === 'fresh')) A.enemy(kind, x, z, {state: 'under'});
      else if (mood === 'sleep') A.enemy(kind, x, z, {state: 'sleep'});
      else if (mood === 'walk') { const q = within(m, 1, 0.4); A.enemy(kind, x, z, q ? {state: 'patrol', to: q} : {state: 'guard', face}); }
      else A.enemy(kind, x, z, {state: 'guard', face: kind === 'shield' || kind === 'archer' ? rand(-0.6, 0.6) : face});
    }
  };
  const gateOf = m => (brick && m.gates.length === 1 ? m.gates[0] : null);

  /* small scenes. Each says what happened here */
  const SCENES = {
    watch(m) { torch(m, 2); stands(m, 3); hangs(m, 1); nodes(m, 1); if (chance() < 0.5) finds(m, 1); party(m); },
    service(m) {   // they stand with their backs to you, and somebody leads
      const z = m.z - m.hd + 1.6, x = m.x;
      if (!clear(x, z, 1.5) || !aside(x, z, 1) || field.at(x, z) < 1) return SCENES.watch(m);
      A.prop(T.stones ? 'h-gravestone' : 'h-plaque_candles', x, z, T.stones ? 1.4 : 1.1, 0, {r: 1}); A.light(x, 1.3, z + 0.7, {i: 12, size: 2.2, c: T.light});
      A.enemy(tier > 1 && chance() < 0.5 ? 'mender' : 'caster', x, z + 1.8, {state: 'guard', face: 0});
      for (let i = 0; i < 3; i++) { const px = x + (i - 1) * 2, pz = z + 4.4 + (i === 1 ? 0.8 : 0); if (field.at(px, pz) > 0.8 && A.free(px, pz, 0.4)) A.enemy(tier > 2 && chance() < 0.4 ? 'shield' : 'minion', px, pz, {state: 'guard', face: Math.PI}); }
      torch(m, 1); stands(m, 2); finds(m, 1);
    },
    coffins(m) { coffins(m, 4); torch(m, 1); hangs(m, 1); if (chance() < 0.6) finds(m, 1); party(m, pick(['guard', 'walk', 'sleep'])); },
    ring(m) {   // posts around a chest, all looking outward. None of them is a post
      const [x, z] = [m.x, m.z];
      if (!clear(x, z, 3) || reach(m) < 3.4) return SCENES.watch(m);
      A.chest(x, z, rand(-0.4, 0.4), {gear: tier, c: [8, 16]});
      for (let i = 0; i < 4; i++) { const a = i / 4 * Math.PI * 2 + 0.6; A.enemy('husk', x + Math.cos(a) * 2.6, z + Math.sin(a) * 2.6, {state: 'still', face: Math.atan2(Math.cos(a), Math.sin(a))}); }
      torch(m, 1); stands(m, 2);
    },
    spikes(m) {   // somebody did not want to be visited
      for (let i = 0; i < 3; i++) { const p = within(m, 1.6, 1.5); if (p) A.spikes(...p); }
      torch(m, 2); stands(m, 2); nodes(m, 1); finds(m, 1); party(m, 'guard');
    },
    heaps(m) { for (let i = 0; i < 26; i++) { const p = within(m, 0.4, 0); if (p) A.litter(chance() < 0.25 ? 'h-skull' : 'h-bone_C', p[0], p[1], chance() < 0.25 ? 0.55 : 1.1); } nodes(m, 2); torch(m, 1); stands(m, 2); party(m, 'under', 'minion minion minion'); party(m, 'guard', tier > 1 ? 'mender' : 'caster'); },
    table(m) {   // supper. Nobody has got up yet
      const [x, z] = [m.x, m.z];
      if (!clear(x, z, 2.4) || reach(m) < 3.4) return SCENES.stores(m);
      A.prop('d-table_long_decorated_A', x, z, 0.95, Math.PI / 2, {box: [1, 1.95]}); A.light(x, 1.6, z, {i: 13, size: 2.2, c: T.light});
      const kind = tier > 2 ? 'fresh' : 'minion';
      for (const [dx, dz] of [[-2.9, 0], [2.9, 0], [-1.1, 1.8], [1.2, 1.8], [0, -1.8]].slice(0, 3 + Math.min(2, tier))) A.enemy(kind, x + dx, z + dz, {state: 'guard', face: Math.atan2(-dx, -dz)});
      stands(m, 3); hangs(m, 1); finds(m, 1);
    },
    stores(m) { stands(m, 5); stands(m, 2); torch(m, 1); finds(m, 2); nodes(m, 1); hangs(m, 1); party(m, pick(['sleep', 'guard'])); if (chance() < 0.5) against(m, 0.95, 0.8, (x, z, ry) => A.trunk(x, z, ry, {c: [8, 16], tonic: chance() < 0.4 ? 1 : undefined})); },
    pool(m) {
      const half = Math.min(3.4, (reach(m) - 1.6) / 1.16), w = half * 2, d = half * 1.8;   // there is always a dry way round it
      if (half < 1.3 || !clear(m.x, m.z, half + 0.4)) return SCENES.watch(m);
      A.water(m.x, m.z, w, d); torch(m, 2); party(m, pick(['guard', 'walk']));
      for (let i = 0; i < 4; i++) A.litter('m-waterlily_A', m.x + rand(-1, 1) * w * 0.32, m.z + rand(-1, 1) * d * 0.32, 5);
    },
    nest(m) { nodes(m, 2); torch(m, 2); stands(m, 2); party(m, 'sleep'); if (chance() < 0.6) party(m, 'under', 'minion minion'); finds(m, 1); },
    lone(m) {   // one that needs no company
      torch(m, 1); stands(m, 2);
      for (let i = 0; i < 2; i++) { const p = within(m, 1.4, 1); if (p) A.remains(p[0], p[1], rand(0, 6), i ? {b: [2, 4]} : {c: [10, 20], tonic: 1}); }
      A.named(m.x, m.z, T.dead);
    },
    camp(m) {   // the shift that did not go up
      const p = within(m, 2, 1.2, 1);
      if (p) { A.prop('m-tent', p[0], p[1], 4, rand(-0.8, 0.8), {r: 1}); A.remains(p[0] + beside(m, ...p)[0] * 2, p[1] + 1.2, rand(0, 6), {c: [6, 14], tonic: 1}); }
      torch(m, 2); stands(m, 2); nodes(m, 1); party(m, 'guard');
    },
    fall(m) {   // where the roof came down
      for (let i = 0; i < 2; i++) { const p = within(m, 1.8, 1.6, 1.1); if (p) A.prop('d-rubble_half', p[0] - 1, p[1], 0.55, 0, {r: 1.1}); }
      nodes(m, 3); torch(m, 1); party(m, 'under', 'minion minion'); party(m, 'guard');
    },
  };
  const ROLES = {
    in(m) { torch(m, 2); stands(m, 2); hangs(m, 1); if (chance() < 0.4) against(m, 0.95, 0.8, (x, z, ry) => A.remains(x, z, ry, {tonic: 1, c: [4, 9]})); },
    down(m) { torch(m, 2); stands(m, 2); coffins(m, 1); party(m, 'guard'); if (tier > 0) party(m, 'sleep'); },
    rest(m) { const p = within(m, 2.2, 1.6, 0.9) || within(m, 2.2, 1.6) || [m.x, m.z]; A.shrine(...p); stands(m, 2); torch(m, 1); if (chance() < 0.5) party(m, 'sleep', 'minion minion'); },
    work(m) { nodes(m, 2); finds(m, 2); torch(m, 1); stands(m, 2); party(m, 'sleep'); if (gateOf(m) && chance() < 0.5) A.door(gateOf(m), 'crack'); },
    hoard(m) {
      const g = gateOf(m);
      if (g) A.door(g, chance() < 0.6 ? 'door' : 'crack');
      if (!against(m, 0.95, 0.9, (x, z, ry) => A.chest(x, z, ry, {gear: tier, c: [12, 24], finds: {[pick(T.finds)]: 1}}))) A.chest(m.x, m.z, 0, {gear: tier, c: [12, 24]});
      against(m, 0.95, 0.8, (x, z, ry) => A.trunk(x, z, ry, {c: [6, 14], t: [2, 5], tonic: chance() < 0.5 ? 1 : undefined}));
      finds(m, 2); torch(m, 1); stands(m, 2); hangs(m, 1); party(m, g ? pick(['sleep', 'guard', 'under']) : 'guard');
    },
    cell(m) {   // somebody is alive in here
      const g = gateOf(m), p = within(m, 1.8, 1.2, 0.4) || [m.x, m.z];
      if (g) A.door(g, 'door');
      A.freed(D.who, p[0], p[1]); torch(m, 1);
      against(m, 1.1, 0.8, (x, z, ry) => A.prop('d-bed_floor', x, z, 0.62, ry, {r: 0.7}));
      against(m, 0.6, 0.4, (x, z) => A.prop('m-bucket_water', x, z, 6, 0, {r: 0.35}));
    },
    lair(m) {
      const {x, z} = m, G = D.guard;
      A.way(out.x, out.z, {to: '', from: 'back', label: 'Climb out', look: 'shaft'});
      torch(m, 4); hangs(m, 2); stands(m, 3);
      A.guard(x, z + 0.6, G, {gear: tier, sure: 2, h: tier > 1 ? 1 : 0, c: [18 + tier * 8, 30 + tier * 12], finds: D.finds, big: D.big, key: D.key}, D.note);
      const side = pick([-1, 1]);
      if (!against(m, 1, 0.95, (a, b, ry) => A.chest(a, b, ry, {gear: tier, sure: 1, c: [16, 30]}))) A.chest(x + side * (m.hw - 1.6), z, 0, {gear: tier, sure: 1, c: [16, 30]});
      if (tier > 0) for (const s of [-1, 1]) if (field.at(x + s * 3.4, z + 1.6) > 0.8) A.enemy(tier > 2 ? 'shield' : 'minion', x + s * 3.4, z + 1.6, {state: 'guard', face: 0});
    },
    scene(m, i) { SCENES[T.scenes[i % T.scenes.length]](m); },
  };
  for (const m of plan.rooms) m.spots = spots(m);
  const order = shuffled(T.scenes);
  let i = 0;
  for (const m of plan.rooms) if (m.role !== 'scene') ROLES[m.role](m);
  for (const m of plan.rooms) if (m.role === 'scene') SCENES[order[i++ % order.length]](m);

  // the passages: somebody walks them, and now and then there is a light
  if (T.beams) for (const [ax, az, bx, bz] of plan.ways) {
    const l = Math.hypot(bx - ax, bz - az);
    for (let t = 2.5; t < l - 1; t += 5) {
      const x = ax + (bx - ax) * t / l, z = az + (bz - az) * t / l;
      if (field.at(x, z) > 2.5 || !clear(x, z, 1)) continue;
      const nx = -(bz - az) / l, nz = (bx - ax) / l, ry = Math.atan2(-nz, nx);
      A.beam(x, z, ry, Math.max(1.35, field.at(x, z) - 0.05));
    }
  }
  const halls = [];
  if (brick) for (let j = 0; j < plan.n; j++) for (let a = 0; a < plan.n; a++) if (plan.cell[j * plan.n + a] === WAY) halls.push([plan.x0 + (a + 0.5) * C, plan.x0 + (j + 0.5) * C]);
  if (!brick) for (const [ax, az, bx, bz] of plan.ways) halls.push([(ax + bx) / 2, (az + bz) / 2]);
  const free = shuffled(halls).filter(([x, z]) => clear(x, z, 2.5) && field.at(x, z) > 1);
  for (const [x, z] of free.slice(0, 3)) if (brick) { const e = plan.edges.find(w => Math.abs(w.x - x) + Math.abs(w.z - z) < C / 2 + 0.1 && w.side !== 2); if (e) { A.prop('d-torch_mounted', e.x + e.nx * 0.02, e.z + e.nz * 0.02, 1, FACE[e.side], {y: 1.5}); A.light(e.x + e.nx * 0.6, 1.9, e.z + e.nz * 0.6, {i: 10, size: 1.7, c: T.light}); } }
  if (T.fungus) for (const [x, z] of free.slice(0, 4)) { const s = field.slope(x, z), d = field.at(x, z); A.fungus(x - s.x * (d - 0.5), z - s.z * (d - 0.5), T.fungus); }
  const beat = free.slice(-2);
  if (beat.length === 2) A.enemy(tier > 1 && chance() < 0.4 ? 'runner' : 'minion', ...beat[0], {state: 'patrol', to: beat[1], roams: true});
  if (tier > 1 && free.length > 6 && chance() < 0.6) A.enemy('minion', ...free[3], {state: 'under'});

  // loose things underfoot
  for (let n = 0; n < 60 * (T.litter || 1); n++) {
    const x = rand(plan.bounds.x0, plan.bounds.x1), z = rand(plan.bounds.z0, plan.bounds.z1);
    if (field.at(x, z) < 0.35 || !A.free(x, z, 0.3)) continue;
    const name = pick(T.loose);
    if (name === 'd-rubble_half') A.litter(name, x, z, 0.11);
    else A.litter(name, x, z, (T.small && T.small[name]) || (/^m-rock/.test(name) ? rand(1.4, 3) : /skull/.test(name) ? 0.5 : 0.85));
  }
}
