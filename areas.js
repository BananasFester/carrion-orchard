// The six places outside the gate, laid out by hand. x runs east, z runs south (toward you).
// The builder `A` is supplied by raid.js. Walls, paths and places never move, but who stands there does:
// A.oneOf draws one of several arrangements, A.some puts out part of a list, A.slots puts small scenes from spots.js on some of the
// open ground, and A.lot decides what is in a grave tonight. ways: where you can go under the ground, and how that looks. What is down there: floors.js
// places: how many there are to discover, those under the ground included. finds: what the village can use from here, for the gate
import {FAR} from './far.js';

const asleep = {state: 'sleep'}, under = {state: 'under'};
const guard = face => ({state: 'guard', face}), post = face => ({state: 'still', face}), walks = (x, z) => ({state: 'patrol', to: [x, z]});

const orchard = {
  id: 'orchard', name: 'The Near Orchard', tier: 0,
  blurb: 'Fruit rows, old graves and a crypt nobody has opened. Timber, bone, and whatever the last carver dropped.',
  yields: 'timber · bone · silver', finds: ['seed', 'linen', 'wax', 'rope', 'coal'],
  bounds: {x0: -48, x1: 48, z0: -54, z1: 44}, places: 18,
  // three ways in: from the south, the west and the east. Your lantern stands wherever you came from
  doors: [{x: 0, z: 39, out: [0, 1.5], yaw: Math.PI}, {x: -45.6, z: 1.6, out: [-1.4, 0], yaw: Math.PI / 2, post: [0.2, -2.2]}, {x: 45.6, z: -0.6, out: [1.4, 0], yaw: -Math.PI / 2, post: [-0.2, -2.2]}],
  ways: [{to: 'cellar', x: -39, z: 5, look: 'hatch', label: 'Go down'}, {to: 'holes', x: 35, z: -43, look: 'cave', label: 'Climb in'}],
  // the Gravedigger's round, from grave to grave
  rounds: [[19.4, 12.2], [12.6, 7.8], [4.6, 13.4], [-4.3, 14.8], [-8.2, -22.4], [13.7, -6.9], [23.2, -14.2]],
  look: {base: '#4a3a2e', dark: '22,15,11', light: '104,86,62', tuft: 'rgba(132,116,74,.3)'},
  paint(g, map) {
    const path = 'rgba(150,120,88,.34)';
    map.path([[0, 44], [0, 30], [0, 18], [-2, 8], [0, -4], [1, -14], [0, -23]], 2.6, path);
    map.path([[-1, 14], [-10, 13], [-17, 11]], 1.8, path);
    map.path([[0, 12], [9, 11], [17, 9]], 1.8, path);
    map.path([[-1, -2], [-9, -6], [-16, -8]], 1.8, path);
    map.path([[1, -9], [9, -11], [17, -12]], 1.8, path);
    map.path([[-48, 1.6], [-27, 1.6], [-16, 2.6], [-9, 4.7], [-1, 5]], 1.8, path);
    map.path([[48, -0.6], [27, -0.6], [17, 0.2], [8, 0.1], [0, 0]], 1.8, path);
    // the outer land: older, and less walked
    const track = 'rgba(140,112,82,.26)';
    map.path([[-36, 1.6], [-38, 14], [-36, 28], [-18, 35], [-1, 34]], 1.7, track);
    map.path([[-36, 1.6], [-38, -10], [-38, -22], [-32, -34], [-18, -40], [-4, -43], [14, -42], [33, -38]], 1.7, track);
    map.path([[36, -0.6], [38, 14], [35, 26], [18, 35], [1, 34]], 1.7, track);
    map.path([[36, -0.6], [33, -8], [36, -24], [35, -36]], 1.7, track);
    map.path([[-0.5, -31], [-1, -42]], 1.6, track);
    map.patch(-38, 6, 6, 'rgba(120,80,44,.28)');
    map.patch(-32, -41, 13, 'rgba(24,10,10,.4)');
    map.patch(35, 28, 8, 'rgba(12,10,9,.55)');
    map.patch(-38, -22, 6, 'rgba(18,12,10,.4)');
    map.patch(35, -41, 7, 'rgba(12,10,10,.45)');
    map.patch(-35, 31, 6, 'rgba(160,130,84,.2)');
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
    A.some(8, [[-6.5, 20.5], [21.5, 25], [-14, 8.5], [-21, -4.5], [-13, -13.5], [-22.5, -13], [10.5, 17.5], [-23, 21], [-30, 20], [30, 10], [-44, 26], [28, -30], [-24, -46], [44, 36], [22, -46]].map(([x, z]) => () => A.node('timber', x, z)));
    A.some(3, [[-3.6, -18.5], [7, -16.5], [10, -28.5], [-24, 17], [12, 1.2], [-31, -12], [43, -32], [-6, -50], [30, 40]].map(([x, z]) => () => A.node('bone', x, z)));
    A.some(6, [[24.5, -7.5], [12.5, -19], [-9, -28], [-25, -20], [44, -48], [-45, -36], [26, -52], [-34, 8], [33, 26]].map(([x, z]) => () => A.node('stone', x, z)));
    A.slots([[-37, 18], [-38, -9], [38, 16], [40, -27], [-10, -44], [6, -49], [18, -40], [-17, 38], [17, 38], [41, 7], [-27, -26]], 7);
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
    A.crypt(0, -28, 0, 'crypt/1');
    A.note('crypt', -2.9, -20.4);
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

    /* the outer land */
    // where the cider was pressed. What the new rows were planted on is in the cellar
    A.poi('press', 'The Press House', -38, 7, 7);
    A.prop('m-building_destroyed', -44, 3.4, 4.2, 0.4, {box: [2.8, 2.4]});
    for (const [x, z, s] of [[-42.6, 8.4, 0.7], [-41.2, 9.6, 0.62], [-35.4, 2.4, 0.66], [-34.2, 3.8, 0.6]]) A.prop('d-barrel_large', x, z, s, x, {r: 0.65});
    A.prop('d-keg', -44.6, 10.6, 0.7, 0.9, {r: 0.9}); A.prop('d-barrel_small_stack', -33.4, 9.4, 0.8, 0.3, {r: 0.8});
    A.prop('h-lantern_standing', -36, 8.8, 1.3, 0, {r: 0.3}); A.light(-36, 1.3, 9, {i: 12, size: 2.3});
    A.find('seed', -43.4, 12.4);
    A.trunk(-32.8, 6.6, -0.9, {c: [8, 14], t: [3, 5], tonic: 1});
    A.oneOf('press', [
      () => { A.enemy('minion', -40.4, 10.6, guard(0.8)); A.enemy('minion', -35.6, 11.4, guard(-0.8)); A.enemy('brute', -44, 14.2, asleep); },
      () => { for (const [x, z] of [[-41, 11.6], [-38, 12.6], [-35, 11.8]]) A.enemy('husk', x, z, post(0)); },
      () => { A.enemy('caster', -38, 11.4, guard(0)); A.enemy('runner', -33, 13, walks(-43, 14)); A.enemy('minion', -40.6, 12.8, under); },
    ]);

    // the trees that were here first. They bear all year
    A.poi('first', 'The First Rows', -32, -41, 10);
    for (const x of [-44, -38, -32, -26, -20]) for (const z of [-50, -44.6, -36.4]) A.tree(x + r() * 1.2 - 0.6, z + r() - 0.5, 1.35 + r() * 0.5, true);
    A.prop('h-shrine', -35, -40.6, 1.2, 0.3, {r: 0.7}); A.light(-35, 1.5, -40, {i: 10, size: 2.2, c: '#ffc06a'});
    A.chest(-29, -47.6, 0.2, {gear: 0, sure: 1, c: [14, 24]});
    A.find('seed', -41, -40.6); A.grave(-23.4, -41, 0.2, A.lot({gear: 0}));
    A.oneOf('first', [
      () => { for (const [x, z] of [[-41, -47], [-35, -47.4], [-29, -40.2], [-23, -47.2]]) A.enemy('husk', x, z, post(r() * 6)); },
      () => { A.enemy('brute', -32, -43.4, guard(0)); A.enemy('minion', -38, -40.4, asleep); A.enemy('minion', -26, -41, asleep); },
      () => { A.enemy('runner', -41, -41, walks(-23, -39.6)); A.enemy('runner', -23, -48, walks(-41, -47.4)); A.enemy('caster', -32, -47.6, guard(0)); },
    ]);

    // five of them, facing the road, so that everybody would see
    A.poi('quiet', 'The Quiet Field', -38, -23, 6.5);
    for (let i = 0; i < 5; i++) { const x = -44.6 + i * 3.3, z = -25.4 + (i % 2) * 0.5; A.prop('h-post', x, z, 1.05, 0, {r: 0.25}); A.prop('h-gravemarker_A', x + 0.1, z + 1.7, 0.8, 0, {r: 0.2}); }
    A.find('rope', -33.2, -20.8); A.remains(-43, -20, 0.7, {c: [10, 18]});
    A.oneOf('quiet', [
      () => { A.enemy('husk', -44.6, -22.6, post(0)); A.enemy('husk', -38, -22.4, post(0)); A.enemy('husk', -31.6, -22.6, post(0)); },
      () => { for (const x of [-41.4, -38, -34.8]) A.enemy('minion', x, -21.4, under); },
      () => { A.named(-38, -20.6); },
    ]);

    // the hill split open one winter. People went to look
    A.poi('hill', 'The Split Hill', 35, -40, 7);
    A.prop('h-post_lantern', 38.4, -36.6, 1, 2.2, {r: 0.25}); A.light(38, 2.7, -36.2, {i: 12, size: 2.6});
    A.remains(31.4, -35.4, 2, {b: [2, 4], tonic: 1}); A.node('stone', 41.4, -40); A.node('bone', 28.8, -41.6);
    A.oneOf('hill', [
      () => { A.enemy('runner', 32.6, -37.4, guard(0)); A.enemy('runner', 38.6, -38.4, asleep); A.enemy('minion', 35, -33.4, guard(0)); },
      () => { A.enemy('brute', 35, -36, asleep); A.enemy('caster', 40.6, -34.6, guard(-0.8)); },
      () => { A.enemy('minion', 33, -35.6, under); A.enemy('minion', 36.8, -36.2, under); A.enemy('minion', 35, -32.4, under); A.enemy('runner', 41, -43.6, asleep); },
    ]);

    // it burned from the inside
    A.poi('barn', 'The Burnt Barn', 35, 28, 7);
    A.prop('m-building_stage_B', 35, 24.4, 4.4, 0.1, {box: [2.6, 2.2]});
    for (const [x, z, s] of [[30.6, 27.6, 3.2], [40, 26.6, 3.6]]) A.prop('m-resource_lumber', x, z, s, x, {r: 0.8});
    A.find('coal', 31, 31.6); A.find('coal', 39.6, 30.4); A.trunk(36.6, 29.4, 0.5, {t: [4, 7], c: [8, 14]});
    A.light(33, 0.6, 28.4, {i: 8, size: 2.4, c: '#ff7a3a'});
    A.oneOf('barn', [
      () => { for (const [x, z] of [[33, 30], [36, 32], [39, 33]]) A.enemy('minion', x, z, asleep); A.enemy('caster', 35, 35, guard(Math.PI)); },
      () => { A.enemy('brute', 35.6, 31.8, guard(0)); A.enemy('minion', 30, 34, guard(0.6)); },
      () => { A.enemy('runner', 29, 30, walks(42, 32)); A.enemy('runner', 42, 35, walks(30, 36)); A.enemy('minion', 34, 31, under); },
    ]);

    // they came for the harvest, and were counted along with it
    A.poi('pickers', "The Pickers' Camp", -36, 31, 7);
    for (const [x, z, s, ry] of [[-40.6, 28.6, 5, 0.5], [-36, 26.6, 4.6, 0], [-31.4, 28.4, 4.8, -0.5]]) A.prop('m-tent', x, z, s, ry, {r: 1.2});
    A.prop('m-resource_lumber', -36, 31.4, 2.6, 0.5, {r: 0.6}); A.light(-36, 0.9, 31.8, {i: 12, size: 2.6, c: '#ff9a50'});
    A.prop('m-sack', -42.4, 32.4, 8, 0.4, {r: 0.6}); A.find('seed', -30.6, 32.6); A.remains(-39.4, 34.6, 0.2, {tonic: 1, c: [6, 12]});
    A.oneOf('pickers', [
      () => { for (const [x, z] of [[-38.2, 32.4], [-36, 33.8], [-33.6, 32.6]]) A.enemy('minion', x, z, guard(Math.atan2(-36 - x, 31.4 - z))); A.enemy('runner', -42, 36, walks(-30, 36.4)); },   // round the fire
      () => { A.enemy('runner', -39, 31, asleep); A.enemy('runner', -33, 31, asleep); A.enemy('minion', -36, 35, asleep); A.enemy('minion', -41.6, 35, asleep); },
      () => { A.enemy('husk', -39.4, 31.8, post(0.6)); A.enemy('husk', -32.6, 32, post(-0.6)); A.enemy('brute', -36, 36, asleep); },
    ]);

    // where the linen was washed before it was needed
    A.poi('pond', 'The Washing Pond', 39, -14, 6.5);
    A.water(41.6, -15.6, 9, 8);
    A.prop('h-bench', 35.6, -15.4, 1.1, 1.57, {box: [1.1, 0.4]}); A.prop('m-bucket_water', 36.4, -12.6, 6, 0, {r: 0.4});
    A.find('linen', 35.4, -18.4); A.find('linen', 40.4, -10);
    A.oneOf('pond', [
      () => { A.enemy('minion', 36.8, -16.6, guard(1.5)); A.enemy('minion', 37, -14, guard(1.5)); A.enemy('minion', 41, -21, guard(0)); },
      () => { A.enemy('caster', 43, -9.6, guard(-1)); A.enemy('minion', 36.4, -20, under); A.enemy('minion', 37.6, -10.8, under); },
      () => { A.enemy('runner', 35, -10, walks(35.4, -22)); A.enemy('minion', 44.6, -21.6, asleep); },
    ]);

    // loose dressing
    for (let i = 0; i < 230; i++) {
      const x = r() * 94 - 47, z = r() * 96 - 53;
      A.scatter(['h-bone_A', 'h-bone_B', 'h-bone_C', 'm-rock_single_A', 'm-rock_single_C', 'm-rock_single_D'][i % 6], x, z, i % 6 > 2 ? 2 : 0.8, r() * 6.3);
    }
    for (let i = 0; i < 130; i++) {
      const x = r() * 94 - 47, z = r() * 94 - 52;
      A.wild(x, z, 0.8 + r() * 0.5);
    }
  },
};

