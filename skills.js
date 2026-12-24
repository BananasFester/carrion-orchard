// What the carver learns: experience, levels and three roots of skills. Only data and sums, nothing on screen.
import {G} from './items.js';

const pct = v => Math.round(v * 100) + '%';

export const ROOTS = {
  knife: {name: 'Knife', says: 'What the hand remembers.'},
  lantern: {name: 'Lantern', says: 'What the dark gives back.'},
  grave: {name: 'Grave', says: 'What the ground taught you.'},
};
// need: points already spent in that root. gives: added to stats(), see GIVES in items.js.
// Abilities have a cooldown (cd, seconds) and a power for each rank. abilities.js says what they do with it.
export const SKILLS = {
  sharp:    {root: 'knife', need: 0, max: 3, name: 'Sharp Habit', text: r => `Your blade cuts ${pct(0.06 * r)} deeper.`, gives: r => ({dmg: 0.06 * r})},
  spin:     {root: 'knife', need: 1, max: 3, name: 'Reaping Turn', cd: 8, power: [1.6, 2, 2.4], says: 'Everyone at the table gets a share.',
    text: r => `Turn once and cut everything around you for ${pct([1.6, 2, 2.4][r - 1])} of your damage.`},
  quick:    {root: 'knife', need: 2, max: 3, name: 'Quick Hands', text: r => `You swing ${pct(0.05 * r)} sooner.`, gives: r => ({haste: 0.05 * r})},
  splinter: {root: 'knife', need: 3, max: 3, name: 'Bone Splinters', cd: 7, power: [5, 6, 7], says: 'They left you plenty.',
    text: r => `Throw ${4 + r} splinters in a fan. Each cuts for 90% of your damage.`},
  first:    {root: 'knife', need: 4, max: 2, name: 'First Cut', text: r => `A blow on the unaware does ${2 + 0.5 * r} times the damage, not 2.`, gives: r => ({ambush: 0.5 * r})},
  breath:   {root: 'knife', need: 6, max: 1, name: 'Third Breath', text: () => 'You can lunge three times before you tire.', gives: () => ({charges: 1})},

  trim:     {root: 'lantern', need: 0, max: 3, name: 'Trimmed Wick', text: r => `Your lantern reaches ${pct(0.08 * r)} further, and what you find is a little better.`, gives: r => ({light: 0.08 * r, luck: 0.03 * r})},
  flare:    {root: 'lantern', need: 1, max: 3, name: 'Flare', cd: 12, power: [1.8, 2.3, 2.8], says: 'For a moment they remember the sun.',
    text: r => `The waking dead around you stand blind for ${[1.8, 2.3, 2.8][r - 1]} seconds. Sleepers sleep on.`},
  cup:      {root: 'lantern', need: 2, max: 2, name: 'Warm Cup', text: r => `Tonics mend ${pct(0.15 * r)} more.`, gives: r => ({tonic: 0.15 * r})},
  oil:      {root: 'lantern', need: 3, max: 3, name: 'Burning Oil', cd: 10, power: [0.8, 1.1, 1.4], says: 'Winter fuel, spent early.',
    text: r => `Throw lamp oil. The ground burns for 4 seconds and takes ${pct([0.8, 1.1, 1.4][r - 1])} of your damage each second from the dead who stand in it.`},
  glow:     {root: 'lantern', need: 4, max: 2, name: 'Afterglow', text: r => `Abilities return ${pct(0.08 * r)} sooner.`, gives: r => ({cool: 0.08 * r})},
  nowhere:  {root: 'lantern', need: 6, max: 1, name: 'Nowhere to Hide', text: () => 'The blind, the burning and the held take 25% more from you.', gives: () => ({expose: 0.25})},

  skin:     {root: 'grave', need: 0, max: 3, name: 'Thick Skin', text: r => `+${10 * r} health.`, gives: r => ({hp: 10 * r})},
  hands:    {root: 'grave', need: 1, max: 3, name: 'Grave Hands', cd: 13, power: [2.5, 3.2, 4], says: 'They were given to the ground too. They know who you are.',
    text: r => `Hands come up through the ground ahead of you and hold the dead by the feet for ${[2.5, 3.2, 4][r - 1]} seconds.`},
  soft:     {root: 'grave', need: 2, max: 3, name: 'Soft Feet', text: r => `You creep ${pct(0.12 * r)} faster and are ${pct(0.08 * r)} harder to notice.`, gives: r => ({creep: 0.12 * r, quiet: 0.08 * r})},
  ward:     {root: 'grave', need: 3, max: 3, name: 'Bone Ward', cd: 16, power: [30, 45, 60], says: 'Let them wear it down to you.',
    text: r => `Bones circle you for 10 seconds and take the next ${[30, 45, 60][r - 1]} damage.`},
  thief:    {root: 'grave', need: 4, max: 2, name: 'Marrow Thief', text: r => `Each kill mends ${2 * r} health.`, gives: r => ({leech: 2 * r})},
  notyet:   {root: 'grave', need: 6, max: 1, name: 'Not Yet', text: () => 'Once in each raid, a blow that should kill you leaves you standing.', gives: () => ({stubborn: 1})},
};
for (const [id, s] of Object.entries(SKILLS)) { s.id = id; s.ability = !!s.power; }

