// What the village needs from out there: how it looks lying about, in your hands, and standing in the village.
import {THREE, prop, tinted} from './core.js';

const flat = color => new THREE.MeshLambertMaterial({color, flatShading: true});
const M = {rope: flat('#a98a5c'), coal: flat('#2b2930'), salt: flat('#dfe6ee'), rune: flat('#8fb2cf'), runeLit: new THREE.MeshBasicMaterial({color: '#cfeaff'}), bronze: flat('#a5793f'), dark: flat('#3a2a1c'), stone: flat('#8d8a86'), wood: flat('#6f4c32'), iron: flat('#6a6f78'), horn: flat('#d8c7a2'), pale: flat('#b9c4d2')};
const own = o => { o.traverse(m => { m.userData.shared = true; }); return o; };   // the shapes are used again and again
const G = (...kids) => { const g = new THREE.Group(); g.add(...kids); return g; };
const mesh = (geo, mat, x = 0, y = 0, z = 0, s = 1, rx = 0, ry = 0, rz = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.set(rx, ry, rz); if (Array.isArray(s)) m.scale.set(...s); else m.scale.setScalar(s); return m; };
const put = (name, x, y, z, s, ry = 0, rz = 0, tint) => { const o = prop(name, s); o.position.set(x, y, z); o.rotation.set(0, ry, rz); if (tint) o.traverse(m => { if (m.isMesh) m.material = tinted(m.material, tint); }); return o; };

const coil = new THREE.TorusGeometry(0.34, 0.09, 6, 12).rotateX(Math.PI / 2), lump = new THREE.IcosahedronGeometry(0.34, 0), slab = new THREE.CylinderGeometry(0.34, 0.42, 0.95, 5), mark = new THREE.BoxGeometry(0.05, 0.34, 0.03);
const bell = new THREE.LatheGeometry([[0.02, 1.0], [0.16, 0.98], [0.26, 0.88], [0.32, 0.62], [0.4, 0.3], [0.56, 0.06], [0.6, 0], [0.5, 0], [0.32, 0.3]].map(([x, y]) => new THREE.Vector2(x, y)), 14);
const wheel = new THREE.CylinderGeometry(0.85, 0.85, 0.3, 16), hub = new THREE.CylinderGeometry(0.17, 0.17, 0.32, 8), groove = new THREE.BoxGeometry(0.62, 0.02, 0.05);
const bar = new THREE.CylinderGeometry(0.06, 0.06, 1, 6), drum = new THREE.CylinderGeometry(0.3, 0.3, 0.9, 10), rim = new THREE.TorusGeometry(0.42, 0.06, 5, 12), ball = new THREE.SphereGeometry(0.12, 8, 6);
const screw = new THREE.CylinderGeometry(0.13, 0.13, 1.3, 8), thread = new THREE.TorusGeometry(0.15, 0.035, 4, 12).rotateX(Math.PI / 2), plate = new THREE.CylinderGeometry(0.5, 0.5, 0.14, 10);
const hornGeo = (() => {   // bent, and wider toward the mouth
  const path = new THREE.CatmullRomCurve3([[0, 0, 0], [0.25, 0.06, 0], [0.55, 0.24, 0], [0.78, 0.55, 0]].map(p => new THREE.Vector3(...p))), g = new THREE.TubeGeometry(path, 10, 1, 8, false), pos = g.attributes.position, v = new THREE.Vector3(), c = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) { const u = Math.floor(i / 9) / 10; path.getPointAt(Math.min(1, u), c); v.fromBufferAttribute(pos, i).sub(c).multiplyScalar(0.05 + 0.15 * u * u); pos.setXYZ(i, c.x + v.x, c.y + v.y, c.z + v.z); }
  g.computeVertexNormals(); return g;
})();

