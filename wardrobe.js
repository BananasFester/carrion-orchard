// What the carver looks like in what is worn. Every piece is cut from one of the characters in m/: they all hang on the same bones,
// so a sleeve from one fits the shoulder of another. Only the colours are new, and they are painted on the corners of the model:
// the pictures in m/ stay as they are.
import {THREE, V3, CHARS, PROPS, clamp, glow} from './core.js';
import {WEAPONS} from './items.js';

/* ---------- patterns ---------- */
// A colour sheet has 8 columns and 4 rows of ramps, light above dark. The square a triangle is painted from says what it is made of.
// name: [character, part, {square: stuff}, {keep: the stretch to keep, edge: the stretch that is an edge, wider: how much wider,
// press: a hand that flattens what sticks out}]. Arm and Leg mean both of them. A stretch runs along the arm, or upward from
// the ground for the rest. 'own' keeps the colours of the sheet, so where nothing is worn the carver looks as always
const crest = (p, what) => { if (what === 'trim') p.y = Math.min(p.y, 2.4 - 0.75 * p.x * p.x - 0.55 * p.z * p.z); };   // the plume of the helmet, down to a seam
const knot = (p, what) => {   // the hair tied at the back, into the round of the head
  const y = p.y - 1.7, far = Math.hypot(p.x / 0.5, y / 0.5, p.z / 0.49);
  if (what === 'hair' && p.z < -0.2 && far > 1) p.set(p.x / far, 1.7 + y / far, p.z / far);
};
const CUTS = {
  face:     ['hero', 'Head_Hooded', {0: 'own', 1: 'own', 2: 'own'}],
  hood:     ['hero', 'Head_Hooded', {9: 'own'}],
  tunic:    ['hero', 'Body', {8: 'own', 9: 'own', 3: 'own', 5: 'own', 6: 'own', 15: 'own'}],
  sleeves:  ['hero', 'Arm', {8: 'own', 5: 'own', 9: 'own'}],
  cape:     ['hero', 'Cape', {9: 'own'}],
  gloves:   ['hero', 'Arm', {21: 'own'}],
  trousers: ['hero', 'Leg', {15: 'own'}],
  shoes:    ['hero', 'Leg', {0: 'own', 19: 'own'}],
  // heads
  bare:     ['mage', 'Head', {0: 'own', 1: 'hair', 2: 'own', 9: 'hair'}, {press: knot}],
  peak:     ['runner', 'Hood', {18: 'cloth'}, {edge: [0, 1.34]}],
  helm:     ['knight', 'Helmet', {3: 'cloth', 7: 'trim'}, {press: crest}],
  // bodies
  stiff:    ['knight', 'Body', {3: 'cloth', 7: 'trim', 6: 'belt', 8: 'under', 9: 'under', 10: 'metal', 15: 'legs'}],
  buttoned: ['mage', 'Body', {8: 'cloth', 4: 'trim', 3: 'metal', 5: 'belt', 15: 'legs'}],
  pouch:    ['mage', 'Body', {18: 'belt', 16: 'trim'}],
  torn:     ['caster', 'Body', {18: 'cloth', 21: 'under', 3: 'metal', 7: 'legs'}],
  mantle:   ['minion', 'Cloak', {5: 'cloth'}],
  back:     ['hero', 'Cape', {9: 'cape'}],
  // arms and hands
  plain:    ['mage', 'Arm', {8: 'cloth', 4: 'trim'}],
  plated:   ['knight', 'Arm', {3: 'cloth', 7: 'trim', 4: 'under'}, {keep: [0, 0.5]}],
  lining:   ['hero', 'Arm', {8: 'under', 9: 'under'}, {keep: [0.42, 0.7]}],
  mitts:    ['hero', 'Arm', {21: 'cloth'}, {edge: [0, 0.72]}],
  fingers:  ['mage', 'Arm', {8: 'cloth', 4: 'trim', 15: 'cloth', 23: 'cloth'}, {keep: [0.62, 1], wider: 1.07}],   // wider than the sleeve it ends in
  gauntlet: ['knight', 'Arm', {3: 'metal', 7: 'trim', 6: 'cloth'}, {keep: [0.5, 1], wider: 1.12}],
  // feet
  tall:     ['mage', 'Leg', {19: 'cloth'}, {edge: [0.27, 1]}],
  soft:     ['barbarian', 'Leg', {10: 'trim', 19: 'cloth'}, {keep: [0, 0.27]}],
  iron:     ['knight', 'Leg', {3: 'cloth', 7: 'trim'}, {keep: [0, 0.3]}],
};
// Small things nobody in m/ wears, turned on a lathe: [stuff, bone, sides, [radius, height] from the top down, where it sits]
const ON_BRIM = {z: 0.55}, AT_BELT = {x: 0.17, z: 0.37};
const TURNED = {
  hat:    [['cloth', 'head', 11, [[0, 2.38], [0.2, 2.36], [0.36, 2.27], [0.46, 2.12], [0.5, 1.99]]], ['trim', 'head', 11, [[0.5, 2.0], [0.525, 1.99], [0.53, 1.9], [0.5, 1.88]]],
    ['cloth', 'head', 11, [[0.5, 1.91], [0.6, 1.885], [0.7, 1.83], [0.69, 1.79], [0.6, 1.83], [0.42, 1.86]]]],
  candle: [['clay', 'head', 7, [[0, 1.99], [0.08, 1.97], [0.12, 1.9], [0.125, 1.83]], ON_BRIM], ['wax', 'head', 7, [[0, 2.2], [0.055, 2.19], [0.062, 1.95]], ON_BRIM], ['flame', 'head', 5, [[0, 2.42], [0.04, 2.31], [0.045, 2.26], [0, 2.2]], ON_BRIM]],
  patch:  [['blood', 'spine', 4, [[0, 0.02], [0.1, 0.02], [0.1, 0]], {x: -0.19, y: 0.9, z: 0.285, tilt: 1.35, turn: -0.55}], ['blood', 'lowerarm.l', 4, [[0, 0.025], [0.1, 0.02], [0.1, 0]], {x: 0.5, y: 1.2, turn: 0.5}]],
  foot:   [['gold', 'hips', 6, [[0, 0.53], [0.04, 0.52], [0.04, 0.47]], AT_BELT], ['fur', 'hips', 6, [[0.03, 0.48], [0.035, 0.42], [0.06, 0.36], [0, 0.31]], AT_BELT]],
  wax_:   [['wax', 'hips', 7, [[0, 0.52], [0.075, 0.5], [0.075, 0.46], [0, 0.46]], AT_BELT], ['metal', 'hips', 7, [[0.062, 0.47], [0.067, 0.35], [0, 0.34]], AT_BELT]],
  coin:   [['gold', 'hips', 9, [[0, 0.025], [0.075, 0.02], [0.085, 0], [0, -0.01]], {...AT_BELT, y: 0.43, tilt: 1.4}]],
  thread: [['wood', 'hips', 7, [[0, 0.53], [0.065, 0.53], [0.065, 0.5], [0, 0.5]], AT_BELT], ['blood', 'hips', 7, [[0.052, 0.51], [0.052, 0.37]], AT_BELT], ['wood', 'hips', 7, [[0, 0.38], [0.065, 0.38], [0.065, 0.35], [0, 0.35]], AT_BELT]],
  tooth:  [['wax', 'hips', 6, [[0, 0.52], [0.05, 0.5], [0.062, 0.45], [0.035, 0.38], [0, 0.32]], AT_BELT]],
  wick:   [['black', 'hips', 6, [[0, 0.47], [0.045, 0.46], [0.05, 0.33], [0, 0.33]], AT_BELT], ['flame', 'hips', 5, [[0, 0.6], [0.03, 0.52], [0, 0.47]], AT_BELT]],
};

