// Everything that is data: the save, weapons and charms, villagers, things you can build, notes.
import {pick, rand, irand} from './core.js';

/* ---------- weapons and charms ---------- */
export const WEAPONS = {
  knives:     {name: 'Carving Knives', dmg: 1.0, cd: 0.54, reach: 1.95, hits: 2, anim: ['1H_Melee_Attack_Slice_Horizontal', '1H_Melee_Attack_Slice_Diagonal'], speed: 2.3, at: 0.12, len: 0.38, model: null, note: 'Quick. Cuts two at once.'},
  sword:      {name: 'Short Sword', dmg: 1.55, cd: 0.64, reach: 2.25, hits: 2, anim: ['1H_Melee_Attack_Slice_Horizontal', '1H_Melee_Attack_Slice_Diagonal'], speed: 2.0, at: 0.14, len: 0.42, model: 'w-sword_1handed', note: 'Balanced, with a longer reach.'},
  hatchet:    {name: 'Hatchet', dmg: 2.1, cd: 0.76, reach: 2.05, hits: 2, anim: ['1H_Melee_Attack_Chop'], speed: 1.9, at: 0.18, len: 0.46, model: 'w-axe_1handed', note: 'Heavy chops that take limbs.', sever: true},
  greataxe:   {name: 'Great Axe', dmg: 3.6, cd: 1.15, reach: 2.55, hits: 4, anim: ['2H_Melee_Attack_Chop'], speed: 1.55, at: 0.3, len: 0.7, model: 'w-axe_2handed', two: true, note: 'Slow. Splits whatever it meets.', sever: true},
  greatsword: {name: 'Greatsword', dmg: 2.8, cd: 0.95, reach: 2.8, hits: 4, anim: ['2H_Melee_Attack_Slice'], speed: 1.7, at: 0.24, len: 0.6, model: 'w-sword_2handed_color', two: true, note: 'Sweeps wide around you.'},
};
export const RARITY = [
  {id: 'common', label: '', color: '#cfc6b4', mul: 1, perks: 0, silver: 8},
  {id: 'fine', label: 'Fine', color: '#8fc27a', mul: 1.2, perks: 0, silver: 18},
  {id: 'grim', label: 'Grim', color: '#7fa6e8', mul: 1.4, perks: 1, silver: 36},
  {id: 'relic', label: 'Relic', color: '#e9a13c', mul: 1.7, perks: 2, silver: 75},
];
export const PERKS = {
  leech:  {text: 'Each kill mends 5 health'},
  quick:  {text: 'Lunge returns a quarter sooner'},
  greed:  {text: '+25% silver found'},
  marrow: {text: '+1 bone from every kill'},
  ward:   {text: '+20 health'},
  luck:   {text: 'Better finds'},
  light:  {text: 'Your lantern reaches further'},
};
const CHARMS = {
  foot:   {name: "Hare's Foot", perk: 'luck'},
  wax:    {name: 'Grave Wax', perk: 'ward'},
  coin:   {name: "Tallyman's Coin", perk: 'greed'},
  thread: {name: "Widow's Thread", perk: 'quick'},
  tooth:  {name: 'Milk Tooth', perk: 'leech'},
  wick:   {name: 'Black Wick', perk: 'light'},
};
const RELIC_NAMES = {knives: 'The Two Sisters', sword: "Constable's Mercy", hatchet: 'Orchard Widower', greataxe: 'The Lot Drawer', greatsword: 'Harvest Home'};