/* ---------- experience ---------- */
export const TOP = 30;
export const xpAt = level => 40 * (level - 1) + 10 * (level - 1) * (level - 2) + 120 * Math.max(0, level - 20) ** 2;   // experience needed to stand at a level. The last ten are the long ones
export function levelOf(xp) { let l = 1; while (l < TOP && xp >= xpAt(l + 1)) l++; return l; }
export function progress(xp) {   // how far into the current level, 0 to 1
  const l = levelOf(xp);
  return l >= TOP ? 1 : (xp - xpAt(l)) / (xpAt(l + 1) - xpAt(l));
}
export function gainXp(n) {   // returns the new level if this one was enough, otherwise 0
  const before = levelOf(G.save.xp);
  G.save.xp += Math.round(n);
  const now = levelOf(G.save.xp);
  return now > before ? now : 0;
}

/* ---------- learning ---------- */
export const rank = id => G.save.skills[id] || 0;
export const spentIn = root => Object.values(SKILLS).reduce((n, s) => n + (s.root === root ? rank(s.id) : 0), 0);
export const points = () => levelOf(G.save.xp) - 1 - Object.keys(ROOTS).reduce((n, r) => n + spentIn(r), 0);
export const open = id => spentIn(SKILLS[id].root) >= SKILLS[id].need;
export const canLearn = id => points() > 0 && open(id) && rank(id) < SKILLS[id].max;
export function learn(id) {
  if (!canLearn(id)) return false;
  G.save.skills[id] = rank(id) + 1;
  if (SKILLS[id].ability && !G.save.slots.includes(id)) {   // a new ability takes the first free button
    const free = G.save.slots.indexOf(null);
    if (free >= 0) G.save.slots[free] = id;
  }
  return true;
}
export function putInSlot(id, slot) {
  const s = G.save.slots, was = s.indexOf(id);
  if (was >= 0) s[was] = s[slot];   // already on the other button: the two change places
  s[slot] = id;
}
export function unlearnAll() { G.save.skills = {}; G.save.slots = [null, null]; }
export const learnedGives = () => Object.keys(G.save.skills).filter(id => SKILLS[id] && SKILLS[id].gives && rank(id)).map(id => SKILLS[id].gives(rank(id)));

// a save from before there were skills is credited with what it has already done
export function pastDeeds(s) {
  const places = Object.values(s.found || {}).reduce((n, l) => n + l.length, 0);
  return places * 8 + (s.notes || []).length * 5 + Math.min(300, (s.raids || 0) * 25) + (s.bossDead ? 100 : 0);
}
// throw out anything a save should not hold, so a damaged one cannot break the game
export function mendSkills(s) {
  s.xp = Number.isFinite(s.xp) && s.xp > 0 ? Math.round(s.xp) : 0;
  const clean = {};
  for (const [id, r] of Object.entries(s.skills || {})) if (SKILLS[id] && r > 0) clean[id] = Math.min(SKILLS[id].max, Math.round(r));
  const total = Object.values(clean).reduce((a, b) => a + b, 0);
  s.skills = total > levelOf(s.xp) - 1 ? {} : clean;
  const slots = Array.isArray(s.slots) ? s.slots : [];
  s.slots = [0, 1].map(i => (slots[i] && SKILLS[slots[i]] && SKILLS[slots[i]].ability && s.skills[slots[i]] ? slots[i] : null));
  if (s.slots[0] && s.slots[0] === s.slots[1]) s.slots[1] = null;
}
