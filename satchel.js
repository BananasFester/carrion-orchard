// The satchel: what you wear, what you have learned and what you have read.
import {G, SLOTS, RARITY, NOTES, FINDS, BURDENS, SMALL, HEFT, MAT_COLOR, WINTERS, stats, wornGear, setWorn, gearLines, gearNote, titleOf, persist} from './items.js';
import {SKILLS, ROOTS, TOP, xpAt, levelOf, progress, points, rank, open, canLearn, learn, putInSlot, unlearnAll, spentIn} from './skills.js';
import {AREAS, AREA_ORDER} from './areas.js';
import {under} from './floors.js';
import {givenName, NAMES_AT} from './kinds.js';
import {says, cleared} from './build.js';
import {R, wear, restat, load, canCall, call} from './raid.js';
import {dress} from './hero.js';
import {glass, wearing} from './mirror.js';
import {icon} from './icons.js';
import {el, amount, openPanel, redraw, closePanel, closeButton, noteCard} from './ui.js';
import {sfx} from './audio.js';

const TABS = [['gear', 'Gear', 'satchel'], ['skills', 'Skills', 'root'], ['journal', 'Journal', 'journal']];
const KNIVES = {id: 'knives', type: 'weapon', base: 'knives', rarity: 0, perks: [], name: 'Carving Knives', always: true};
let tab = 'gear', slot = '', chosen = null, skill = null, home = false, sure = false;

export function openSatchel(where, at) {
  home = where === 'home'; slot = ''; chosen = null; sure = false;
  if (at) tab = at;
  sfx('grab');
  openPanel(draw);
}
export const freshGear = () => (R.on ? R.bag.gear : G.save.gear).some(g => g.fresh);

function draw(p) {
  p.sheet.classList.add('tall');
  p.title.textContent = home ? 'Your house' : 'Your satchel';
  if (home) p.quote.textContent = 'A cold hearth and two beds. One is still made.';
  const marks = {gear: freshGear() && 'new', skills: points()};
  p.tabs.append(...TABS.map(([id, name, pic]) => el('button', {id: 'see-' + id, ariaPressed: String(tab === id), on: () => { tab = id; sure = false; sfx('tap'); redraw(); p.body.scrollTop = 0; }},
    icon(pic), name, marks[id] ? el('b', {class: 'badge' + (marks[id] === 'new' ? ' new' : ''), textContent: marks[id] === 'new' ? '' : marks[id]}) : null)));
  ({gear: drawGear, skills: drawSkills, journal: drawJournal})[tab](p);
  p.foot.prepend(closeButton('Close'));
}

/* ---------- gear ---------- */
const wornNow = () => (R.on ? R.worn : wornGear());
// everything you could put on right now: out on a raid that is what you left home in and what you have found
const carried = () => [KNIVES, ...(R.on ? [...Object.values(R.brought).filter(Boolean), ...R.bag.gear] : G.save.gear)];
const isOn = g => { const w = wornNow()[g.type]; return g.always ? !w : !!w && w.id === g.id; };
const colour = g => (g ? RARITY[g.rarity].color : '');
const inSlot = id => wornNow()[id] || (id === 'weapon' ? KNIVES : null);

// [stat, name, how to print it, true when less is better]
const share = v => Math.round(v * 100) + '%', secs = v => v.toFixed(2) + ' s';
const STATS = [['maxHp', 'Health', v => v], ['dmg', 'Damage', v => v.toFixed(2)], ['cd', 'Swing', secs, true], ['reach', 'Reach', v => v.toFixed(1)], ['lunge', 'Lunge', share], ['recharge', 'Lunge back in', secs, true],
  ['speed', 'Walking', share], ['creep', 'Creeping', share], ['quiet', 'Unnoticed', share], ['light', 'Lantern', v => v.toFixed(1)], ['luck', 'Luck', share], ['capacity', 'Carry', v => v], ['silver', 'Silver', share],
  ['work', 'Digging time', share, true], ['leech', 'Mend per kill', v => v], ['heart', 'Heartstones', share], ['cool', 'Ability wait', share, true]];
