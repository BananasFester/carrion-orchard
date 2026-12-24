// The dead as data: how each of them strikes, how strong they are, and what the winters have done to the ones with names.

/* ---------- how they strike ---------- */
// how: the shape of the blow. wind: seconds of warning, drawn on the ground. from, to: the distances it is thrown at.
// hurt: share of its damage. rest: how long it stands open afterwards. then: what may follow at once, and how often.
// hold: the arm stays up, for whoever dodges too soon. sham: it breaks off, jumps aside and comes again from there.
// how 'draw': the ground itself does it, in a pattern. bosses.js has those
export const MOVES = {
  swipe:  {how: 'arc', clip: 'Unarmed_Melee_Attack_Punch_A', wind: 0.52, to: 1.55, reach: 1.9, wide: 1.1, hurt: 1, rest: 0.5, then: ['again', 0.35]},
  again:  {how: 'arc', clip: '1H_Melee_Attack_Slice_Horizontal', wind: 0.36, reach: 2.0, wide: 1.2, hurt: 0.8, rest: 0.7},
  late:   {how: 'arc', clip: '1H_Melee_Attack_Chop', wind: 1.05, to: 1.9, reach: 2.4, wide: 0.7, hurt: 1.5, rest: 0.8, hold: true, aim: 0.75},
  lurch:  {how: 'dash', clip: '1H_Melee_Attack_Stab', wind: 0.55, from: 1.9, to: 3.4, len: 3.9, speed: 11, hurt: 1, rest: 0.8},
  stab:   {how: 'dash', clip: '1H_Melee_Attack_Stab', wind: 0.52, to: 3.8, len: 4.6, speed: 13, hurt: 1, rest: 0.6},
  feint:  {how: 'dash', clip: '1H_Melee_Attack_Stab', wind: 0.4, from: 1.4, to: 3.8, len: 4.6, sham: 'stab2'},
  stab2:  {how: 'dash', clip: '1H_Melee_Attack_Stab', wind: 0.38, len: 4.6, speed: 14, hurt: 1, rest: 0.8},
  slam:   {how: 'slam', clip: '2H_Melee_Attack_Chop', wind: 0.95, to: 2.7, ahead: 1.6, radius: 2.3, hurt: 1, rest: 0.9},
  sweep:  {how: 'arc', clip: '2H_Melee_Attack_Spin', wind: 0.75, to: 2.7, reach: 3.2, wide: 1.7, hurt: 0.75, rest: 0.8, then: ['slam', 0.3]},
  charge: {how: 'dash', clip: '2H_Melee_Attack_Chop', wind: 0.85, from: 3, to: 6.5, len: 7, speed: 13, broad: 1.7, hurt: 0.9, rest: 1.1},
  orb:    {how: 'orb', clip: 'Spellcast_Shoot', wind: 0.8, to: 8.5, hurt: 1, rest: 0.55},
  fan:    {how: 'orb', clip: 'Spellcast_Raise', wind: 1.0, to: 7, fan: 3, hurt: 0.8, rest: 0.8},
  mark:   {how: 'mark', clip: 'Spellcast_Raise', wind: 0.95, to: 8.5, radius: 1.55, hurt: 1.1, rest: 0.7},   // the ground under your own feet
  flail:  {how: 'arc', clip: '1H_Melee_Attack_Slice_Horizontal', wind: 0.45, to: 1.8, reach: 2.1, wide: 1.3, hurt: 1, rest: 0.35, then: ['again', 0.7]},
  burst:  {how: 'slam', wind: 0.55, ahead: 0, radius: 1.65, hurt: 1, rest: 0},
  spade:  {how: 'slam', wind: 0.65, ahead: 0, radius: 2.5, hurt: 1.1, rest: 0},
  cut:    {how: 'dash', clip: 'Dualwield_Melee_Attack_Slice', wind: 0.46, from: 1.6, to: 4.6, len: 5, speed: 20, hurt: 1, rest: 0.45, then: ['cut2', 0.6]},
  cut2:   {how: 'dash', clip: 'Dualwield_Melee_Attack_Slice', wind: 0.34, len: 5, speed: 20, hurt: 1, rest: 0.8},
  slice:  {how: 'arc', clip: '1H_Melee_Attack_Slice_Diagonal', wind: 0.36, to: 1.8, reach: 2.1, wide: 1.1, hurt: 0.8, rest: 0.35, then: ['again', 0.6]},
  mslam:  {how: 'slam', clip: '2H_Melee_Attack_Chop', wind: 1.05, to: 4.2, ahead: 1.6, radius: 3.3, hurt: 1, rest: 0.9},
  mrush:  {how: 'dash', clip: '2H_Melee_Attack_Spin', wind: 0.89, to: 6.5, len: 9, speed: 15, broad: 2.7, hurt: 1, rest: 0.9},
  // from behind a shield. While it strikes, and for a moment after, the shield is down
  bash:   {how: 'dash', clip: '1H_Melee_Attack_Stab', wind: 0.62, from: 1.5, to: 3.4, len: 3.4, speed: 10, broad: 1.5, hurt: 0.9, rest: 1.05},
  chop:   {how: 'arc', clip: '1H_Melee_Attack_Chop', wind: 0.7, to: 1.9, reach: 2.2, wide: 0.85, hurt: 1.1, rest: 1.0},
  // from far off. The whole line is drawn, and along that line it goes
  shot:   {how: 'line', clip: 'Spellcast_Shoot', wind: 1.2, from: 2.4, to: 11.5, len: 13, broad: 0.7, hurt: 1, rest: 0.8, aim: 0.7},
  shove:  {how: 'arc', clip: '1H_Melee_Attack_Slice_Horizontal', wind: 0.5, to: 1.7, reach: 1.9, wide: 1.2, hurt: 0.6, rest: 0.6},
  // somebody who was alive last winter, and has not got used to it
  clutch: {how: 'dash', clip: 'Unarmed_Melee_Attack_Punch_A', wind: 0.5, from: 1.3, to: 3, len: 3.3, speed: 9.5, hurt: 0.9, rest: 0.7, then: ['again', 0.45]},
  // what only the keepers of the deep floors do
  rows:   {how: 'draw', clip: 'Spellcast_Raise', wind: 0.8, to: 12, hurt: 1, rest: 1.2},
  ring:   {how: 'draw', clip: 'Spellcast_Raise', wind: 0.9, to: 8, hurt: 1.1, rest: 1.0},
  rain:   {how: 'draw', clip: 'Spellcast_Raise', wind: 0.7, to: 12, hurt: 0.9, rest: 1.0},
  roots:  {how: 'draw', clip: '2H_Melee_Attack_Chop', wind: 0.55, from: 1.5, to: 12, hurt: 0.9, rest: 0.9},
  cage:   {how: 'draw', clip: 'Spellcast_Raise', wind: 0.7, to: 11, hurt: 1, rest: 1.3},
  wave:   {how: 'draw', clip: '2H_Melee_Attack_Spin', wind: 0.75, to: 12, hurt: 1, rest: 1.1},
  cross:  {how: 'draw', clip: '2H_Melee_Attack_Chop', wind: 0.75, to: 11, hurt: 1, rest: 1.1},
};

