// The village as data: everything that can stand in it, what it costs, what it gives, and who lives there. village.js puts it on the ground.
import {G, FOLK, GIVES, MAT_NAMES, stock} from './items.js';

/* ---------- things to build ---------- */
// parts: [model, x, z, size, height, turn, lean]. fp: half width and half depth, for standing in the way. solid false: can be walked over.
// looks: other ways to build the same thing. roof: its roof can be painted. chain: the next one follows end to end.
// A work has levels. Each costs what it costs, and replaces what the one before gave. adds: what it looks like then, on top of the rest.
// likes: what does it good to have beside it, and each: what every one of those gives. keeper: who runs it best, and kept: what comes of that.
const HEX = 3.2;
export const BUILD = [
  /* works: these do something */
  {id: 'tavern', cat: 'Works', name: 'Tavern', says: 'Somewhere to be that is not home.', parts: [['m-building_tavern', 0, 0, HEX]], fp: [1.9, 2], h: 4.5, roof: true, light: [0.4, 1.7, 2.1],
    likes: ['bench', 'table', 'barrels'], each: {hp: 2}, keeper: 'maud', kept: {hp: 12},
    levels: [
      {cost: {t: 20, s: 8}, gives: {silver: 0.1}},
      {cost: {t: 24, s: 12, seed: 8, glass: 4, c: 60}, gives: {silver: 0.15, hp: 10}, adds: [['d-barrel_large_decorated', -1.45, 1.95, 0.5, 0, 0.4], ['h-lantern_hanging', 1.35, 1.75, 0.6, 1.7]]},
      {cost: {press: 1, iron: 8, glass: 8, c: 300}, gives: {silver: 0.2, hp: 20}, adds: [['x-press', 1.55, 2.05, 0.8, 0, 0.3]]},
    ]},
  {id: 'garden', cat: 'Works', name: 'Herb garden', says: 'Bitter things grow well here. Nobody asks what the ground was fed.', parts: [['m-building_grain', 0, 0, 1.5]], fp: [1.4, 1.5], h: 0.6, solid: false,
    likes: ['f_well', 'barrow', 'fence'], each: {tonic: 0.04}, keeper: 'novice', kept: {tonic: 0.15},
    levels: [
      {cost: {t: 6, b: 4}, gives: {tonics: 1}},
      {cost: {t: 10, b: 10, seed: 8, c: 60}, gives: {tonics: 2}, adds: [['m-fence_wood_straight', -1.35, 0.6, 1.1], ['m-fence_wood_straight', 1.35, 0.6, 1.1], ['m-bucket_water', 0.9, 1.35, 4]]},
      {cost: {glass: 10, seed: 14, salt: 4, c: 240}, gives: {tonics: 3}, adds: [['d-bottle_A_green', -0.9, 1.25, 0.8], ['d-bottle_A_green', -0.45, 1.4, 0.6, 0, 1], ['h-post', -1.2, -1.1, 0.45], ['h-lantern_hanging', -1.2, -0.65, 0.5, 0.75]]},
    ]},
  {id: 'windmill', cat: 'Works', name: 'Windmill', says: 'Bread is the only thing in this village that rises when it should.', parts: [['m-building_windmill', 0, 0, HEX]], fp: [1.7, 1.1], h: 4.8, roof: true,
    likes: ['sacks', 'garden', 'fence'], each: {hp: 2},
    levels: [
      {cost: {t: 16, s: 6}, gives: {hp: 10}},
      {cost: {millstone: 1, linen: 8, iron: 5, c: 80}, gives: {hp: 20, regen: 1.2}, adds: [['m-sack', 1.35, 0.9, 6, 0, 0.3], ['m-sack', 1.45, 0.75, 5, 0.42, 1.2]]},
      {cost: {seed: 18, linen: 10, salt: 8, c: 280}, gives: {hp: 35, regen: 2.4}, adds: [['m-sack', -1.4, 0.95, 6.5, 0, 0.8], ['m-crate_long_A', -1.3, 0.35, 3.4, 0, 1.2]]},
    ]},
  {id: 'lumber', cat: 'Works', name: 'Wood shed', says: 'Somebody has to be out there while you are down there.', parts: [['m-building_lumbermill', 0, 0, 2.8]], fp: [1.9, 1.6], h: 4.6, roof: true,
    likes: ['woodpile', 'pine', 'tree'], each: {bringT: 1},
    levels: [
      {cost: {t: 14}, gives: {bringT: 5}},
      {cost: {t: 20, iron: 4, rope: 4, c: 60}, gives: {bringT: 9}, adds: [['m-resource_lumber', -1.3, 1.5, 2.6, 0, 0.1]]},
      {cost: {t: 30, iron: 12, coal: 8, c: 220}, gives: {bringT: 14}, adds: [['m-resource_lumber', -1.25, 1.5, 2.2, 0.38, 0.3], ['m-resource_lumber', 1.2, 1.6, 2.4, 0, 1.7]]},
    ]},
  {id: 'mason', cat: 'Works', name: "Mason's yard", says: 'Every stone here has stood in something else before.', parts: [['m-tent', -0.75, -0.5, 4], ['m-resource_stone', 0.95, -0.6, 3.6, 0, 0.3], ['m-ladder', 1.5, 0.3, 2.4, 0, 0.6], ['m-rock_single_E', -0.4, 0.95, 3, 0, 0.8]], fp: [1.8, 1.5], h: 2.1,
    likes: ['stonepile', 'rocks', 'barrow'], each: {bringS: 1}, keeper: 'edda', kept: {cheap: 0.25},
    levels: [
      {cost: {t: 12, s: 10, rope: 2}, gives: {bringS: 4}},
      {cost: {t: 16, iron: 6, rope: 5, c: 60}, gives: {bringS: 8}, adds: [['m-resource_stone', 0.85, 0.75, 3, 0, 1.4], ['m-wheelbarrow', -1.4, 1.05, 4.4, 0, 0.5]]},
      {cost: {iron: 10, coal: 10, rope: 8, c: 220}, gives: {bringS: 12, work: 0.12}, adds: [['m-resource_stone', 0.95, -0.6, 3, 1.02, 0.8]]},
    ]},
  {id: 'store', cat: 'Works', name: 'Storehouse', says: 'What is under a roof is still there in the morning.', parts: [['m-building_home_B', -0.35, -0.1, HEX], ['d-crates_stacked', 1.55, 0.7, 0.62, 0, 0.2]], fp: [1.95, 1.75], h: 4.2, roof: true,
    likes: ['crates', 'barrels', 'barrow'], each: {carry: 2},
    levels: [
      {cost: {t: 18, s: 10, iron: 3}, gives: {carry: 10}},
      {cost: {t: 26, iron: 8, rope: 8, c: 80}, gives: {carry: 20}, adds: [['m-crate_A_big', 1.5, -0.6, 4.4, 0, 0.2], ['m-crate_B_big', 1.55, -0.6, 3.4, 0.85, 0.7]]},
      {cost: {winch: 1, t: 40, iron: 12, coal: 6, c: 260}, gives: {carry: 32}, adds: [['x-winch', 0.85, 1.75, 0.8, 0, 0.1]]},
    ]},
  {id: 'yard', cat: 'Works', name: 'Practice yard', says: 'Straw does not hit back. That is what is wrong with straw.', parts: [['m-building_archeryrange', 0, 0, 2.5]], fp: [2.1, 1.9], h: 4.4, roof: true,
    likes: ['target', 'rack', 'banner'], each: {lunge: 0.02},
    levels: [
      {cost: {t: 14, rope: 3}, gives: {lunge: 0.06}},
      {cost: {t: 20, iron: 8, linen: 4, c: 80}, gives: {lunge: 0.1, ambush: 0.25}, adds: [['m-weaponrack', -1.5, 1.75, 5, 0, 0.3]]},
      {cost: {iron: 14, coal: 8, salt: 4, c: 260}, gives: {lunge: 0.15, ambush: 0.5}, adds: [['m-target', 1.7, 1.7, 4, 0, -0.4], ['m-bucket_arrows', 1.2, 1.9, 4]]},
    ]},
  {id: 'chandler', cat: 'Works', name: 'Chandlery', says: 'One for every bed that is still made.', parts: [['m-building_home_A', 0, -0.1, HEX], ['h-candle_triple', 1.2, 1.15, 0.9]], fp: [1.45, 1.4], h: 3.2, roof: true, light: [1.2, 0.9, 1.3],
    likes: ['lamp', 'candles', 'lantern'], each: {cool: 0.01},
    levels: [
      {cost: {t: 12, s: 6, wax: 5}, gives: {light: 0.08, cool: 0.05}},
      {cost: {wax: 12, glass: 5, c: 80}, gives: {light: 0.12, cool: 0.09}, adds: [['h-candle_melted', -1.15, 1.2, 1.3], ['h-candle_thin', -0.85, 1.35, 1]]},
      {cost: {wax: 20, salt: 6, glass: 8, c: 260}, gives: {light: 0.16, cool: 0.13}, adds: [['h-candle_triple', -1.35, 0.7, 1.1, 0, 1], ['h-lantern_standing', 0.75, 1.4, 0.8]]},
    ]},
  {id: 'shrine', cat: 'Works', name: 'Shrine', says: 'Nobody says who it is for.', parts: [['h-shrine_candles', 0, 0, 1.4]], fp: [0.8, 0.8], h: 2.5, light: [0, 1.4, 0.8],
    likes: ['candles', 'grave', 'marker'], each: {luck: 0.01},
    levels: [
      {cost: {s: 12, b: 6}, gives: {luck: 0.1}},
      {cost: {s: 20, wax: 8, linen: 6, c: 70}, gives: {luck: 0.15, cool: 0.04}, adds: [['h-plaque_candles', 0, 0, 0.85, 0, 0.78]]},
      {cost: {wax: 16, rune: 6, h: 2, c: 240}, gives: {luck: 0.2, cool: 0.08}, adds: [['x-rune', -0.85, 0.35, 0.7, 0, 0.4], ['x-rune', 0.85, 0.35, 0.7, 0, -0.6]]},
    ]},
  {id: 'names', cat: 'Works', name: 'Wall of Names', says: 'Two hundred winters. One name for each.', parts: [['m-wall_straight', 0, 0, 1.75], ['h-candle_triple', -1.35, 0.85, 0.7], ['h-plaque', 0, 0.62, 0.42, 0.62, 0, 1.25]], fp: [1.8, 0.95], h: 2, light: [-1.3, 0.8, 1],
    likes: ['candles', 'grave', 'bench'], each: {xp: 0.02}, keeper: 'wen', kept: {xp: 0.1},
    levels: [
      {cost: {s: 14, b: 6}, gives: {xp: 0.05}},
      {cost: {s: 30, wax: 6, iron: 6, c: 70}, gives: {xp: 0.1}, adds: [['h-plaque', -0.95, 0.62, 0.42, 0.62, 0, 1.25], ['h-plaque', 0.95, 0.62, 0.42, 0.62, 0, 1.25], ['h-candle_melted', 1.35, 0.85, 1]]},
      {cost: {first: 1, rune: 8, wax: 10, c: 240}, gives: {xp: 0.15, calm: 0.1}, adds: [['x-first', 0, -0.05, 0.95, 1.55]]},
    ]},
  {id: 'watch', cat: 'Works', name: 'Watchtower', says: 'From up there you can see how small it is.', parts: [['m-building_tower_A', 0, 0, 2.8]], fp: [1.3, 1.4], h: 6, roof: true,
    likes: ['torch', 'banner', 'stonefence'], each: {light: 0.02}, keeper: 'sefa', kept: {eye: 1},
    levels: [
      {cost: {t: 8, s: 16}, gives: {scout: 1}},
      {cost: {t: 18, s: 24, rope: 6, glass: 3, c: 90}, gives: {scout: 2}, adds: [['d-torch_lit', -1.05, 1.15, 1.4, 1.2], ['m-ladder', 1.05, 1.15, 2.6, 0, 0.1]]},
      {cost: {horn: 1, iron: 10, rope: 10, c: 260}, gives: {scout: 2, horn: 1}, adds: [['x-horn', 0.15, 1.35, 0.9, 1.5, 0.2]]},
    ]},
  {id: 'bell', cat: 'Works', name: 'Bell tower', says: 'It is rung for the ones who are still out.', parts: [['m-building_tower_base', 0, 0, 2.7], ['x-belfry', 0, 0, 1, 3.75]], fp: [1.35, 1.35], h: 6.2,
    likes: ['candles', 'stones', 'stonefence'], each: {calm: 0.02},
    levels: [
      {cost: {bell: 1, t: 20, s: 30, rope: 6}, gives: {calm: 0.12, bell: 1}},
      {cost: {s: 30, iron: 10, coal: 8, c: 120}, gives: {calm: 0.2, bell: 1}, adds: [['d-torch_lit', -1.1, 1.05, 1.4, 1.3], ['d-torch_lit', 1.1, 1.05, 1.4, 1.3]]},
      {cost: {rune: 6, coal: 12, wax: 10, c: 300}, gives: {calm: 0.3, bell: 1}, adds: [['x-rune', 1.2, 1.15, 0.8, 0, -0.3], ['x-rune', -1.2, 1.15, 0.8, 0, 0.5]]},
    ]},

  /* homes. Whoever comes to stay needs a bed */
  {id: 'cottage', cat: 'Homes', name: 'Cottage', beds: 2, parts: [['m-building_home_A', 0, 0, HEX]], fp: [1.3, 1.3], h: 3, roof: true, cost: {t: 8},
    looks: [[['m-building_home_A', 0, 0, HEX], ['m-resource_lumber', 1.25, 0.6, 1.5, 0, 1.57]], [['m-building_home_A', 0, 0, HEX], ['h-pumpkin_orange_small', 0.95, 1.3, 0.6], ['h-pumpkin_yellow_small', 1.25, 1.05, 0.5]]]},
  {id: 'longhouse', cat: 'Homes', name: 'Long house', beds: 3, parts: [['m-building_home_B', 0, 0, HEX]], fp: [1.5, 1.7], h: 4.2, roof: true, cost: {t: 14, s: 4},
    looks: [[['m-building_home_B', 0, 0, HEX], ['m-barrel', 1.35, 1.2, 3.4], ['m-bucket_empty', 1.5, 0.8, 4]]]},
  {id: 'rowhouse', cat: 'Homes', name: 'Row house', beds: 5, parts: [['m-building_home_A', -1.55, 0, HEX], ['m-building_home_B', 1.25, -0.1, HEX]], fp: [2.85, 1.7], h: 4.2, roof: true, cost: {t: 26, s: 14, iron: 4, linen: 3}},
  {id: 'tent', cat: 'Homes', name: 'Tent', beds: 1, parts: [['m-tent', 0, 0, 4.4]], fp: [1.0, 1.0], h: 2.2, cost: {t: 4},
    looks: [[['m-tent', 0, 0, 4.4], ['d-bed_floor', 0, 0, 0.55, 0, 0.3]]]},

  /* lights */
  {id: 'lantern', cat: 'Lights', name: 'Lantern post', parts: [['h-post_lantern', 0, 0, 1.0]], fp: [0.25, 0.25], h: 3.3, cost: {t: 2, s: 1}, light: [0, 2.6, 0.55], upTo: 3, gives: {light: 0.09}},
  {id: 'lamp', cat: 'Lights', name: 'Standing lamp', parts: [['h-lantern_standing', 0, 0, 1.3]], fp: [0.3, 0.3], h: 1.2, cost: {t: 1, s: 1}, light: [0, 1.0, 0]},
  {id: 'torch', cat: 'Lights', name: 'Torch', parts: [['h-post', 0, 0, 0.55], ['d-torch_lit', 0, 0.45, 1.4, 1.9]], fp: [0.2, 0.2], h: 2.6, cost: {t: 2}, light: [0, 2.6, 0.45]},
  {id: 'candles', cat: 'Lights', name: 'Candles', parts: [['h-candle_triple', 0, 0, 1.0]], fp: [0.3, 0.2], h: 0.8, solid: false, cost: {b: 2}, light: [0, 0.9, 0], dim: true,
    looks: [[['h-candle_melted', 0, 0, 1.3]], [['h-candle_thin', -0.15, 0, 1], ['h-candle', 0.12, 0.1, 0.9]]]},
  {id: 'skullcandle', cat: 'Lights', name: 'Skull candle', parts: [['h-skull_candle', 0, 0, 0.95]], fp: [0.4, 0.4], h: 1.1, cost: {b: 4, wax: 1}, light: [0, 1.2, 0], dim: true},
  {id: 'plaque', cat: 'Lights', name: 'Vigil stone', parts: [['h-plaque_candles', 0, 0, 0.9]], fp: [0.85, 0.85], h: 1, cost: {s: 4, wax: 2}, light: [0, 1.1, 0]},
  {id: 'brazier', cat: 'Lights', name: 'Coal fire', parts: [['x-coal', 0, 0, 0.8]], fp: [0.55, 0.5], h: 0.7, cost: {s: 2, coal: 2}, light: [0, 0.7, 0.1], c: '#ff7a36'},

  /* underfoot */
  {id: 'stones', cat: 'Paths', name: 'Flagstones', parts: [['h-path_A', 0, 0, 1.0]], fp: [0.9, 0.9], h: 0.1, solid: false, chain: true, cost: {s: 1},
    looks: [[['h-path_B', 0, 0, 1.0]], [['h-path_C', 0, 0, 1.0]], [['h-path_D', 0, 0, 1.0]]]},
  {id: 'slab', cat: 'Paths', name: 'Paving', parts: [['d-floor_tile_large', 0, 0, 0.5, -0.04]], fp: [1, 1], h: 0.1, solid: false, chain: true, cost: {s: 2},
    looks: [[['d-floor_tile_large_rocks', 0, 0, 0.5, -0.04]], [['d-floor_tile_big_grate', 0, 0, 0.5, -0.03]]]},
  {id: 'boards', cat: 'Paths', name: 'Boards', parts: [['m-pallet', 0, 0, 6.4, -0.46]], fp: [0.95, 0.95], h: 0.15, solid: false, chain: true, cost: {t: 1}},
  {id: 'earth', cat: 'Paths', name: 'Beaten earth', parts: [['m-building_dirt', 0, 0, 1.15, -0.06]], fp: [1.0, 1.1], h: 0.05, solid: false, chain: true, cost: {b: 1}},

  /* fences and walls */
  {id: 'fence', cat: 'Fences', name: 'Wooden fence', parts: [['m-fence_wood_straight', 0, 0, 2.6]], fp: [0.2, 1.45], h: 1.6, chain: true, cost: {t: 1}},
  {id: 'woodgate', cat: 'Fences', name: 'Wooden gate', parts: [['m-fence_wood_straight_gate', 0, 0, 2.6]], fp: [0.2, 1.45], h: 1.8, solid: false, chain: true, cost: {t: 2}},
  {id: 'stonefence', cat: 'Fences', name: 'Low stone wall', parts: [['m-fence_stone_straight', 0, 0, 2.6]], fp: [0.3, 1.45], h: 1, chain: true, cost: {s: 1}},
  {id: 'stonegate', cat: 'Fences', name: 'Low gate', parts: [['m-fence_stone_straight_gate', 0, 0, 2.6]], fp: [0.3, 1.45], h: 1, solid: false, chain: true, cost: {s: 2}},
  {id: 'iron', cat: 'Fences', name: 'Iron fence', parts: [['h-fence', 0, 0, 0.75]], fp: [1.5, 0.2], h: 1.7, chain: true, cost: {s: 2}},
  {id: 'irongate', cat: 'Fences', name: 'Iron gate', parts: [['h-fence_gate', 0, 0, 0.75]], fp: [1.5, 0.2], h: 2.2, solid: false, chain: true, cost: {s: 2, iron: 1}},
  {id: 'broken', cat: 'Fences', name: 'Broken fence', parts: [['h-fence_broken', 0, 0, 0.75]], fp: [1.5, 0.2], h: 1.7, chain: true, cost: {s: 1}},
  {id: 'wall', cat: 'Fences', name: 'Town wall', parts: [['m-wall_straight', 0, 0, 1.55]], fp: [1.55, 0.6], h: 1.8, chain: true, cost: {s: 5}},
  {id: 'pillar', cat: 'Fences', name: 'Gatepost', parts: [['h-fence_pillar', 0, 0, 0.9]], fp: [0.25, 0.25], h: 2, cost: {s: 1}, looks: [[['h-fence_pillar_broken', 0, 0, 0.9]], [['h-pillar', 0, 0, 0.6]]]},
  {id: 'arch', cat: 'Fences', name: 'Stone arch', parts: [['h-arch', 0, 0, 0.8]], fp: [1.7, 0.35], h: 3.5, solid: false, cost: {s: 10}},

  /* yard */
  {id: 'barrels', cat: 'Yard', name: 'Barrels', parts: [['d-barrel_small_stack', 0, 0, 0.8]], fp: [0.75, 0.4], h: 1.4, cost: {t: 3}, looks: [[['m-barrel', -0.4, 0, 4], ['m-barrel', 0.35, 0.05, 4.4]], [['d-keg', 0, 0, 0.55]]]},
  {id: 'crates', cat: 'Yard', name: 'Crates', parts: [['d-crates_stacked', 0, 0, 0.75]], fp: [0.8, 0.8], h: 1.6, cost: {t: 3}, looks: [[['d-box_stacked', 0, 0, 0.45]], [['m-crate_A_big', -0.25, 0, 4.4], ['m-crate_open', 0.5, 0.35, 3.6, 0, 0.5]]]},
  {id: 'sacks', cat: 'Yard', name: 'Sacks', parts: [['m-sack', -0.25, 0, 7.5, 0, 0.3], ['m-sack', 0.45, 0.1, 6.5, 0, 1.4], ['m-sack', 0.05, 0, 6, 0.5, 0.9]], fp: [0.75, 0.55], h: 1, cost: {t: 1, seed: 1}},
  {id: 'woodpile', cat: 'Yard', name: 'Woodpile', parts: [['m-resource_lumber', 0, 0, 3.6]], fp: [1.2, 0.55], h: 0.8, cost: {t: 4}},
  {id: 'stonepile', cat: 'Yard', name: 'Cut stone', parts: [['m-resource_stone', 0, 0, 3.6]], fp: [0.75, 0.75], h: 1, cost: {s: 4}},
  {id: 'barrow', cat: 'Yard', name: 'Wheelbarrow', parts: [['m-wheelbarrow', 0, 0, 5]], fp: [0.5, 1.1], h: 1, cost: {t: 3}},
  {id: 'rack', cat: 'Yard', name: 'Weapon rack', parts: [['m-weaponrack', 0, 0, 6]], fp: [0.6, 0.35], h: 1.2, cost: {t: 4, s: 2}},
  {id: 'target', cat: 'Yard', name: 'Target', parts: [['m-target', 0, 0, 5]], fp: [0.55, 0.3], h: 1.6, cost: {t: 2, linen: 1}},
  {id: 'bench', cat: 'Yard', name: 'Bench', parts: [['h-bench', 0, 0, 1.0]], fp: [1.0, 0.4], h: 0.5, cost: {t: 3}, looks: [[['h-bench_decorated', 0, 0, 0.85]]]},
  {id: 'table', cat: 'Yard', name: 'Supper table', parts: [['d-table_medium_decorated_A', 0, 0, 0.8]], fp: [0.8, 0.8], h: 1.5, cost: {t: 6}},
  {id: 'feast', cat: 'Yard', name: 'Long table', parts: [['d-table_long_decorated_A', 0, 0, 0.75], ['d-chair', -1.1, -0.7, 0.75, 0, 1.57], ['d-chair', 1.1, 0.4, 0.75, 0, -1.57], ['d-stool', -1.05, 0.6, 0.75]], fp: [1.3, 1.6], h: 1.5, cost: {t: 14, glass: 3, seed: 3}, looks: [[['d-table_long_decorated_C', 0, 0, 0.75], ['d-stool', -1.05, -0.4, 0.75], ['d-stool', 1.05, 0.5, 0.75]]]},
  {id: 'banner', cat: 'Yard', name: 'Banner', parts: [['h-post', 0, -0.4, 0.95], ['d-banner_red', 0, 0.05, 0.7, 0.4]], fp: [0.2, 0.2], h: 3, cost: {t: 2, c: 10},
    looks: ['white', 'green', 'blue', 'brown'].map(c => [['h-post', 0, -0.4, 0.95], ['d-banner_' + c, 0, 0.05, 0.7, 0.4]])},
  {id: 'scaffold', cat: 'Yard', name: 'Scaffolding', parts: [['m-building_scaffolding', 0, 0, 2.2]], fp: [2.0, 2.1], h: 2.9, cost: {t: 10, rope: 2}},
  {id: 'chest', cat: 'Yard', name: 'Old trunk', parts: [['d-trunk_large_A', 0, 0, 0.8]], fp: [0.65, 0.55], h: 0.8, cost: {t: 4}, looks: [[['d-trunk_medium_B', 0, 0, 1]], [['d-trunk_small_C', 0, 0, 1.1]]]},

  /* grim things */
  {id: 'grave', cat: 'Grim', name: 'Grave', parts: [['h-grave_A', 0, 0, 0.9]], fp: [0.9, 0.45], h: 1.9, cost: {s: 3}, looks: [[['h-grave_B', 0, 0, 0.9]], [['h-grave_A_destroyed', 0, 0, 0.9]], [['h-gravestone', 0, 0, 1.1]]]},
  {id: 'marker', cat: 'Grim', name: 'Grave marker', parts: [['h-gravemarker_A', 0, 0, 1.2]], fp: [0.45, 0.2], h: 1.3, cost: {s: 2}, looks: [[['h-gravemarker_B', 0, 0, 1.2]]]},
  {id: 'coffin', cat: 'Grim', name: 'Coffin', parts: [['h-coffin', 0, 0, 0.75]], fp: [0.75, 1.1], h: 1, cost: {t: 4}, looks: [[['h-coffin_decorated', 0, 0, 0.75]]]},
  {id: 'skull', cat: 'Grim', name: 'Skull post', parts: [['h-post_skull', 0, 0, 0.85]], fp: [0.2, 0.2], h: 2.8, cost: {t: 2, b: 2}},
  {id: 'ribs', cat: 'Grim', name: 'Old ribs', parts: [['h-ribcage', 0, 0, 1.3]], fp: [0.5, 0.5], h: 0.8, solid: false, cost: {b: 3}},
  {id: 'pumpkins', cat: 'Grim', name: 'Lantern gourd', parts: [['h-pumpkin_orange_jackolantern', 0, 0, 0.75]], fp: [0.55, 0.5], h: 1, cost: {t: 2}, light: [0, 0.7, 0.7], looks: [[['h-pumpkin_yellow_jackolantern', 0, 0, 0.75]]]},
  {id: 'scarecrow', cat: 'Grim', name: 'Scarecrow', parts: [['h-gravemarker_A', 0, 0, 1.75], ['h-pumpkin_orange_jackolantern', 0, 0.12, 0.42, 1.75], ['d-banner_thin_brown', 0, 0.22, 0.42, 0.5]], fp: [0.5, 0.3], h: 2.4, cost: {t: 3, linen: 1}},
  {id: 'tomb', cat: 'Grim', name: 'Family crypt', parts: [['h-crypt', 0, 0, 0.55]], fp: [1.7, 2.2], h: 4.4, cost: {s: 40, iron: 4, wax: 4}, light: [0, 1.4, 2.3]},
  {id: 'memorial', cat: 'Grim', name: 'Old shrine', parts: [['h-shrine', 0, 0, 1.1]], fp: [0.65, 0.65], h: 2.6, cost: {s: 8}},

  /* growing things */
  {id: 'deadtree', cat: 'Nature', name: 'Dead tree', parts: [['h-tree_dead_medium', 0, 0, 1.0]], fp: [0.35, 0.35], h: 4, cost: {t: 2}, looks: [[['h-tree_dead_small', 0, 0, 1]], [['h-tree_dead_large', 0, 0, 0.85]], [['h-tree_dead_large_decorated', 0, 0, 0.85]]]},
  {id: 'pine', cat: 'Nature', name: 'Rust pine', parts: [['h-tree_pine_orange_medium', 0, 0, 0.7]], fp: [0.45, 0.45], h: 4.2, cost: {t: 4}, looks: [[['h-tree_pine_yellow_medium', 0, 0, 0.7]], [['h-tree_pine_orange_small', 0, 0, 0.75]], [['h-tree_pine_yellow_large', 0, 0, 0.62]]]},
  {id: 'tree', cat: 'Nature', name: 'Young tree', parts: [['m-tree_single_A', 0, 0, 3.2]], fp: [0.45, 0.45], h: 3.8, cost: {t: 3}, looks: [[['m-tree_single_B', 0, 0, 3]]]},
  {id: 'grove', cat: 'Nature', name: 'Thicket', parts: [['m-trees_A_small', 0, 0, 2.4]], fp: [1.4, 1.4], h: 2.7, cost: {t: 6}, looks: [[['m-trees_B_small', 0, 0, 2.6]]]},
  {id: 'stump', cat: 'Nature', name: 'Stumps', parts: [['m-tree_single_B_cut', 0, 0, 3.4], ['m-tree_single_A_cut', 0.75, 0.3, 2.4]], fp: [0.6, 0.45], h: 0.7, cost: {t: 1}},
  {id: 'rocks', cat: 'Nature', name: 'Rocks', parts: [['m-rock_single_E', 0, 0, 3]], fp: [0.7, 0.45], h: 0.6, cost: {s: 1}, looks: [[['m-rock_single_C', 0, 0, 4]], [['m-rock_single_D', 0, 0, 4.4]]]},
  {id: 'crag', cat: 'Nature', name: 'Crag', parts: [['m-mountain_A', 0, 0, 1.35]], fp: [1.15, 1.2], h: 1.9, cost: {s: 8}, looks: [[['m-mountain_B', 0, 0, 1.2]], [['m-mountain_C', 0, 0, 1.3]]]},
  {id: 'gourds', cat: 'Nature', name: 'Gourds', parts: [['h-pumpkin_orange', -0.35, 0, 0.7], ['h-pumpkin_yellow_small', 0.45, 0.2, 0.75], ['h-pumpkin_orange_small', 0.3, -0.45, 0.65]], fp: [0.8, 0.65], h: 0.6, solid: false, cost: {seed: 1}},
  {id: 'reeds', cat: 'Nature', name: 'Reeds', parts: [['m-waterplant_C', 0, 0, 6], ['m-waterplant_B', 0.45, 0.25, 5], ['m-waterplant_A', -0.4, 0.2, 6]], fp: [0.6, 0.45], h: 1.2, solid: false, cost: {seed: 1}},

  /* what you brought home from the bottom of things. need: whose floor you have to have cleared */
  ...[
    ['tr_crypt', 'crypt', "The Founder's arms", [['h-gravestone', 0, 0, 1.15], ['d-sword_shield_gold', 0, 0.32, 0.6, 0.45]], 2],
    ['tr_cellar', 'cellar', 'The last barrel', [['d-keg_decorated', 0, 0, 0.6]], 1.3],
    ['tr_holes', 'holes', 'What the roots held', [['h-tree_dead_small', 0, 0, 0.8], ['h-skull', 0.1, 0.4, 0.55, 0.35]], 2.5],
    ['tr_undercroft', 'undercroft', "Amias's count", [['d-column', 0, 0, 0.85], ['w-spellbook_closed', 0, 0.05, 1.6, 1.22, 0.4]], 1.7],
    ['tr_stair', 'stair', 'A seat of bone', [['h-ribcage', 0, -0.1, 1.5, 0.35], ['h-skull', -0.45, 0.45, 0.45], ['h-skull', 0.45, 0.45, 0.45, 0, 0.4], ['h-bone_C', 0, 0.55, 1]], 1.6],
    ['tr_cells', 'cells', 'Eleven keys', [['h-post', 0, 0, 0.7], ['d-keyring_hanging', 0, 0.55, 0.95, 1.05]], 2.3],
    ['tr_race', 'race', "Her bucket", [['m-bucket_water', 0, 0, 7], ['m-waterplant_B', 0.35, 0.2, 6]], 1.4],
    ['tr_lots', 'lots', 'The cup', [['d-table_small_decorated_A', 0, 0, 0.8], ['w-mug_full', -0.15, 0.2, 1.4, 0.78]], 1.5],
    ['tr_eels', 'eels', "Nock's barrel", [['d-barrel_large', 0, 0, 0.55], ['m-waterplant_C', 0, 0, 5, 1.15]], 1.9],
    ['tr_gallery', 'gallery', 'Lamps that went down', [['h-lantern_standing', -0.4, 0, 1.05], ['h-lantern_standing', 0.4, 0.1, 0.95, 0, 0.5], ['h-lantern_standing', 0, -0.35, 1.25, 0, 0.9]], 1.2],
    ['tr_gut', 'gut', 'Its number', [['m-rock_single_E', 0, 0, 4], ['d-sword_shield_broken', 0, 0.35, 0.65, 0.4, 0, -0.3]], 1.4],
    ['tr_powder', 'powder', 'Damp powder', [['d-barrel_small', -0.3, 0, 0.7], ['d-barrel_small', 0.45, 0.1, 0.7, 0, 0.5], ['d-barrel_small', 0.05, 0, 0.7, 0.7, 0.9]], 1.5],
    ['tr_reeve', 'reeve', 'The empty chair', [['h-plaque', 0, 0, 0.75], ['d-chair', 0, 0, 1.15, 0.25]], 1.8],
    ['tr_icehouse', 'icehouse', 'Salt for the road', [['x-salt', 0, 0, 1]], 0.8],
    ['tr_well', 'well', 'Forty steps of rope', [['x-rope', 0, 0, 1]], 0.8],
    ['tr_long', 'long', "The First Given's stone", [['x-rune', 0, 0, 1.4], ['h-candle_triple', 0.75, 0.4, 0.7]], 1.5],
    ['tr_twins', 'twins', 'Two brothers', [['h-gravemarker_A', -0.4, 0, 1.25, 0, 0.1], ['h-gravemarker_A', 0.4, 0, 1.25, 0, -0.1], ['h-candle_melted', 0, 0.35, 0.8]], 1.5],
    ['tr_cold', 'cold', 'A winter that did not end', [['d-column', 0, 0, 0.8], ['h-lantern_standing', 0, 0, 0.8, 1.05]], 1.8],
  ].map(([id, need, name, parts, h]) => ({id, cat: 'Trophies', need, name, parts, h, fp: [0.65, 0.55], cost: {c: 30}})),

  /* the villagers' own houses: movable, never removed */
  {id: 'f_smith', fixed: 'smith', name: 'Smithy', parts: [['m-building_blacksmith', 0, 0, HEX]], fp: [2.0, 1.8], h: 3.3, roof: true, light: [1.2, 1.4, 1.6], likes: ['woodpile', 'stonepile', 'rack'], each: {dmg: 0.02}},
  {id: 'f_setter', fixed: 'setter', name: "Bone-setter's house", parts: [['m-building_church', 0, 0, 3.0]], fp: [1.55, 1.8], h: 4.8, roof: true, likes: ['garden', 'bench', 'candles'], each: {hp: 3}},
  {id: 'f_stitcher', fixed: 'stitcher', name: "Stitcher's house", parts: [['m-building_home_B', 0, 0, 3.0]], fp: [1.4, 1.6], h: 4, roof: true, likes: ['crates', 'barrels', 'banner'], each: {carry: 2}},
  {id: 'f_widow', fixed: 'widow', name: "Widow's house", parts: [['m-building_home_A', 0, 0, 3.4]], fp: [1.4, 1.4], h: 3.2, roof: true, light: [0, 1.4, 1.5], likes: ['candles', 'lantern', 'deadtree'], each: {light: 0.02}},
  {id: 'f_tally', fixed: 'tally', name: "Tallyman's stall", parts: [['m-building_market', 0, 0, 2.6]], fp: [2.3, 1.6], h: 2.7, roof: true, light: [0, 2.2, 1.4], likes: ['crates', 'barrow', 'lamp'], each: {silver: 0.03}},
  {id: 'f_home', fixed: 'home', name: 'Your house', parts: [['m-building_home_B', 0, 0, 3.0]], fp: [1.4, 1.6], h: 4, roof: true, likes: ['tree', 'bench', 'lamp'], each: {xp: 0.02}},
  {id: 'f_well', fixed: 'well', name: 'The well', parts: [['m-building_well', 0, 0, HEX]], fp: [1.15, 1.25], h: 2.6, roof: true, likes: ['stones', 'bench', 'reeds'], each: {regen: 0.3}},
  {id: 'f_elias', fixed: 'elias', name: "Elias's grave", parts: [['h-grave_B', 0, 0, 0.9], ['h-candle_triple', 0.4, 1.3, 0.9]], fp: [0.9, 0.45], h: 2, light: [0.4, 0.9, 1.3], likes: ['candles', 'pine', 'gourds'], each: {luck: 0.01}},
];
export const BUILD_BY_ID = Object.fromEntries(BUILD.map(b => [b.id, b]));
export const CATS = ['Works', 'Homes', 'Lights', 'Paths', 'Fences', 'Yard', 'Grim', 'Nature', 'Trophies', 'Land'];
export const TOP_LEVEL = 3;

