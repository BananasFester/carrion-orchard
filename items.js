// Everything that is data: the save, gear, villagers, notes. What can be built is in build.js.
import {pick, irand} from './core.js';
import {NAMES_AT} from './kinds.js';
import {learnedGives, mendSkills, pastDeeds} from './skills.js';
import {villageGives, planCost, mendLayout} from './build.js';

/* ---------- what gear and skills can do ---------- */
// Every bonus in the game is one of these. stats() adds them up, whatever they come from.
const pct = v => Math.round(v * 100) + '%';
export const GIVES = {
  hp: v => `+${v} health`,
  dmg: v => `Cuts ${pct(v)} deeper`,
  haste: v => `Swings ${pct(v)} sooner`,
  lunge: v => `Lunges cut ${pct(v)} deeper`,
  quick: v => `Lunge returns ${pct(v)} sooner`,
  speed: v => `Walks ${pct(v)} faster`,
  creep: v => `Creeps ${pct(v)} faster`,
  quiet: v => `${pct(v)} harder to notice`,
  light: v => `Your lantern reaches ${pct(v)} further`,
  luck: () => 'Better finds',
  silver: v => `+${pct(v)} silver found`,
  carry: v => `Carry ${v} more`,
  work: v => `Digs, chops and opens ${pct(v)} faster`,
  leech: v => `Each kill mends ${v} health`,
  heart: v => `${pct(v)} more of the dead hold a heartstone`,
  cool: v => `Abilities return ${pct(v)} sooner`,
  // these come from the village
  regen: v => `Wounds close by themselves, ${v} more a second`,
  tonics: v => `${v} more ${v > 1 ? 'tonics' : 'tonic'} for every raid`,
  tonic: v => `Tonics mend ${pct(v)} more`,
  ambush: () => 'First cuts on the unaware bite deeper',
  xp: v => `You learn ${pct(v)} faster`,
  calm: v => `Places take ${pct(v)} longer to wake`,
  bringT: v => `Brings ${v} timber for every raid`,
  bringS: v => `Brings ${v} stone for every raid`,
  cheap: v => `Building takes ${pct(v)} less timber and stone`,
  scout: v => (v > 1 ? 'Marks every way down and every chest on your map' : 'Marks every way down on your map'),
  eye: () => 'Marks the nameless ones on your map',
  horn: () => 'Once in a raid, the horn calls you up from under the ground',
  bell: () => 'When a place wakes, the bell holds the dead still for a moment',
  fetch: v => `When you do not make it back, ${pct(v)} of what you carried still does`,
};