/* ---------- what walks here ---------- */
// moves: what it does and how readily. ring: how far off it waits for its turn. cd: seconds between its turns.
// girth: how much wider than a thin one it is to hit, body: how much room it takes. stout: how soon it shakes things off.
// xp: what it teaches you. voice: how it sounds idling, and cry: when it goes for you (sound, pitch).
// shield: how many blows from the front it stops. slow: how fast it can turn, in radians a second
const thin = {girth: 0.15, body: 0.45, stout: 1, weight: 1};
const big = {girth: 0.5, body: 0.7, stout: 0.45, weight: 6};
const shamble = 'Walking_D_Skeletons';
export const KIND = {
  minion: {...thin, model: 'minion', tint: '#bfb49c', height: 1.95, hp: 4, speed: 3, sight: 7.5, walk: shamble, ref: 1.5, moves: {swipe: 4, late: 2, lurch: 2}, ring: 2.5, dmg: 14, cd: [0.5, 1.3], bone: 1, again: true, xp: 4, voice: ['groan', 1], cry: ['groan', 1.15]},
  runner: {...thin, model: 'runner', tint: '#93a276', height: 1.9, hp: 3.4, speed: 4.2, sight: 8.5, walk: 'Running_C', ref: 4.2, moves: {stab: 3, feint: 2}, ring: 3.7, dmg: 14, cd: [0.8, 1.7], bone: 1, again: true, dodge: 0.3, xp: 5, voice: ['snarl', 0.8], cry: ['snarl', 1.05]},
  brute:  {girth: 0.55, body: 0.8, stout: 0.7, weight: 3, model: 'brute', tint: '#a07c6c', height: 2.95, hp: 18, speed: 2.4, sight: 7.5, walk: shamble, ref: 1.9, moves: {slam: 3, sweep: 2, charge: 2}, ring: 2.9, dmg: 28, cd: [0.8, 1.5], bone: 5, heart: 0.4, xp: 20, voice: ['groan', 0.68], cry: ['roar', 1], holds: [['handslotr', 'w-skeleton_axe']]},
  caster: {...thin, model: 'caster', tint: '#948fc4', height: 2.05, hp: 4, speed: 2.4, sight: 9.5, walk: shamble, ref: 1.5, moves: {orb: 3, fan: 1.5, mark: 2}, ring: 5.6, dmg: 15, cd: [1.4, 2.4], bone: 2, again: true, xp: 7, voice: ['groan', 1.3], cry: ['cast', 1], holds: [['handslotr', 'w-skeleton_staff']]},
  // a scarecrow. It only moves while you look the other way
  husk:   {...thin, model: 'minion', tint: '#a58b57', height: 2.15, hp: 6, speed: 3.6, sight: 9, walk: shamble, ref: 1.5, moves: {flail: 1}, ring: 2.2, dmg: 13, cd: [0.3, 0.8], bone: 1, xp: 8, voice: ['timber', 1.5], cry: ['snarl', 0.62], gourd: true},
  // further down. One hides behind something, one stands far off, and one sews the others together again
  shield: {...thin, girth: 0.25, body: 0.5, stout: 0.8, weight: 2, model: 'brute', tint: '#9aa39c', height: 2.2, hp: 6, speed: 2.5, sight: 8, walk: shamble, ref: 1.6, moves: {bash: 3, chop: 3}, ring: 2.3, dmg: 18, cd: [0.7, 1.5], bone: 2, xp: 10, voice: ['groan', 0.85], cry: ['groan', 0.8], shield: 4, slow: 2.3, holds: [['handslotr', 'w-skeleton_blade'], ['handslotl', 'w-skeleton_shield_large_a']]},
  archer: {...thin, model: 'runner', tint: '#8c8a6e', height: 1.95, hp: 3.2, speed: 3.4, sight: 11, walk: 'Running_C', ref: 3.8, moves: {shot: 5, shove: 1}, ring: 7.2, dmg: 17, cd: [1.1, 2.1], bone: 1, again: true, xp: 9, voice: ['snarl', 0.7], cry: ['snarl', 0.9], holds: [['handslotr', 'w-skeleton_crossbow']]},
  mender: {...thin, model: 'caster', tint: '#a9b98a', height: 2.1, hp: 5, speed: 3, sight: 10, walk: shamble, ref: 1.6, moves: {orb: 1}, ring: 7, dmg: 12, cd: [1.8, 3], bone: 2, xp: 12, voice: ['moan', 0.8], cry: ['cast', 0.8], holds: [['handslotr', 'w-skeleton_staff']], needle: true},
  fresh:  {...thin, model: 'barbarian', tint: '#8b929c', height: 2.0, hp: 5, speed: 3.3, sight: 8, walk: shamble, ref: 1.7, moves: {clutch: 3, swipe: 3, late: 1}, ring: 2.6, dmg: 13, cd: [0.5, 1.4], bone: 0, again: true, xp: 7, voice: ['moan', 0.85], cry: ['moan', 1.1], looks: [{model: 'barbarian', hide: ['Barbarian_Hat']}, {model: 'knight', hide: ['Knight_Helmet', 'Knight_Cape']}, {model: 'mage', hide: ['Mage_Hat', 'Mage_Cape']}, {model: 'rogue', hide: []}], eyes: '#a9dcff'},
  // two with names. The Gravedigger keeps digging, and the Last Carver fights the way you do
  sexton: {girth: 0.4, body: 0.6, stout: 0.6, weight: 3, model: 'caster', tint: '#5d5a4c', height: 2.75, hp: 27, speed: 2.7, sight: 8, walk: shamble, ref: 1.9, moves: {slam: 3, sweep: 3, charge: 1}, ring: 2.9, dmg: 22, cd: [0.7, 1.4], bone: 6, heart: 1, xp: 45, voice: ['groan', 0.6], cry: ['roar', 1.15], shovel: true, lantern: true},
  carver: {...thin, stout: 0.6, weight: 2, model: 'hero', tint: '#7d8a72', height: 2.1, hp: 18, speed: 4.7, sight: 11, walk: 'Running_A', ref: 5, moves: {cut: 3, slice: 3}, ring: 4, dmg: 17, cd: [0.9, 1.9], bone: 2, dodge: 0.55, xp: 45, voice: ['moan', 1.2], cry: ['lunge', 0.8], eyes: '#ff5b2e'},
  miller: {girth: 1.1, body: 1.3, stout: 0.4, weight: 8, model: 'brute', tint: '#6f93a0', height: 4.1, hp: 66, speed: 2.4, sight: 12, walk: shamble, ref: 2.4, moves: {mslam: 3, mrush: 2, roots: 1.5}, ring: 2, dmg: 25, cd: [1, 1], bone: 14, xp: 150, voice: ['groan', 0.5], cry: ['roar', 0.72], holds: [['handslotr', 'w-skeleton_axe']]},
  // the keepers of the deep floors
  elder:  {...big, model: 'caster', tint: '#a89f8e', height: 2.95, hp: 34, speed: 2.1, sight: 11, walk: shamble, ref: 1.9, moves: {rows: 3, fan: 2, ring: 2, mark: 1.5}, ring: 5, dmg: 20, cd: [0.8, 1.6], bone: 6, heart: 1, xp: 70, voice: ['groan', 0.6], cry: ['cast', 0.7], holds: [['handslotr', 'w-skeleton_staff']], eyes: '#ffb45e'},
  rooted: {...big, girth: 0.7, body: 0.85, model: 'brute', tint: '#6d7a4c', height: 3.3, hp: 42, speed: 1.9, sight: 10, walk: shamble, ref: 2, moves: {roots: 3, cage: 2, slam: 2, sweep: 2}, ring: 2.9, dmg: 22, cd: [0.7, 1.5], bone: 8, heart: 1, xp: 80, voice: ['timber', 0.8], cry: ['roar', 0.85], branches: true, eyes: '#b7e08a'},
  keeper: {...big, model: 'brute', tint: '#b3ab97', height: 3.0, hp: 34, speed: 2.7, sight: 10, walk: shamble, ref: 1.9, moves: {bash: 3, sweep: 2, slam: 2, charge: 1.5}, ring: 2.8, dmg: 23, cd: [0.6, 1.3], bone: 7, heart: 1, xp: 75, voice: ['groan', 0.62], cry: ['roar', 1.05], shield: 9, slow: 2.0, holds: [['handslotr', 'w-skeleton_axe'], ['handslotl', 'w-skeleton_shield_large_b']], eyes: '#ffcf8a'},
  drowned: {...big, girth: 0.35, body: 0.55, weight: 4, model: 'runner', tint: '#6fa39a', height: 2.8, hp: 32, speed: 3.9, sight: 11, walk: 'Running_C', ref: 5.4, moves: {wave: 3, stab: 2, feint: 1.5, rain: 2}, ring: 4, dmg: 20, cd: [0.7, 1.5], bone: 5, heart: 1, xp: 80, dodge: 0.3, voice: ['moan', 0.7], cry: ['scream', 1.1], eyes: '#8fffe0', wet: true},
  foreman: {...big, girth: 0.7, body: 0.9, model: 'brute', tint: '#8d857b', height: 3.45, hp: 50, speed: 2.5, sight: 11, walk: shamble, ref: 2.1, moves: {cross: 3, slam: 2, charge: 2, rain: 2}, ring: 2.9, dmg: 24, cd: [0.6, 1.3], bone: 9, heart: 1, xp: 130, voice: ['groan', 0.55], cry: ['roar', 0.8], holds: [['handslotr', 'w-skeleton_axe']], lantern: true, eyes: '#ffd27a'},
  reeve:  {...big, girth: 0.35, body: 0.5, model: 'mage', hide: ['Mage_Hat'], tint: '#8f9aa6', height: 2.55, hp: 48, speed: 2.4, sight: 12, walk: shamble, ref: 1.9, moves: {rain: 3, fan: 2, ring: 2, rows: 1}, ring: 5.6, dmg: 20, cd: [0.8, 1.6], bone: 2, heart: 1, xp: 170, voice: ['moan', 0.65], cry: ['cast', 0.65], holds: [['handslotr', 'w-skeleton_staff']], eyes: '#a9dcff'},
  given:  {...big, girth: 0.9, body: 1.0, weight: 8, stout: 0.35, model: 'minion', tint: '#a5bfd8', height: 3.9, hp: 78, speed: 3.1, sight: 13, walk: shamble, ref: 2.6, moves: {mslam: 2, mrush: 2, roots: 2, rows: 2, ring: 1.5, cage: 1.5}, ring: 2.4, dmg: 24, cd: [0.6, 1.2], bone: 12, heart: 2, xp: 260, voice: ['groan', 0.45], cry: ['roar', 0.65], eyes: '#cfeaff'},
};
export const NAMED = {sexton: 'The Gravedigger', carver: 'The Last Carver'};

