// The three raid areas, laid out by hand. x runs east, z runs south (toward you).
// The builder `A` is supplied by raid.js. Walls, paths and places never move, but who stands there does:
// A.oneOf draws one of several arrangements, A.some puts out part of a list, and A.lot decides what is in a grave tonight.
const asleep = {state: 'sleep'}, under = {state: 'under'};
const guard = face => ({state: 'guard', face}), post = face => ({state: 'still', face}), walks = (x, z) => ({state: 'patrol', to: [x, z]});

const orchard = {
  id: 'orchard', name: 'The Near Orchard', tier: 0,
  blurb: 'Fruit rows, old graves and a crypt nobody has opened. Timber, bone, and whatever the last carver dropped.',
  yields: 'timber · bone · silver',
  bounds: {x0: -27, x1: 27, z0: -31, z1: 31}, start: {x: 0, z: 26},
  // three ways in: from the south, the west and the east. Your lantern stands wherever you came from
  doors: [{x: 0, z: 26, out: [0, 1.5], yaw: Math.PI}, {x: -24.6, z: 1.6, out: [-1.4, 0], yaw: Math.PI / 2, post: [0.2, -2.2]}, {x: 24.6, z: -0.6, out: [1.4, 0], yaw: -Math.PI / 2, post: [-0.2, -2.2]}],
  // the Gravedigger's round, from grave to grave
  rounds: [[19.4, 12.2], [12.6, 7.8], [4.6, 13.4], [-4.3, 14.8], [-8.2, -22.4], [13.7, -6.9], [23.2, -14.2]],
  look: {base: '#4a3a2e', dark: '22,15,11', light: '104,86,62', tuft: 'rgba(132,116,74,.3)'},
  paint(g, map) {
    const path = 'rgba(150,120,88,.34)';
    map.path([[0, 30], [0, 18], [-2, 8], [0, -4], [1, -14], [0, -23]], 2.6, path);
    map.path([[-1, 14], [-10, 13], [-17, 11]], 1.8, path);
    map.path([[0, 12], [9, 11], [17, 9]], 1.8, path);
    map.path([[-1, -2], [-9, -6], [-16, -8]], 1.8, path);
    map.path([[1, -9], [9, -11], [17, -12]], 1.8, path);
    map.path([[-27, 1.6], [-16, 2.6], [-9, 4.7], [-1, 5]], 1.8, path);
    map.path([[27, -0.6], [17, 0.2], [8, 0.1], [0, 0]], 1.8, path);
    map.patch(2, -4, 5, 'rgba(20,10,10,.35)');
    map.patch(0, -25, 8, 'rgba(10,8,12,.45)');
    map.patch(-17, -8, 5, 'rgba(160,128,80,.22)');
    map.patch(-18, 12, 4, 'rgba(120,90,60,.25)');
  },
  build(A) {
    const r = A.rand;
    A.rim(['h-tree_dead_large', 'h-tree_pine_orange_medium', 'h-tree_dead_medium', 'h-tree_pine_orange_large', 'h-tree_pine_yellow_medium']);

    // the way in
    A.exit();
    for (const sx of [-1, 1]) {
      A.prop('h-fence', sx * 4.2, 24.2, 1, 0, {box: [2, 0.25]});
      A.prop('h-fence_broken', sx * 8.3, 24.4, 1, 0.08 * sx, {box: [2, 0.25]});
      A.prop('h-post_skull', sx * 2.1, 24.2, 0.9, 0, {r: 0.25});
    }
    A.prop('h-post_skull', -22.6, 3.7, 0.9, 1.4, {r: 0.25});
    A.prop('h-post_skull', 22.6, -2.9, 0.9, -1.4, {r: 0.25});
    A.some(5, [[-6.5, 20.5], [21.5, 25], [-14, 8.5], [-21, -4.5], [-13, -13.5], [-22.5, -13], [10.5, 17.5], [-23, 21]].map(([x, z]) => () => A.node('timber', x, z)));
    A.some(3, [[-3.6, -18.5], [7, -16.5], [10, -28.5], [-24, 17], [12, 1.2]].map(([x, z]) => () => A.node('bone', x, z)));
    A.some(2, [[24.5, -7.5], [12.5, -19], [-9, -28], [-25, -20]].map(([x, z]) => () => A.node('stone', x, z)));
    A.remains(5, 19.5, 2.2, {c: [6, 12], tonic: 1}, 'cart');
    for (const [x, z, ry] of [[-4, 16.5, 0.1], [-6.2, 16.8, -0.2], [4.5, 15, 0.15], [7.3, 15.6, -0.1]]) A.prop('h-gravemarker_A', x, z, 1.1, ry, {r: 0.35});
    A.oneOf('lane', [
      () => { A.enemy('minion', -2.5, 12.5, guard(0.2)); A.enemy('minion', 1.6, 10.4, asleep); },
      () => { A.enemy('husk', -6.8, 12.4, post(0.5)); A.enemy('husk', 6.4, 11.6, post(-0.4)); },
      () => { A.enemy('minion', 0.7, 14.6, under); A.enemy('minion', -1.9, 9.4, under); },
    ]);

    // gourd patch
    A.poi('gourds', 'The Gourd Patch', 17, 23, 6);
    for (let i = 0; i < 16; i++) A.prop(['h-pumpkin_orange', 'h-pumpkin_orange_small', 'h-pumpkin_yellow_small'][i % 3], 13 + r() * 9, 20 + r() * 7, 0.8 + r() * 0.3, r() * 6, {r: 0.35});
    A.prop('h-pumpkin_orange_jackolantern', 18, 22.5, 0.9, -0.4, {r: 0.6});
    A.light(18, 0.9, 23.2, {i: 9, size: 2});
    A.trunk(15.5, 25.5, 0.3, {c: [8, 16], t: [2, 4]});
    A.note('count', 22.6, 21.6);
    A.oneOf('gourds', [
      () => { A.enemy('husk', 13.4, 20.4, post(-0.6)); A.enemy('husk', 20.6, 19.6, post(0.3)); },
      () => { A.enemy('minion', 15.9, 23.3, under); A.enemy('minion', 20.2, 22.4, under); A.enemy('minion', 18.4, 26.4, under); },
      () => { A.enemy('runner', 16.3, 21.4, asleep); A.enemy('runner', 20.8, 24.4, asleep); A.enemy('husk', 23.2, 18.8, post(-0.2)); },
    ]);

    // the hanged man's cart
    A.poi('hanged', "The Hanged Man's Cart", -18, 12, 6.5);
    A.tree(-20, 9, 1.5);
    A.prop('m-wheelbarrow', -17, 11.5, 6, 0.9, {r: 0.8, rz: 0.3});
    A.prop('d-box_small_decorated', -19.6, 13.2, 0.7, 0.4, {r: 0.6});
    A.prop('d-barrel_large', -15.3, 14, 0.55, 0, {r: 0.55});
    A.chest(-20.5, 12, 1.2, {gear: 0, c: [10, 18]});
    A.oneOf('hanged', [
      () => { A.enemy('minion', -18.5, 10.2, asleep); A.enemy('minion', -16, 13, asleep); A.enemy('minion', -13, 12, guard(1.6)); },
      () => { A.enemy('minion', -18.6, 13.4, under); A.enemy('minion', -18, 10, under); A.enemy('runner', -14.4, 15.4, guard(0.8)); },
      () => { A.enemy('husk', -22, 10.4, post(1)); A.enemy('minion', -13, 12.6, walks(-22, 15.6)); },
      () => { A.enemy('caster', -22.4, 13.6, guard(1.4)); A.enemy('minion', -15.4, 10, guard(1.2)); },
    ]);

    // widow's row
    A.poi('widows', "Widow's Row", 18, 10, 7);
    for (let row = 0; row < 3; row++) for (let i = 0; i < 4; i++) {
      const x = 12.5 + i * 3.4, z = 5.5 + row * 4.2;
      if ((row === 1 && i === 2) || (row === 0 && i === 0) || (row === 2 && i === 3)) continue;
      A.prop(row === 2 ? 'h-gravestone' : 'h-gravemarker_B', x, z - 0.6, row === 2 ? 0.8 : 1.1, r() * 0.3 - 0.15, {r: 0.4, rz: r() * 0.2 - 0.1});
    }
    A.grave(19.3, 9.7, 0.1, A.lot({c: [12, 22], b: [2, 3]}), 'widowrow');
    A.grave(12.5, 5.5, -0.15, A.lot({c: [8, 14]}));
    A.grave(22.7, 13.9, 0.05, A.lot({gear: 0}));
    A.coffin(24, 6.5, 0.5, A.lot({b: [3, 5], c: [4, 9]}));
    A.prop('h-candle_triple', 20.6, 10, 1, 0, {});
    A.light(20.6, 1, 10.2, {i: 6, size: 1.6});
    A.oneOf('widows', [
      () => { A.enemy('minion', 12, 14.4, walks(24, 15.6)); A.enemy('minion', 21.6, 8.2, walks(13, 1.5)); A.enemy('minion', 15.6, 11.6, asleep); },
      () => { A.enemy('caster', 17.6, 7.2, guard(0.2)); A.enemy('minion', 14.4, 11.8, asleep); A.enemy('minion', 21.4, 11.6, asleep); },
      () => { for (const [x, z] of [[17.6, 12.4], [21, 12.6], [19.2, 13.6]]) A.enemy('minion', x, z, guard(Math.PI)); },   // a burial. They stand with their backs to you
      () => { A.enemy('runner', 23.6, 9.6, walks(13, 7.6)); A.enemy('minion', 17.7, 11.7, under); },
    ]);

    // the woodcutter's camp
    A.poi('camp', "The Woodcutter's Camp", -17, -8, 6.5);
    A.prop('m-tent', -20.5, -9.5, 5.5, 0.9, {r: 1.3});
    A.prop('m-tent', -17.5, -12.5, 4.5, 0.2, {r: 1.0});
    A.prop('m-resource_lumber', -13.5, -10.5, 4, 0.4, {r: 0.8});
    A.prop('h-lantern_standing', -16.8, -7.8, 1.4, 0, {r: 0.3});
    A.light(-16.8, 1.4, -7.6, {i: 13, size: 2.4});
    A.chest(-19, -5.5, -0.5, {tonic: 1, t: [4, 7], c: [6, 12]});
    A.oneOf('camp', [
      () => { A.enemy('runner', -14, -6, guard(1.2)); A.enemy('runner', -21, -12, guard(0.4)); A.enemy('minion', -18, -9, asleep); },
      () => { A.enemy('brute', -16.4, -9.8, asleep); A.enemy('minion', -21.6, -7.4, asleep); },   // whoever used to cut the wood, by the fire
      () => { A.enemy('husk', -14.6, -4.8, post(-0.9)); A.enemy('husk', -22.4, -8.6, post(0.9)); A.enemy('minion', -18.2, -7.2, under); },
      () => { A.enemy('runner', -13, -4, walks(-22.6, -3.4)); A.enemy('minion', -18.4, -9.4, guard(0.4)); },
    ]);

    // the weeping shrine
    A.poi('shrine', 'The Weeping Shrine', 2, -4, 5);
    A.shrine(2.5, -5);
    for (let i = 0; i < 7; i++) {
      const a = i / 7 * Math.PI * 2 + 0.4;
      A.prop('h-gravemarker_A', 2.5 + Math.cos(a) * 3.4, -5 + Math.sin(a) * 3.4, 0.75, -a, {r: 0.22});
    }
    A.prop('h-candle_triple', 3.8, -4.3, 0.9, 0.5);
    A.prop('h-candle_triple', 1.2, -4.2, 0.9, -0.5);
    A.light(2.5, 1.3, -4.2, {i: 10, size: 2.2, c: '#ffc06a'});
    A.oneOf('shrine', [
      () => {},
      () => { A.enemy('minion', 0.2, -7.8, asleep); A.enemy('minion', 5.4, -7.6, asleep); },
      () => { A.enemy('caster', 2.4, -8.8, guard(Math.PI)); },   // it prays too
      () => { A.enemy('minion', 1.2, -2.2, under); A.enemy('minion', 4.2, -2.6, under); },
    ]);

    // the rotting rows
    A.poi('rows', 'The Rotting Rows', 0, -14, 6);
    for (const x of [-9, -5.2, 5.4, 9.2]) for (let z = 7; z > -19; z -= 4.6) {
      if (Math.abs(x) < 6 && z > -9 && z < 0) continue;
      if (Math.abs(x) > 8 && z < -8 && z > -14) continue;
      A.tree(x + r() * 0.8 - 0.4, z + r() * 1 - 0.5, 0.9 + r() * 0.4, z < -8);
    }
    A.oneOf('rows', [
      () => { A.enemy('minion', -3, -13, asleep); A.enemy('minion', 3.5, -16, asleep); A.enemy('minion', -6.8, -17, asleep); },
      () => { A.enemy('husk', -7.2, -12.6, post(0.4)); A.enemy('husk', 7.3, -13.4, post(-0.4)); A.enemy('husk', -2.6, -17.6, post(0)); },
      () => { A.enemy('runner', -7.2, -6, walks(-7.2, -17.4)); A.enemy('runner', 7.3, -17, walks(7.3, -8)); },
      () => { A.enemy('minion', 0.4, -11.6, under); A.enemy('minion', -1.4, -15.8, under); A.enemy('minion', 3.2, -13.8, guard(0.5)); },
    ]);
    A.remains(-7.5, -3, -0.7, {b: [3, 4], c: [4, 8]});
    A.note('nails', 7.4, -1.4);

    // the gravedigger's hut
    A.poi('sexton', "The Gravedigger's Hut", 18, -12, 6.5);
    A.prop('m-building_destroyed', 19, -14, 3.6, -0.3, {box: [2.4, 2.1]});
    A.prop('h-coffin', 23, -10, 0.8, 0.7, {r: 1});
    A.prop('d-crates_stacked', 14.8, -15.6, 0.7, 0.2, {r: 0.8});
    A.prop('h-post_lantern', 16, -10.4, 1, 1.2, {r: 0.25});
    A.light(16.6, 2.7, -10, {i: 12, size: 2.6});
    A.trunk(21.5, -12.2, -0.9, {key: 'crypt', c: [8, 14]}, 'sexton');
    A.grave(13.5, -9, 0.2, A.lot({s: [3, 5]}));
    A.grave(23.5, -16.5, -0.2, A.lot({c: [8, 14], tonic: 1}));
    A.oneOf('sexton', [
      () => { A.enemy('minion', 17, -10.5, guard(-0.6)); A.enemy('runner', 22, -17, guard(-0.2)); },
      () => { A.enemy('caster', 15.4, -12.8, guard(-0.4)); A.enemy('minion', 20.4, -10.4, under); A.enemy('minion', 22.6, -13, under); },
      () => { A.enemy('runner', 14.4, -12.4, asleep); A.enemy('runner', 20.6, -9.6, asleep); A.enemy('minion', 24, -12, guard(-1.2)); },
    ]);

    // the old crypt
    A.poi('crypt', 'The Old Crypt', 0, -23, 7);
    A.crypt(0, -28, 0, {chest: {key: 'chapel', gear: 0, c: [20, 30], h: 1}, note: 'crypt', out: [['minion', 'runner', 'minion'], ['brute'], ['runner', 'runner'], ['caster', 'minion', 'caster']]});
    for (const sx of [-1, 1]) {
      A.prop('h-fence', sx * 6.5, -21, 1, 0, {box: [2, 0.25]});
      A.prop('h-fence_pillar', sx * 4.3, -21, 1.1, 0, {r: 0.3});
      A.prop('h-shrine_candles', sx * 3.6, -25.2, 1.2, 0, {r: 0.7});
      A.light(sx * 3.6, 1.3, -24.6, {i: 9, size: 2, c: '#ffb060'});
      for (let i = 0; i < 3; i++) A.prop('h-gravestone', sx * (8 + i * 2.2), -25 - (i % 2) * 2.5, 0.85, r() * 0.4 - 0.2, {r: 0.55});
    }
    A.oneOf('crypt', [
      () => { A.enemy('brute', 0, -21.5, guard(0)); A.enemy('minion', -8, -23.4, asleep); A.enemy('minion', 8.5, -23, asleep); },
      () => { A.enemy('caster', -5.6, -24, guard(0.4)); A.enemy('caster', 5.6, -24, guard(-0.4)); A.enemy('minion', 0, -21.6, guard(0)); },
      () => { A.enemy('brute', 1.4, -22.6, asleep); A.enemy('runner', -9, -22.2, walks(9, -22.2)); },
    ]);

    // loose dressing
    for (let i = 0; i < 90; i++) {
      const x = r() * 52 - 26, z = r() * 58 - 29;
      A.scatter(['h-bone_A', 'h-bone_B', 'h-bone_C', 'm-rock_single_A', 'm-rock_single_C', 'm-rock_single_D'][i % 6], x, z, i % 6 > 2 ? 2 : 0.8, r() * 6.3);
    }
    for (let i = 0; i < 30; i++) {
      const x = r() * 52 - 26, z = r() * 56 - 28;
      A.wild(x, z, 0.8 + r() * 0.5);
    }
  },
};