/* ---------- colours ---------- */
// stuff: [in the light, in the dark]. A piece may name its own
const COMMON = {metal: ['#a9b7be', '#5b6268'], belt: ['#a8664b', '#6d3426'], legs: ['#b26e51', '#7d3c2c'], hair: ['#8a543f', '#35190f'], clay: ['#8a7358', '#54432f'], wax: ['#f2e9d3', '#b8a988'], flame: ['#fff0b8', '#ffc14f'],
  blood: ['#d9503c', '#7c1d14'], gold: ['#ffc14f', '#b5601c'], fur: ['#a8744a', '#4f311d'], wood: ['#93633b', '#432a18'], black: ['#4d4754', '#2f2b35']};
const EDGES = [null, ['#8d9a74', '#47523a'], ['#74849f', '#343e52'], ['#cf9f4f', '#6e4519']];   // how rare it is shows at its edges, unless it is one of a kind
// over: how far up the arm these gloves go. The sleeve ends there
export const LOOKS = {
  burial:  {cuts: ['face', 'peak'], cloth: ['#6c6864', '#2d2a29'], trim: ['#5a5653', '#262423']},
  cowl:    {cuts: ['face', 'helm'], cloth: ['#5f4230', '#281a12'], trim: ['#6e523c', '#3a281b']},
  lampcap: {cuts: ['bare', 'hat', 'candle'], cloth: ['#52402f', '#251b13'], trim: ['#33261c', '#1b130d'], belt: ['#4a3426', '#2b1d15'], glow: ['head', 0, 2.32, 0.55, 0.9]},
  carver:  {cuts: ['stiff', 'plated', 'lining', 'back'], cloth: ['#5b4032', '#261812'], trim: ['#745540', '#3d2a1f'], under: ['#3b2a20', '#1d140f'], cape: ['#45261f', '#1c0e0b'], stain: [[0.16, 0.95, 0.3, 0.26], [-0.2, 0.7, 0.28, 0.2], [-0.36, 1.2, 0, 0.16], [0.1, 0.45, -0.36, 0.4]]},
  shroud:  {cuts: ['torn', 'plain', 'back', 'mantle'], cloth: ['#aca189', '#655b48'], under: ['#7d735e', '#4c4435'], legs: ['#4c4435', '#2b261d'], cape: ['#a39880', '#5d5443'], trim: ['#c4b99f', '#7d725b']},
  drover:  {cuts: ['buttoned', 'pouch', 'plain', 'back', 'mantle'], cloth: ['#5d4a36', '#291e15'], trim: ['#7d674b', '#433423'], cape: ['#503f2e', '#211912']},
  elias:   {cuts: ['buttoned', 'plain', 'back', 'patch'], cloth: ['#4d6440', '#203019'], trim: ['#b3a688', '#6f6450'], metal: ['#e3d8c1', '#a3977d'], cape: ['#425a37', '#1b2a17'], only: true},
  butcher: {cuts: ['mitts'], cloth: ['#8c2b1f', '#3f0e0a'], trim: ['#651d15', '#310b08']},
  thin:    {cuts: ['fingers'], cloth: ['#67625f', '#322f2d'], trim: ['#7d7875', '#48443f']},
  digger:  {cuts: ['gauntlet'], over: 0.5, cloth: ['#7d5334', '#3d2616'], metal: ['#5f4129', '#2f1f13'], trim: ['#8d939c', '#4c525b']},
  walker:  {cuts: ['tall'], cloth: ['#64402a', '#2c1a10'], trim: ['#85593a', '#4a2f1d']},
  felt:    {cuts: ['soft'], cloth: ['#67625f', '#2f2c2b'], trim: ['#b3a78e', '#756a54']},
  hob:     {cuts: ['iron'], cloth: ['#4a515b', '#1f2328'], trim: ['#8a929d', '#474e58']},
  foot: {cuts: ['foot']}, wax: {cuts: ['wax_']}, coin: {cuts: ['coin']}, thread: {cuts: ['thread']}, tooth: {cuts: ['tooth']}, wick: {cuts: ['wick']},
};
const OWN = {hood: ['face', 'hood'], coat: ['tunic', 'sleeves', 'cape'], gloves: ['gloves'], boots: ['shoes'], charm: []};
const PLACES = Object.keys(OWN);