/* ---------- one thing, as it stands there ---------- */
// An item in the save: t what, x z r where. lv how far a work has come, wip what it is being raised to, roof its own colour, v which look
export const levelOf = it => (BUILD_BY_ID[it.t].levels ? it.lv ?? 1 : 0);
export function partsOf(def, it = {}) {
  if (!def.levels) return it.v && def.looks && def.looks[it.v - 1] || def.parts;
  const lv = it.lv ?? 1;
  return lv < 1 ? [['m-building_stage_A', 0, 0, Math.min(2.6, def.fp[0] * 1.6)]] : [...def.parts, ...def.levels.slice(1, lv).flatMap(l => l.adds || [])];
}
export const placed = id => G.save.layout.filter(it => it.t === id);
// how far a kind of work has come. There used to be villages with two of the same, so they are added up
export const workLevel = id => Math.min(TOP_LEVEL, placed(id).reduce((n, it) => n + levelOf(it), 0));
export const cleared = need => (G.save.deep[need] || 0) > 0;
export const mayBuild = def => !(def.need && !cleared(def.need)) && !(def.levels && placed(def.id).length);
// what the next step costs, or null when there is none
const cheaper = cost => { const less = 1 - Math.min(0.5, sum('cheap')); return less < 1 ? Object.fromEntries(Object.entries(cost).map(([k, v]) => [k, k === 't' || k === 's' ? Math.max(1, Math.round(v * less)) : v])) : cost; };
export const priceOf = def => cheaper(def.levels ? def.levels[0].cost : def.cost);
export function nextCost(it) { const def = BUILD_BY_ID[it.t], l = def.levels && def.levels[it.wip ? 9 : levelOf(it)]; return l ? cheaper(l.cost) : null; }
export const refund = it => { const def = BUILD_BY_ID[it.t], back = {}; for (const cost of def.levels ? def.levels.slice(0, it.wip || levelOf(it)).map(l => l.cost) : [def.cost]) for (const [k, v] of Object.entries(cost)) back[k] = (back[k] || 0) + (k === 't' || k === 's' ? Math.floor(v * (1 - Math.min(0.5, sum('cheap')))) : v); return back; };

