// The satchel: what you wear, what you have learned, what you have read, and the sound.
import {G, SLOTS, RARITY, NOTES, stats, wornGear, setWorn, gearLines, gearNote, persist} from './items.js';
import {SKILLS, ROOTS, TOP, xpAt, levelOf, progress, points, rank, open, canLearn, learn, putInSlot, unlearnAll, spentIn} from './skills.js';
import {AREAS, AREA_ORDER} from './areas.js';
import {R, wear, restat} from './raid.js';
import {equip} from './hero.js';
import {icon} from './icons.js';
import {el, openPanel, redraw, closeButton, noteCard} from './ui.js';
import {sfx, sound, setVolume, setMuted, nowPlaying, nextPiece} from './audio.js';

const TABS = [['gear', 'Gear', 'satchel'], ['skills', 'Skills', 'root'], ['journal', 'Journal', 'journal'], ['sound', 'Sound', 'sound']];
const KNIVES = {id: 'knives', type: 'weapon', base: 'knives', rarity: 0, perks: [], name: 'Carving Knives', always: true};
export const PLACES = {orchard: 8, chapel: 6, mill: 5};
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
  if (home) p.quote.textContent = 'A chest, a cold hearth, and two beds. One is still made.';
  const marks = {gear: freshGear() && 'new', skills: points()};
  p.tabs.append(...TABS.map(([id, name, pic]) => el('button', {id: 'see-' + id, ariaPressed: String(tab === id), on: () => { tab = id; sure = false; sfx('tap'); redraw(); p.body.scrollTop = 0; }},
    icon(pic), name, marks[id] ? el('b', {class: 'badge' + (marks[id] === 'new' ? ' new' : ''), textContent: marks[id] === 'new' ? '' : marks[id]}) : null)));
  ({gear: drawGear, skills: drawSkills, journal: drawJournal, sound: drawSound})[tab](p);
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
  ['work', 'Digging time', share, true], ['leech', 'Mend per kill', v => v], ['marrow', 'Extra bone', v => v], ['cool', 'Ability wait', share, true]];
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
  if (R.on) wear(g.type, next); else { setWorn(g.type, next); if (g.type === 'weapon') equip(next); persist(); }
  sfx(off ? 'off' : g.type === 'weapon' ? 'blade' : g.type === 'charm' ? 'pluck' : 'equip');
  redraw();
}
function drawGear(p) {
  const order = SLOTS.map(s => s.id), list = carried();
  const shown = list.filter(g => !slot || g.type === slot).sort((a, b) => order.indexOf(a.type) - order.indexOf(b.type) || b.rarity - a.rarity || (a.name < b.name ? -1 : 1));
  const g = list.find(x => x.id === chosen), st = stats(wornNow());
  p.body.append(el('div', {class: 'slots'}, ...SLOTS.map(s => {
    const w = inSlot(s.id);
    return cell(w, {id: 'slot-' + s.id, ariaPressed: String(slot === s.id), ariaLabel: s.name + ': ' + (w ? w.name : 'nothing'),
      on: () => { slot = slot === s.id ? '' : s.id; choose(slot ? w : null); sfx('tap'); redraw(); }}, el('small', {textContent: s.name}));
  })));
  p.body.append(el('div', {class: 'sums'}, ...[[Math.round(st.maxHp), 'health'], [st.dmg.toFixed(2), 'damage'], [secs(st.cd), 'a swing'], [st.capacity, 'to carry']].map(([v, n]) => el('span', {}, el('b', {textContent: v}), n))));
  const named = SLOTS.find(s => s.id === slot);
  p.body.append(el('h3', {textContent: named ? named.name : R.on ? 'With you' : 'All you own'}));
  if (!shown.length) p.body.append(el('p', {class: 'empty', textContent: 'Nothing yet. Look in chests and graves, or ask Wren.'}));
  p.body.append(el('div', {class: 'grid'}, ...shown.map(x => cell(x, {id: 'item-' + x.id, ariaPressed: String(x === g), ariaLabel: x.name + (isOn(x) ? ', worn' : ''), on: () => { choose(x === g ? null : x); sfx('tap'); redraw(); }}, isOn(x) ? el('em', {textContent: '✓'}) : null))));
  if (!g) { p.detail.append(el('p', {class: 'empty', textContent: 'Tap anything to look at it. Tap a place on your body to see only what goes there.'})); return; }
  const on = isOn(g), diff = on ? [] : changes(g), now = inSlot(g.type);
  p.detail.append(el('div', {class: 'about', style: '--c:' + colour(g)}, icon(g.base, 'big'), el('div', {},
    el('h2', {textContent: g.name}),
    el('p', {textContent: gearLines(g).join(' · ')}),
    el('p', {class: 'quote', textContent: gearNote(g)}))));
  if (!on) p.detail.append(el('div', {class: 'chips'}, el('span', {class: 'was', textContent: now ? 'Instead of ' + now.name + ':' : 'You would gain:'}), ...(diff.length ? diff : [el('span', {class: 'chip', textContent: 'no change'})])));
  p.foot.append(on ? el('button', {textContent: g.always ? 'Always yours' : 'Take off', id: 'takeoff', disabled: !!g.always, on: () => swap(g)})
    : el('button', {class: 'go', textContent: g.type === 'weapon' ? 'Carry it' : 'Wear it', id: 'wearit', on: () => swap(g)}));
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
  p.body.append(el('h3', {textContent: 'Places found'}));
  for (const id of AREA_ORDER) p.body.append(el('p', {class: 'empty', textContent: AREAS[id].name + ': ' + G.save.found[id].length + ' of ' + PLACES[id]}));
}

/* ---------- sound ---------- */
let playing = 0;
function drawSound(p) {
  const slider = (which, name) => {
    const say = el('output', {textContent: Math.round(sound[which] * 100)});
    return el('label', {class: 'slide'}, el('span', {textContent: name}), el('input', {type: 'range', id: 'vol-' + which, min: 0, max: 100, value: Math.round(sound[which] * 100),
      oninput: e => { setVolume(which, e.target.value / 100); say.textContent = e.target.value; mute.textContent = 'Mute everything'; show(); },   // no redraw here: it would take the slider out of your hand
      onchange: () => { if (which === 'effects') sfx('hit'); }}), say);
  };
  const mute = el('button', {class: 'quiet wide', id: 'muteall', textContent: sound.muted ? 'Unmute' : 'Mute everything', on: () => { setMuted(!sound.muted); mute.textContent = sound.muted ? 'Unmute' : 'Mute everything'; }});
  const now = el('p', {id: 'nowplaying'});
  const show = () => { const t = sound.muted || !sound.music ? 'The music is off.' : nowPlaying() || 'Quiet for a while.'; if (now.textContent !== t) now.textContent = t; };
  show();
  clearInterval(playing);
  playing = setInterval(() => { if (now.isConnected) show(); else clearInterval(playing); }, 400);
  p.body.append(slider('music', 'Music'), slider('effects', 'Effects'),
    el('div', {class: 'row'}, el('h2', {textContent: 'Now playing'}), now, el('div', {class: 'side'}, el('button', {id: 'nextpiece', textContent: 'Next', on: () => { nextPiece(); show(); }}))),
    mute);
}