/* ---------- the scissors ---------- */
const cuttings = {};
const blank = () => ({pos: [], nor: [], uv: [], bone: [], weight: [], shade: [], stuff: [], index: []});
const skeletonOf = who => { let s = null; CHARS[who].scene.traverse(o => { if (o.isSkinnedMesh && !s) s = o.skeleton; }); return s; };
const boneName = n => n.replace('.', '');   // the loader drops the dots
const within = (v, stretch) => !stretch || (v >= stretch[0] && v <= stretch[1]);
const cut = name => cuttings[name] || (cuttings[name] = TURNED[name] ? turned(TURNED[name]) : snip(...CUTS[name]));

function snip(who, part, stuff, {keep, edge, wider = 1, press} = {}) {
  const out = blank(), bones = skeletonOf(who), called = new RegExp('_' + part + '(Left|Right)?$'), p = new V3(), n = new V3();
  CHARS[who].scene.traverse(o => {
    if (!o.isMesh || !called.test(o.name)) return;
    const {position, normal, uv, skinIndex, skinWeight} = o.geometry.attributes, ix = o.geometry.index.array, seen = new Map();
    // a cape or a helmet hangs from one bone: give it the place it has on the body, and that bone alone
    const bone = o.isSkinnedMesh ? -1 : bones.bones.indexOf(o.parent), m = new THREE.Matrix4(), turn = new THREE.Matrix3();
    if (bone >= 0) { m.compose(o.position, o.quaternion, o.scale).premultiply(bones.boneInverses[bone].clone().invert()); turn.getNormalMatrix(m); }
    for (let t = 0; t < ix.length; t += 3) {
      const corners = [ix[t], ix[t + 1], ix[t + 2]], mean = f => corners.reduce((s, i) => s + f(i), 0) / 3;
      const at = part === 'Arm' ? Math.abs(mean(i => position.getX(i))) : mean(i => p.fromBufferAttribute(position, i).applyMatrix4(m).y);
      let what = stuff[Math.floor(mean(i => uv.getX(i)) * 8) + 8 * Math.floor(mean(i => uv.getY(i)) * 4)];
      if (!what || !within(at, keep)) continue;
      if (edge && within(at, edge)) what = 'trim';
      for (const i of corners) {
        const key = i + what;
        if (!seen.has(key)) {
          seen.set(key, out.shade.length);
          p.fromBufferAttribute(position, i).applyMatrix4(m); n.fromBufferAttribute(normal, i);
          if (bone >= 0) n.applyMatrix3(turn).normalize();
          if (wider > 1) { p.y = 1.1 + (p.y - 1.1) * wider; p.z *= wider; }   // around the middle of the arm
          if (press) press(p, what);
          out.pos.push(p.x, p.y, p.z); out.nor.push(n.x, n.y, n.z); out.uv.push(uv.getX(i), uv.getY(i));
          out.shade.push(clamp((uv.getY(i) * 4 % 1 - 0.08) / 0.84, 0, 1)); out.stuff.push(what);   // the outermost edge of a ramp is never used
          for (let k = 0; k < 4; k++) { out.bone.push(bone < 0 ? skinIndex.getComponent(i, k) : k ? 0 : bone); out.weight.push(bone < 0 ? skinWeight.getComponent(i, k) : k ? 0 : 1); }
        }
        out.index.push(seen.get(key));
      }
    }
  });
  return out;
}
function turned(list) {
  const out = blank(), names = skeletonOf('hero').bones.map(b => b.name);
  for (const [stuff, bone, sides, line, {x = 0, y = 0, z = 0, tilt = 0, turn = 0} = {}] of list) {
    const round = new THREE.LatheGeometry([...line].reverse().map(([r, h]) => new THREE.Vector2(r, h)), sides, 0.4), g = round.toNonIndexed(), top = line[0][1], tall = top - line[line.length - 1][1] || 1, shade = [];
    for (let i = 0; i < g.attributes.position.count; i++) shade.push(clamp((top - g.attributes.position.getY(i)) / tall, 0, 1));
    g.rotateX(tilt).rotateY(turn).translate(x, y, z).computeVertexNormals();
    out.index.push(...shade.map((_, i) => out.shade.length + i));
    out.pos.push(...g.attributes.position.array); out.nor.push(...g.attributes.normal.array); out.shade.push(...shade);
    for (const _ of shade) { out.stuff.push(stuff); out.uv.push(0, 0); out.bone.push(names.indexOf(boneName(bone)), 0, 0, 0); out.weight.push(1, 0, 0, 0); }
    round.dispose(); g.dispose();
  }
  return out;
}