/* ---------- what stands beside it ---------- */
const NEAR = 2.4;   // from wall to wall
const wide = def => (def.fp[0] + def.fp[1]) / 2;
export const beside = (a, b) => Math.hypot(a.x - b.x, a.z - b.z) - wide(BUILD_BY_ID[a.t]) - wide(BUILD_BY_ID[b.t]) < NEAR;
// which of the things it likes it has. extra: something that is only being held over the ground so far
export function company(it, extra) {
  const def = BUILD_BY_ID[it.t], out = [];
  for (const like of def.likes || []) if (G.save.layout.some(o => o !== it && o.t === like && beside(it, o)) || (extra && extra.t === like && beside(it, extra))) out.push(like);
  return out;
}
export const liked = id => BUILD.filter(b => (b.likes || []).includes(id));   // who would be glad of it

/* ---------- people ---------- */
export const FREED = ['maud', 'novice', 'jory', 'edda', 'sefa', 'wen'];
export const beds = () => G.save.layout.reduce((n, it) => n + (BUILD_BY_ID[it.t].beds || 0), 0);
export const saved = () => FREED.filter(id => G.save.freed[id] === 1);
export const housed = id => { const i = saved().indexOf(id); return i >= 0 && i < beds(); };   // first come, first bedded
export const HANDS = 10;
export const hands = () => Math.max(0, Math.min(G.save.hands, beds() - saved().length));