let uid = 1;
export function makeGear(type, base, rarity) {
  const r = RARITY[rarity];
  const g = {id: 'g' + Date.now().toString(36) + (uid++), type, base, rarity, perks: []};
  if (type === 'weapon') {
    const pool = ['leech', 'quick', 'greed', 'marrow', 'ward'];
    while (g.perks.length < r.perks) { const p = pick(pool); if (!g.perks.includes(p)) g.perks.push(p); }
    g.name = rarity === 3 ? RELIC_NAMES[base] : (r.label ? r.label + ' ' : '') + WEAPONS[base].name;
  } else {
    g.perks = [CHARMS[base].perk];
    if (rarity >= 2) { const p = pick(['leech', 'quick', 'greed', 'ward'].filter(x => x !== g.perks[0])); g.perks.push(p); }
    g.name = (r.label ? r.label + ' ' : '') + CHARMS[base].name;
  }
  return g;
}
// tier 0 easy ... 2 hard; luck shifts toward rarer
export function rollGear(tier, luck = 0) {
  const x = Math.random() + luck + tier * 0.17;
  const rarity = x > 1.27 ? 3 : x > 0.97 ? 2 : x > 0.55 ? 1 : 0;
  if (Math.random() < 0.3) return makeGear('charm', pick(Object.keys(CHARMS)), Math.max(1, rarity));
  const bases = tier === 0 ? ['sword', 'hatchet', 'sword', 'knives', 'greatsword'] : ['sword', 'hatchet', 'greataxe', 'greatsword', 'knives'];
  const base = pick(bases);
  return makeGear('weapon', base, base === 'knives' ? Math.max(1, rarity) : rarity);   // plain knives are already yours
}
export function gearLines(g) {
  const out = [];
  if (g.type === 'weapon') {
    const w = WEAPONS[g.base], m = RARITY[g.rarity].mul;
    out.push('Damage ' + (w.dmg * m).toFixed(1) + ' · ' + (w.cd < 0.6 ? 'very fast' : w.cd < 0.8 ? 'fast' : w.cd < 1 ? 'steady' : 'slow') + ' · reach ' + w.reach.toFixed(1));
  }
  for (const p of g.perks) out.push(PERKS[p].text);
  return out;
}

/* ---------- costs ---------- */
export const MAT_NAMES = {t: 'timber', s: 'stone', b: 'bone', c: 'silver', h: 'heartstone'};
export const MAT_ICON = {t: '▤', s: '⬢', b: '✚', c: '◉', h: '◆'};
export const MAT_COLOR = {t: '#c89155', s: '#a9aeb8', b: '#e6dcc3', c: '#d9d2a6', h: '#ff5a4a'};
export const costText = cost => Object.entries(cost).map(([k, v]) => v + ' ' + MAT_NAMES[k] + (k === 'h' && v > 1 ? 's' : '')).join(', ');

/* ---------- villagers ---------- */
export const FOLK = {
  smith: {
    name: 'Hobb the Smith', model: 'barbarian', hide: ['Barbarian_Hat'], tint: '#e8d2c4', height: 2.25, work: 'Interact',
    lines: ['My Anna kept the bellows. Now her arms do. Do not look at the forge like that.', 'Bring me stone. A dull blade only bruises what is already dead.', 'Every winter they rise higher. Every winter somebody stops asking why.'],
    up: {name: 'Forge', does: 'Every blade bites 20% harder and reaches further.', costs: [{s: 8, t: 4}, {s: 18, t: 10}, {s: 30, t: 16, h: 1}]},
  },
  setter: {
    name: 'Mother Ysolde, Bone-setter', model: 'mage', hide: ['Mage_Hat'], tint: '#cfe0d2', height: 2.05, work: 'Interact',
    lines: ['Bone knits to bone. Where it comes from is your business.', 'You smell of the Orchard. Sit. Do not tell me who you saw.', 'Your brother had a strong heart. Has. Had. Hold still.'],
    up: {name: 'Infirmary', does: '+25 health, and wounds close faster out of a fight.', costs: [{b: 8}, {b: 18, t: 8}, {b: 30, t: 12, h: 1}]},
  },
  stitcher: {
    name: 'Wren the Stitcher', model: 'rogue', hide: [], tint: '#f0dcc8', height: 1.9, work: 'Interact',
    lines: ['Satchel, boots, lips. I can stitch anything shut.', 'You carry too much. The dead notice the heavy ones.', 'Elias used to bring me apples. I never ate them.'],
    up: {name: 'Loom', does: 'Carry 15 more before you slow, and loot leaps to you from further.', costs: [{t: 8, b: 4}, {t: 18, b: 10}, {t: 28, b: 16, c: 60}]},
  },
  widow: {
    name: 'The Widow Marrow', model: 'mage', hide: [], tint: '#6f6680', height: 2.0, work: 'Interact',
    lines: ['He screams from the mantel at night. I sleep better for it.', 'A stone held is a soul held. Burn it and they go. Sell it and they stay.', 'The Tallyman came to my door the winter they took your brother. He brought a list.'],
    up: {name: 'Lantern rite', does: 'Your lantern sees more: loot, then the dead, on your map.', costs: [{h: 1, b: 6}, {h: 2, b: 14}, {h: 3, b: 24}]},
  },
  tally: {
    name: 'The Tallyman', model: 'knight', hide: ['Knight_Cape'], tint: '#8d7a63', height: 2.2, work: 'Interact',
    lines: ['Everything has a weight. I only write it down.', 'Stones, please. I plant them somewhere they are wanted.', 'You owe nothing. Yet. I keep the page open.'],
  },
};