/* ---------- gear ---------- */
export const SLOTS = [{id: 'weapon', name: 'Hands'}, {id: 'hood', name: 'Head'}, {id: 'coat', name: 'Body'}, {id: 'gloves', name: 'Gloves'}, {id: 'boots', name: 'Feet'}, {id: 'charm', name: 'Charm'}];
export const WEAPONS = {
  knives:     {name: 'Carving Knives', dmg: 1.0, cd: 0.54, reach: 1.95, hits: 2, anim: ['1H_Melee_Attack_Slice_Horizontal', '1H_Melee_Attack_Slice_Diagonal'], speed: 2.3, at: 0.12, len: 0.38, model: null, note: 'Quick. Cuts two at once.'},
  sword:      {name: 'Short Sword', dmg: 1.55, cd: 0.64, reach: 2.25, hits: 2, anim: ['1H_Melee_Attack_Slice_Horizontal', '1H_Melee_Attack_Slice_Diagonal'], speed: 2.0, at: 0.14, len: 0.42, model: 'w-sword_1handed', note: 'Balanced, with a longer reach.'},
  hatchet:    {name: 'Hatchet', dmg: 2.1, cd: 0.76, reach: 2.05, hits: 2, anim: ['1H_Melee_Attack_Chop'], speed: 1.9, at: 0.18, len: 0.46, model: 'w-axe_1handed', note: 'Heavy chops that take limbs.', sever: true},
  greataxe:   {name: 'Great Axe', dmg: 3.6, cd: 1.15, reach: 2.55, hits: 4, anim: ['2H_Melee_Attack_Chop'], speed: 1.55, at: 0.3, len: 0.7, model: 'w-axe_2handed', two: true, note: 'Slow. Splits whatever it meets.', sever: true},
  greatsword: {name: 'Greatsword', dmg: 2.8, cd: 0.95, reach: 2.8, hits: 4, anim: ['2H_Melee_Attack_Slice'], speed: 1.7, at: 0.24, len: 0.6, model: 'w-sword_2handed_color', two: true, note: 'Sweeps wide around you.'},
  // two that only the deeper places give up
  falx:       {name: 'Reaping Blade', dmg: 1.4, cd: 0.6, reach: 2.2, hits: 3, anim: ['1H_Melee_Attack_Slice_Diagonal', '1H_Melee_Attack_Slice_Horizontal'], speed: 2.1, at: 0.13, len: 0.4, model: 'w-skeleton_blade', bleed: 0.55, note: 'Hooked. What it cuts goes on losing.', deep: true},
  boneaxe:    {name: 'Bone Axe', dmg: 4.3, cd: 1.3, reach: 2.6, hits: 5, anim: ['2H_Melee_Attack_Chop'], speed: 1.4, at: 0.34, len: 0.78, model: 'w-skeleton_axe', two: true, sever: true, breaks: true, note: 'No shield stands up to it twice.', deep: true},
};
export const RARITY = [
  {id: 'common', label: '', color: '#cfc6b4', mul: 1, perks: 0, silver: 5},
  {id: 'fine', label: 'Fine', color: '#8fc27a', mul: 1.2, perks: 0, silver: 11},
  {id: 'grim', label: 'Grim', color: '#7fa6e8', mul: 1.4, perks: 1, silver: 22},
  {id: 'relic', label: 'Relic', color: '#e9a13c', mul: 1.7, perks: 2, silver: 45},
];
// clothes: one or two small things each, stronger when rarer
export const CLOTHES = {
  burial:   {slot: 'hood', name: 'Burial Hood', gives: {quiet: 0.07}, note: 'Cut from a shroud. Eyes slide off it.', relic: 'Whose Face Was This'},
  cowl:     {slot: 'hood', name: 'Boiled Cowl', gives: {hp: 8}, note: 'Boiled hide, with a slit to see through.', relic: "The Choirmaster's Hush"},
  lampcap:  {slot: 'hood', name: 'Lamp Cap', gives: {light: 0.08, luck: 0.02}, note: 'Somebody worked under the ground in this.', relic: 'Left Burning'},
  carver:   {slot: 'coat', name: "Carver's Coat", gives: {hp: 14}, note: 'Stiff with old work.', relic: 'What the Butcher Wore'},
  shroud:   {slot: 'coat', name: 'Shroud', gives: {hp: 6, quiet: 0.06}, note: 'Light as breath. It smells of lilies and lime.', relic: "Winter's Share"},
  drover:   {slot: 'coat', name: "Drover's Coat", gives: {hp: 6, carry: 6}, note: 'Deep pockets, and pockets inside the pockets.', relic: 'The Long Way Home'},
  elias:    {slot: 'coat', name: "Elias's Coat", gives: {hp: 8, creep: 0.05}, note: 'Your brother left it on the hook by the door. It still smells of apples.', own: true},
  butcher:  {slot: 'gloves', name: "Butcher's Gloves", gives: {dmg: 0.05}, note: 'They never quite dry.', relic: "Anna's Hands"},
  thin:     {slot: 'gloves', name: 'Thin Gloves', gives: {haste: 0.04}, note: 'You can feel a heartbeat through them.', relic: "The Novice's Regret"},
  digger:   {slot: 'gloves', name: "Digger's Gloves", gives: {work: 0.15}, note: 'Plated across the palm. Made for stone and lids.', relic: 'Nails on the Inside'},
  walker:   {slot: 'boots', name: 'Walking Boots', gives: {speed: 0.03}, note: 'Mended so often that nothing is left of the first pair.', relic: 'The Road Out'},
  felt:     {slot: 'boots', name: 'Felt Soles', gives: {creep: 0.12, quiet: 0.04}, note: 'For walking through a house where somebody sleeps.', relic: 'Nobody Upstairs'},
  hob:      {slot: 'boots', name: 'Hobnail Boots', gives: {lunge: 0.07}, note: 'They bite when you throw yourself forward.', relic: "The Miller's Waders"},
};
const RICHER = [1, 1.4, 1.8, 2.4];   // how much more a rarer piece of clothing gives
export const PERKS = {
  leech: {leech: 5}, quick: {quick: 0.25}, greed: {silver: 0.25}, marrow: {heart: 0.03}, ward: {hp: 20}, luck: {luck: 0.12}, light: {light: 0.15},
  hush: {quiet: 0.1}, deep: {carry: 10}, spark: {cool: 0.1}, swift: {speed: 0.05},
};
const PERK_POOL = {
  weapon: ['leech', 'quick', 'greed', 'marrow', 'ward', 'spark'], charm: ['leech', 'quick', 'greed', 'ward', 'spark', 'swift'],
  hood: ['light', 'luck', 'hush', 'spark'], coat: ['ward', 'deep', 'greed', 'hush'], gloves: ['quick', 'marrow', 'leech', 'spark'], boots: ['swift', 'hush', 'deep', 'quick'],
};
export const CHARMS = {
  foot:   {name: "Hare's Foot", perk: 'luck', note: 'It was not lucky for the hare.'},
  wax:    {name: 'Grave Wax', perk: 'ward', note: 'Rub it where it hurts.'},
  coin:   {name: "Tallyman's Coin", perk: 'greed', note: 'It knows where the others are.'},
  thread: {name: "Widow's Thread", perk: 'quick', note: 'It pulls you after the blade.'},
  tooth:  {name: 'Milk Tooth', perk: 'leech', note: 'It is still warm.'},
  wick:   {name: 'Black Wick', perk: 'light', note: 'It burns without getting shorter.'},
};
const RELIC_NAMES = {knives: 'The Two Sisters', sword: "Constable's Mercy", hatchet: 'Orchard Widower', greataxe: 'The Lot Drawer', greatsword: 'Harvest Home', falx: "The Reeve's Answer", boneaxe: 'Thirty-One'};