/* ---------- what it all gives ---------- */
export function givesOf(it) {   // one building, with everything that comes of where it stands
  const def = BUILD_BY_ID[it.t], out = [], lv = levelOf(it);
  if (def.levels && lv > 0) out.push(def.levels[lv - 1].gives);
  if (def.levels && lv > 0 && def.keeper && housed(def.keeper)) out.push(def.kept);
  if (def.each && (!def.levels || lv > 0)) for (const _ of company(it)) out.push(def.each);
  return out;
}
export function villageGives() {
  const out = [], done = new Set();
  for (const it of G.save.layout) {
    const def = BUILD_BY_ID[it.t];
    if (def.levels) {
      if (done.has(it.t)) continue;
      done.add(it.t);
      const all = placed(it.t), best = all.reduce((a, b) => (levelOf(b) > levelOf(a) ? b : a)), lv = workLevel(it.t);
      if (lv > 0) out.push(...givesOf({...best, lv}));
    } else if (def.each) out.push(...givesOf(it));
    else if (def.upTo && placed(it.t).indexOf(it) < def.upTo) out.push(def.gives);
  }
  for (const id of saved()) if (FOLK[id].gives && housed(id)) out.push(FOLK[id].gives);
  return out;
}
export const sum = key => villageGives().reduce((n, g) => n + (g[key] || 0), 0);
export const says = gives => Object.entries(gives).map(([k, v]) => GIVES[k](v));
export function total(list) { const all = {}; for (const g of list) for (const [k, v] of Object.entries(g)) all[k] = (all[k] || 0) + v; return all; }