function changes(g) {
  const worn = wornNow(), a = stats(worn), b = stats({...worn, [g.type]: g.always ? null : g});
  return STATS.filter(([k, , show]) => String(show(a[k])) !== String(show(b[k])))
    .map(([k, name, show, less]) => el('span', {class: 'chip ' + ((b[k] > a[k]) !== !!less ? 'up' : 'down'), textContent: `${name} ${show(a[k])} → ${show(b[k])}`}));
}
function cell(g, props, ...more) {
  return el('button', {class: 'cell', style: g ? '--c:' + colour(g) : '', ...props}, icon(g ? g.base : 'empty'), g && g.fresh ? el('i', {class: 'dot'}) : null, ...more);
}
function choose(g) {
  chosen = g ? g.id : null;
  if (g && g.fresh) { delete g.fresh; if (!R.on) persist(); }
}
function swap(g) {   // put it on, or take it off
  const off = isOn(g), next = off || g.always ? null : g;
  if (R.on) wear(g.type, next); else { setWorn(g.type, next); dress(wornGear()); persist(); }
  sfx(off ? 'off' : g.type === 'weapon' ? 'blade' : g.type === 'charm' ? 'pluck' : 'equip');
  redraw();
}
function drawGear(p) {
  const order = SLOTS.map(s => s.id), list = carried();
  const shown = list.filter(g => !slot || g.type === slot).sort((a, b) => order.indexOf(a.type) - order.indexOf(b.type) || b.rarity - a.rarity || (b.lv || 0) - (a.lv || 0) || (a.name < b.name ? -1 : 1));
  const g = list.find(x => x.id === chosen), st = stats(wornNow()), trying = g && !isOn(g);
  wearing(trying ? {...wornNow(), [g.type]: g.always ? null : g} : wornNow());
  const things = el('div', {},
    el('div', {class: 'slots'}, ...SLOTS.map(s => {
      const w = inSlot(s.id);
      return cell(w, {id: 'slot-' + s.id, ariaPressed: String(slot === s.id), ariaLabel: s.name + ': ' + (w ? titleOf(w) : 'nothing'),
        on: () => { slot = slot === s.id ? '' : s.id; choose(slot ? w : null); sfx('tap'); redraw(); }}, el('small', {textContent: s.name}));
    })),
    el('div', {class: 'sums'}, ...[[Math.round(st.maxHp), 'health'], [st.dmg.toFixed(2), 'damage'], [secs(st.cd), 'a swing'], [st.capacity, 'to carry']].map(([v, n]) => el('span', {}, el('b', {textContent: v}), n))));
  p.body.append(el('div', {class: 'you'}, el('div', {class: 'glass'}, glass, trying ? el('small', {textContent: 'Trying it on'}) : null), things));
  const named = SLOTS.find(s => s.id === slot);
  things.append(el('h3', {textContent: named ? named.name : R.on ? 'With you' : 'All you own'}));
  if (!shown.length) things.append(el('p', {class: 'empty', textContent: 'Nothing yet. Look in chests and graves, or ask Wren.'}));
  things.append(el('div', {class: 'grid'}, ...shown.map(x => cell(x, {id: 'item-' + x.id, ariaPressed: String(x === g), ariaLabel: titleOf(x) + (isOn(x) ? ', worn' : ''), on: () => { choose(x === g ? null : x); sfx('tap'); redraw(); }}, isOn(x) ? el('em', {textContent: '✓'}) : null))));
  if (R.on) carrying(things);
  if (!g) {
    p.detail.append(el('p', {class: 'empty', textContent: 'Tap anything to try it on. Tap a place on your body to see only what goes there.'}));
    if (R.on && R.st.horn && R.at) p.foot.append(el('button', {id: 'horn', textContent: R.horned ? 'The horn has been blown' : 'Listen for the horn', disabled: !canCall(), on: () => { closePanel(); call(); }}));
    return;
  }
  const on = isOn(g), diff = on ? [] : changes(g), now = inSlot(g.type);
  p.detail.append(el('div', {class: 'about', style: '--c:' + colour(g)}, icon(g.base, 'big'), el('div', {},
    el('h2', {textContent: titleOf(g)}),
    el('p', {textContent: gearLines(g).join(' · ')}),
    el('p', {class: 'quote', textContent: gearNote(g)}))));
  if (!on) p.detail.append(el('div', {class: 'chips'}, el('span', {class: 'was', textContent: now ? 'Instead of ' + titleOf(now) + ':' : 'You would gain:'}), ...(diff.length ? diff : [el('span', {class: 'chip', textContent: 'no change'})])));
  p.foot.append(on ? el('button', {textContent: g.always ? 'Always yours' : 'Take off', id: 'takeoff', disabled: !!g.always, on: () => swap(g)})
    : el('button', {class: 'go', textContent: g.type === 'weapon' ? 'Carry it' : 'Wear it', id: 'wearit', on: () => swap(g)}));
}