// lv: how deep it was found. What comes out of the far places, or out of the late hours, is simply better made
export const NUMERAL = ['', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X'];
export const LV = 9;
// what lies in a place is as well made as the place is hard: a late hour far out is worth more than one close to home
export const gradeAt = (tier, hour) => tier + Math.round(hour * (1 + tier / 5));
const better = {dmg: lv => 1 + 0.14 * lv, much: lv => 1 + 0.16 * lv, some: lv => 1 + 0.06 * lv};   // blades, whole numbers, shares
let uid = 1;
export function makeGear(type, base, rarity, lv = 0) {
  const r = RARITY[rarity], title = r.label ? r.label + ' ' : '';
  const g = {id: 'g' + Date.now().toString(36) + (uid++), type, base, rarity, perks: []};
  if (lv > 0) g.lv = Math.min(LV, Math.round(lv));
  let extra = r.perks;
  if (type === 'weapon') g.name = rarity === 3 ? RELIC_NAMES[base] : title + WEAPONS[base].name;
  else if (type === 'charm') { g.perks = [CHARMS[base].perk]; g.name = title + CHARMS[base].name; extra = rarity >= 2 ? 1 : 0; }
  else g.name = rarity === 3 ? CLOTHES[base].relic : title + CLOTHES[base].name;
  const pool = PERK_POOL[type].filter(x => !g.perks.includes(x));
  for (let i = 0; i < extra; i++) g.perks.push(...pool.splice(irand(0, pool.length - 1), 1));
  return g;
}
export const eliasCoat = () => ({id: 'elias-coat', type: 'coat', base: 'elias', rarity: 1, perks: [], name: CLOTHES.elias.name, keep: true, fresh: true});
// tier 0 easy ... 5 hard; luck shifts toward rarer. least: no worse than this
export function rollGear(tier, luck = 0, lv = 0, least = 0) {
  const x = Math.random() + luck + [0, 0.17, 0.3, 0.36, 0.42, 0.48][tier], kind = Math.random();
  const rarity = Math.max(least, x > 1.27 ? 3 : x > 0.97 ? 2 : x > 0.55 ? 1 : 0);
  if (kind < 0.2) return makeGear('charm', pick(Object.keys(CHARMS)), Math.max(1, rarity), lv);
  if (kind < 0.62) { const base = pick(Object.keys(CLOTHES).filter(k => !CLOTHES[k].own)); return makeGear(CLOTHES[base].slot, base, rarity, lv); }
  const bases = tier === 0 ? ['sword', 'hatchet', 'sword', 'knives', 'greatsword'] : ['sword', 'hatchet', 'greataxe', 'greatsword', 'knives', ...(tier > 2 ? ['falx', 'boneaxe', 'falx'] : [])];
  const base = pick(bases);
  return makeGear('weapon', base, base === 'knives' ? Math.max(1, rarity) : rarity, lv);   // plain knives are already yours
}
const tidy = v => v >= 2 ? Math.round(v) : Math.round(v * 100) / 100;
const grow = (gives, lv, mul = 1) => Object.fromEntries(Object.entries(gives).map(([k, v]) => [k, tidy(v * mul * (v >= 1 ? better.much : better.some)(lv))]));
export function gearGives(g) {
  const lv = g.lv || 0, own = CLOTHES[g.base] && g.type !== 'weapon' ? [grow(CLOTHES[g.base].gives, lv, RICHER[g.rarity])] : [];
  return own.concat(g.perks.filter(p => PERKS[p]).map(p => grow(PERKS[p], lv)));
}
export const bladeOf = g => (g ? WEAPONS[g.base].dmg * RARITY[g.rarity].mul * better.dmg(g.lv || 0) : WEAPONS.knives.dmg);
export const titleOf = g => g.name + (g.lv ? ' ' + NUMERAL[g.lv] : '');
export const worth = g => Math.round(RARITY[g.rarity].silver * (1 + 0.2 * (g.lv || 0)));
export const gearNote = g => (g.type === 'weapon' ? WEAPONS : g.type === 'charm' ? CHARMS : CLOTHES)[g.base].note;
export function gearLines(g) {
  const out = [];
  if (g.type === 'weapon') {
    const w = WEAPONS[g.base];
    out.push('Damage ' + bladeOf(g).toFixed(1) + ' · ' + (w.cd < 0.6 ? 'very fast' : w.cd < 0.8 ? 'fast' : w.cd < 1 ? 'steady' : 'slow') + ' · reach ' + w.reach.toFixed(1));
  }
  const sum = {};
  for (const gives of gearGives(g)) for (const [k, v] of Object.entries(gives)) sum[k] = tidy((sum[k] || 0) + v);
  for (const [k, v] of Object.entries(sum)) out.push(GIVES[k](v));
  return out;
}
export const known = g => !!g && !!RARITY[g.rarity] && Array.isArray(g.perks) && (g.type === 'weapon' ? !!WEAPONS[g.base] : g.type === 'charm' ? !!CHARMS[g.base] : !!CLOTHES[g.base] && CLOTHES[g.base].slot === g.type);

/* ---------- what kind of night it is ---------- */
// One is drawn for every place after each raid, and told at the gate. sight: how far they see. carry: how far a noise goes.
// again: how often a body gets up. haze, lamp, bright: how well you see. luck, silver, bone: why you would go anyway
export const OMENS = {
  none:  {name: 'A still night', text: 'Nothing moves out there. Nothing you can see.'},
  fog:   {name: 'Fog', text: 'You will not see them coming. They will not see you either.', haze: 0.34, color: '#34333a', lamp: 0.85, sight: 0.6},
  soft:  {name: 'Soft ground', text: 'Three days of rain. What you put down gets up again, and there is more bone in it.', again: 0.85, bone: 1},
  moon:  {name: 'Hard moon', text: 'They see you from further off. You see what others walked past.', bright: 1.15, sight: 1.35, luck: 0.14},
  hush:  {name: 'No wind', text: 'Every sound carries tonight. The dead were buried in their silver.', carry: 1.7, silver: 1.5},
  thief: {name: 'Footprints', text: 'Someone went in before you and did not come back. Most chests will be empty. He carries what was in them.', thief: true},
};
export function drawOmens(o) {   // never the same twice running
  for (const id in o) o[id] = Math.random() < 0.2 && o[id] !== 'none' ? 'none' : pick(Object.keys(OMENS).filter(n => n !== o[id] && n !== 'none' && !(OMENS[n].thief && id !== 'orchard')));
}

/* ---------- costs ---------- */
// What the village needs and cannot make for itself. Each has its own places, and nobody sells it.
// take: what you do to get it. hard: it has to be broken out, and that is heard
export const FINDS = {
  iron:  {name: 'iron fittings', color: '#a9bacb', take: 'Take apart', where: 'Crypts, cells, the mill race and the quarry'},
  linen: {name: 'grave linen', color: '#efe4cf', take: 'Fold up', where: 'Coffins, crypts and the Bone Stair'},
  wax:   {name: 'church wax', color: '#f3c56b', take: 'Scrape off', where: 'The chapel and the crypts under it'},
  glass: {name: 'leaded glass', color: '#6fd0b0', take: 'Pack up', where: 'Cellars, and the windows of the chapel'},
  seed:  {name: 'seed grain', color: '#e6b95f', take: 'Take', where: 'Cellars, and the camps in the orchard'},
  rope:  {name: 'good rope', color: '#d0a368', take: 'Coil up', where: 'The mill, caves, cellars and wells'},
  coal:  {name: 'pit coal', color: '#9a93b8', take: 'Break', hard: true, where: 'Caves, and the quarry'},
  salt:  {name: 'salt', color: '#dbe9f7', take: 'Break', hard: true, where: 'Lowmere, and the ice under it'},
  rune:  {name: 'barrow stone', color: '#9fd0ff', take: 'Lift out', hard: true, where: 'The White Barrows'},
};
// Too heavy to carry far, and there is only one of each. Something in the village waits for it
export const BURDENS = {
  press:     {name: 'The cider press screw', found: 'Oak and iron, as long as your arm. It will slow you down.', where: 'the Press House Cellar', from: 'cellar', color: '#e6b95f'},
  bell:      {name: 'The chapel bell', found: 'They hid it, so that nobody would hear how often it tolled.', where: 'the Undercroft', from: 'undercroft', color: '#e0a04c'},
  millstone: {name: 'The millstone', found: 'There is still flour in the grooves.', where: 'the Mill Race', from: 'race', color: '#c3beb4'},
  winch:     {name: 'The gallery winch', found: 'It came up empty thirty-one times.', where: 'the Ninth Gallery', from: 'gallery', color: '#a9bacb'},
  horn:      {name: "The Reeve's horn", found: 'One long note meant: come home.', where: "the Reeve's Cellars", from: 'reeve', color: '#efe0ba'},
  first:     {name: 'The first stone', found: 'A name was cut into it, and then cut out again.', where: 'the Long Barrow', from: 'long', color: '#cfeaff'},
};
export const HEFT = 16, SMALL = 2;   // what a heavy thing and a small find weigh, against one piece of timber. Two bones weigh as much as one
export const weigh = bag => bag.t + bag.s + Math.ceil(bag.b / 2) + SMALL * Object.values(bag.finds || {}).reduce((a, b) => a + b, 0) + HEFT * (bag.big || []).length;
export const MAT_NAMES = {t: 'timber', s: 'stone', b: 'bone', c: 'silver', h: 'heartstone'};
export const MAT_COLOR = {t: '#c89155', s: '#a9aeb8', b: '#e6dcc3', c: '#d9d2a6', h: '#ff5a4a'};
for (const list of [FINDS, BURDENS]) for (const [id, f] of Object.entries(list)) { MAT_NAMES[id] = f.name; MAT_COLOR[id] = f.color; }
export const stock = k => (k === 'c' ? G.save.silver : k === 'h' ? G.save.hearts : G.save.mats[k] || 0);
// what is still missing for the plan that is pinned to the gate
export const wanted = () => new Set(Object.entries(planCost() || {}).filter(([k, v]) => stock(k) < v).map(([k]) => k));

/* ---------- villagers ---------- */
export const FOLK = {
  smith: {
    name: 'Hobb the Smith', model: 'barbarian', hide: ['Barbarian_Hat'], tint: '#e8d2c4', height: 2.25, work: 'Interact',
    lines: ['My Anna kept the bellows. Now her arms do. Do not look at the forge like that.', 'Bring me iron. A dull blade only bruises what is already dead.', 'Every winter they rise higher. Every winter somebody stops asking why.', 'I made the hinges for the coffins. I made them to open.'],
    up: {name: 'Forge', does: 'Every blade bites 20% harder and reaches further.', costs: [{s: 8, t: 4}, {s: 18, t: 10, iron: 3}, {s: 30, t: 16, iron: 8, h: 1, c: 120}, {iron: 16, coal: 12, h: 2, c: 300}, {iron: 24, coal: 20, rune: 6, h: 4, c: 600}]},
  },
  setter: {
    name: 'Mother Ysolde, Bone-setter', model: 'mage', hide: ['Mage_Hat'], tint: '#cfe0d2', height: 2.05, work: 'Interact',
    lines: ['Bone knits to bone. Where it comes from is your business.', 'You smell of the Orchard. Sit. Do not tell me who you saw.', 'Your brother had a strong heart. Has. Had. Hold still.', 'Linen. Clean, if there is such a thing down there.'],
    up: {name: 'Infirmary', does: '+25 health, and wounds close faster out of a fight.', costs: [{b: 8}, {b: 18, linen: 3}, {b: 30, linen: 8, h: 1, c: 120}, {b: 40, linen: 16, salt: 6, h: 2, c: 300}, {linen: 24, salt: 16, rune: 4, h: 4, c: 600}]},
  },
  stitcher: {
    name: 'Wren the Stitcher', model: 'rogue', hide: [], tint: '#f0dcc8', height: 1.9, work: 'Interact',
    lines: ['Satchel, boots, lips. I can stitch anything shut.', 'You carry too much. The dead notice the heavy ones.', 'Elias used to bring me apples. I never ate them.', 'That coat of his. I put the buttons on. Bring it back with you in it.'],
    up: {name: 'Loom', does: 'Carry 15 more before you slow, and loot leaps to you from further.', costs: [{t: 8, b: 4}, {t: 18, b: 10, linen: 2}, {t: 28, b: 16, rope: 4, c: 90}, {linen: 14, rope: 10, c: 240}, {linen: 24, rope: 18, salt: 8, c: 480}]},
  },
  widow: {
    name: 'The Widow Marrow', model: 'mage', hide: [], tint: '#6f6680', height: 2.0, work: 'Interact',
    lines: ['He screams from the mantel at night. I sleep better for it.', 'A stone held is a soul held. Burn it and they go. Sell it and they stay.', 'The Tallyman came to my door the winter they took your brother. He brought a list.', 'Wax remembers the hand that held it. Bring me all of it.'],
    up: {name: 'Lantern rite', does: 'Your lantern reaches further. It shows loot on your map, then the dead.', costs: [{h: 1, b: 6}, {h: 2, b: 14, wax: 3}, {h: 3, wax: 8, glass: 4, c: 100}, {h: 4, wax: 16, glass: 10, c: 250}, {h: 6, wax: 24, glass: 16, rune: 8, c: 500}]},
  },
  tally: {
    name: 'The Tallyman', model: 'knight', hide: ['Knight_Cape'], tint: '#8d7a63', height: 2.2, work: 'Interact',
    lines: ['Everything has a weight. I only write it down.', 'Stones, please. I plant them somewhere they are wanted.', 'You owe nothing. Yet. I keep the page open.', 'You are building. Good. A village that grows can spare more.'],
  },

  // They are down there, and alive. Each asks to be brought home, needs a bed, and gives something as soon as there is one.
  // With their own work standing they give more: see keeper and kept in build.js
  maud: {
    name: 'Maud, who kept the press', short: 'Maud', model: 'barbarian', hide: ['Barbarian_Hat', 'Barbarian_Cape'], tint: '#e2b9a0', height: 2.05, work: 'Interact', place: 'tavern', gives: {hp: 6},
    plea: 'I asked what the new rows were planted on. So they brought me down here to look at the barrels, and shut the door. Is it winter yet?',
    lines: ['It was the apples that told me. Nothing grows that sweet on clean ground.', 'People talk when they drink. I listen. That is what they locked up.', 'I press nothing but turnips now. It is terrible. You will drink it.'],
  },
  novice: {
    name: 'The Novice', short: 'The Novice', model: 'mage', hide: ['Mage_Hat'], tint: '#a8998c', height: 1.95, work: 'Interact', place: 'garden', gives: {tonics: 1},
    plea: 'The door is not locked. I mixed the draught for your brother. He said thank you. I have been sitting here since. There are two stones under the floor. Take them and shut the door, if you like. I would.',
    leave: {label: 'Take the stones and shut the door', h: 2, says: 'You hear the bolt go home. From the inside.'},
    lines: ['I grow only bitter things now. Nothing that helps anybody sleep.', 'He asked for a second cup. I gave him that too.', 'You could have left me there. I think about it when I water them.'],
  },
  jory: {
    name: 'Jory, drawn four times', short: 'Jory', model: 'rogue', hide: ['Rogue_Cape'], tint: '#f1c9a0', height: 1.85, work: 'Interact', gives: {fetch: 0.35},
    plea: 'My name was in the cup four times. My father sold the other three. I ran, and I got as far as the cellar. Can you walk in front?',
    lines: ['If you fall, I will know. I always listen for it.', 'I know every hole in the mill road. I slept in most of them.', 'Nobody has asked for my name since. I still jump when they knock twice.'],
  },
  edda: {
    name: 'Edda, who cuts stone', short: 'Edda', model: 'barbarian', hide: ['Barbarian_Cape'], tint: '#c9ced6', height: 2.1, work: 'Interact', place: 'mason', gives: {cheap: 0.1},
    plea: 'I told them I could cut through to the ninth in two days. That is why I am in here, and thirty-one men are in there. Have you been? Is anybody still knocking?',
    lines: ['Two days. I have worked it out again every night. It was never more than two days.', 'This wall is crooked. All of them are. Whoever built this village was in a hurry to be done.', 'I cut a stone for each of them. I ran out of stone at nineteen.'],
  },
  sefa: {
    name: 'Sefa of Lowmere', short: 'Sefa', model: 'rogue', hide: [], tint: '#b9cde0', height: 1.95, work: 'Interact', place: 'watch', gives: {eye: 1},
    plea: 'Every hand went up. Mine as well. Then I climbed down here, and I heard how the vote went on without us. Are you from the village that still draws lots?',
    lines: ['From up here I can see Lowmere. There is smoke. Nobody is making it.', 'We were right, you know. That is the worst of it. We were right, and look.', 'I count your lantern out, and I count it in again.'],
  },
  wen: {
    name: 'Old Wen', short: 'Old Wen', model: 'mage', hide: ['Mage_Cape'], tint: '#d9dde4', height: 1.8, work: 'Interact', place: 'names', gives: {xp: 0.05},
    plea: 'Did they send you for me? Then you are sixty winters late. They forgot about me up here. So I went from stone to stone and learned the names. All of them. Somebody should write them down before I go.',
    lines: ['Tell me who you laid to rest. I will tell you who their mother was.', 'I was given on a Tuesday. It snowed. They let me keep my hat.', 'There is one name I will not say. He still answers to it.'],
  },
};
export const FORGE = [['sword', {t: 6, s: 10}], ['hatchet', {t: 4, s: 14}], ['greataxe', {t: 10, s: 24, h: 1}], ['greatsword', {t: 12, s: 22, h: 1}]];
export const SEW = [['cowl', {b: 8, c: 12}], ['drover', {b: 12, t: 4, c: 20}], ['thin', {b: 6, c: 15}], ['felt', {b: 6, t: 2, c: 12}]];
// What Hobb and Wren make is as good as their tools. A piece you are fond of can be worked over again and again, as far as they have got
const maker = type => (type === 'weapon' ? 'smith' : 'stitcher');
export const madeLv = type => Math.max(0, G.save.up[maker(type)] - 1);
export const madeCost = (type, cost) => { const lv = madeLv(type); return lv ? {...cost, [type === 'weapon' ? 'iron' : 'linen']: 2 * lv} : cost; };
export const bestLv = type => Math.min(LV, 2 * G.save.up[maker(type)]);
export function betterCost(g) {   // null: nothing more to be done to it, for now
  const n = (g.lv || 0) + 1;
  if (g.type === 'charm' || n > bestLv(g.type)) return null;
  return {[g.type === 'weapon' ? 'iron' : 'linen']: 2 + n, ...(n > 2 ? {[g.type === 'weapon' ? 'coal' : 'rope']: n - 1} : {}), ...(n > 6 ? {rune: n - 5} : {}), ...(n > 3 ? {h: Math.floor(n / 3)} : {}), c: 25 * n + 15 * g.rarity};
}
export function makeBetter(g) { const cost = betterCost(g); if (!cost || !canPay(cost)) return false; pay(cost); g.lv = (g.lv || 0) + 1; return true; }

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
  count: {title: 'Back of an almanac', text: 'Set six scarecrows in the gourds against the crows. Counted them at dusk. Seven. Turned round to call my wife, and when I looked again they were nearer.'},
  digger: {title: 'Folded small, under his tongue', text: 'I put them back. Every night I put them back. He says if I stop digging it will be my girl next. So I dig.'},
  before: {title: "Another carver's tally", text: 'Two chests, a good blade, no blood lost. The lantern was where I left it. I walked toward it all night. I am still walking.'},
  elias: {title: 'Charcoal on the mill wall, fresh', text: 'Brother. If you are reading this, I did not die down here. I dug the wrong way. Come to the Heart before they give you the cup.'},
  // under the ground
  founder: {title: "The Founder's last page", text: 'My brother went down first, and he went of his own will. I have had it cut into every wall. If you should find him, do not ask him about it.'},
  cider: {title: 'Cellar book', text: 'Forty barrels from the new rows, and sweet as anything. Maud asks what the new rows were planted on. Maud is down with the barrels until she stops asking.'},
  roots: {title: 'Bark, written on the inside', text: 'I followed a root to see where it drinks. It goes to a hand. The hand is holding another hand. I am going to see how far it goes.'},
  amias: {title: "Father Amias's count", text: 'I counted them into the ground so that somebody would have. After a hundred I counted houses instead. Then I counted whose turn it was.'},
  keeper: {title: 'Tied round a thigh bone', text: 'They ran out of ground, so they brought them to me. I sorted them, long with long and small with small. The small ones are the lowest stair. Please step over it.'},
  cells: {title: "The Turnkey's list", text: 'Door one would not hold the cup. Door two counted the straws out loud. Doors three to ten asked where the others were. Door eleven opens from the inside. He says he is not ready.'},
  wife: {title: 'A wet page, in a careful hand', text: 'I cut the straws. All the same length, every year. He held them so that one looked short. Whoever he looked at, drew it.'},
  bailiff: {title: "The Bailiff's round", text: 'Knock twice. Hold out the cup. Do not look past them into the room. If nobody answers they are out, and you come back at night. There is always an answer at night.'},
  eels: {title: "Nock's slate", text: 'Good eels under the wheel this winter. Fat. The wife will not touch them. I told her, they are only eels. I have been keeping the buttons. Eleven so far.'},
  gallery: {title: 'Nailed to the winch house', text: 'NO MORE STONE FROM THE NINTH. BY ORDER. IF YOU HEAR HAMMERING IT IS THE WIND.'},
  lamps: {title: "The lamp man's tally", text: 'Thirty-one lamps went down. I light thirty-one every night and stand them along the edge, so that they can see which way is up.'},
  foreman: {title: 'Shift book, Ninth Gallery', text: 'Thirty-one down. Order from the village at noon: close it. With them inside? The lots had failed, they said, and it had to be somebody. I closed it. Then I went in by the other way, so that it would be thirty-two.'},
  gut: {title: 'Scratched with a nail, very neat', text: 'Day nine, we dig toward the bell. Day fourteen, it is not the bell. Day fifteen, it digs toward us.'},
  powder: {title: "The Watchman's orders", text: 'Let nobody in. Let nobody out. You will be relieved at dawn. There is no day written on it.'},
  lowmere: {title: 'Board at the edge of Lowmere', text: 'WE DRAW NO LOTS HERE. IF YOU ARE LOOKING FOR SOMEBODY TO GIVE, TURN ROUND.'},
  share: {title: 'Notice to the next village', text: "Since Lowmere gives nothing, Lowmere's share is moved to you from this winter on. Two names in the cup, not one. Agreed for both villages. It is the same hand twice."},
  reeve: {title: 'Minutes of the last meeting', text: 'Moved: that Lowmere give nobody this winter, nor any winter after. We voted. Every hand went up. Then we heard it under the floor, and asked who had not voted. Its hand went up last.'},
  ice: {title: 'Chalk on the ice house door', text: 'We kept them cold so that they would stay. My Lisbet is on the left, third from the back. If this door is open, do not call her name.'},
  well: {title: 'Tag on a rope', text: 'Forty steps down and no water. She went to fetch him. I am going to fetch her. If the rope is still here, pull.'},
  barrows: {title: 'On the first of the stones', text: 'HERE THE COUNT BEGINS.'},
  knots: {title: "Wen's string", text: 'One knot for each of them. I was to stop when I came to my own. They forgot about me up here, so I went on.'},
  first: {title: 'Cut into the underside of the stone', text: 'I SAID YES. THEN IT WAS DARK, AND I SAID NO. HE HEARD ME. HE WAS SITTING ON IT.'},
  twins: {title: 'One letter, two hands', text: 'They drew my name and not his. He told them they had read it wrong, we are so alike. We took turns saying so. In the end they were tired of us and gave us both.'},
  cold: {title: "The Winter Warden's almanac", text: 'Hard frost: give one. Early thaw: give one. Harvest fails: give one. Harvest is good: give one, so that it stays good.'},
  empty: {title: 'An empty place', text: 'The blanket is folded. Somebody has left the door open behind them.'},
  shut: {title: 'The eleventh door', text: 'It is bolted from the inside. Somebody has pushed a sprig of something bitter out under it.'},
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
const none = list => Object.fromEntries(Object.keys(list).map(k => [k, 0]));
const every = (first, rest) => Object.fromEntries(REACH.map((id, i) => [id, i ? rest() : first()]));   // one for each place outside the gate
export const REACH = ['orchard', 'chapel', 'mill', 'quarry', 'lowmere', 'barrows'];
export function freshSave() {
  return {
    v: 2, mats: {t: 0, s: 0, b: 0, ...none(FINDS), ...none(BURDENS)}, silver: 0, hearts: 0, burned: 0, tonics: 0, rest: 0,
    gear: [eliasCoat()], weapon: null, charm: null, worn: {hood: null, coat: null, gloves: null, boots: null}, kit: 1,
    xp: 0, skills: {}, slots: [null, null],
    up: {smith: 0, setter: 0, stitcher: 0, widow: 0},
    layout: START_LAYOUT.map(([t, x, z, r]) => ({t, x, z, r})),
    roof: 'rust', found: every(() => [], () => []), unlocked: every(() => true, () => false),
    notes: [], bossDead: false, raids: 0, talked: {}, seenHelp: false,
    omens: every(() => 'none', () => 'none'), scenes: {}, told: {},   // tonight's weather, what stood where last time, and what has been explained
    hours: every(() => 0, () => 0), hour: 0,   // how late you may go to each place, and what you chose last
    deep: {}, names: [], hauled: {},   // the floors whose keeper has fallen (1 and the hour), the names you have given back, the heavy things that are home
    freed: {}, hands: 0, land: {w: 0, e: 0, s: 0}, plan: null,   // who came up with you (1) or was left (2), who has moved in since, how far the walls have been pushed out, and what you are saving for
    raid: null, at: 0,   // a raid that was left half way (kept.js), and when this was last written
  };
}
export const WINTERS = 200;   // one given in the deep of every winter
export const DEEP = {crypt: 'orchard', cellar: 'orchard', holes: 'orchard', undercroft: 'chapel', stair: 'chapel', cells: 'chapel', race: 'mill', lots: 'mill', eels: 'mill', gallery: 'quarry', gut: 'quarry', powder: 'quarry', reeve: 'lowmere', icehouse: 'lowmere', well: 'lowmere', long: 'barrows', twins: 'barrows', cold: 'barrows'};   // the ids the save knows. floors.js says what they are
export const G = {save: freshSave()};
const KEY = 'co-save2';
// Whatever is missing, or not the kind of thing it should be, is taken from a fresh save. What a fresh save does not have is left alone
function mend(base, v) {
  if (Array.isArray(base)) return Array.isArray(v) ? v : base;
  if (typeof base === 'number') return Number.isFinite(v) && v >= 0 ? v : base;
  if (base === null) return v ?? null;
  if (typeof base !== 'object') return typeof v === typeof base ? v : base;
  const from = v && typeof v === 'object' && !Array.isArray(v) ? v : {}, out = {...from};
  for (const k in base) out[k] = mend(base[k], from[k]);
  return out;
}
export const ROOFS = ['rust', 'slate', 'moss', 'ash'];
export function adopt(s) {
  if (!s || s.v !== 2) return false;
  const base = freshSave();
  G.save = mend(base, s);
  if (!ROOFS.includes(G.save.roof)) G.save.roof = base.roof;
  if (!s.omens && s.raids) drawOmens(G.save.omens);   // from before the nights differed
  G.save.gear = Array.isArray(s.gear) ? s.gear.filter(known) : [];
  if (!s.kit) { G.save.gear.unshift(eliasCoat()); G.save.kit = 1; }   // from before clothes could be worn
  if (s.xp === undefined) G.save.xp = pastDeeds(G.save);
  mendSkills(G.save);
  const S = G.save, whole = (v, most) => (Number.isInteger(v) && v > 0 ? Math.min(most, v) : 0), only = (o, ids, most) => Object.fromEntries(Object.entries(o).filter(([k, v]) => ids.includes(k) && whole(v, most)).map(([k, v]) => [k, whole(v, most)]));
  S.layout = mendLayout(S.layout);
  S.rest = whole(S.rest, 1);
  S.names = [...new Set(S.names.filter(n => whole(n, WINTERS) === n))];
  S.deep = only(S.deep, Object.keys(DEEP), 3); S.hauled = only(S.hauled, Object.keys(BURDENS), 1); S.freed = only(S.freed, Object.keys(FOLK).filter(id => FOLK[id].plea), 2);
  for (const k in S.land) S.land[k] = whole(S.land[k], 3);
  for (const k in S.up) S.up[k] = whole(S.up[k], FOLK[k] ? FOLK[k].up.costs.length : 0);
  for (const k in S.hours) S.hours[k] = whole(S.hours[k], 2);
  if (S.bossDead) {   // the Miller fell before there was anything beyond him
    S.unlocked.quarry = true;
    for (const k of ['orchard', 'chapel', 'mill']) S.hours[k] = Math.max(1, S.hours[k]);
  }
  if (!S.unlocked[REACH[0]]) S.unlocked[REACH[0]] = true;
  for (const need of START_LAYOUT) if (need[0].startsWith('f_') && !G.save.layout.some(i => i.t === need[0])) G.save.layout.push({t: need[0], x: need[1], z: need[2], r: need[3]});
  return true;
}
// Returns whether it worked: a private window, or a browser with its storage shut, keeps nothing
export const keeping = {ok: true, raid() {}};   // raid: what to keep of a raid that is under way. kept.js fills it in
export function persist() {
  const raid = keeping.raid();
  if (raid !== undefined) G.save.raid = raid;
  return write();
}
export function write() {
  const was = G.save.at;
  G.save.at = Date.now();
  try { localStorage.setItem(KEY, JSON.stringify(G.save)); keeping.ok = true; } catch (e) { G.save.at = was; keeping.ok = false; }
  return keeping.ok;
}
// has another tab of the game saved since this one did? Then that is the save to go on with
export function newerSave() { try { return JSON.parse(localStorage.getItem(KEY)).at > G.save.at; } catch (e) { return false; } }
// a copy to carry to another phone, and what is inside one: a save, or null
export const copyOut = () => JSON.stringify({game: 'Carrion Orchard', saved: new Date().toISOString(), save: G.save});
export function copyIn(text) {
  try { const c = JSON.parse(text), s = c && c.save || c; return s && s.v === 2 && s.mats && Array.isArray(s.layout) ? s : null; } catch (e) { return null; }
}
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
  return Object.entries(cost).every(([k, v]) => stock(k) >= v);
}
export function pay(cost, sign = -1) {
  const s = G.save;
  for (const [k, v] of Object.entries(cost)) {
    if (k === 'c') s.silver += sign * v; else if (k === 'h') s.hearts += sign * v; else s.mats[k] = (s.mats[k] || 0) + sign * v;
  }
}
export const gearById = id => G.save.gear.find(g => g.id === id) || null;
const lying = slot => slot === 'weapon' || slot === 'charm' ? G.save : G.save.worn;   // where the save keeps what is worn in a slot
export const setWorn = (slot, g) => { lying(slot)[slot] = g ? g.id : null; };
export const wornGear = () => Object.fromEntries(SLOTS.map(({id}) => { const g = gearById(lying(id)[id]); return [id, g && g.type === id ? g : null]; }));
export const isWorn = g => lying(g.type)[g.type] === g.id;
export const spareGear = () => G.save.gear.filter(g => !isWorn(g) && !g.keep);
export const STASH = 60;
export const BELT = 3;   // how many tonics of your own you can take out with you. What the garden gives and what you find comes on top
export function trimStash() {   // over the limit the poorest spare pieces are sold: returns the silver
  let silver = 0;
  while (G.save.gear.length > STASH) {
    const spare = spareGear().sort((a, b) => worth(a) - worth(b))[0];
    if (!spare) break;
    silver += sellGear(spare);
  }
  return silver;
}
export function takeHome(bag, worn) {   // what was carried is yours now. Returns the silver if the chest was too full for all of it
  const s = G.save;
  s.mats.t += bag.t; s.mats.s += bag.s; s.mats.b += bag.b; s.silver += bag.c; s.hearts += bag.h; s.tonics += bag.tonics;
  for (const [k, n] of Object.entries(bag.finds)) s.mats[k] = (s.mats[k] || 0) + n;
  for (const k of bag.big) { s.mats[k] = 1; s.hauled[k] = 1; }
  s.gear.push(...bag.gear);
  for (const {id} of SLOTS) setWorn(id, worn[id]);
  return trimStash();
}
export function fetchHome(bag, part) {   // you fell, but somebody went out and found some of it
  const got = {}, s = G.save;
  for (const [k, n] of [...['t', 's', 'b'].map(k => [k, bag[k]]), ...Object.entries(bag.finds)]) { const v = Math.floor(n * part); if (v > 0) { got[k] = v; s.mats[k] = (s.mats[k] || 0) + v; } }
  return got;
}
export function addGear(g) { G.save.gear.push(g); return trimStash(); }
export function sellGear(g) {
  const silver = worth(g);
  G.save.gear.splice(G.save.gear.indexOf(g), 1);
  G.save.silver += silver;
  return silver;
}

