// The three places further out, laid out by hand in the same way as the first three (areas.js says what the words mean).
const asleep = {state: 'sleep'}, under = {state: 'under'};
const guard = face => ({state: 'guard', face}), post = face => ({state: 'still', face}), walks = (x, z) => ({state: 'patrol', to: [x, z]});

const quarry = {
  id: 'quarry', name: 'The Low Quarry', tier: 3,
  blurb: 'Every stone in the village came out of this hole. They stopped digging the day something dug back.',
  yields: 'stone · iron · pit coal', finds: ['iron', 'coal', 'rope', 'linen', 'wax'],
  bounds: {x0: -48, x1: 48, z0: -52, z1: 46}, places: 14,
  doors: [{x: 0, z: 41, out: [0, 1.5], yaw: Math.PI}, {x: -45.6, z: 14, out: [-1.4, 0], yaw: Math.PI / 2, post: [0.2, -2.2]}, {x: 45.6, z: 10, out: [1.4, 0], yaw: -Math.PI / 2, post: [-0.2, -2.2]}],
  ways: [{to: 'gallery', x: 0, z: -34, look: 'mine', label: 'Go in'}, {to: 'gut', x: -36, z: -41, look: 'cave', label: 'Climb in'}, {to: 'powder', x: 39, z: -31, look: 'hatch', label: 'Go down'}],
  look: {base: '#4b4744', dark: '17,16,16', light: '122,116,108', tuft: 'rgba(120,112,92,.14)', tufts: 50},
  haze: 1.05, dark: '#0b0a0b', sky: {up: '#97a0b8', down: '#241c17', tint: '#c4cce6'},
  paint(g, map) {
    const road = 'rgba(176,166,150,.26)', track = 'rgba(166,156,140,.2)';
    map.path([[0, 46], [0, 24], [0, 12], [0, -4], [0, -26]], 3, road);
    map.path([[-48, 14], [-34, 4], [-24, 0], [-16, -12], [-6, -10]], 2.2, road); map.path([[48, 10], [34, 7], [24, 0], [16, -12], [6, -10]], 2.2, road);
    map.path([[-40, 12], [-39, 26], [-22, 34], [0, 34], [22, 34], [38, 26], [40, 12]], 1.8, track);
    map.path([[-38, 2], [-39, -14], [-36, -34]], 1.8, track); map.path([[38, 4], [40, -12], [38, -26]], 1.8, track); map.path([[-34, -36], [-16, -44], [16, -44], [36, -34]], 1.8, track);
    map.patch(0, -4, 15, 'rgba(6,6,8,.42)'); map.patch(0, -20, 13, 'rgba(6,6,8,.45)'); map.patch(38, 28, 8, 'rgba(8,8,10,.5)'); map.patch(-36, -38, 7, 'rgba(6,6,8,.45)');
    for (let i = 0; i < 26; i++) { const x = (i * 37 % 60) - 30, z = (i * 53 % 56) - 34; map.patch(x, z, 1.5 + i % 4, 'rgba(190,182,168,.09)'); }
  },
  build(A) {
    const r = A.rand;
    A.rim(['m-mountain_A', 'm-mountain_B', 'm-mountain_C', 'h-tree_dead_large'], 3.2);
    A.exit();
    // the terraces. Each step down took ten years
    A.ridge([[-30, 24], [-34, 9]]); A.ridge([[-34, -1], [-32, -17]]); A.ridge([[-30, -25], [-17, -37]]);
    A.ridge([[30, 24], [34, 13]]); A.ridge([[34, 1], [33, -15]]); A.ridge([[31, -23], [18, -37]]);
    A.ridge([[-22, 27], [-6, 28]]); A.ridge([[6, 28], [22, 27]]);
    A.ridge([[-16, 9], [-18, -7]], 0.8); A.ridge([[16, 9], [18, -7]], 0.8); A.ridge([[-14, -16], [-7, -19]], 0.8); A.ridge([[7, -19], [14, -16]], 0.8);
    A.some(9, [[-26, 14], [26, 12], [-24, -18], [24, -18], [-12, 20], [12, 20], [-42, -26], [43, -14], [-10, -46], [12, -48], [-26, 40], [28, 40], [-43, 36]].map(([x, z]) => () => A.node('stone', x, z)));
    A.some(3, [[-44, 4], [44, -4], [20, 38], [-20, -46]].map(([x, z]) => () => A.node('timber', x, z)));
    A.some(3, [[-26, -8], [26, -8], [-43, -46], [43, 40]].map(([x, z]) => () => A.node('bone', x, z)));
    A.slots([[-24, 6], [25, 4], [-12, 38], [12, 38], [-24, 34], [-42, -20], [42, -18], [-6, -46], [28, -45], [-24, -44], [42, 18]], 7);

    A.poi('ramp', "The Carters' Ramp", 0, 32, 6);
    for (const [x, z, ry] of [[-4.4, 33, 0.5], [5, 31.6, -0.7]]) A.prop('m-wheelbarrow', x, z, 7, ry, {r: 1}); A.prop('m-resource_stone', 7.4, 33.6, 4, 1, {r: 0.9});
    A.prop('h-post_lantern', -2.4, 30, 1.05, 0.4, {r: 0.25}); A.light(-2, 2.8, 30.6, {i: 12, size: 2.6}); A.remains(-7.4, 31, 1.2, {tonic: 1, c: [12, 22]});
    A.oneOf('ramp', [
      () => { A.enemy('shield', -1.6, 27, guard(0)); A.enemy('shield', 1.6, 27, guard(0)); A.enemy('archer', 0, 23.6, guard(0)); },
      () => { A.enemy('minion', -3, 29, under); A.enemy('minion', 2.6, 28.6, under); A.enemy('minion', 0, 26, under); A.enemy('mender', 4, 24, guard(0)); },
      () => { A.enemy('brute', 0, 26.4, guard(0)); A.enemy('runner', -8, 26, asleep); },
    ]);

    // thirty-one, and every night somebody lights them
    A.poi('lamps', 'The Lamp Line', 0, 18, 6.5);
    for (let i = 0; i < 31; i++) { const a = Math.PI * (0.08 + 0.84 * i / 30), x = Math.cos(a) * 14.5, z = 5 + Math.sin(a) * 14; if (Math.abs(x) < 1.4) continue; A.prop('h-lantern_standing', x, z, 0.8, i, {}); A.light(x, 0.8, z + 0.1, {i: 5, size: 1.1}); }
    A.prop('h-lantern_standing', -1.7, 19.4, 0.8, 0, {}); A.light(-1.7, 0.8, 19.5, {i: 5, size: 1.1}); A.prop('h-lantern_standing', 1.7, 19.4, 0.8, 0, {}); A.light(1.7, 0.8, 19.5, {i: 5, size: 1.1});
    A.note('lamps', 3.4, 16.4);
    A.oneOf('lamps', [
      () => { for (const x of [-6, -2, 2, 6]) A.enemy('minion', x, 14.6, guard(Math.PI)); },
      () => { A.enemy('husk', -5, 15, post(0)); A.enemy('husk', 5, 15, post(0)); A.enemy('husk', 0, 13.4, post(0)); },
    ]);

    A.poi('floor', 'The Cutting Floor', 0, -4, 7);
    for (const [x, z, s] of [[-7, -1, 4.6], [6.6, -2.4, 4.8], [-4.6, -8.6, 4.4], [7.4, 4, 4.2]]) A.prop('m-resource_stone', x, z, s, x, {r: 1});
    for (const [x, z] of [[-9, 4], [9.4, -7], [-10, -7.4], [3, -10]]) A.node('stone', x, z);
    A.find('iron', -3, 3.4); A.chest(0.4, -7.6, 0.1, {gear: 3, c: [20, 34]});
    A.oneOf('floor', [
      () => { A.enemy('brute', 0, -2.6, guard(0)); A.enemy('archer', -8.4, -10.6, guard(0.4)); A.enemy('archer', 8.4, -10.4, guard(-0.4)); },
      () => { for (const [x, z] of [[-4, -2], [0, -0.4], [4, -2.4], [-1.6, -5]]) A.enemy('minion', x, z, guard(r() * 6)); A.enemy('mender', 1, -10.6, guard(0)); },
      () => { A.enemy('shield', -2, 1, guard(0)); A.enemy('shield', 2, 1, guard(0)); A.enemy('caster', 0, -5.4, guard(0)); A.enemy('runner', -11, 0, walks(11, 1)); },
    ]);

    A.poi('winch', 'The Winch House', 0, -25, 6);
    A.prop('m-building_scaffolding', -6.4, -27.6, 3.4, 0.3, {box: [1.5, 1.5]}); A.prop('m-crate_B_big', 5.6, -26, 4, 0.3, {r: 0.8});
    A.prop('h-post_lantern', 3.6, -29.6, 1.1, -0.6, {r: 0.25}); A.light(3.2, 2.8, -29, {i: 14, size: 2.8}); A.note('gallery', -3.2, -24.4); A.find('rope', 7.6, -28);
    A.oneOf('winch', [
      () => { A.enemy('brute', 0, -25, guard(0)); A.enemy('shield', -3, -22.8, guard(0)); A.enemy('shield', 3, -22.8, guard(0)); },
      () => { A.enemy('mender', 0, -27.4, guard(0)); for (const x of [-3, 0, 3]) A.enemy('minion', x, -23.4, asleep); A.enemy('archer', 7, -23, guard(-0.4)); },
      () => { A.enemy('runner', -8, -23, walks(8, -23)); A.enemy('caster', 0, -26, guard(0)); A.enemy('brute', 9, -30.4, asleep); },
    ]);

    // the masons were from the village. They went home at dusk
    A.poi('masons', "The Masons' Row", -38, 30, 7);
    for (const [x, z, ry] of [[-43, 25.4, 0.2], [-38, 24.6, 0], [-33.4, 25.8, -0.2]]) A.prop('m-building_home_B', x, z, 3.6, ry, {box: [1.7, 1.7]});
    A.find('iron', -41, 29.6); A.trunk(-35.4, 29, 0.3, {s: [5, 9], c: [16, 28]}); A.prop('m-weaponrack', -44.4, 31.4, 5, 0.7, {r: 0.7}); A.light(-38, 1.6, 28, {i: 10, size: 2.2});
    A.oneOf('masons', [
      () => { A.enemy('archer', -43, 33, guard(0.3)); A.enemy('archer', -33, 33, guard(-0.3)); A.enemy('minion', -38, 31.4, asleep); },
      () => { A.enemy('shield', -38, 30.4, guard(0)); A.enemy('runner', -44, 36, walks(-32, 36)); A.enemy('mender', -38, 27.8, guard(0)); },
      () => { A.enemy('brute', -39.6, 32, asleep); A.enemy('minion', -35.6, 32, under); A.enemy('minion', -42, 33.4, under); },
    ]);

    // the others were not from the village. They slept here
    A.poi('bunks', "The Outside Men's Bunks", -40, -8, 7);
    for (let i = 0; i < 8; i++) A.prop('d-bed_floor', -44.6 + (i % 4) * 2.6, -11 + Math.floor(i / 4) * 4, 0.62, 0, {}); A.prop('d-box_stacked', -36.4, -11.6, 0.7, 0.2, {r: 0.9});
    A.find('linen', -44.4, -3.6); A.chest(-37, -5.4, -0.6, {gear: 3, c: [16, 30]}); A.light(-40.6, 1.2, -7.6, {i: 9, size: 2}); A.prop('h-candle_triple', -40.6, -8, 1.1, 0, {});
    A.oneOf('bunks', [
      () => { for (const [x, z] of [[-44, -8.6], [-41.6, -9], [-39, -6.4], [-43, -5]]) A.enemy('minion', x, z, asleep); A.enemy('mender', -38, -9.6, guard(0)); },
      () => { A.named(-41, -6); },
      () => { A.enemy('caster', -40, -11.4, guard(0)); A.enemy('caster', -44, -4, guard(1)); A.enemy('shield', -40.4, -4, guard(0)); },
    ]);

    A.poi('gut', 'The Gut', -36, -37, 6.5);
    for (const [x, z, s] of [[-42, -36, 3.4], [-30.4, -39.6, 3]]) A.prop('m-resource_stone', x, z, s, x, {r: 0.9}); A.find('coal', -40.4, -33.6);
    A.prop('h-post_skull', -33, -34.6, 1, 0.4, {r: 0.25}); A.prop('h-post_skull', -39.2, -34.4, 1, -0.4, {r: 0.25});
    A.oneOf('gut', [
      () => { A.enemy('runner', -37.8, -33.6, asleep); A.enemy('runner', -34.6, -32.6, asleep); A.enemy('runner', -40, -31, asleep); },
      () => { A.enemy('brute', -36, -33, guard(0)); A.enemy('archer', -31, -32, guard(-0.4)); },
      () => { for (const [x, z] of [[-37.6, -33.4], [-34.6, -33.6], [-36, -30.6]]) A.enemy('minion', x, z, under); A.enemy('mender', -41.4, -30.6, guard(0.4)); },
    ]);

    A.poi('store', 'The Powder Store', 39, -28, 6.5);
    A.run(33.6, -35.6, 44.6, -35.6); A.run(44.6, -35.6, 44.6, -28); A.prop('d-barrel_small_stack', 42.6, -33.6, 0.9, 0.4, {r: 0.9}); A.prop('d-barrel_large', 34.6, -33.4, 0.66, 0, {r: 0.65});
    A.prop('h-post_lantern', 34.4, -28.4, 1, 0.8, {r: 0.25}); A.light(35, 2.7, -28, {i: 12, size: 2.4}); A.find('iron', 42.8, -26.4);
    A.oneOf('store', [
      () => { A.enemy('shield', 37.4, -26.2, guard(0)); A.enemy('shield', 40.6, -26.2, guard(0)); A.enemy('archer', 34.4, -25, guard(0)); },
      () => { A.enemy('caster', 39, -25.6, guard(0)); A.enemy('runner', 33, -23, walks(44, -22.6)); A.enemy('minion', 42, -23, asleep); },
    ]);

    // what was of no use to anybody
    A.poi('spoil', 'The Spoil Heap', 38, 28, 7.5);
    for (const [n, x, z, s] of [['m-mountain_A', 41.6, 24.4, 2], ['m-mountain_C', 35, 24, 1.7], ['m-mountain_B', 43.4, 30.6, 1.6]]) A.prop(n, x, z, s, x, {r: s * 0.95});
    A.find('coal', 38.4, 25.6); A.find('coal', 34, 28.8); A.find('coal', 40.6, 32.6); A.coffin(37.4, 30, 0.8, A.lot({gear: 3}));
    A.oneOf('spoil', [
      () => { A.enemy('minion', 36, 27.6, under); A.enemy('minion', 39.4, 28.8, under); A.enemy('minion', 36.4, 32.6, under); A.enemy('minion', 41, 35, under); },
      () => { A.enemy('brute', 38, 33, guard(0)); A.enemy('caster', 33.4, 31.6, guard(0.4)); },
      () => { A.named(37.6, 33.4); },
    ]);

    // somebody cut a door into the rock. It does not lead anywhere, and it is worn from knocking
    A.poi('face', 'The Blind Face', 41, -4, 6);
    A.ridge([[38, -9.4], [46, -9]], 0.9); A.prop('d-wall_doorway', 41.6, -7.6, 0.8, 0, {sy: 0.7}); A.shrine(41.6, -3.6);
    A.prop('h-candle_triple', 39.4, -6, 1.1, 0.4); A.prop('h-candle_triple', 43.8, -6, 1.1, 1);
    A.oneOf('face', [
      () => { for (const x of [39.6, 41.6, 43.6]) A.enemy('minion', x, 0, guard(Math.PI)); },
      () => { A.enemy('mender', 41.6, -0.6, guard(Math.PI)); A.enemy('shield', 39, 1.6, guard(0)); A.enemy('shield', 44, 1.6, guard(0)); },
      () => {},
    ]);

    A.poi('cut', 'The Flooded Cut', 14, -44, 7);
    A.water(14, -45.4, 13, 7); A.prop('m-ladder', 9, -41, 4, 0.2, {r: 0.4}); A.find('rope', 18.4, -40.4); A.chest(22, -46, -1, {gear: 3, sure: 1, c: [22, 36], h: 1});
    A.oneOf('cut', [
      () => { A.enemy('archer', 6, -46, guard(0.6)); A.enemy('archer', 21.6, -42, guard(-0.6)); A.enemy('minion', 14, -40, asleep); },
      () => { A.enemy('runner', 6, -41, walks(22, -40)); A.enemy('shield', 14, -39.6, guard(0)); A.enemy('mender', 20.6, -49.4, guard(-0.4)); },
    ]);

    for (let i = 0; i < 260; i++) A.scatter(['m-rock_single_A', 'm-rock_single_B', 'm-rock_single_C', 'm-rock_single_D', 'h-bone_A'][i % 5], r() * 92 - 46, r() * 94 - 50, i % 5 === 4 ? 0.8 : 1.6 + r() * 2.4, r() * 6.3);
    for (let i = 0; i < 40; i++) A.wild(r() * 94 - 47, r() * 94 - 50, 0.7 + r() * 0.4);
  },
};