/* ---------- things to build ---------- */
// fp: footprint half-width / half-depth for blocking; solid false = can be walked over
export const BUILD = [
  // homes
  {id: 'cottage', cat: 'Homes', name: 'Cottage', parts: [['m-building_home_A', 0, 0, 3.2]], fp: [1.3, 1.3], h: 3, cost: {t: 8}},
  {id: 'longhouse', cat: 'Homes', name: 'Long house', parts: [['m-building_home_B', 0, 0, 3.2]], fp: [1.5, 1.7], h: 4.2, cost: {t: 14, s: 4}},
  {id: 'tavern', cat: 'Homes', name: 'Tavern', parts: [['m-building_tavern', 0, 0, 3.2]], fp: [1.9, 2], h: 4.5, cost: {t: 20, s: 8}, perk: {tavern: 1}, bonus: '+10% silver found'},
  {id: 'watch', cat: 'Homes', name: 'Watchtower', parts: [['m-building_tower_A', 0, 0, 2.8]], fp: [1.3, 1.4], h: 6, cost: {t: 8, s: 16}},
  {id: 'windmill', cat: 'Homes', name: 'Windmill', parts: [['m-building_windmill', 0, 0, 3.2]], fp: [1.7, 1.1], h: 4.8, cost: {t: 16, s: 6}},
  {id: 'lumber', cat: 'Homes', name: 'Wood shed', parts: [['m-building_lumbermill', 0, 0, 2.8]], fp: [1.9, 1.6], h: 4.6, cost: {t: 14}},
  {id: 'garden', cat: 'Homes', name: 'Herb garden', parts: [['m-building_grain', 0, 0, 1.5]], fp: [1.4, 1.5], h: 0.6, solid: false, cost: {t: 6, b: 4}, perk: {garden: 1}, bonus: 'Start raids with +1 tonic (up to 2)'},
  {id: 'tent', cat: 'Homes', name: 'Tent', parts: [['m-tent', 0, 0, 4.4]], fp: [1.0, 1.0], h: 2.2, cost: {t: 4}},
  // lights and rites
  {id: 'lantern', cat: 'Lights', name: 'Lantern post', parts: [['h-post_lantern', 0, 0, 1.0]], fp: [0.25, 0.25], h: 3.3, cost: {t: 2, s: 1}, perk: {lanterns: 1}, bonus: 'Your lantern reaches further (up to 3)', light: [0, 2.6, 0.55]},
  {id: 'lamp', cat: 'Lights', name: 'Standing lamp', parts: [['h-lantern_standing', 0, 0, 1.3]], fp: [0.3, 0.3], h: 1.2, cost: {t: 1, s: 1}, light: [0, 1.0, 0]},
  {id: 'torch', cat: 'Lights', name: 'Torch', parts: [['h-post', 0, 0, 0.55], ['d-torch_lit', 0, 0.45, 1.4, 1.9]], fp: [0.2, 0.2], h: 2.6, cost: {t: 2}, light: [0, 2.6, 0.45]},
  {id: 'candles', cat: 'Lights', name: 'Candles', parts: [['h-candle_triple', 0, 0, 1.0]], fp: [0.3, 0.2], h: 0.8, solid: false, cost: {b: 2}, light: [0, 0.9, 0]},
  {id: 'shrine', cat: 'Lights', name: 'Shrine', parts: [['h-shrine_candles', 0, 0, 1.4]], fp: [0.8, 0.8], h: 2.5, cost: {s: 12, b: 6}, perk: {shrine: 1}, bonus: 'Better finds in raids', light: [0, 1.4, 0.8]},
  // fences and walls
  {id: 'fence', cat: 'Fences', name: 'Wooden fence', parts: [['m-fence_wood_straight', 0, 0, 2.6]], fp: [0.2, 1.45], h: 1.6, cost: {t: 1}},
  {id: 'stonefence', cat: 'Fences', name: 'Low stone wall', parts: [['m-fence_stone_straight', 0, 0, 2.6]], fp: [0.3, 1.45], h: 1, cost: {s: 1}},
  {id: 'iron', cat: 'Fences', name: 'Iron fence', parts: [['h-fence', 0, 0, 0.75]], fp: [1.5, 0.2], h: 1.7, cost: {s: 2}},
  {id: 'broken', cat: 'Fences', name: 'Broken fence', parts: [['h-fence_broken', 0, 0, 0.75]], fp: [1.5, 0.2], h: 1.7, cost: {s: 1}},
  // yard
  {id: 'barrels', cat: 'Yard', name: 'Barrels', parts: [['d-barrel_small_stack', 0, 0, 0.8]], fp: [0.75, 0.4], h: 1.4, cost: {t: 3}},
  {id: 'crates', cat: 'Yard', name: 'Crates', parts: [['d-crates_stacked', 0, 0, 0.75]], fp: [0.8, 0.8], h: 1.6, cost: {t: 3}},
  {id: 'woodpile', cat: 'Yard', name: 'Woodpile', parts: [['m-resource_lumber', 0, 0, 3.6]], fp: [1.2, 0.55], h: 0.8, cost: {t: 4}},
  {id: 'stonepile', cat: 'Yard', name: 'Cut stone', parts: [['m-resource_stone', 0, 0, 3.6]], fp: [0.75, 0.75], h: 1, cost: {s: 4}},
  {id: 'barrow', cat: 'Yard', name: 'Wheelbarrow', parts: [['m-wheelbarrow', 0, 0, 5]], fp: [0.5, 1.1], h: 1, cost: {t: 3}},
  {id: 'rack', cat: 'Yard', name: 'Weapon rack', parts: [['m-weaponrack', 0, 0, 6]], fp: [0.6, 0.35], h: 1.2, cost: {t: 4, s: 2}},
  {id: 'bench', cat: 'Yard', name: 'Bench', parts: [['h-bench', 0, 0, 1.0]], fp: [1.0, 0.4], h: 0.5, cost: {t: 3}},
  {id: 'table', cat: 'Yard', name: 'Supper table', parts: [['d-table_medium_decorated_A', 0, 0, 0.8]], fp: [0.8, 0.8], h: 1.5, cost: {t: 6}},
  {id: 'banner', cat: 'Yard', name: 'Banner', parts: [['h-post', 0, -0.4, 0.95], ['d-banner_red', 0, 0.05, 0.7, 0.4]], fp: [0.2, 0.2], h: 3, cost: {t: 2, c: 10}},
  // grim things
  {id: 'grave', cat: 'Grim', name: 'Grave', parts: [['h-grave_A', 0, 0, 0.9]], fp: [0.9, 0.45], h: 1.9, cost: {s: 3}},
  {id: 'marker', cat: 'Grim', name: 'Grave marker', parts: [['h-gravemarker_A', 0, 0, 1.2]], fp: [0.45, 0.2], h: 1.3, cost: {s: 2}},
  {id: 'coffin', cat: 'Grim', name: 'Coffin', parts: [['h-coffin', 0, 0, 0.75]], fp: [0.75, 1.1], h: 1, cost: {t: 4}},
  {id: 'skull', cat: 'Grim', name: 'Skull post', parts: [['h-post_skull', 0, 0, 0.85]], fp: [0.2, 0.2], h: 2.8, cost: {t: 2, b: 2}},
  {id: 'ribs', cat: 'Grim', name: 'Old ribs', parts: [['h-ribcage', 0, 0, 1.3]], fp: [0.5, 0.5], h: 0.8, solid: false, cost: {b: 3}},
  {id: 'pumpkins', cat: 'Grim', name: 'Lantern gourd', parts: [['h-pumpkin_orange_jackolantern', 0, 0, 0.75]], fp: [0.55, 0.5], h: 1, cost: {t: 2}, light: [0, 0.7, 0.7]},
  // growing things
  {id: 'deadtree', cat: 'Nature', name: 'Dead tree', parts: [['h-tree_dead_medium', 0, 0, 1.0]], fp: [0.35, 0.35], h: 4, cost: {t: 2}},
  {id: 'pine', cat: 'Nature', name: 'Rust pine', parts: [['h-tree_pine_orange_medium', 0, 0, 0.7]], fp: [0.45, 0.45], h: 4.2, cost: {t: 4}},
  {id: 'tree', cat: 'Nature', name: 'Young tree', parts: [['m-tree_single_A', 0, 0, 3.2]], fp: [0.45, 0.45], h: 3.8, cost: {t: 3}},
  {id: 'rocks', cat: 'Nature', name: 'Rocks', parts: [['m-rock_single_E', 0, 0, 3]], fp: [0.7, 0.45], h: 0.6, cost: {s: 1}},
  {id: 'stones', cat: 'Nature', name: 'Flagstones', parts: [['h-path_A', 0, 0, 1.0]], fp: [0.9, 0.9], h: 0.1, solid: false, cost: {s: 1}},
  // the villagers' own houses: movable, never removed
  {id: 'f_smith', fixed: 'smith', name: 'Smithy', parts: [['m-building_blacksmith', 0, 0, 3.2]], fp: [2.0, 1.8], h: 3.3, light: [1.2, 1.4, 1.6]},
  {id: 'f_setter', fixed: 'setter', name: "Bone-setter's house", parts: [['m-building_church', 0, 0, 3.0]], fp: [1.55, 1.8], h: 4.8},
  {id: 'f_stitcher', fixed: 'stitcher', name: "Stitcher's house", parts: [['m-building_home_B', 0, 0, 3.0]], fp: [1.4, 1.6], h: 4},
  {id: 'f_widow', fixed: 'widow', name: "Widow's house", parts: [['m-building_home_A', 0, 0, 3.4]], fp: [1.4, 1.4], h: 3.2, light: [0, 1.4, 1.5]},
  {id: 'f_tally', fixed: 'tally', name: "Tallyman's stall", parts: [['m-building_market', 0, 0, 2.6]], fp: [2.3, 1.6], h: 2.7, light: [0, 2.2, 1.4]},
  {id: 'f_home', fixed: 'home', name: 'Your house', parts: [['m-building_home_B', 0, 0, 3.0]], fp: [1.4, 1.6], h: 4},
  {id: 'f_well', fixed: 'well', name: 'The well', parts: [['m-building_well', 0, 0, 3.2]], fp: [1.15, 1.25], h: 2.6},
  {id: 'f_elias', fixed: 'elias', name: "Elias's grave", parts: [['h-grave_B', 0, 0, 0.9], ['h-candle_triple', 0.4, 1.3, 0.9]], fp: [0.9, 0.45], h: 2, light: [0.4, 0.9, 1.3]},
];
export const BUILD_BY_ID = Object.fromEntries(BUILD.map(b => [b.id, b]));
export const CATS = ['Homes', 'Lights', 'Fences', 'Yard', 'Grim', 'Nature'];