// what the carver can do right now: what is worn, what is learned, and what the village gives
export function stats(worn) {
  const s = G.save, weapon = worn.weapon;
  const w = weapon ? WEAPONS[weapon.base] : WEAPONS.knives;
  const list = SLOTS.flatMap(({id}) => worn[id] ? gearGives(worn[id]) : []).concat(learnedGives(), villageGives());
  for (const [n, gives] of NAMES_AT) if (s.names.length >= n) list.push(gives);   // the two hundred remember who said their name
  const has = (key, cap = Infinity) => Math.min(cap, list.reduce((n, g) => n + (g[key] || 0), 0));
  const pace = 1 - has('haste', 0.4), dmg = bladeOf(weapon) * (1 + 0.2 * s.up.smith) * (1 + has('dmg'));
  return {
    w, pace, dmg,
    lungeDmg: 3 * dmg * Math.sqrt(WEAPONS.knives.cd / w.cd) * (1 + has('lunge')),   // a heavy blade cuts deeper, but not as much deeper as it is slower
    cd: w.cd * pace,
    reach: w.reach + 0.12 * s.up.smith,
    maxHp: Math.round(100 + 25 * s.up.setter + 4 * s.burned + has('hp')),
    regen: 1.2 + 1.6 * s.up.setter + has('regen'),
    charges: 2 + has('charges'),
    recharge: 3 * (1 - has('quick', 0.5)),
    speed: 1 + has('speed', 0.25),
    creep: 1 + has('creep', 0.8),
    quiet: has('quiet', 0.5),
    work: 1 - has('work', 0.5),
    cool: 1 - has('cool', 0.4),
    capacity: 40 + 15 * s.up.stitcher + has('carry'),
    grab: 2.0 + 0.45 * s.up.stitcher,
    light: 14 * (1 + 0.07 * s.up.widow + has('light', 1)),
    luck: has('luck', 0.6),
    silver: 1 + has('silver'),
    tonics: 1 + has('tonics'),
    tonic: 1 + has('tonic'),
    leech: has('leech'),
    heart: has('heart'),
    ambush: 2 + has('ambush'),
    expose: 1 + has('expose'),
    stubborn: has('stubborn') > 0,
    xp: 1 + has('xp'), calm: 1 - has('calm', 0.5), fetch: has('fetch', 0.6),
    scout: has('scout'), eye: has('eye') > 0, horn: has('horn') > 0, bell: has('bell') > 0,
  };
}