// what else is in it tonight, and what it weighs
function carrying(box) {
  const b = R.bag, list = [...['t', 's', 'b', 'c', 'h'].filter(k => b[k]).map(k => [k, b[k]]), ...Object.entries(b.finds), ...b.big.map(k => [k, 1])];
  box.append(el('h3', {textContent: 'Carrying ' + load() + ' of ' + R.st.capacity}));
  box.append(list.length ? el('div', {class: 'chips wide'}, ...list.map(([k, n]) => el('span', {class: 'chip', style: 'color:' + MAT_COLOR[k], textContent: amount(k, n)}))) : el('p', {class: 'empty', textContent: 'Nothing yet.'}));
  if (list.some(([k]) => FINDS[k] || BURDENS[k])) box.append(el('p', {class: 'empty', textContent: `Small finds weigh ${SMALL}, heavy things ${HEFT}, bone half as much as timber.`}));
}

/* ---------- skills ---------- */
// what a skill does, and beside each number what the next rank would make of it
function does(s, n) {
  if (!n || n >= s.max) return [s.text(n || 1)];
  const next = s.text(n + 1).split(' ');
  return s.text(n).split(' ').flatMap((w, i) => [i ? ' ' : '', w, w === next[i] ? null : el('b', {class: 'next', textContent: ' → ' + next[i]})]);
}
function drawSkills(p) {
  const xp = G.save.xp, level = levelOf(xp), left = points(), top = level >= TOP;
  p.body.append(el('div', {class: 'level'},
    el('h2', {}, 'Level ' + level, el('small', {textContent: left ? left + (left === 1 ? ' point to spend' : ' points to spend') : top ? 'nothing left to learn' : (xpAt(level + 1) - xp) + ' to the next'})),
    el('div', {class: 'bar thin'}, el('i', {style: 'width:' + progress(xp) * 100 + '%'}))));
  p.body.append(el('div', {class: 'roots'}, ...Object.entries(ROOTS).map(([root, r]) => el('div', {class: 'root'},
    el('h3', {}, r.name, el('small', {textContent: spentIn(root) || ''})),
    ...Object.values(SKILLS).filter(s => s.root === root).map(s => {
      const n = rank(s.id), state = (n ? ' has' : '') + (canLearn(s.id) ? ' can' : '') + (open(s.id) ? '' : ' shut') + (s.ability ? ' able' : '');
      return el('button', {class: 'skill' + state, id: 'skill-' + s.id, ariaPressed: String(skill === s.id), on: () => { skill = skill === s.id ? null : s.id; sure = false; sfx('tap'); redraw(); }},
        icon(s.id), el('b', {textContent: s.name}), el('i', {class: 'pips', textContent: '●'.repeat(n) + '○'.repeat(s.max - n)}));
    })))));
  if (!R.on && left < level - 1) p.body.append(el('button', {class: 'quiet wide', id: 'unlearn', textContent: sure ? 'Tap again to forget everything' : 'Forget it all and choose again', on: () => { if (sure) { unlearnAll(); persist(); sfx('off'); } sure = !sure; redraw(); }}));
  const s = SKILLS[skill];
  if (!s) { p.detail.append(el('p', {class: 'empty', textContent: 'Round ones are abilities you use in a fight. Square ones are always with you. The deeper ones open as you spend points in the same root.'})); return; }
  const n = rank(s.id);
  p.detail.append(el('div', {class: 'about', style: '--c:var(--amber)'}, icon(s.id, 'big' + (s.ability ? ' round' : '')), el('div', {},
    el('h2', {}, s.name, s.ability ? el('small', {textContent: 'every ' + +(s.cd * stats(wornNow()).cool).toFixed(1) + ' s'}) : null),
    s.says ? el('p', {class: 'quote', textContent: s.says}) : null,
    el('p', {}, ...does(s, n)))));
  if (n && s.ability) p.detail.append(el('div', {class: 'chips'}, el('span', {class: 'was', textContent: 'Button'}), ...[0, 1].map(i => el('button', {class: 'pick', id: 'slot' + (i + 1), textContent: i + 1, ariaPressed: String(G.save.slots[i] === s.id), on: () => { putInSlot(s.id, i); persist(); sfx('pluck'); redraw(); }}))));
  const short = s.need - spentIn(s.root);
  p.foot.append(el('button', {class: canLearn(s.id) ? 'go' : '', id: 'learn', disabled: !canLearn(s.id), textContent: n >= s.max ? 'Learned' : short > 0 ? `Spend ${short} more in ${ROOTS[s.root].name}` : !left ? 'No points left' : n ? 'Learn more' : 'Learn it', on: () => {
    if (!learn(s.id)) return;
    persist();
    if (R.on) restat();
    sfx('learn');
    redraw();
  }}));
}