/* ---------- notes found in raids ---------- */
export const NOTES = {
  cart: {title: 'Page torn from a daybook', text: 'Third winter. The Tallyman says the ground is restless again. Lots will be drawn tonight. I have asked that my house not be in the cup this time. I paid him for it.'},
  sexton: {title: "Gravedigger's tally", text: 'Dug one for the Hale boy. Fever, they told me. Paid in silver, double. When we lowered him the lid fogged. I did not say so. I have a family too.'},
  nails: {title: 'Scratched inside a coffin lid', text: 'THE NAILS ARE ON THE INSIDE. THE NAILS ARE ON THE INSIDE.'},
  widowrow: {title: 'Letter under a stone', text: 'Tam, they say you went to the roots so the rest of us could sleep. I do not sleep. I keep your warm side of the bed empty.'},
  crypt: {title: 'Founder stone', text: 'ONE GIVEN IN THE DEEP OF WINTER, THAT THE GROUND KEEP ITS OWN. THE CHAPEL HOLDS THE COUNT.'},
  hymn: {title: 'Hymn sheet, stained', text: 'We lay a brother by the root, we pour the cup, we turn the lock. Sleep, sleep, the ground is fed. Sleep, and do not ask who knocks.'},
  cloister: {title: "Novice's confession", text: 'I mixed the sleeping draught into his cider. He thanked me for it. God forgive me, he thanked me.'},
  ledger: {title: "A page from the Tallyman's ledger", text: 'Offering: Elias Hale. Lot drawn: none. Proposed, and paid for, by the hand below. The hand is one you know. It is the same hand on the first page, two hundred winters ago.'},
  miller: {title: "The Miller's board", text: 'I held the cup. I always knew which straw was short. I gave it to the poor, the loud, the ones nobody would search for. Then the water came for me.'},
  elias: {title: 'Charcoal on the mill wall, fresh', text: 'Brother. If you are reading this, I did not die down here. I dug the wrong way. Come to the Heart before they give you the cup.'},
};