/* ---------- the plan pinned to the gate ---------- */
// {t: 'tavern', lv: 2}, {up: 'smith'} or {land: 'w'}. What it still needs is marked out there
export function planCost(p = G.save.plan) {
  if (!p) return null;
  if (p.t) {
    const def = BUILD_BY_ID[p.t], it = def && placed(p.t)[0];
    if (!def || (def.levels && it && Math.max(levelOf(it), it.wip || 0) >= p.lv)) return null;
    return def.levels ? cheaper(def.levels[Math.min(TOP_LEVEL, p.lv) - 1].cost) : priceOf(def);
  }
  if (p.up) return FOLK[p.up] && FOLK[p.up].up ? FOLK[p.up].up.costs[G.save.up[p.up]] || null : null;
  if (p.land) return landCost(p.land);
  return null;
}
export function planName(p = G.save.plan) {
  if (!planCost(p)) return '';
  if (p.t) { const def = BUILD_BY_ID[p.t]; return def.name + (def.levels && p.lv > 1 ? ', level ' + p.lv : ''); }
  return p.up ? FOLK[p.up].up.name + ', level ' + (G.save.up[p.up] + 1) : 'More land to the ' + SIDE[p.land];
}
export function planMet(what, which) { const p = G.save.plan; if (p && p[what] === which) G.save.plan = null; }   // it stands, or somebody is at it
export const lacking = cost => Object.entries(cost).filter(([k, v]) => stock(k) < v).map(([k, v]) => [k, v - stock(k)]);