/* ---------- the needle ---------- */
const WHITE = [7.4 / 8, 2.012 / 4];   // the white end of the grey ramp on the hero's sheet: painted corners show their own colour there
const tint = new THREE.Color(), other = new THREE.Color(), BLOOD = '#400c08';
function sew(looks) {
  const all = {position: [3, []], normal: [3, []], uv: [2, []], color: [3, []], skinIndex: [4, []], skinWeight: [4, []]}, index = [];
  const put = (name, list) => { const to = all[name][1]; for (const v of list) to.push(v); };
  const end = Math.min(...looks.map(l => l.over || 9)), sleeve = name => CUTS[name] && CUTS[name][1] === 'Arm';
  for (const look of looks) for (const name of look.cuts) {
    const c = cut(name), base = all.position[1].length / 3;
    put('position', c.pos); put('normal', c.nor); put('skinIndex', c.bone); put('skinWeight', c.weight);
    for (let t = 0; t < c.index.length; t += 3) {
      const corners = c.index.slice(t, t + 3);
      if (look.over || !sleeve(name) || corners.every(i => Math.abs(c.pos[i * 3]) < end + 0.05)) index.push(...corners.map(i => base + i));
    }
    c.shade.forEach((dark, i) => {
      if (c.stuff[i] === 'own') { put('uv', [c.uv[i * 2], c.uv[i * 2 + 1]]); put('color', [1, 1, 1]); return; }
      const [a, b] = look[c.stuff[i]] || COMMON[c.stuff[i]] || look.cloth;
      tint.set(a).lerp(other.set(b), dark);
      for (const [x, y, z, r] of look.stain || []) tint.lerp(other.set(BLOOD), 0.85 * clamp(1.3 - Math.hypot(c.pos[i * 3] - x, c.pos[i * 3 + 1] - y, c.pos[i * 3 + 2] - z) / r, 0, 1));
      put('uv', WHITE); put('color', [tint.r, tint.g, tint.b]);
    });
  }
  const g = new THREE.BufferGeometry();
  for (const [name, [size, list]] of Object.entries(all)) g.setAttribute(name, new THREE.BufferAttribute(name === 'skinIndex' ? new Uint16Array(list) : new Float32Array(list), size));
  g.setIndex(index);
  return g;
}