// a heap of it, where it can be taken
const HEAPS = {
  iron: () => G(put('m-crate_open', 0, 0, 0, 5.4, 0.3), put('d-keyring_hanging', 0.15, 0.45, 0.1, 0.7, 0.4, 1.3), put('d-sword_shield_broken', 0.55, 0.1, 0.35, 0.5, 0.6, 1.2)),
  linen: () => G(put('d-bed_floor', 0, 0, 0, 0.5, 0.5, 0, '#e9e2d2'), put('d-bed_floor', 0.1, 0.2, 0.05, 0.44, 1.5, 0, '#d9d2c4')),
  wax: () => G(put('h-candle_melted', -0.3, 0, 0, 1.25, 0.2), put('h-candle_triple', 0.35, 0, 0.1, 1.05, 1.1), put('h-candle_thin', 0.05, 0, 0.42, 1, 0)),
  glass: () => G(put('d-bottle_A_green', -0.25, 0, 0, 0.75), put('d-bottle_B_brown', 0.25, 0, 0.1, 0.7, 1), put('d-bottle_A_green', 0.05, 0, -0.32, 0.85, 2), put('d-bottle_A_green', 0.1, 0.16, 0.45, 0.6, 0.5, 1.5)),
  seed: () => G(put('m-sack', -0.2, 0, 0, 7.5, 0.4), put('m-sack', 0.45, 0, 0.15, 6, 2)),
  rope: () => G(...[0, 1, 2, 3].map(i => mesh(coil, M.rope, (i % 2) * 0.05, 0.09 + i * 0.15, 0, 1.25 - i * 0.05, 0, i)), mesh(coil, M.rope, 0.6, 0.09, 0.3, 0.8)),
  coal: () => G(...[[0, 0.2, 0, 1.3], [0.45, 0.14, 0.15, 0.9], [-0.4, 0.15, 0.2, 1], [0.1, 0.12, 0.45, 0.8], [0.05, 0.5, 0.05, 0.8]].map(([x, y, z, s], i) => mesh(lump, M.coal, x, y, z, s, i, i * 2, i * 3))),
  salt: () => G(...[[0, 0.2, 0, 1.2], [0.45, 0.14, 0.15, 0.9], [-0.42, 0.15, 0.2, 1], [0.1, 0.5, 0.05, 0.75]].map(([x, y, z, s], i) => mesh(lump, M.salt, x, y, z, s, i + 1, i * 2, i * 3))),
  rune: () => G(mesh(slab, M.rune, 0, 0.45, 0, 1.1, 0.12, 0.4, 0.08), mesh(mark, M.runeLit, 0.02, 0.62, 0.43, 1, 0.1, 0.06, 0.5), mesh(mark, M.runeLit, 0.02, 0.62, 0.43, 1, 0.1, 0.06, -0.5), mesh(lump, M.rune, 0.6, 0.14, 0.25, 0.7)),
};
export const heap = id => own(HEAPS[id]());
// one piece of it, on the ground or thrown up
const BITS = {
  iron: () => put('d-keyring_hanging', 0, 0, 0, 0.7), linen: () => put('d-bed_floor', 0, 0, 0, 0.24, 0, 0, '#e9e2d2'), wax: () => put('h-candle', 0, 0, 0, 0.8), glass: () => put('d-bottle_A_green', 0, 0, 0, 0.7), seed: () => put('m-sack', 0, 0, 0, 5),
  rope: () => G(mesh(coil, M.rope, 0, 0.1, 0, 0.9), mesh(coil, M.rope, 0, 0.24, 0, 0.8)), coal: () => mesh(lump, M.coal, 0, 0.25, 0, 0.95), salt: () => mesh(lump, M.salt, 0, 0.25, 0, 0.95), rune: () => G(mesh(slab, M.rune, 0, 0.35, 0, 0.7), mesh(mark, M.runeLit, 0, 0.45, 0.28, 0.7, 0.1, 0, 0.5)),
};
export const bit = id => own(BITS[id]());
// the heavy ones
const BIG = {
  press: () => G(mesh(screw, M.wood, 0, 0.75, 0), ...[0, 1, 2, 3, 4, 5].map(i => mesh(thread, M.iron, 0, 0.28 + i * 0.18, 0)), mesh(plate, M.wood, 0, 0.1, 0), mesh(bar, M.iron, 0, 1.36, 0, [1, 1.15, 1], 0, 0, Math.PI / 2), mesh(ball, M.iron, -0.58, 1.36, 0), mesh(ball, M.iron, 0.58, 1.36, 0)),
  bell: () => G(mesh(bell, M.bronze, 0, 0.12, 0, 1.15), mesh(ball, M.dark, 0, 0.12, 0, 1.2), mesh(bar, M.wood, 0, 1.32, 0, [1.4, 1, 1.4], 0, 0, Math.PI / 2)),
  millstone: () => G(mesh(wheel, M.stone, 0, 0.85, 0, 1, Math.PI / 2 - 0.16), mesh(hub, M.dark, 0, 0.85, 0.01, 1, Math.PI / 2 - 0.16), ...[0, 1, 2, 3, 4, 5].map(i => { const a = i / 6 * Math.PI * 2, m = mesh(groove, M.dark, Math.cos(a) * 0.5, 0.85 + Math.sin(a) * 0.5, 0.155 - Math.sin(a) * 0.08, 1, -0.16 + Math.PI / 2, 0, 0); m.rotation.set(Math.PI / 2 - 0.16, 0, 0); m.rotateY(-a); return m; })),
  winch: () => G(mesh(drum, M.wood, 0, 0.62, 0, 1, 0, 0, Math.PI / 2), mesh(rim, M.iron, -0.5, 0.62, 0, 1, 0, Math.PI / 2), mesh(rim, M.iron, 0.5, 0.62, 0, 1, 0, Math.PI / 2), mesh(coil, M.rope, -0.15, 0.62, 0, 0.98, 0, 0, Math.PI / 2), mesh(coil, M.rope, 0.05, 0.62, 0, 0.98, 0, 0, Math.PI / 2), mesh(bar, M.iron, 0.72, 0.62, 0, [1, 0.42, 1], 0, 0, Math.PI / 2), mesh(bar, M.iron, 0.9, 0.42, 0, [1, 0.45, 1]), ...[-0.62, 0.62].flatMap(x => [mesh(bar, M.wood, x, 0.3, 0.22, [1.6, 0.8, 1.6], 0.5), mesh(bar, M.wood, x, 0.3, -0.22, [1.6, 0.8, 1.6], -0.5)])),
  horn: () => G(mesh(hornGeo, M.horn, -0.45, 0.3, 0, 1.25), mesh(rim, M.bronze, 0.47, 0.93, 0, [0.6, 0.6, 0.6], 0.2, Math.PI / 2 - 0.2, 0), mesh(ball, M.bronze, -0.47, 0.3, 0, 0.7)),
  first: () => G(mesh(slab, M.pale, 0, 0.75, 0, [1.35, 1.6, 0.8], -0.06), ...[[0, 1.05, 0.7], [0, 0.8, -0.7], [0, 0.8, 0.7], [0, 0.55, 0]].map(([x, y, r]) => mesh(mark, M.runeLit, x, y, 0.36, 1, -0.06, 0, r))),
};
export function burden(id, s = 1) { const g = own(BIG[id]()); g.scale.setScalar(s); return g; }