/* ---------- land ---------- */
export const SIDE = {w: 'west', e: 'east', s: 'south'}, STEP = 7, MOST = 3;
export const wallsNow = () => ({x0: -15 - STEP * G.save.land.w, x1: 15 + STEP * G.save.land.e, z0: -17, z1: 17 + STEP * G.save.land.s});
export function landCost(side) {
  const L = G.save.land, n = L.w + L.e + L.s;
  if (L[side] >= MOST) return null;
  return cheaper({t: 14 + 7 * n, s: 16 + 9 * n, iron: 2 + n, ...(n > 1 ? {rope: 1 + n} : {}), ...(n > 4 ? {coal: 2 * n - 6} : {})});
}

/* ---------- while you were away ---------- */
// Called once for every raid that ends, however it ended. Returns what there is to tell
export function whileAway() {
  const s = G.save, out = {done: [], brought: {}, came: 0, waiting: []};
  for (const it of s.layout) if (it.wip) { it.lv = it.wip; delete it.wip; out.done.push(BUILD_BY_ID[it.t].name + (it.lv > 1 ? ', level ' + it.lv : '')); }
  const bring = (k, n) => { if (n > 0) { out.brought[k] = (out.brought[k] || 0) + Math.round(n); s.mats[k] += Math.round(n); } };
  const all = total(villageGives());
  bring('t', all.bringT || 0); bring('s', all.bringS || 0);
  for (let i = 0; i < hands(); i++) bring('tsb'[(i + s.raids) % 3], 1);
  if (beds() - saved().length > s.hands && s.hands < HANDS && s.raids > 0) { s.hands++; out.came = 1; }
  out.waiting = saved().filter(id => !housed(id));
  return out;
}

// what a save may hold
export function mendLayout(list) {
  return list.filter(i => i && BUILD_BY_ID[i.t] && [i.x, i.z, i.r].every(Number.isFinite)).map(i => {
    const def = BUILD_BY_ID[i.t], o = {t: i.t, x: i.x, z: i.z, r: i.r};
    if (def.levels) { o.lv = Number.isInteger(i.lv) ? Math.min(TOP_LEVEL, Math.max(0, i.lv)) : 1; if (Number.isInteger(i.wip) && i.wip > o.lv && i.wip <= TOP_LEVEL) o.wip = i.wip; else if (o.lv < 1) o.wip = 1; }
    if (def.roof && ['rust', 'slate', 'moss', 'ash'].includes(i.roof)) o.roof = i.roof;
    if (def.looks && Number.isInteger(i.v) && i.v > 0 && i.v <= def.looks.length) o.v = i.v;
    return o;
  });
}
export const costWords = cost => Object.entries(cost).map(([k, v]) => v + ' ' + MAT_NAMES[k]).join(', ');
