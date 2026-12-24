// Small things that happened out here. Every night a handful of these is put down at spots the map leaves open for them (A.slots in
// raid.js), so the ground between the places you know is never the same twice. Each says what it was in one line, when you walk into it.
// tier: from which place on it may turn up, only: in which places
const asleep = {state: 'sleep'}, under = {state: 'under'};
const guard = face => ({state: 'guard', face}), post = face => ({state: 'still', face}), walks = (x, z) => ({state: 'patrol', to: [x, z]});

export const SPOTS = [
  {id: 'fire', name: 'A Cold Fire', says: 'Three bedrolls. Nobody packed them.', put(A, x, z) {
    for (const [a, b, r] of [[-1.7, 0.4, 0.4], [1.6, 0.7, -0.5], [0.1, -1.8, 1.6]]) A.prop('d-bed_floor', x + a, z + b, 0.6, r, {});
    A.prop('m-resource_lumber', x, z, 2.4, 0.6, {r: 0.5});
    A.remains(x + 2.6, z - 0.8, 1, {tonic: 1, c: [6, 14]});
    A.oneOf('fire', [
      () => { A.enemy('runner', x - 1.8, z + 1.6, asleep); A.enemy('runner', x + 1.4, z - 2, asleep); },
      () => { A.enemy('minion', x - 1.7, z + 0.6, under); A.enemy('minion', x + 1.6, z + 0.9, under); A.enemy('minion', x, z - 2.2, under); },
    ]);
  }},
  {id: 'cart', name: 'A Broken Cart', says: 'The load is still on it. The horse is not.', put(A, x, z) {
    A.prop('m-wheelbarrow', x, z, 7, 0.7, {r: 1, rz: 0.24});
    A.prop('m-sack', x + 1.7, z + 0.6, 8, 1, {r: 0.5}); A.prop('d-barrel_small', x - 1.6, z + 0.9, 0.8, 0, {r: 0.45});
    A.trunk(x - 0.4, z - 1.8, 0.2, {c: [8, 18], t: [2, 5]});
    if (A.chance() < 0.6) A.find('seed', x + 2.3, z - 0.9);
    A.enemy('husk', x - 3.2, z - 1.4, post(1)); A.enemy('husk', x + 3.4, z + 1.8, post(-1));
  }},
  {id: 'given', name: 'A Marker Pulled Up', says: 'The hole beside it goes down a long way.', put(A, x, z) {
    for (let i = 0; i < 6; i++) { const a = i / 6 * 6.28 + 0.3; A.prop(i % 2 ? 'h-gravemarker_A' : 'h-gravemarker_B', x + Math.cos(a) * 3, z + Math.sin(a) * 2.7, 0.95, -a, {r: 0.25}); }
    A.prop('h-grave_A_destroyed', x, z - 0.9, 0.85, 0, {});
    A.named(x, z + 0.8);
  }},
  {id: 'ropes', name: 'A Tree With Ropes', says: 'Five ropes. Four of them are cut.', put(A, x, z) {
    A.tree(x, z - 0.6, 1.7);
    A.find('rope', x + 1.7, z + 0.7);
    A.prop('d-stool', x - 1.2, z + 1, 0.9, 0.5, {rz: 1.4});
    A.oneOf('ropes', [
      () => { A.enemy('minion', x - 2.4, z + 0.4, asleep); A.enemy('minion', x + 0.4, z + 2.4, asleep); A.enemy('minion', x + 3, z - 1.4, asleep); },
      () => { A.enemy('caster', x - 0.4, z + 2.2, guard(Math.PI)); A.enemy('minion', x - 2.8, z + 1.2, guard(1.8)); },
    ]);
  }},
  {id: 'burial', name: 'Three Without Names', says: 'Dug this week. The spade is still in the ground.', put(A, x, z) {
    A.grave(x - 2, z, 0.1, A.lot({c: [8, 16]})); A.grave(x, z - 0.3, -0.05, A.lot({b: [2, 4], finds: {linen: 1}})); A.grave(x + 2, z + 0.1, 0.12, A.lot({gear: A.tier}));
    A.prop('h-lantern_standing', x + 3.2, z + 0.6, 1.2, 0, {r: 0.3}); A.light(x + 3.2, 1.2, z + 0.8, {i: 10, size: 2});
    A.enemy('minion', x - 3.4, z + 1.8, guard(1.8));
  }},
  {id: 'coal', name: 'A Charcoal Clamp', says: 'It has been smoking since the autumn. Nobody feeds it.', put(A, x, z) {
    A.prop('m-mountain_B', x, z, 1.1, 1, {r: 1.1}); A.prop('m-resource_lumber', x + 2.2, z + 0.9, 3.4, 0.3, {r: 0.7});
    A.light(x, 0.8, z + 1.2, {i: 9, size: 2.2, c: '#ff7a3a'});
    A.find('coal', x - 2, z + 0.7); if (A.chance() < 0.5) A.node('timber', x + 0.6, z - 2.6);
    A.enemy('brute', x + 0.6, z + 2.4, A.chance() < 0.5 ? asleep : guard(0));
  }},
  {id: 'skeps', name: 'The Bee Boxes', says: 'They hum, in winter, in the dark.', only: ['orchard', 'mill', 'lowmere'], put(A, x, z) {
    for (let i = 0; i < 4; i++) A.prop('d-box_small_decorated', x - 2.4 + i * 1.6, z - 1 + (i % 2) * 0.4, 0.62, 0.1 * i, {r: 0.5});
    A.find('wax', x + 0.6, z + 1.1);
    A.enemy('minion', x - 2.6, z + 1.6, walks(x + 3.4, z + 1.8)); A.enemy('runner', x + 3, z - 2, guard(0.4));
  }},
  {id: 'nest', name: 'A Bone Pile', says: 'Sorted by size. Somebody took their time.', put(A, x, z) {
    for (let i = 0; i < 12; i++) A.litter(i % 4 ? 'h-bone_C' : 'h-skull', x + (A.chance() - 0.5) * 5, z + (A.chance() - 0.5) * 4, i % 4 ? 1.1 : 0.55);
    A.node('bone', x - 0.8, z - 0.6); A.node('bone', x + 1.4, z + 0.4);
    A.enemy('minion', x - 2.6, z + 1.4, under); A.enemy('minion', x + 2.8, z + 1.6, under); A.enemy('minion', x + 0.4, z + 2.4, under);
  }},
  {id: 'tent', name: "Somebody's Camp", says: 'A pot, a spoon, a second spoon.', put(A, x, z) {
    A.prop('m-tent', x - 0.8, z - 0.8, 5, 0.5, {r: 1.2}); A.prop('m-bucket_empty', x + 1.4, z + 0.6, 6, 0, {r: 0.4});
    A.chest(x + 1.8, z - 1.4, -0.4, {gear: A.tier, c: [6, 14]});
    A.oneOf('tent', [
      () => { A.enemy('runner', x + 2.4, z + 1.8, guard(0.4)); A.enemy('minion', x - 2.8, z + 1.2, asleep); },
      () => { A.enemy(A.tier > 1 ? 'archer' : 'caster', x + 0.4, z - 3, guard(0)); A.enemy('minion', x - 2.4, z + 1.6, guard(0.2)); },
    ]);
  }},
  {id: 'altar', name: 'A Roadside Shrine', says: 'The candles are new.', put(A, x, z) {
    A.prop('h-shrine', x, z - 0.4, 1.2, 0, {r: 0.7}); A.prop('h-candle_triple', x - 1.1, z + 0.2, 1, 0.3); A.prop('h-candle_triple', x + 1.1, z + 0.3, 1, 1);
    A.light(x, 1.4, z + 0.6, {i: 11, size: 2.2, c: '#ffc06a'});
    A.find('wax', x + 2, z + 1);
    for (const s of [-1, 1]) A.enemy('minion', x + s * 1.6, z + 2.2, guard(Math.PI));
    A.enemy('caster', x, z + 1.5, guard(Math.PI));
  }},
  {id: 'toll', name: 'A Toll Post', says: 'They still take the toll.', tier: 1, put(A, x, z) {
    A.prop('h-fence_gate', x, z, 1, 0, {box: [2, 0.25]}); for (const s of [-1, 1]) A.prop('h-post_lantern', x + s * 2.6, z + 0.2, 1, s, {r: 0.25});
    A.light(x - 2.4, 2.7, z + 0.6, {i: 11, size: 2.4});
    A.chest(x, z - 2, 0, {c: [18, 34], ...(A.chance() < 0.5 ? {gear: A.tier} : {})});
    A.enemy('shield', x - 1.3, z + 1.3, guard(0)); A.enemy('shield', x + 1.3, z + 1.3, guard(0)); if (A.tier > 1) A.enemy('archer', x, z - 3.2, guard(0));
  }},
  {id: 'butts', name: 'The Archery Butts', says: 'They still practise.', tier: 2, put(A, x, z) {
    for (const s of [-1, 1]) A.prop('m-target', x + s * 1.8, z + 2.2, 6, Math.PI, {r: 0.5}); A.prop('m-bucket_arrows', x + 2.8, z - 1.6, 6, 0, {r: 0.4});
    A.trunk(x - 2.4, z - 1.6, 0.6, {c: [12, 22], tonic: 1});
    A.enemy('archer', x - 1.4, z - 1.6, guard(0)); A.enemy('archer', x + 1.4, z - 1.8, guard(0)); A.enemy('minion', x, z + 0.6, asleep);
  }},
  {id: 'sewing', name: 'The Mending Table', says: 'Needles, thread, and somebody half finished.', tier: 2, put(A, x, z) {
    A.prop('d-table_medium_broken', x, z - 0.6, 0.9, 0.2, {r: 1}); A.prop('h-ribcage', x + 1.8, z - 1.2, 1.3, 1, {r: 0.6, y: 0.35});
    A.find('linen', x - 2, z - 0.4); A.light(x, 1.4, z, {i: 9, size: 1.8, c: '#c9f0a0'});
    A.enemy('mender', x, z + 0.9, guard(Math.PI)); A.enemy('minion', x - 2.2, z + 1.8, asleep); A.enemy('minion', x + 2.4, z + 1.4, asleep); A.enemy('runner', x + 0.2, z + 3, asleep);
  }},
  {id: 'pit', name: 'A Lime Pit', says: 'They ran out of ground here once.', tier: 1, put(A, x, z) {
    A.prop('d-rubble_half', x - 1.4, z - 1, 0.5, 0, {r: 1}); A.node('stone', x + 1.6, z - 0.8);
    A.coffin(x + 0.2, z + 1.4, 0.8, A.lot({b: [2, 4], finds: {linen: 1}}));
    A.enemy('minion', x - 2.4, z + 1.4, under); A.enemy('minion', x + 2.8, z + 1.6, under); A.enemy('caster', x + 0.4, z - 3, guard(0));
  }},
  {id: 'wagon', name: 'A Smuggler, Sitting Down', says: 'Good glass, packed in straw. He was careful with it.', put(A, x, z) {
    A.prop('m-pallet', x + 0.6, z - 1, 7, 0.3, {r: 0.8}); A.prop('d-crates_stacked', x + 1.9, z - 1.2, 0.6, 0.5, {r: 0.8});
    A.remains(x - 1.2, z + 0.2, 0.6, {c: [14, 26]}); A.find('glass', x + 0.6, z + 1.2);
    A.enemy('runner', x - 3, z - 1.4, walks(x + 3.2, z + 2.2));
  }},
  {id: 'tools', name: "A Tinker's Pack", says: 'Hinges, nails, coffin handles.', put(A, x, z) {
    A.prop('m-weaponrack', x - 1, z - 1.2, 5, 0.2, {r: 0.7}); A.find('iron', x + 1, z - 0.4); A.prop('d-box_large', x + 2.4, z + 0.6, 0.6, 0.4, {r: 0.6});
    A.oneOf('tools', [() => { A.enemy('brute', x - 0.4, z + 1.8, asleep); }, () => { A.enemy('minion', x - 2, z + 1.4, guard(0.6)); A.enemy('minion', x + 2, z + 2, guard(-0.6)); A.enemy('runner', x, z - 3, asleep); }]);
  }},
];