const lowmere = {
  id: 'lowmere', name: 'Lowmere', tier: 4,
  blurb: 'The next village along. Eleven winters ago they stopped drawing lots. The lamps are still lit.',
  yields: 'salt · glass · gear from better houses', finds: ['salt', 'glass', 'linen', 'rope', 'seed'],
  bounds: {x0: -48, x1: 48, z0: -50, z1: 46}, places: 14,
  doors: [{x: 0, z: 41, out: [0, 1.5], yaw: Math.PI}, {x: -45.6, z: 3, out: [-1.4, 0], yaw: Math.PI / 2, post: [0.2, -2.2]}, {x: 45.6, z: 3, out: [1.4, 0], yaw: -Math.PI / 2, post: [-0.2, -2.2]}],
  ways: [{to: 'reeve', x: 0, z: -21, look: 'steps', label: 'Go down'}, {to: 'icehouse', x: 35, z: -34, look: 'hatch', label: 'Go down'}, {to: 'well', x: 31, z: 25, look: 'well', label: 'Climb down'}],
  look: {base: '#3c3f42', dark: '11,13,18', light: '104,112,122', tuft: 'rgba(146,158,140,.2)', tufts: 90},
  haze: 0.95, dark: '#080b10', sky: {up: '#8fa6cc', down: '#1f1a1a', tint: '#bccfff'},
  paint(g, map) {
    const street = 'rgba(150,146,140,.28)', track = 'rgba(140,138,128,.2)';
    map.floor(-8, -9, 16, 14, '#43454a');
    map.path([[0, 46], [0, 6]], 3.2, street); map.path([[0, -8], [0, -17]], 3, street); map.path([[-48, 3], [-8, 2]], 3, street); map.path([[8, 2], [48, 3]], 3, street);
    map.path([[-30, 3], [-31, 20], [-28, 30]], 2, track); map.path([[30, 3], [31, 20]], 2, track); map.path([[-30, 2], [-33, -14], [-34, -28]], 2, track); map.path([[30, 2], [34, -14], [35, -29]], 2, track);
    map.path([[-32, -30], [-16, -38], [0, -37], [18, -38], [33, -30]], 1.8, track);
    map.patch(0, -26, 9, 'rgba(6,7,12,.5)'); map.patch(-34, -34, 9, 'rgba(170,190,210,.12)'); map.patch(35, -31, 7, 'rgba(150,180,210,.12)');
  },
  build(A) {
    const r = A.rand;
    A.rim(['h-tree_dead_large', 'h-tree_dead_medium', 'm-trees_B_small', 'h-tree_dead_large'], 1);
    A.exit();
    const house = (x, z, ry, lit, kind = 'A') => { A.prop('m-building_home_' + kind, x, z, 4.2, ry, {box: [2, 2]}); if (lit) A.light(x + Math.sin(ry) * 2.4, 1.7, z + Math.cos(ry) * 2.4, {i: 10, size: 2, c: '#ffc27a'}); };
    // the street from the south, and the one across
    for (const [x, z, ry, lit, k] of [[-7, 26, 0.9, 1, 'A'], [7, 24, -0.9, 0, 'B'], [-7.4, 17.4, 1.2, 0, 'B'], [7.6, 15.6, -1.1, 1, 'A'], [-16, -3, 0.2, 1, 'A'], [-23, -3.4, 0, 0, 'B'], [16, -3.2, -0.2, 0, 'A'], [23.4, -3, 0.1, 1, 'B'], [-15, 9, 0, 0, 'B'], [15.4, 9.4, 0, 1, 'A']]) house(x, z, ry, lit, k);
    for (const [x, z] of [[-4.4, 30], [4.4, 11], [-11, 5.4], [11, 5.4]]) { A.prop('h-post_lantern', x, z, 1.05, x > 0 ? 3.6 : 0.5, {r: 0.25}); A.light(x + (x > 0 ? -0.5 : 0.5), 2.7, z + 0.4, {i: 12, size: 2.6}); }
    A.some(5, [[-42, 14], [42, 14], [-20, 38], [20, 38], [-44, -14], [44, -16], [12, -30], [-12, -31]].map(([x, z]) => () => A.node('timber', x, z)));
    A.some(3, [[-44, 36], [44, 38], [-20, -46], [22, -46]].map(([x, z]) => () => A.node('stone', x, z)));
    A.some(3, [[-12, 34], [13, 31], [-24, -20], [24, -22]].map(([x, z]) => () => A.node('bone', x, z)));
    A.slots([[-16, 27], [17, 24], [-40, 10], [40, 9], [-22, -14], [22, -14], [-14, 38], [14, 38], [-18, -40], [18, -40], [43, -20]], 7);

    A.poi('board', 'The Board at the Edge', 0, 34, 5.5);
    A.prop('h-fence_gate', 0, 33, 1, 0, {}); for (const sx of [-1, 1]) A.prop('h-fence', sx * 4.2, 33, 1, 0, {box: [2, 0.25]}); A.note('lowmere', 2.8, 34.6); A.prop('d-banner_white', 5.6, 33.6, 0.7, 0, {});
    A.oneOf('board', [
      () => { A.enemy('fresh', -1.6, 29.6, guard(0)); A.enemy('fresh', 1.6, 29.6, guard(0)); },
      () => { A.enemy('archer', 0, 26.6, guard(0)); A.enemy('fresh', -3, 31, asleep); A.enemy('fresh', 3.4, 30.4, asleep); },
      () => { A.enemy('fresh', -2.4, 30, under); A.enemy('fresh', 2.4, 29.6, under); A.enemy('fresh', 0, 27, under); },
    ]);

    // they are still in session
    A.poi('square', 'The Square', 0, -1, 7);
    A.prop('m-building_market', -5.6, -6.6, 3.8, 0.2, {box: [1.8, 1.6]}); A.prop('h-shrine_candles', 5.6, -6.4, 1.3, 0, {r: 0.7}); A.light(5.6, 1.5, -5.6, {i: 12, size: 2.4, c: '#ffc06a'});
    for (const z of [0, 2.6]) for (const sx of [-1, 1]) A.prop('h-bench', sx * 3.2, z, 1.1, 0, {box: [1.1, 0.4]});
    A.oneOf('square', [
      () => { for (const [x, z] of [[-3.4, 1.2], [-1.2, 1.4], [1.2, 1.4], [3.4, 1.2], [0, 3.6]]) A.enemy('fresh', x, z, guard(Math.PI)); A.enemy('caster', 0, -5, guard(0)); },
      () => { A.enemy('brute', 0, -4, guard(0)); A.enemy('fresh', -4, 3.6, guard(1)); A.enemy('fresh', 4, 3.6, guard(-1)); },
      () => { A.enemy('shield', -2, -3, guard(0)); A.enemy('shield', 2, -3, guard(0)); A.enemy('mender', 0, -6.4, guard(0)); A.enemy('fresh', 0, 1, guard(0)); },
    ]);

    A.poi('moot', 'The Moot Hall', 0, -17, 6.5);
    A.prop('m-building_home_B', 0, -28.6, 5.4, 0, {box: [2.6, 2.6]});
    for (const sx of [-1, 1]) { A.prop('d-banner_white', sx * 4.6, -22.6, 0.85, 0, {}); A.prop('h-post_lantern', sx * 3.8, -18.2, 1.1, sx > 0 ? 3.6 : 0.5, {r: 0.25}); A.light(sx * 3.4, 2.8, -17.6, {i: 13, size: 2.8}); }
    A.chest(6.4, -26.4, -0.6, {gear: 4, c: [24, 40]});
    A.oneOf('moot', [
      () => { A.enemy('shield', -2, -15.4, guard(0)); A.enemy('shield', 2, -15.4, guard(0)); A.enemy('archer', -5.6, -19, guard(0.3)); A.enemy('archer', 5.6, -19, guard(-0.3)); },
      () => { A.enemy('brute', 0, -15.4, guard(0)); A.enemy('mender', 4.6, -20.6, guard(0)); A.enemy('fresh', -4, -15.6, guard(0.4)); },
      () => { for (const x of [-4.4, -1.6, 1.6, 4.4]) A.enemy('fresh', x, -14.6, guard(0)); A.enemy('caster', 0, -17, guard(0)); },   // on the steps, to hear what was decided
    ]);

    // supper is on the tables. It was on the tables eleven winters ago
    A.poi('lights', 'The Row With Its Lights On', -33, 17, 7.5);
    for (const [x, z, ry] of [[-38.4, 11.6, 0.5], [-39, 18, 0.9], [-36, 24.4, 1.4]]) house(x, z, ry, 1, z > 17 ? 'B' : 'A');
    A.find('glass', -33.6, 13); A.find('linen', -36.4, 20.6); A.trunk(-29, 13.4, -0.6, {c: [20, 34], tonic: 1});
    A.oneOf('lights', [
      () => { A.enemy('fresh', -35, 15.6, walks(-31, 25)); A.enemy('fresh', -30, 22, walks(-34.4, 11.6)); A.enemy('fresh', -33, 19, guard(0)); },
      () => { A.enemy('mender', -34.4, 18, guard(0)); for (const [x, z] of [[-35, 21], [-31.6, 20], [-31, 15.6]]) A.enemy('fresh', x, z, asleep); },
      () => { A.named(-32.6, 18.6); A.enemy('fresh', -30, 14.6, guard(-1)); },
    ]);

    // every slate says the same word
    A.poi('school', 'The School', -28, 34, 7);
    A.run(-35, 29, -30, 29); A.run(-27, 29, -22, 29); A.run(-35, 29, -35, 38); A.run(-22, 29, -22, 34);
    for (let i = 0; i < 6; i++) A.prop('d-stool', -31.6 + (i % 3) * 3, 33 + Math.floor(i / 3) * 2.4, 0.8, 0, {r: 0.3}); A.prop('d-table_medium_decorated_A', -28.6, 30.6, 0.9, 0, {r: 1});
    A.light(-28.6, 1.6, 31.4, {i: 10, size: 2}); A.find('wax', -33.4, 31); A.find('glass', -23.6, 31.4);
    A.oneOf('school', [
      () => { A.enemy('caster', -28.4, 32, guard(0)); A.enemy('fresh', -31, 36, guard(Math.PI)); A.enemy('fresh', -26, 36, guard(Math.PI)); },
      () => { A.enemy('brute', -28, 35.6, asleep); A.enemy('archer', -24, 37.6, guard(-0.4)); },
      () => { A.enemy('husk', -32.4, 34.2, post(3)); A.enemy('husk', -28.6, 34.2, post(3)); A.enemy('husk', -25.6, 36.6, post(3)); A.enemy('mender', -28, 38.6, guard(Math.PI)); },
    ]);

    A.poi('well', 'The Dry Well', 31, 28, 6);
    A.prop('h-bench', 35.4, 27, 1.1, -1.2, {box: [1.1, 0.4]}); A.prop('m-bucket_empty', 28.6, 26.6, 6, 0.4, {r: 0.4}); A.find('rope', 34.4, 23.4); A.remains(27, 30, 0.6, {tonic: 1, c: [14, 26]});
    A.oneOf('well', [
      () => { for (const [x, z] of [[28.8, 28.6], [31, 30.4], [33.6, 29]]) A.enemy('fresh', x, z, guard(Math.PI)); },   // looking down
      () => { A.enemy('runner', 26, 32, walks(37, 32)); A.enemy('runner', 36, 21, asleep); A.enemy('archer', 26, 22, guard(0.6)); },
      () => { A.enemy('shield', 31, 30.6, guard(0)); A.enemy('mender', 34, 31, guard(0)); A.enemy('fresh', 28, 32, asleep); },
    ]);

    // he had a room here as well, and the same pen
    A.poi('other', "The Tallyman's Other House", 33, 12, 6.5);
    house(36.4, 8.4, -0.6, 1, 'B'); A.prop('d-table_small_decorated_A', 33, 9.4, 1, 0.3, {r: 0.6}); A.note('share', 31.4, 12.6); A.trunk(38.6, 12.8, -1, {c: [34, 56], gear: 4});
    A.oneOf('other', [
      () => { A.enemy('shield', 31.4, 14.4, guard(0)); A.enemy('shield', 35, 14.4, guard(0)); },
      () => { A.enemy('brute', 34, 15, guard(0)); A.enemy('caster', 29, 11, guard(0.6)); },
      () => { A.enemy('archer', 38.4, 15.8, guard(0)); A.enemy('fresh', 33, 14.6, under); A.enemy('fresh', 30, 15.4, under); },
    ]);

    A.poi('ice', 'The Ice House', 35, -31, 6.5);
    A.run(29.6, -38, 40.4, -38); A.run(29.6, -38, 29.6, -31); A.prop('h-coffin', 38.8, -36, 0.75, 0.3, {r: 0.9}); A.prop('h-coffin', 31.4, -36, 0.75, -0.2, {r: 0.9});
    A.prop('h-lantern_standing', 38.6, -30.6, 1.3, 0, {r: 0.3}); A.light(38.6, 1.3, -30.4, {i: 12, size: 2.4, c: '#a9dcff'}); A.find('salt', 40.6, -33.4);
    A.oneOf('ice', [
      () => { A.enemy('fresh', 33, -28.6, guard(0)); A.enemy('fresh', 37, -28.6, guard(0)); A.enemy('mender', 35, -26.6, guard(0)); },
      () => { A.enemy('brute', 35, -27, guard(0)); A.enemy('archer', 30, -26.4, guard(0.4)); A.enemy('archer', 40, -26.4, guard(-0.4)); },
      () => { for (const [x, z] of [[33, -28], [36.6, -28.4], [35, -25.4], [39, -27]]) A.enemy('fresh', x, z, asleep); },
    ]);

    // it kept their fish. Later it kept other things
    A.poi('pans', 'The Salt Pans', -34, -32, 7.5);
    for (const [x, z] of [[-39, -36], [-30.6, -36.4], [-39.4, -28.4]]) A.water(x, z, 6, 5);
    A.find('salt', -34.8, -34.4); A.find('salt', -35.4, -39.6); A.find('salt', -26, -33.6); A.find('salt', -43.4, -32.4);
    A.oneOf('pans', [
      () => { A.enemy('fresh', -35, -31, walks(-34.8, -41)); A.enemy('fresh', -27, -30, walks(-26, -40)); A.enemy('archer', -43, -40.6, guard(0.6)); },
      () => { A.enemy('fresh', -34, -30, under); A.enemy('fresh', -32, -27.6, under); A.enemy('fresh', -35.4, -26.4, under); A.enemy('mender', -34.6, -37, guard(0)); },
      () => { A.enemy('brute', -33.6, -30.4, asleep); A.enemy('shield', -30, -28.4, guard(0)); A.enemy('caster', -34.6, -42, guard(0)); },
    ]);

    // it was sown, and nobody was left to agree on the day
    A.poi('field', 'The Field Nobody Reaped', 38, -11, 7);
    for (let i = 0; i < 18; i++) A.prop('m-waterplant_C', 33 + (i % 6) * 2.1, -14.6 + Math.floor(i / 6) * 3, 7 + r() * 2, r() * 6, {}); A.find('seed', 36.4, -8.4); A.find('seed', 43, -13);
    A.oneOf('field', [
      () => { for (const [x, z] of [[34, -9.6], [38.4, -12.6], [42, -7.4], [38.4, -5.4]]) A.enemy('husk', x, z, post(r() * 6)); },
      () => { A.enemy('runner', 32, -7, walks(44, -6.4)); A.enemy('runner', 44, -16, walks(33, -16)); A.enemy('fresh', 38, -10, asleep); },
      () => { A.enemy('fresh', 35.4, -11, under); A.enemy('fresh', 40, -11.6, under); A.enemy('caster', 38, -16.8, guard(0)); },
    ]);

    // they took the village its name, and gave it back a little deeper
    A.poi('mere', 'The Mere', 0, -41, 8);
    A.water(0, -44, 24, 8); A.prop('m-pallet', -3, -39.4, 9, 0, {}); A.prop('h-post_lantern', -5.4, -38.4, 1.05, 0.4, {r: 0.25}); A.light(-5, 2.8, -38, {i: 12, size: 2.6}); A.shrine(6.4, -37.4);
    A.oneOf('mere', [
      () => { A.named(1, -37); },
      () => { A.enemy('fresh', -2.6, -38, guard(Math.PI)); A.enemy('fresh', 0.4, -37.6, guard(Math.PI)); A.enemy('fresh', 3, -38.4, guard(Math.PI)); },
      () => { A.enemy('archer', -10, -38, guard(0.6)); A.enemy('shield', 0, -36.4, guard(0)); A.enemy('runner', 12, -37, asleep); },
    ]);

    for (let i = 0; i < 190; i++) A.scatter(['m-rock_single_A', 'm-rock_single_B', 'h-bone_A', 'm-rock_single_D'][i % 4], r() * 92 - 46, r() * 92 - 48, i % 4 === 2 ? 0.8 : 2, r() * 6.3);
    for (let i = 0; i < 110; i++) { const x = r() * 94 - 47, z = r() * 92 - 48; if (Math.abs(x) < 27 && z > -20 && z < 32) continue; A.wild(x, z, 0.8 + r() * 0.5); }
  },
};