const chapel = {
  id: 'chapel', name: 'Hollow Chapel', tier: 1,
  blurb: 'Where the village kept its count. Coffins, a silent nave, and dead who throw cold fire.',
  yields: 'stone · relics · better blades',
  bounds: {x0: -24, x1: 24, z0: -32, z1: 30}, start: {x: 0, z: 25},
  look: {base: '#3b373c', dark: '14,12,16', light: '96,90,100', tuft: 'rgba(90,100,80,.18)', tufts: 60},
  paint(g, map) {
    map.floor(-9, -22, 18, 36, '#4a444a');
    map.floor(-22, -12, 13, 22, '#453e42');
    map.floor(9, -12, 13, 22, '#453e42');
    map.floor(-8, -31, 16, 9, '#4c3d40');
    map.path([[0, 30], [0, 14]], 2.8, 'rgba(160,150,140,.22)');
    map.patch(0, -18, 4, 'rgba(120,20,20,.22)');
  },
  build(A) {
    const r = A.rand;
    A.rim(['h-tree_dead_large', 'h-tree_dead_medium', 'h-tree_pine_orange_small']);
    A.exit();
    A.poi('porch', 'The Broken Porch', 0, 18, 5);
    for (const sx of [-1, 1]) {
      A.prop('d-pillar_decorated', sx * 3.6, 16, 0.9, 0, {r: 0.9});
      A.prop('h-shrine', sx * 6.5, 21, 1.1, 0, {r: 0.6});
      A.prop('h-gravestone', sx * 10, 19, 0.9, sx * 0.2, {r: 0.55});
      A.prop('h-gravestone', sx * 13, 22, 0.9, -sx * 0.3, {r: 0.55});
    }
    A.light(-6.5, 2.4, 21.4, {i: 10, size: 2.2});
    A.light(6.5, 2.4, 21.4, {i: 10, size: 2.2});
    A.node('stone', -15, 20);
    A.node('stone', 16, 24);
    A.remains(-11, 24, 0.5, {tonic: 1, c: [6, 12]});
    A.oneOf('porch', [
      () => { A.enemy('minion', 1.4, 16.8, guard(0)); },
      () => { A.enemy('minion', -3.4, 18.6, under); A.enemy('minion', 2.6, 17.4, under); A.enemy('minion', -10.4, 20.8, under); },
      () => { A.enemy('runner', -9, 17, walks(9, 17)); A.enemy('minion', 12, 20.4, asleep); },
    ]);

    // outer and inner walls (door gaps left open)
    A.run(-9, 14, -3, 14); A.run(3, 14, 9, 14);
    A.run(-22, 10, -9, 10); A.run(9, 10, 22, 10);
    A.run(-22, -12, -22, 10); A.run(22, -12, 22, 10);
    A.run(-9, -2, -9, 14); A.run(9, -2, 9, 14);
    A.run(-9, -22, -9, -8); A.run(9, -22, 9, -8);
    A.run(-22, -12, -9, -12); A.run(9, -12, 22, -12);
    A.run(-9, -22, -4, -22); A.run(4, -22, 9, -22);
    A.run(-9, -31, 9, -31); A.run(-9, -31, -9, -22); A.run(9, -31, 9, -22);

    // the silent nave
    A.poi('nave', 'The Silent Nave', 0, 4, 6);
    for (let z = 10; z >= -6; z -= 3.2) for (const sx of [-1, 1]) A.prop('h-bench', sx * 3.9, z, 1.1, sx * 0.04, {box: [1.1, 0.4]});
    for (const z of [8, -1, -10, -18]) for (const sx of [-1, 1]) A.prop('d-pillar', sx * 6.8, z, 0.85, 0, {r: 0.7});
    for (const sx of [-1, 1]) {
      A.prop('d-torch_lit', sx * 6.8, 7.2, 1.2, 0, {y: 1.9});
      A.light(sx * 6.4, 2.5, 7.4, {i: 10, size: 1.8});
      A.prop('h-candle_triple', sx * 6.6, -9, 1.1, 0);
      A.light(sx * 6.4, 1, -8.8, {i: 9, size: 1.8});
    }
    A.note('hymn', 1.6, 1);
    A.oneOf('nave', [
      () => { A.enemy('minion', -2, 2, asleep); A.enemy('minion', 3, -3, asleep); A.enemy('minion', 0, -8, walks(0, 9)); },
      () => { for (const [x, z] of [[-3.6, 5.2], [3.8, 5.2], [-3.8, -1.2]]) A.enemy('minion', x, z, guard(Math.PI)); A.enemy('caster', 0, -9, guard(0)); },   // a service
      () => { A.enemy('runner', -6, 10, walks(-6, -6)); A.enemy('runner', 6, -6, walks(6, 10)); },
    ]);

    // coffin cloister (west)
    A.poi('cloister', 'The Coffin Cloister', -15.5, -1, 6);
    A.coffin(-19.5, 5, 0, A.lot({b: [3, 5]}));
    A.coffin(-19.5, -1, 0, A.lot({c: [8, 14]}));
    A.coffin(-19.5, -7, 0, A.lot({gear: 1}));
    A.coffin(-13, 6, 1.57, {c: [15, 25]}, 'cloister');
    A.coffin(-13, -8, 1.57, A.lot({b: [2, 4], c: [6, 12]}));
    for (const z of [8, 2, -4, -10]) A.prop('d-shelf_small_candles', -20.9, z, 1.4, 1.57, {y: 1.2});
    A.prop('h-candle_triple', -16, 1, 1.2, 0);
    A.light(-16, 1.2, 1.2, {i: 11, size: 2});
    A.node('bone', -11, -1);
    A.node('stone', -19, 8.2);
    A.oneOf('cloister', [
      () => { A.enemy('caster', -18, 2, guard(1.6)); A.enemy('minion', -13, -2, guard(1.6)); A.enemy('runner', -17, -9, asleep); },
      () => { A.enemy('runner', -14, 3, asleep); A.enemy('runner', -17.4, -4, asleep); A.enemy('caster', -15, -10, guard(0)); },
      () => { A.enemy('brute', -15.6, -3, asleep); A.enemy('minion', -12, 4, walks(-17.6, 8)); },
    ]);

    // the ossuary (east)
    A.poi('ossuary', 'The Ossuary', 15.5, -1, 6);
    for (let i = 0; i < 26; i++) A.prop(i % 5 ? 'h-bone_C' : 'h-skull', 18.5 + r() * 2.6, -9 + r() * 17, i % 5 ? 1 : 0.55, r() * 6.3);
    for (const z of [6, -6]) A.prop('h-ribcage', 12, z, 1.4, r() * 6, {r: 0.6, y: 0.4});
    A.node('bone', 13, 2);
    A.node('bone', 17, -9);
    A.node('bone', 17, 7.5);
    A.trunk(20, -10, -1.2, {tonic: 1, b: [4, 6], c: [10, 16]});
    A.chest(20, 7.5, -1.6, {gear: 1, c: [10, 20]});
    A.prop('h-skull_candle', 14, -4, 1.1, 0.4, {r: 0.4});
    A.light(14, 1.4, -3.8, {i: 11, size: 2, c: '#ff9a50'});
    A.oneOf('ossuary', [
      () => { A.enemy('minion', 14, 5, asleep); A.enemy('minion', 17, 0, asleep); A.enemy('caster', 18, -5, guard(-1.6)); A.enemy('runner', 12, -9, guard(-1.2)); },
      () => { A.enemy('runner', 11, 7, walks(17, 4)); A.enemy('runner', 18, -8, walks(12, -4)); A.enemy('minion', 15, 1, asleep); },
      () => { for (const [x, z] of [[13, 5], [16, 2.4], [14.6, -7.4], [18, -2]]) A.enemy('minion', x, z, asleep); A.enemy('caster', 20, 3, guard(-1.4)); },
    ]);

    // the choir and the Tallyman's alcove
    A.poi('choir', 'The Choir', 0, -17, 5.5);
    A.shrine(0, -19.5);
    A.enemy('brute', 0, -16, {state: 'guard', face: 0, name: 'The Choirmaster'});
    A.oneOf('choir', [
      () => { A.enemy('caster', -6, -19, guard(0.5)); A.enemy('caster', 6, -19, guard(-0.5)); },
      () => { A.enemy('runner', -6, -14, guard(0.5)); A.enemy('runner', 6, -14, guard(-0.5)); A.enemy('caster', 5.6, -20, guard(-0.4)); },
    ]);
    A.poi('alcove', "The Tallyman's Alcove", 0, -27, 5);
    A.prop('d-table_medium_decorated_A', -3.8, -28.2, 1, 0.2, {r: 1});
    for (const sx of [-1, 1]) {
      A.prop('d-banner_red', sx * 5, -30.4, 0.8, 0, {y: 0.2});
      A.prop('d-coin_stack_large', sx * 6.8, -28.6, 0.8, sx, {r: 0.6});
      A.light(sx * 4, 2, -28.5, {i: 9, size: 1.8, c: '#ff8a50'});
    }
    A.chest(2.8, -28.4, -0.2, {key: 'mill', gear: 1, h: 1, c: [20, 35]}, 'ledger');
    A.oneOf('alcove', [
      () => { A.enemy('minion', -2.4, -25.6, guard(0)); A.enemy('minion', 4.6, -26, guard(-0.6)); },
      () => { A.enemy('runner', 5.6, -25.4, asleep); A.enemy('runner', -5.8, -25.8, asleep); },
      () => { A.enemy('caster', 0, -29.4, guard(0)); },
    ]);
    A.node('stone', -7, -24.5);
    A.node('stone', 7, -24.5);

    for (let i = 0; i < 46; i++) A.scatter(['d-rubble_half', 'm-rock_single_A', 'h-bone_B', 'm-rock_single_D'][i % 4], r() * 44 - 22, r() * 50 - 30, i % 4 === 0 ? 0.12 : 1.6, r() * 6.3);
    for (let i = 0; i < 24; i++) {
      const x = r() * 48 - 24, z = r() * 58 - 30;
      if (Math.abs(x) < 23 && z < 15 && z > -32 && (Math.abs(x) < 10 || z < 11 && z > -13)) continue;
      A.wild(x, z, 0.8 + r() * 0.5);
    }
  },
};