/* ---------- how strong ---------- */
// by place, and by how late you go. The village feeds it as well: night.js
export const TIER = [{hp: 1.05, dmg: 1.4, xp: 1}, {hp: 2.1, dmg: 2.4, xp: 1.3}, {hp: 3.2, dmg: 3, xp: 1.6}, {hp: 5, dmg: 4.1, xp: 1.9}, {hp: 7.8, dmg: 5.4, xp: 2.3}, {hp: 10.5, dmg: 6.1, xp: 2.7}];
export const HOURS = [
  {name: 'Dusk', says: 'They are still slow.', hp: 1, dmg: 1, xp: 1},
  {name: 'Midnight', says: 'They are up, and there are more names among them. What they lie on is better.', hp: 1.55, dmg: 1.18, xp: 1.4},
  {name: 'The Dead Hour', says: 'Nobody in the village will say that they saw you leave.', hp: 2.3, dmg: 1.4, xp: 1.9},
];

/* ---------- the given ---------- */
// One for every deep winter. The ones who still walk have been changed by it, each in a way or two
export const MARKS = {
  restless:  {name: 'Restless', says: 'It gets up as often as you put it down', color: '#e8dcc0'},
  nailed:    {name: 'Nailed down', says: 'Nothing throws it off', color: '#a9b4c2'},
  bloated:   {name: 'Bloated', says: 'Do not stand near when it falls', color: '#b7d66a'},
  loud:      {name: 'Loud', says: 'It wakes the others', color: '#ff9a50'},
  cold:      {name: 'Cold', says: 'Its hands slow you', color: '#9fd8ff'},
  hungry:    {name: 'Hungry', says: 'What it takes from you mends it', color: '#ff6a5a'},
  warded:    {name: 'Warded', says: 'The first blow never counts', color: '#d9b8ff'},
  lightless: {name: 'Lightless', says: 'Your lantern does not like it', color: '#7f7a9c'},
  hasty:     {name: 'Hasty', says: 'It wants to be done with this', color: '#ffe08a'},
};
const FIRST = 'Tam Ede Marthe Odo Sib Gerrit Alke Hanne Wat Bettris Joss Ulf Mirel Cuthby Anneke Ravel Dorn Isolt Pell Swanhild Corm Lisk Emmot Harl Ysa Benno Thessa Rook Gisla Perrin Maudlin Osk Wina Tobit Ailse Garrow Nessa Hew Oda Marrick Fenna Lorcan Sunniva Brand Keza Aldous Rhosyn Jarl Petra Eamon Vesna'.split(' ');
const LAST = 'Hale Marrow Tanner Fell Ashby Stook Copse Reddle Withy Garth Hobb Sallow Pike Merrin Cooper Thorne Quern Ludd Barrow Vane Hythe Orme Skein Crabtree Moss Fenn Harrow Tolly Dray Weir Bracken Sorrel Coldwell'.split(' ');
const KNOWN = {1: 'The First Given', 29: 'Aldous Hale', 140: 'Wen Garth', 171: 'Tam Marrow', 187: 'Anna Hobb', 200: 'Elias Hale'};
export const NOT_YET = [140, 200];   // two of them are still alive, whatever the stone says
export const givenName = n => KNOWN[n] || FIRST[(n * 29 + (n >> 3)) % FIRST.length] + ' ' + LAST[(n * 13 + (n >> 4)) % LAST.length];
// names given back, and what the village has from it
export const NAMES_AT = [[5, {hp: 8}], [12, {luck: 0.03}], [25, {dmg: 0.05}], [45, {hp: 15}], [70, {cool: 0.05}], [100, {dmg: 0.08}], [140, {hp: 25}], [198, {charges: 1}]];