/* ---------- getting dressed ---------- */
const lookOf = (place, g) => {
  const look = g && LOOKS[g.base];
  if (!look) return {cuts: OWN[place]};
  return look.only || !EDGES[g.rarity] ? look : {...look, trim: EDGES[g.rarity]};
};
// The model's own parts make way for one body that is cut to what is worn. Call it again whenever that changes
export function clothe(actor, worn) {
  const key = PLACES.map(s => (worn[s] ? worn[s].base + worn[s].rarity : '-')).join(' ');
  if (actor.wears === key) return;
  actor.wears = key;
  const looks = PLACES.map(s => lookOf(s, worn[s])), shape = sew([{cuts: ['trousers']}, ...looks]);
  if (actor.body) { actor.body.geometry.dispose(); actor.body.geometry = shape; }
  else {
    const old = [];
    actor.root.traverse(o => { if (o.isMesh && !/^Knife/.test(o.name)) old.push(o); });
    const first = old.find(o => o.isSkinnedMesh), mat = actor.mat.clone();
    mat.vertexColors = true;
    actor.body = new THREE.SkinnedMesh(shape, mat);
    actor.body.name = 'Carver';
    actor.body.boundingSphere = new THREE.Sphere(new V3(0, 1, 0), 3.2);
    first.parent.add(actor.body);
    actor.body.bind(first.skeleton, first.bindMatrix);
    for (const o of old) { o.parent.remove(o); if (o.isSkinnedMesh && o !== first) o.skeleton.dispose(); }
  }
  if (actor.flame) { actor.flame.parent.remove(actor.flame); actor.flame.material.dispose(); actor.flame = null; }
  const lit = looks.find(l => l.glow);
  if (lit) {
    const [on, x, y, z, size] = lit.glow, i = actor.body.skeleton.bones.findIndex(b => b.name === boneName(on)), at = new V3(x, y, z).applyMatrix4(actor.body.skeleton.boneInverses[i]);
    actor.flame = glow(at.x, at.y, at.z, size);
    actor.body.skeleton.bones[i].add(actor.flame);
  }
}
// put a weapon in its hand. Returns the thing it holds: plain knives are part of the model
export function arm(actor, weapon) {
  const def = weapon ? WEAPONS[weapon.base] : WEAPONS.knives, hand = actor.bone('handslotr');
  for (const n of ['Knife', 'Knife_Offhand']) { const o = actor.bone(n); if (o) o.visible = !def.model; }
  if (actor.holds) { actor.holds.parent.remove(actor.holds); actor.holds = null; }
  if (def.model && hand && PROPS[def.model]) {
    actor.holds = PROPS[def.model].clone(true);
    actor.holds.traverse(o => { o.userData.shared = true; });
    hand.add(actor.holds);
  }
  return actor.holds;
}