/* ---------- journal ---------- */
function drawJournal(p) {
  p.body.append(el('h3', {textContent: 'What you have read'}));
  if (!G.save.notes.length) p.body.append(el('p', {class: 'empty', textContent: 'Nothing yet.'}));
  for (const id of G.save.notes.filter(n => NOTES[n])) p.body.append(el('button', {class: 'note-line quiet', textContent: NOTES[id].title, on: () => { sfx('page'); noteCard(NOTES[id].title, NOTES[id].text); }}));
  const names = G.save.names, next = NAMES_AT.find(([n]) => names.length < n);
  p.body.append(el('h3', {textContent: 'Names given back: ' + names.length + ' of ' + WINTERS}));
  p.body.append(el('p', {class: 'empty', textContent: names.length ? 'One was given in the deep of every winter.' + (next ? ' At ' + next[0] + ': ' + says(next[1]).join(', ').toLowerCase() + '.' : '') : 'Some of the dead still know who they were. Put one to rest, and the name comes home with you.'}));
  if (names.length) p.body.append(el('div', {class: 'chips wide names'}, ...names.slice().sort((a, b) => a - b).map(n => el('span', {class: 'chip', textContent: givenName(n)}))));
  p.body.append(el('h3', {textContent: 'Places found'}));
  for (const id of AREA_ORDER.filter(a => G.save.unlocked[a])) p.body.append(el('p', {class: 'empty'}, `${AREAS[id].name}: ${G.save.found[id].length} of ${AREAS[id].places}. `,
    ...under(id).flatMap((d, i) => [i ? ', ' : 'Below: ', el('span', {style: cleared(d.id) ? 'color:#a9dd92' : G.save.found[id].includes('u-' + d.id) ? 'color:var(--bone)' : '', textContent: G.save.found[id].includes('u-' + d.id) ? d.name + (cleared(d.id) ? ' ✓' : '') : 'something you have not found'})]), '.'));
}