const mill = {
  id: 'mill', name: 'The Drowned Mill', tier: 2,
  blurb: 'The pond took the mill and the man who ran it. He has not stopped drawing lots.',
  yields: 'heartstones · rare gear · the truth',
  bounds: {x0: -26, x1: 26, z0: -30, z1: 30}, start: {x: -2, z: 26},
  look: {base: '#343a36', dark: '8,14,14', light: '80,96,84', tuft: 'rgba(110,128,90,.3)'},
  paint(g, map) {
    map.path([[-2, 30], [-2, 17], [-9, 9], [-8, -2], [0, -9], [0, -18]], 2.6, 'rgba(140,130,104,.3)');
    map.path([[-8, -2], [-18, -6]], 1.8, 'rgba(140,130,104,.28)');
    map.path([[0, -9], [13, -4], [17, 8]], 1.8, 'rgba(140,130,104,.28)');
    map.patch(0, -20, 10, 'rgba(10,16,20,.35)');
  },
  build(A) {
    const r = A.rand;
    A.rim(['h-tree_dead_large', 'h-tree_dead_medium', 'm-trees_B_small', 'h-tree_dead_large']);
    A.exit();
    // the ponds
    A.water(12, 18, 20, 13);
    A.water(-19, 17, 11, 12);
    A.water(2, 3, 11, 8);
    A.water(-21, -18, 9, 13);
    A.water(20, -17, 10, 15);
    A.run(6, 25.5, 24, 25.5, 'h-fence_broken');

    A.poi('sluice', 'The Sluice Path', -5, 12, 5);
    A.prop('h-post_lantern', -4.8, 15, 1.1, -0.4, {r: 0.25});
    A.light(-5.2, 3, 15.8, {i: 13, size: 2.8, c: '#ffc27a'});
    A.remains(-11.5, 12.5, 1.1, {tonic: 1, c: [10, 18]});
    A.oneOf('sluice', [
      () => { A.enemy('runner', -8, 6, guard(0.3)); A.enemy('runner', -11, 4, asleep); },
      () => { A.enemy('minion', -5.4, 10.6, under); A.enemy('minion', -8.6, 7.6, under); A.enemy('caster', -10.4, 2.6, guard(0.4)); },
      () => { A.enemy('brute', -8.6, 5.4, guard(0.3)); },
    ]);

    A.poi('boats', 'The Sunk Stores', 16, 8, 6.5);
    for (const [x, z] of [[14, 6], [19, 9.5], [21.5, 5.5]]) A.prop('d-barrel_large', x, z, 0.65, r() * 6, {r: 0.7});
    A.prop('d-crates_stacked', 12.5, 10.5, 0.8, 0.4, {r: 0.9});
    A.chest(18.5, 4.5, -0.3, {gear: 2, c: [14, 24]});
    A.trunk(22.5, 10, -1.3, {t: [8, 12], tonic: 1});
    A.node('timber', 11, 4);
    A.node('timber', 23, 1);
    A.oneOf('boats', [
      () => { A.enemy('minion', 15, 9, asleep); A.enemy('minion', 17.5, 6.5, asleep); A.enemy('caster', 20, 1, guard(-0.9)); },
      () => { A.enemy('runner', 13, 2, walks(22, 3)); A.enemy('runner', 16.6, 9.6, asleep); },
      () => { A.enemy('minion', 17, 6.6, under); A.enemy('minion', 21, 8, under); A.enemy('caster', 12, 1, guard(-0.4)); A.enemy('minion', 15.4, 3, guard(-1)); },
    ]);

    A.poi('lots', 'The House of Lots', -18, -5, 6.5);
    A.prop('m-building_home_A', -21, -7, 4.6, 0.7, {box: [2, 2.1]});
    A.prop('m-building_destroyed', -16, -10.5, 3.4, 0.2, {box: [2.3, 1.9]});
    A.prop('h-post_skull', -15, -2.2, 1, 0.8, {r: 0.25});
    A.light(-18, 2, -4.2, {i: 12, size: 2.4, c: '#ff9a50'});
    A.note('miller', -18.6, -3.6);
    A.trunk(-22.5, -2, 1.1, {c: [30, 45], gear: 2});
    A.grave(-13.5, -13.5, 0.3, {h: 1});
    A.grave(-23, 4, -0.2, A.lot({c: [14, 24]}));
    A.node('bone', -13, -6);
    A.oneOf('lots', [
      () => { A.enemy('brute', -15.5, -5, guard(1.4)); A.enemy('minion', -20, 0, guard(0.9)); A.enemy('caster', -23, -10, guard(1.2)); },
      () => { for (const [x, z] of [[-17.2, -1.8], [-20.4, -1.6], [-18.8, 0.4]]) A.enemy('minion', x, z, guard(Math.PI)); A.enemy('caster', -14, -8.4, guard(1.4)); },   // they are still drawing
      () => { A.enemy('runner', -13, -2, walks(-22, 1.4)); A.enemy('brute', -18.6, -1.6, asleep); },
    ]);

    A.poi('wheel', 'The Stopped Wheel', 13, -9, 6);
    A.prop('m-building_watermill', 16.5, -10.5, 4.4, -1.2, {box: [2.4, 2.6], y: 0});
    A.node('timber', 10.5, -13);
    A.node('stone', 13, -16.5);
    A.node('stone', 8.5, -2.5);
    A.coffin(11, -6, 0.4, {b: [4, 7], h: 1});
    A.oneOf('wheel', [
      () => { A.enemy('runner', 9, -8, walks(14, -1)); A.enemy('minion', 12, -13, asleep); },
      () => { A.enemy('caster', 9, -11, guard(-0.8)); A.enemy('minion', 11.4, -3.6, under); A.enemy('minion', 9.4, -5.8, under); },
    ]);

    // the yard
    A.poi('yard', "The Miller's Yard", 0, -19, 8);
    A.prop('m-building_windmill', 0, -28.5, 5.4, 0, {box: [3, 1.8]});
    A.shrine(-10.5, -23);
    for (const sx of [-1, 1]) {
      A.prop('h-post_lantern', sx * 7.5, -14.5, 1.15, sx * 0.5, {r: 0.25});
      A.light(sx * 7.5, 3, -13.8, {i: 13, size: 2.8});
      A.prop('m-sack', sx * 5.5, -26, 10, r() * 6, {r: 0.8});
      A.prop('d-keg_decorated', sx * 9, -26.5, 0.6, sx * 0.6, {r: 1});
    }
    A.boss(0, -21, {chest: {gear: 3, h: 3, c: [60, 90]}, note: 'elias'});
    A.node('stone', -9, -28);
    A.node('bone', 9, -28);

    for (let i = 0; i < 70; i++) A.scatter(['m-rock_single_A', 'm-rock_single_B', 'h-bone_A', 'm-rock_single_D'][i % 4], r() * 50 - 25, r() * 56 - 28, i % 4 === 2 ? 0.8 : 2.2, r() * 6.3);
    for (let i = 0; i < 34; i++) A.wild(r() * 50 - 25, r() * 56 - 28, 0.8 + r() * 0.5);
  },
};

export const AREAS = {orchard, chapel, mill};
export const AREA_ORDER = ['orchard', 'chapel', 'mill'];