/* ---------- save ---------- */
export const START_LAYOUT = [
  ['f_tally', 6.5, -10, -0.35], ['f_smith', -8, -6.5, 0.35], ['f_setter', 8.5, -3.5, -0.45],
  ['f_well', 0, -1.5, 2.4], ['f_stitcher', -9, 3.5, 0.6], ['f_widow', 9, 5, -0.6],
  ['f_home', -3.8, 10, 0.25], ['f_elias', -10.5, 11, 0.3],
  ['lantern', -3, -11.5, 0], ['lantern', 3, -5, Math.PI], ['pine', -12, -12.5, 0], ['deadtree', 11.5, -13, 0.6],
  ['deadtree', -12.5, 7.5, 2.4], ['barrels', -10.8, -3.2, 0.3], ['woodpile', -5.2, -9, 1.3],
  ['crates', 10.5, -8, 0.2], ['pumpkins', 11, 10.5, -0.4], ['bench', 2.6, 2.6, -0.6], ['candles', -12, 11.6, 0],
];
export function freshSave() {
  return {
    v: 2, mats: {t: 0, s: 0, b: 0}, silver: 0, hearts: 0, burned: 0, tonics: 0,
    gear: [], weapon: null, charm: null,
    up: {smith: 0, setter: 0, stitcher: 0, widow: 0},
    layout: START_LAYOUT.map(([t, x, z, r]) => ({t, x, z, r})),
    roof: 'rust', found: {orchard: [], chapel: [], mill: []}, unlocked: {orchard: true, chapel: false, mill: false},
    notes: [], bossDead: false, raids: 0, talked: {}, seenHelp: false,
  };
}
export const G = {save: freshSave()};
const KEY = 'co-save2';
export function adopt(s) {
  if (!s || s.v !== 2) return false;
  const base = freshSave();
  G.save = {...base, ...s, mats: {...base.mats, ...s.mats}, up: {...base.up, ...s.up}, found: {...base.found, ...s.found}, unlocked: {...base.unlocked, ...s.unlocked}, talked: {...s.talked}};
  G.save.layout = (s.layout || base.layout).filter(i => BUILD_BY_ID[i.t]);
  for (const need of START_LAYOUT) if (need[0].startsWith('f_') && !G.save.layout.some(i => i.t === need[0])) G.save.layout.push({t: need[0], x: need[1], z: need[2], r: need[3]});
  return true;
}
export function persist() { try { localStorage.setItem(KEY, JSON.stringify(G.save)); } catch (e) {} }
export function loadSave(hot) {
  if (hot && adopt(hot)) return true;
  try {
    if (adopt(JSON.parse(localStorage.getItem(KEY)))) return true;
    // bring the old raid test's stores across
    const old = JSON.parse(localStorage.getItem('co-raid'));
    if (old && old.lv) {
      G.save.mats.b = old.parts || 0;
      G.save.hearts = old.hearts || 0;
      for (const k of ['smith', 'setter', 'stitcher', 'widow']) G.save.up[k] = Math.min(3, old.lv[k] || 0);
      return true;
    }
  } catch (e) {}
  return false;
}
export function resetSave() { G.save = freshSave(); persist(); }