const barrows = {
  id: 'barrows', name: 'The White Barrows', tier: 5,
  blurb: 'Where the count begins. The snow up here does not melt, and it is never flat.',
  yields: 'barrow stone · the best blades there are', finds: ['rune', 'salt', 'linen'],
  bounds: {x0: -50, x1: 50, z0: -54, z1: 46}, places: 14,
  doors: [{x: 0, z: 41, out: [0, 1.5], yaw: Math.PI}, {x: -47.6, z: 14, out: [-1.4, 0], yaw: Math.PI / 2, post: [0.2, -2.2]}, {x: 47.6, z: 8, out: [1.4, 0], yaw: -Math.PI / 2, post: [-0.2, -2.2]}],
  ways: [{to: 'long', x: 0, z: -33, look: 'barrow', label: 'Go in'}, {to: 'twins', x: 31, z: -16, look: 'barrow', label: 'Go in'}, {to: 'cold', x: -36, z: -20, look: 'steps', label: 'Go down', stone: '170,190,214'}],
  look: {base: '#6a7482', dark: '58,68,84', light: '186,200,220', tuft: 'rgba(90,96,100,.3)', tufts: 40, mound: '#93a1b4'},
  haze: 0.85, dark: '#0c1118', sky: {up: '#a9bde6', down: '#2b2e38', soft: 1.5, hard: 1.9, tint: '#d3e0ff'}, step: 'snow',
  paint(g, map) {
    const road = 'rgba(60,66,78,.24)', track = 'rgba(70,78,92,.2)';
    map.path([[0, 46], [0, 20], [0, -26]], 3, road);
    map.path([[-50, 14], [-34, 12], [-12, 10], [0, 9]], 2, track); map.path([[50, 8], [34, 6], [12, 9], [0, 9]], 2, track);
    map.path([[0, -18], [16, -14], [31, -9]], 2, track); map.path([[0, -18], [-20, -14], [-36, -13]], 2, track); map.path([[-36, -14], [-40, -30], [-34, -42], [-14, -46]], 1.8, track); map.path([[33, -8], [42, -26], [28, -42], [12, -46]], 1.8, track);
    for (let i = 0; i < 60; i++) map.patch((i * 41 % 96) - 48, (i * 67 % 96) - 52, 3 + i % 6, i % 3 ? 'rgba(210,222,240,.13)' : 'rgba(40,48,64,.14)');
    map.patch(0, -30, 9, 'rgba(20,26,38,.35)'); map.patch(-24, 27, 5, 'rgba(60,40,24,.35)');
  },
  build(A) {
    const r = A.rand;
    A.rim(['m-mountain_A', 'h-tree_dead_large', 'm-mountain_C', 'h-tree_dead_medium', 'h-tree_dead_large'], 2.6);
    A.exit();
    const stone = (x, z, s = 1, ry = 0) => A.prop('m-rock_single_E', x, z, 3.2 * s, ry, {sy: 2.6 + (x * 7 % 1) * 0.6, r: 0.75 * s});
    const mound = (x, z, s) => A.mound(x, z, s);
    for (const [x, z, s] of [[-18, 34, 0.7], [20, 36, 0.8], [-44, 34, 0.7], [44, 34, 0.7], [-20, -2, 0.7], [18, 22, 0.6], [-44, -4, 0.6], [46, -40, 0.8], [-20, -30, 0.9], [18, -30, 0.7], [-46, -48, 0.8]]) mound(x, z, s);
    A.some(6, [[-30, 34], [34, 36], [-28, 6], [28, 14], [-46, -14], [46, -8], [-8, -48], [26, -30], [-30, -30]].map(([x, z]) => () => A.node('stone', x, z)));
    A.some(5, [[10, 30], [-10, 26], [-14, -10], [14, -4], [42, -30], [-26, -46]].map(([x, z]) => () => A.node('bone', x, z)));
    A.slots([[-10, 36], [11, 24], [-36, 36], [36, 34], [-30, 16], [30, 2], [-14, -16], [15, -20], [-14, -36], [40, -34], [16, -46]], 7);

    A.poi('stones', 'The First Stones', 0, 30, 6.5);
    for (let i = 0; i < 9; i++) { const a = i / 9 * 6.28 + 0.35; stone(Math.cos(a) * 6.4, 30 + Math.sin(a) * 5.4, 0.8 + r() * 0.3, a); }
    A.note('barrows', 1.4, 31); A.prop('h-shrine_candles', -1, 28.4, 1.2, 0, {r: 0.7}); A.light(-1, 1.5, 29.2, {i: 12, size: 2.4, c: '#cfe4ff'});
    A.oneOf('stones', [
      () => { A.enemy('shield', -2.4, 26.6, guard(0)); A.enemy('shield', 2.4, 26.6, guard(0)); },
      () => { A.enemy('caster', 0, 25, guard(0)); A.enemy('minion', -3, 28, under); A.enemy('minion', 3, 28, under); },
      () => { A.enemy('archer', -8, 23, guard(0.4)); A.enemy('archer', 8, 23, guard(-0.4)); },
    ]);

    // somebody has kept a fire going up here
    A.poi('wen', 'A Fire That Is Lit', -24, 27, 6);
    A.prop('m-tent', -27.4, 25, 5, 0.6, {r: 1.3}); A.prop('m-resource_lumber', -24, 27.4, 2.4, 0.4, {r: 0.5}); A.light(-24, 1, 27.8, {i: 18, size: 3, c: '#ffae5a'});
    A.freed('wen', -22, 26.4); A.note('knots', -26.4, 29); A.remains(-20, 30.4, 1, {tonic: 2, c: [10, 18]});

    // as many as could be found, on both sides of the way
    A.poi('row', 'The Row of Two Hundred', 0, 6, 8);
    for (let i = 0; i < 22; i++) for (const s of [-1, 1]) { const z = 18 - i * 1.75; if (Math.abs(z - 9) < 1.6 || Math.abs(z + 17) < 1.8) continue; A.prop(i % 3 ? 'h-gravemarker_A' : 'h-gravemarker_B', s * (3.6 + (i % 2) * 0.5), z, 0.95, s * -0.3, {r: 0.22, rz: r() * 0.16 - 0.08}); }
    A.oneOf('row', [
      () => { A.enemy('minion', 0, 14, under); A.enemy('minion', -1.4, 6, under); A.enemy('minion', 1.4, 2, under); A.enemy('minion', 0, -4, under); A.enemy('minion', 0, -10, under); },
      () => { A.enemy('shield', -1.6, 4, walks(-1.6, -12)); A.enemy('shield', 1.6, 4, walks(1.6, -12)); A.enemy('archer', 0, -8, guard(0)); },
      () => { A.enemy('brute', 0, 2, guard(0)); A.enemy('mender', 0, -4, guard(0)); A.enemy('runner', -7, 8, asleep); },
    ]);

    A.poi('long', 'The Long Barrow', 0, -27, 7);
    for (const sx of [-1, 1]) { stone(sx * 5.4, -26.4, 1.2, sx); stone(sx * 7.6, -30, 1, sx * 2); A.prop('h-shrine_candles', sx * 3.4, -29.4, 1.1, 0, {r: 0.6}); A.light(sx * 3.4, 1.4, -28.8, {i: 11, size: 2.2, c: '#cfe4ff'}); }
    A.oneOf('long', [
      () => { A.enemy('brute', 0, -25, guard(0)); A.enemy('shield', -3, -23.4, guard(0)); A.enemy('shield', 3, -23.4, guard(0)); },
      () => { A.enemy('caster', -3.4, -25.6, guard(0)); A.enemy('caster', 3.4, -25.6, guard(0)); A.enemy('mender', 0, -26.6, guard(0)); A.enemy('shield', 0, -22.4, guard(0)); },
      () => { A.named(0, -24.6); A.enemy('archer', 8, -24, guard(-0.4)); },
    ]);

    A.poi('twins', 'The Twin Barrows', 35, -11, 7);
    mound(42, -19, 1); stone(36.6, -13.6, 1.1, 0.4); A.prop('h-coffin', 40.4, -11.4, 0.75, 0.7, {r: 0.9}); A.find('rune', 26.6, -9.4); A.chest(41.6, -7, -0.7, {gear: 5, c: [26, 44]});
    A.oneOf('twins', [
      () => { A.enemy('runner', 29.4, -9, guard(0)); A.enemy('runner', 33, -9, guard(0)); A.enemy('archer', 38, -9, guard(-0.4)); },
      () => { A.enemy('shield', 31, -8, guard(0)); A.enemy('mender', 36, -8.6, guard(0)); A.enemy('minion', 33, -5, under); A.enemy('minion', 29, -5.4, under); },
      () => { A.enemy('brute', 32, -7, guard(0)); A.enemy('brute', 38, -5.4, asleep); },
    ]);

    A.poi('stair', 'The Cold Stair', -36, -16, 6.5);
    for (const sx of [-1, 1]) { A.prop('d-pillar', -36 + sx * 3.4, -20.6, 0.7, 0, {r: 0.6}); A.prop('h-lantern_standing', -36 + sx * 3.6, -16.6, 1.3, 0, {r: 0.3}); A.light(-36 + sx * 3.6, 1.3, -16.4, {i: 11, size: 2.2, c: '#a9dcff'}); }
    A.find('salt', -41.4, -14.6); A.find('salt', -30.6, -18.4);
    A.oneOf('stair', [
      () => { A.enemy('fresh', -38, -14, guard(0)); A.enemy('fresh', -34, -14, guard(0)); A.enemy('mender', -36, -12.4, guard(0)); },
      () => { A.enemy('shield', -36, -13.6, guard(0)); A.enemy('archer', -41, -12, guard(0.3)); A.enemy('archer', -31, -12, guard(-0.3)); },
      () => { A.enemy('brute', -36, -13, asleep); A.enemy('caster', -31, -14.4, guard(-0.6)); },
    ]);

    // they were carrying somebody. They put him down when the snow came, and then they could not find him
    A.poi('bearers', 'The Bearers', 35, 22, 7);
    A.coffin(35, 21, 0.6, {gear: 5, c: [20, 34]}); for (const [x, z] of [[31.6, 24.6], [38.8, 18]]) A.prop('h-lantern_standing', x, z, 1.3, 0, {r: 0.3}); A.light(31.6, 1.3, 24.8, {i: 10, size: 2}); A.find('linen', 38.4, 24.6);
    A.oneOf('bearers', [
      () => { for (const [x, z, f] of [[33, 20, 1], [34.2, 23.2, 1.6], [37, 19.4, -1], [37.2, 22.6, -1.4]]) A.enemy('husk', x, z, post(f)); },
      () => { for (const [x, z] of [[33, 20.4], [34.4, 23.6], [37.4, 19.8], [37, 23]]) A.enemy('fresh', x, z, asleep); A.enemy('caster', 35, 27, guard(Math.PI)); },
      () => { A.enemy('shield', 33, 23.4, guard(0)); A.enemy('shield', 37, 23.4, guard(0)); A.enemy('runner', 41, 26, walks(29, 26.4)); },
    ]);

    A.poi('tarn', 'The Frozen Tarn', -38, 3, 7);
    A.water(-39, 1, 13, 9); A.find('salt', -31.4, 4.6); A.find('rune', -44, 7.4); A.prop('h-post_skull', -33.4, -3.6, 1, 0.5, {r: 0.25}); A.trunk(-44.6, -5.6, 0.8, {c: [24, 40], tonic: 1});
    A.oneOf('tarn', [
      () => { A.enemy('archer', -45, -8, guard(0.6)); A.enemy('archer', -32, -6, guard(-0.4)); A.enemy('minion', -36, 7.4, asleep); },
      () => { A.enemy('runner', -31, 0, walks(-34, 9.4)); A.enemy('brute', -40, 8.4, guard(0)); },
      () => { A.enemy('fresh', -36, 7.6, under); A.enemy('fresh', -40, 8, under); A.enemy('fresh', -32, 7, under); A.enemy('mender', -30.6, -4, guard(0)); },
    ]);

    // it was planted on the first of them, and it has never had a leaf
    A.poi('white', 'The White Tree', -36, -43, 7);
    A.tree(-36, -44.6, 2.3, false); for (let i = 0; i < 6; i++) { const a = i / 6 * 6.28; stone(-36 + Math.cos(a) * 5.4, -43.6 + Math.sin(a) * 4.6, 0.7, a); }
    A.find('rune', -38.4, -41.4); A.find('rune', -33.4, -41.2); A.light(-36, 2, -42.6, {i: 13, size: 3, c: '#cfe4ff'});
    A.oneOf('white', [
      () => { A.named(-36, -39.6); },
      () => { A.enemy('caster', -39, -39, guard(0)); A.enemy('caster', -33, -39, guard(0)); A.enemy('shield', -36, -37.4, guard(0)); },
      () => { for (const [x, z] of [[-39, -40], [-36, -38.6], [-33, -40]]) A.enemy('minion', x, z, guard(Math.PI)); A.enemy('mender', -36, -41.4, guard(0)); },
    ]);

    // he sat here to watch the first one, and he had it carved so that he could lean back
    A.poi('seat', "The Founder's Seat", 28, -43, 7);
    A.prop('h-arch', 28, -47, 1, 0, {}); A.prop('h-pillar', 25.2, -47, 0.8, 0, {r: 0.5}); A.prop('h-pillar', 30.8, -47, 0.8, 0, {r: 0.5}); A.prop('d-chair', 28, -45.8, 1.5, 0, {r: 0.6}); A.shrine(23, -41.6);
    A.chest(33.4, -44.6, -0.8, {gear: 5, sure: 2, c: [34, 56], h: 1}); A.find('rune', 34.6, -40.6);
    A.oneOf('seat', [
      () => { A.enemy('brute', 28, -42.6, guard(0)); A.enemy('archer', 24, -45, guard(0.3)); A.enemy('archer', 32, -41.6, guard(-0.3)); },
      () => { A.enemy('shield', 26, -41, guard(0)); A.enemy('shield', 30, -41, guard(0)); A.enemy('mender', 28, -44, guard(0)); A.enemy('runner', 35, -36, asleep); },
      () => { A.named(28, -41.4); },
    ]);

    // there is one with fresh earth. The marker is already cut
    A.poi('next', 'The Next One', 0, -45, 6.5);
    A.prop('h-grave_A_destroyed', 0, -46.4, 0.95, 0, {}); A.prop('h-gravemarker_B', 0, -48, 1.3, 0, {r: 0.3}); A.grave(-5, -44.4, 0.1, A.lot({gear: 5})); A.grave(5, -44.6, -0.1, A.lot({c: [24, 40]}));
    A.oneOf('next', [
      () => { A.enemy('husk', -3, -47.4, post(0.4)); A.enemy('husk', 3, -47.4, post(-0.4)); A.enemy('brute', 0, -42, asleep); },
      () => { A.enemy('runner', -8, -41.4, walks(8, -41.4)); A.enemy('caster', 0, -44, guard(0)); A.enemy('shield', 0, -40.6, guard(0)); },
    ]);

    for (let i = 0; i < 170; i++) A.scatter(['m-rock_single_A', 'm-rock_single_C', 'h-bone_A', 'm-rock_single_D'][i % 4], r() * 96 - 48, r() * 96 - 52, i % 4 === 2 ? 0.8 : 2.2, r() * 6.3);
    for (let i = 0; i < 46; i++) A.wild(r() * 96 - 48, r() * 96 - 52, 0.8 + r() * 0.6);
  },
};
export const FAR = {quarry, lowmere, barrows};