const chapel = {
  id: 'chapel', name: 'Hollow Chapel', tier: 1,
  blurb: 'Where the village kept its count. Coffins, a silent nave, and dead who throw cold fire.',
  yields: 'stone · relics · better blades', finds: ['wax', 'linen', 'glass', 'iron'],
  bounds: {x0: -48, x1: 48, z0: -52, z1: 46}, places: 16,
  doors: [{x: 0, z: 41, out: [0, 1.5], yaw: Math.PI}, {x: -45.6, z: 19, out: [-1.4, 0], yaw: Math.PI / 2, post: [0.2, -2.2]}, {x: 45.6, z: 17, out: [1.4, 0], yaw: -Math.PI / 2, post: [-0.2, -2.2]}],
  ways: [{to: 'undercroft', x: 0, z: -28.6, look: 'steps', label: 'Go down', w: 2.8, d: 3}, {to: 'stair', x: 37, z: -8, look: 'steps', label: 'Go down', stone: '196,184,160'}, {to: 'cells', x: -38, z: -8, look: 'hatch', label: 'Go down'}],
  look: {base: '#3b373c', dark: '14,12,16', light: '96,90,100', tuft: 'rgba(90,100,80,.18)', tufts: 60},
  paint(g, map) {
    map.floor(-9, -22, 18, 36, '#4a444a');
    map.floor(-22, -12, 13, 22, '#453e42');
    map.floor(9, -12, 13, 22, '#453e42');
    map.floor(-8, -31, 16, 9, '#4c3d40');
    map.path([[0, 46], [0, 14]], 2.8, 'rgba(160,150,140,.22)');
    const track = 'rgba(150,140,130,.2)';
    map.path([[-48, 19], [-30, 20], [-12, 25], [0, 26]], 1.9, track);
    map.path([[48, 17], [30, 20], [12, 25], [0, 26]], 1.9, track);
    map.path([[-32, 20], [-36, 6], [-37, -2]], 1.8, track); map.path([[-37, -2], [-32, -16], [-33, -30], [-18, -40], [0, -42], [18, -40], [34, -39]], 1.8, track);
    map.path([[33, 20], [36, 6], [37, -2], [32, -16], [33, -32], [34, -39]], 1.8, track);
    map.patch(-34, -36, 8, 'rgba(12,10,14,.45)'); map.patch(37, -5, 7, 'rgba(190,180,160,.12)'); map.patch(-35, 32, 6, 'rgba(70,90,50,.18)');
    map.floor(27, 26, 13, 11, '#46403f');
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
    A.some(4, [[-28, 10], [28, 8], [-44, -20], [44, -22], [-12, -38], [16, -46], [44, 40], [-24, 42]].map(([x, z]) => () => A.node('stone', x, z)));
    A.some(3, [[-30, -8], [30, -14], [-42, -42], [24, -36], [42, 28]].map(([x, z]) => () => A.node('bone', x, z)));
    A.some(3, [[-20, 36], [22, 42], [-44, 8], [44, 4], [8, -40]].map(([x, z]) => () => A.node('timber', x, z)));
    A.slots([[-18, 30], [16, 34], [-42, 34], [-36, 10], [38, 8], [-30, -21], [30, -21], [-15, -43], [15, -43], [43, -44], [-44, -30]], 7);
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
    A.prop('d-table_medium_decorated_A', -6.2, -28.6, 1, 0.2, {r: 1});
    for (const sx of [-1, 1]) {
      A.prop('d-banner_red', sx * 5, -30.4, 0.8, 0, {y: 0.2});
      A.prop('d-coin_stack_large', sx * 6.8, -28.6, 0.8, sx, {r: 0.6});
      A.light(sx * 4, 2, -28.5, {i: 9, size: 1.8, c: '#ff8a50'});
    }
    A.chest(4.4, -28.6, -0.2, {gear: 1, h: 1, c: [20, 35]}, 'ledger');
    A.oneOf('alcove', [
      () => { A.enemy('minion', -2.4, -25.6, guard(0)); A.enemy('minion', 4.6, -26, guard(-0.6)); },
      () => { A.enemy('runner', 5.6, -25.4, asleep); A.enemy('runner', -5.8, -25.8, asleep); },
      () => { A.enemy('caster', 3.4, -25.4, guard(0)); A.enemy('caster', -3.4, -25.4, guard(0)); },
    ]);
    A.node('stone', -7, -24.5);
    A.node('stone', 7, -24.5);

    /* the churchyard */
    // everybody was carried in here. Not everybody was dead
    A.poi('lych', 'The Lychgate', 0, 34, 6);
    A.prop('h-arch', 0, 33, 1.15, 0, {}); for (const sx of [-1, 1]) { A.prop('h-pillar', sx * 2.9, 33, 0.7, 0, {r: 0.5}); A.prop('h-fence', sx * 5.4, 33, 1, 0, {box: [2, 0.25]}); A.prop('h-fence_broken', sx * 9.4, 33.2, 1, 0.1 * sx, {box: [2, 0.25]}); A.prop('h-post_lantern', sx * 4.2, 35.2, 1.05, sx * 0.5, {r: 0.25}); }
    A.light(-3.9, 2.8, 35.8, {i: 12, size: 2.6}); A.coffin(6.6, 36.4, 0.6, A.lot({c: [8, 14]}));
    A.oneOf('lych', [
      () => { A.enemy('minion', -2, 30.6, guard(0)); A.enemy('minion', 2, 30.6, guard(0)); },
      () => { A.enemy('shield', 0, 31.2, guard(0)); A.enemy('runner', -7, 36, asleep); },
      () => { A.enemy('minion', -3.2, 29, under); A.enemy('minion', 3, 28.4, under); A.enemy('caster', 0, 27.6, guard(0)); },
    ]);

    // the novices lived over the cells, so that they would hear
    A.poi('novices', "The Novices' House", -37, -5, 7);
    A.prop('m-building_destroyed', -43, -8.6, 4.4, 0.5, {box: [3, 2.5]});
    for (const [x, z] of [[-33.4, -10.4], [-32.6, -4]]) A.prop('d-bed_frame', x, z, 0.7, 1.3, {r: 1});
    A.prop('h-candle_triple', -41, -3, 1.1, 0.4); A.light(-41, 1.1, -2.8, {i: 10, size: 2});
    A.find('iron', -33.2, -0.4); A.trunk(-42.6, -1.6, 0.9, {c: [10, 18], tonic: 1});
    A.oneOf('novices', [
      () => { A.enemy('shield', -40.4, -1.8, guard(0)); A.enemy('shield', -35.6, -1.8, guard(0)); },
      () => { for (const [x, z] of [[-40, -1.4], [-37.6, -0.4], [-35.2, -1.4]]) A.enemy('minion', x, z, guard(Math.PI)); A.enemy('caster', -33.6, -7, guard(-1)); },   // evening prayers
      () => { A.enemy('runner', -33, 2, walks(-43, 3)); A.enemy('brute', -40, 0.6, asleep); },
    ]);

    // when the ground was full they were taken up again, and stacked
    A.poi('charnel', 'The Charnel Yard', 37, -4, 7);
    for (let i = 0; i < 24; i++) A.prop(i % 5 ? 'h-bone_C' : 'h-skull', 31 + r() * 12, -13 + r() * 14, i % 5 ? 1.1 : 0.55, r() * 6.3);
    A.prop('h-ribcage', 42, -4, 1.6, 1, {r: 0.7, y: 0.4}); A.prop('h-skull_candle', 32.4, -4.6, 1.2, 0.3, {r: 0.4}); A.light(32.4, 1.4, -4.2, {i: 10, size: 2, c: '#ff9a50'});
    A.node('bone', 42.4, -9.6); A.node('bone', 31.6, -9.8); A.find('linen', 42.6, 0.4);
    A.oneOf('charnel', [
      () => { for (const [x, z] of [[33.8, -1.6], [37, 0.6], [40.4, -1.4]]) A.enemy('minion', x, z, under); A.enemy('caster', 37, 3.4, guard(0)); },
      () => { A.enemy('brute', 37, -0.6, guard(0)); A.enemy('runner', 43, -13, asleep); },
      () => { A.enemy('runner', 31, 1, walks(43, 2.6)); A.enemy('runner', 43, 5, walks(32, 5)); A.enemy('minion', 35, -0.4, asleep); },
    ]);

    // the winter when the count did not matter
    A.poi('plague', 'The Long Row', -34, -37, 8);
    for (let row = 0; row < 3; row++) for (let i = 0; i < 6; i++) if ((row * 5 + i * 3) % 7) A.prop(['h-gravemarker_A', 'h-gravemarker_B', 'h-gravestone'][(row + i) % 3], -43 + i * 3.4, -44 + row * 5, 0.9, r() * 0.3 - 0.15, {r: 0.4, rz: r() * 0.2 - 0.1});
    A.grave(-36.6, -36.4, 0.1, A.lot({c: [10, 18]})); A.grave(-29.4, -41, -0.1, A.lot({gear: 1})); A.grave(-41.6, -36.6, 0.1, A.lot({b: [2, 4], finds: {linen: 1}}));
    A.oneOf('plague', [
      () => { A.enemy('minion', -40, -41.4, under); A.enemy('minion', -34, -41.6, under); A.enemy('minion', -31, -36.4, under); A.enemy('minion', -38, -32, under); },
      () => { A.named(-34, -36); },
      () => { A.enemy('caster', -34, -46.6, guard(0)); A.enemy('minion', -40, -38.6, walks(-27, -38.4)); A.enemy('shield', -34, -33.4, guard(0)); },
    ]);

    // the rope still hangs there
    A.poi('tower', 'The Bell Tower', 34, -44, 7);
    A.prop('m-building_tower_A', 34, -48, 5.6, 0.3, {box: [1.9, 1.9]});   // right at the edge. Whoever walked behind it could not be seen
    A.prop('h-post_lantern', 30.6, -44.8, 1, 0.8, {r: 0.25}); A.light(31.2, 2.7, -44.4, {i: 12, size: 2.6});
    A.find('rope', 36.6, -44.2); A.chest(38.6, -48.2, -0.7, {gear: 1, sure: 1, c: [14, 26]});
    A.oneOf('tower', [
      () => { A.enemy('caster', 34, -44.6, guard(0)); A.enemy('minion', 31, -41.4, guard(0)); A.enemy('minion', 37, -41.4, guard(0)); },
      () => { A.enemy('brute', 35.4, -43.4, asleep); A.enemy('runner', 29.6, -49, guard(0.6)); },
      () => { A.enemy('shield', 32.4, -42.8, guard(0)); A.enemy('shield', 36, -42.8, guard(0)); A.enemy('runner', 40.4, -44, walks(28.6, -41)); },
    ]);

    // nothing in it was for eating
    A.poi('herbs', 'The Herb Garden', -34, 32, 6.5);
    for (let i = 0; i < 3; i++) for (const s of [-1, 1]) A.prop('h-fence_seperate', -34 + s * 5.4, 28.4 + i * 3, 1, Math.PI / 2, {box: [1, 0.25]});
    for (let i = 0; i < 9; i++) A.prop('m-waterplant_B', -37.4 + (i % 3) * 3.2, 28.6 + Math.floor(i / 3) * 2.6, 6 + r() * 2, r() * 6, {});
    A.prop('h-bench', -30.4, 36, 1.1, -0.6, {box: [1.1, 0.4]}); A.find('wax', -40.8, 28.4); A.remains(-37.6, 37.4, 0.6, {tonic: 2});
    A.oneOf('herbs', [
      () => { A.enemy('husk', -37.6, 34.4, post(0.3)); A.enemy('husk', -31, 33.6, post(-0.3)); A.enemy('husk', -34, 26.6, post(0)); },
      () => { A.enemy('minion', -35.8, 30, asleep); A.enemy('minion', -32.4, 31.6, asleep); A.enemy('caster', -34, 38, guard(Math.PI)); },
      () => { A.enemy('runner', -41, 38, walks(-28, 38)); A.enemy('minion', -34, 32.8, under); A.enemy('minion', -36.6, 33, under); },
    ]);

    // a bed for whoever had no family. It made the drawing easier
    A.poi('alms', 'The Almshouse', 34, 31, 7);
    A.run(27, 26, 34, 26); A.run(37, 26, 40, 26); A.run(27, 26, 27, 37); A.run(40, 26, 40, 31);
    for (const [x, z] of [[29, 28.6], [29, 31.6], [29, 34.6], [37.6, 28.4]]) A.prop('d-bed_frame', x, z, 0.66, Math.PI / 2, {r: 0.9});
    A.prop('h-candle_triple', 32.6, 30, 1.1, 0.3); A.light(32.6, 1.2, 30.2, {i: 10, size: 2});
    A.find('linen', 32, 27.8); A.find('glass', 38.4, 33.6); A.trunk(30.4, 37, 0.2, {c: [10, 18], b: [2, 4]});
    A.oneOf('alms', [
      () => { for (const [x, z] of [[31, 29.4], [31, 32.6], [31.2, 35], [36, 29.6]]) A.enemy('minion', x, z, asleep); },
      () => { A.enemy('caster', 33.4, 28.6, guard(0)); A.enemy('minion', 31.6, 33.4, guard(Math.PI)); A.enemy('minion', 34.6, 33.4, guard(Math.PI)); },
      () => { A.enemy('brute', 34, 32, guard(0.4)); A.enemy('runner', 42.4, 27.4, walks(42, 38)); },
    ]);

    for (let i = 0; i < 140; i++) A.scatter(['d-rubble_half', 'm-rock_single_A', 'h-bone_B', 'm-rock_single_D'][i % 4], r() * 92 - 46, r() * 94 - 50, i % 4 === 0 ? 0.12 : 1.6, r() * 6.3);
    for (let i = 0; i < 120; i++) {
      const x = r() * 94 - 47, z = r() * 94 - 50;
      if (Math.abs(x) < 23 && z < 15 && z > -32 && (Math.abs(x) < 10 || z < 11 && z > -13)) continue;
      A.wild(x, z, 0.8 + r() * 0.5);
    }
  },
};