export function canPay(cost) {
  const s = G.save;
  return Object.entries(cost).every(([k, v]) => (k === 'c' ? s.silver : k === 'h' ? s.hearts : s.mats[k]) >= v);
}
export function pay(cost, sign = -1) {
  const s = G.save;
  for (const [k, v] of Object.entries(cost)) {
    if (k === 'c') s.silver += sign * v; else if (k === 'h') s.hearts += sign * v; else s.mats[k] += sign * v;
  }
}
export function addGear(g) { G.save.gear.push(g); if (G.save.gear.length > 40) G.save.gear.splice(G.save.gear.findIndex(x => x.id !== G.save.weapon && x.id !== G.save.charm), 1); }

export function villagePerks() {
  const p = {lanterns: 0, shrine: 0, garden: 0, tavern: 0};
  for (const it of G.save.layout) { const d = BUILD_BY_ID[it.t]; if (d && d.perk) for (const [k, v] of Object.entries(d.perk)) p[k] += v; }
  p.lanterns = Math.min(3, p.lanterns); p.shrine = Math.min(1, p.shrine); p.garden = Math.min(2, p.garden); p.tavern = Math.min(1, p.tavern);
  return p;
}
// what the hero can do right now, from a list of carried gear plus the village
export function stats(weapon, charm) {
  const s = G.save, v = villagePerks();
  const w = weapon ? WEAPONS[weapon.base] : WEAPONS.knives;
  const mul = weapon ? RARITY[weapon.rarity].mul : 1;
  const perks = [...(weapon ? weapon.perks : []), ...(charm ? charm.perks : [])];
  const has = p => perks.filter(x => x === p).length;
  return {
    w,
    dmg: w.dmg * mul * (1 + 0.2 * s.up.smith),
    reach: w.reach + 0.12 * s.up.smith,
    maxHp: 100 + 25 * s.up.setter + 4 * s.burned + 20 * has('ward'),
    regen: 1.2 + 1.6 * s.up.setter,
    charges: 2,
    recharge: 3 * (has('quick') ? 0.75 : 1),
    capacity: 30 + 15 * s.up.stitcher,
    grab: 2.0 + 0.45 * s.up.stitcher,
    light: 14 * (1 + 0.07 * s.up.widow + 0.09 * v.lanterns + 0.15 * has('light')),
    luck: 0.1 * v.shrine + 0.12 * has('luck'),
    silver: 1 + 0.1 * v.tavern + 0.25 * has('greed'),
    tonics: 1 + v.garden,
    leech: 5 * has('leech'),
    marrow: has('marrow'),
  };
}
export const gearById = id => G.save.gear.find(g => g.id === id) || null;
export const irandom = irand, random = rand;