const mill = {
  id: 'mill', name: 'The Drowned Mill', tier: 2,
  blurb: 'The pond took the mill and the man who ran it. He has not stopped drawing lots.',
  yields: 'heartstones · rare gear · the truth', finds: ['rope', 'iron', 'glass', 'coal', 'seed'],
  bounds: {x0: -48, x1: 48, z0: -52, z1: 46}, places: 15,
  doors: [{x: -2, z: 41, out: [0, 1.5], yaw: Math.PI}, {x: -45.6, z: 10, out: [-1.4, 0], yaw: Math.PI / 2, post: [0.2, -2.2]}, {x: 45.6, z: 4, out: [1.4, 0], yaw: -Math.PI / 2, post: [-0.2, -2.2]}],
  ways: [{to: 'race', x: 37, z: -16, look: 'steps', label: 'Go down', stone: '120,140,136'}, {to: 'lots', x: -33, z: -8, look: 'hatch', label: 'Go down'}, {to: 'eels', x: -36, z: 29, look: 'cave', label: 'Climb in'}],
  look: {base: '#343a36', dark: '8,14,14', light: '80,96,84', tuft: 'rgba(110,128,90,.3)'},
  paint(g, map) {
    map.path([[-2, 46], [-2, 17], [-9, 9], [-8, -2], [0, -9], [0, -18]], 2.6, 'rgba(140,130,104,.3)');
    const track = 'rgba(128,122,98,.24)';
    map.path([[-48, 10], [-30, 7], [-9, 7]], 1.9, track); map.path([[48, 4], [32, 2], [22, -2], [13, -4]], 1.9, track);
    map.path([[-33, 7], [-33, -2]], 1.7, track); map.path([[-34, 8], [-36, 24], [-34, 34], [-16, 36], [-3, 35]], 1.7, track); map.path([[-1, 35], [18, 36], [34, 32], [38, 20], [34, 3]], 1.7, track);
    map.path([[36, 2], [36, -10]], 1.7, track); map.path([[32, -16], [30, -30], [34, -38], [16, -44], [0, -40], [-16, -44], [-33, -38], [-32, -18], [-28, -4]], 1.7, track);
    map.patch(-35, -38, 9, 'rgba(8,14,16,.4)'); map.patch(37, -13, 7, 'rgba(8,14,16,.4)'); map.patch(-36, 32, 6, 'rgba(8,12,12,.4)');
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
    A.water(41, 26, 9, 8); A.water(-42, -30, 9, 10); A.water(-28, -46, 11, 7); A.water(43, -30, 8, 12); A.water(10, -48, 14, 6); A.water(-43, 38, 8, 8);
    A.run(6, 25.5, 24, 25.5, 'h-fence_broken');
    A.some(5, [[-30, 14], [30, 12], [-24, 38], [24, 40], [-44, -14], [44, -44], [2, -36], [30, -44]].map(([x, z]) => () => A.node('timber', x, z)));
    A.some(4, [[-44, 20], [44, 12], [-20, -34], [28, -34], [-40, -46]].map(([x, z]) => () => A.node('stone', x, z)));
    A.some(2, [[-28, -26], [26, -24], [12, 38]].map(([x, z]) => () => A.node('bone', x, z)));
    A.slots([[-18, 30], [16, 32], [32, -4], [-33, 15], [36, 11], [-34, -20], [30, -26], [-10, -40], [22, -42], [-44, 0], [40, 40]], 7);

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

    /* the flats around the pond */
    // whoever came to have his corn ground paid at the bridge, and was counted there
    A.poi('bridge', 'The Counting Bridge', -2, 34, 6);
    for (const sx of [-1, 1]) { A.prop('h-fence', -2 + sx * 4.4, 32.6, 1, 0, {box: [2, 0.25]}); A.prop('h-post_skull', -2 + sx * 2.1, 32.6, 0.95, 0, {r: 0.25}); A.prop('m-crate_A_big', -2 + sx * 7.4, 33.4, 3.6, sx, {r: 0.7}); }
    A.prop('h-post_lantern', 1.4, 35, 1.05, 0.4, {r: 0.25}); A.light(1, 2.8, 35.6, {i: 12, size: 2.6}); A.trunk(-6.6, 35.6, 0.6, {c: [14, 26]});
    A.oneOf('bridge', [
      () => { A.enemy('shield', -3.6, 31.6, guard(0)); A.enemy('shield', -0.4, 31.6, guard(0)); A.enemy('archer', -2, 28.4, guard(0)); },
      () => { A.enemy('runner', -8, 30, walks(5, 30)); A.enemy('minion', -5, 31, asleep); A.enemy('minion', 1.6, 30.6, under); },
      () => { A.enemy('brute', -2, 30.4, guard(0)); A.enemy('minion', 4, 32, asleep); },
    ]);

    // he fished here every night, and some of what he caught had buttons
    A.poi('weir', 'The Eel Weir', -36, 32, 7);
    A.water(-29, 37, 7, 6);
    for (const [x, z] of [[-32.4, 33.4], [-31.4, 35.2]]) A.prop('m-crate_long_empty', x, z, 4, x, {r: 0.6});
    A.prop('h-lantern_standing', -39.6, 34, 1.3, 0, {r: 0.3}); A.light(-39.6, 1.3, 34.2, {i: 11, size: 2.2}); A.find('rope', -41, 30.6); A.remains(-33.4, 38.6, 1, {tonic: 1, c: [10, 20]});
    A.oneOf('weir', [
      () => { A.enemy('mender', -36, 34.8, guard(0)); A.enemy('minion', -38.6, 35.6, asleep); A.enemy('minion', -34, 36, asleep); },
      () => { A.enemy('runner', -40, 36, guard(0.4)); A.enemy('runner', -33, 31, asleep); A.enemy('archer', -31.6, 29.4, guard(0.6)); },
      () => { for (const [x, z] of [[-38, 34], [-35.6, 35.4], [-33.6, 33]]) A.enemy('minion', x, z, under); A.enemy('caster', -40.6, 37, guard(0.8)); },
    ]);

    // the water goes in here. It was not always only water
    A.poi('gatehouse', 'The Sluice House', 37, -12, 7);
    A.prop('m-building_watermill', 42.4, -14.6, 4, -1.57, {box: [2.3, 2.3]});
    A.prop('h-post_lantern', 33.4, -11.6, 1, 1, {r: 0.25}); A.light(34, 2.7, -11.2, {i: 12, size: 2.6}); A.find('iron', 32.8, -16.6); A.node('timber', 41.4, -8.4);
    A.oneOf('gatehouse', [
      () => { A.enemy('brute', 37, -9, guard(0)); A.enemy('archer', 32, -8, guard(0.4)); },
      () => { A.enemy('shield', 35, -10, guard(0)); A.enemy('mender', 38.4, -8.6, guard(0)); A.enemy('minion', 40, -10.4, asleep); },
      () => { A.enemy('minion', 35.4, -9.6, under); A.enemy('minion', 38.4, -9.4, under); A.enemy('minion', 37, -6.6, under); A.enemy('caster', 41, -5.4, guard(-0.8)); },
    ]);

    // nets, and what they pulled out in them
    A.poi('sheds', 'The Drying Sheds', 34, 28, 7);
    for (const [x, z, ry] of [[30.4, 25.4, 0.1], [35.4, 24.4, -0.1]]) A.prop('m-building_stage_C', x, z, 3.4, ry, {box: [1.9, 1.6]});
    A.find('rope', 32.6, 28.4); A.find('rope', 28.4, 30.4); A.chest(36, 28, -0.4, {gear: 2, c: [14, 26]});
    A.oneOf('sheds', [
      () => { A.enemy('archer', 30.6, 29, guard(0)); A.enemy('minion', 33, 31.4, walks(26, 33)); A.enemy('minion', 35.6, 32, asleep); },
      () => { for (const [x, z] of [[29.4, 28.2], [33.4, 30.6], [37, 31]]) A.enemy('husk', x, z, post(0)); A.enemy('brute', 33, 34.4, asleep); },
      () => { A.enemy('runner', 28, 33, walks(38, 34)); A.enemy('runner', 38, 31, asleep); A.enemy('mender', 33, 29.6, guard(0)); },
    ]);

    // the rows were never picked that year
    A.poi('flooded', 'The Flooded Rows', -34, -38, 8);
    for (const x of [-37, -31, -25]) for (const z of [-41, -36, -31]) A.tree(x + r() - 0.5, z + r() - 0.5, 1 + r() * 0.4, true);
    A.grave(-34, -38.4, 0.1, A.lot({gear: 2})); A.find('seed', -28, -38.4); A.trunk(-34.2, -33.4, 0.4, {t: [5, 8], tonic: 1});
    A.oneOf('flooded', [
      () => { A.enemy('husk', -34.2, -35.8, post(0)); A.enemy('husk', -28, -35, post(0.4)); A.enemy('husk', -28.2, -41, post(-0.2)); A.enemy('husk', -34, -41, post(0.2)); },
      () => { A.named(-31, -34); },
      () => { A.enemy('caster', -28.4, -33, guard(0)); A.enemy('minion', -34, -36, under); A.enemy('minion', -28, -37, under); A.enemy('runner', -22, -38, guard(-1)); },
    ]);

    // she waited here for the boat, and then for the winter
    A.poi('raft', "The Ferryman's Stage", 34, -40, 7);
    A.prop('m-pallet', 38.4, -36.6, 9, 0.1, {}); A.prop('m-pallet', 38.6, -39.2, 9, 0.2, {}); A.prop('h-bench', 32, -43, 1.1, 0.3, {box: [1.1, 0.4]});
    A.prop('h-lantern_standing', 36, -42.4, 1.3, 0, {r: 0.3}); A.light(36, 1.3, -42.2, {i: 11, size: 2.2}); A.find('glass', 30.2, -39.4); A.chest(33.6, -45.4, 0.2, {gear: 2, sure: 1, c: [18, 30]});
    A.oneOf('raft', [
      () => { A.enemy('shield', 32.6, -41, guard(0)); A.enemy('archer', 36.4, -44.6, guard(0)); A.enemy('runner', 29, -36.4, walks(38, -34)); },
      () => { A.enemy('brute', 34, -40.4, asleep); A.enemy('mender', 30.4, -43, guard(0.8)); },
      () => { A.enemy('minion', 32, -38.4, under); A.enemy('minion', 35.6, -38.6, under); A.enemy('minion', 34, -36, under); A.enemy('archer', 34, -47.4, guard(0)); },
    ]);

    // it was dry once. They built it over the old graves, since those were paid for
    A.poi('meal', 'The Meal Store', 0, -41, 6.5);
    A.prop('m-building_grain', -4, -43.6, 4.4, 0.2, {box: [2, 2]}); for (const [x, z] of [[1.4, -43], [3, -42], [-7.4, -40.4]]) A.prop('m-sack', x, z, 9, x, {r: 0.7});
    A.find('seed', 0, -43.6); A.find('iron', 5.6, -40.4); A.coffin(-2, -38.4, 1.4, A.lot({c: [14, 24], h: 1}));
    A.oneOf('meal', [
      () => { A.enemy('caster', 0.6, -40.6, guard(0)); A.enemy('caster', 4.4, -38, guard(-0.6)); A.enemy('minion', -5, -38, asleep); },
      () => { A.enemy('runner', -7, -37, walks(7, -37)); A.enemy('shield', 0, -40, guard(0)); },
    ]);

    for (let i = 0; i < 210; i++) A.scatter(['m-rock_single_A', 'm-rock_single_B', 'h-bone_A', 'm-rock_single_D'][i % 4], r() * 92 - 46, r() * 94 - 50, i % 4 === 2 ? 0.8 : 2.2, r() * 6.3);
    for (let i = 0; i < 130; i++) A.wild(r() * 94 - 47, r() * 94 - 50, 0.8 + r() * 0.5);
  },
};

export const AREAS = {orchard, chapel, mill, ...FAR};
export const AREA_ORDER = Object.keys(AREAS);
