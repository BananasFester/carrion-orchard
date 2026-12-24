// The main gate: where to go, how late to go, and what the place is like tonight.
import {G, FINDS, BURDENS, MAT_COLOR, NUMERAL, gradeAt, stats, wornGear, persist} from './items.js';
import {AREAS, AREA_ORDER} from './areas.js';
import {under} from './floors.js';
import {HOURS} from './kinds.js';
import {omenOf, growth, lateAt, danger} from './night.js';
import {planCost, planName, lacking, cleared} from './build.js';
import {el, amount, openPanel, redraw, closePanel, panelOpen, closeButton} from './ui.js';
import {sfx} from './audio.js';

export const gate = {out() {}};   // game.js: set out for a place
const LOCK = {
  chapel: 'Locked. The key lies in the old crypt of the Near Orchard, two floors down.',
  mill: "Locked. The way is on a page torn from the Tallyman's book. Father Amias took it down with him, three floors under Hollow Chapel.",
  quarry: 'The Miller keeps the toll on the hill road. Nobody goes up while he stands.',
  lowmere: 'The road runs through the hill now. The Foreman has the keys, at the bottom of the Ninth Gallery.',
  barrows: "Snowed in. The way up is marked on the Reeve's map, under Lowmere.",
};
const HARD = [[0.9, 'quiet, for you', '#a9dd92'], [1.7, 'about even', '#e3d8c1'], [2.6, 'hard', '#ffc46b'], [3.8, 'very hard', '#ff9a72'], [1e9, 'not yet', '#ff6a50']];

export function openGate() {
  if (panelOpen()) return;
  sfx('tap');
  const render = p => draw(p);
  render.isGate = true;
  openPanel(render);
}
function draw(p) {
  const s = G.save, st = stats(wornGear()), latest = Math.max(...AREA_ORDER.filter(id => s.unlocked[id]).map(id => s.hours[id]));
  p.title.textContent = 'The main gate';
  p.quote.textContent = 'Where will you go? Whatever you carry is only yours once you are home.';
  if (s.rest) p.body.append(el('p', {class: 'empty', id: 'resting', textContent: 'You laid them to rest. The next place you go to takes longer to wake.'}));
  if (latest > 0) p.body.append(el('div', {class: 'hours'}, ...HOURS.slice(0, latest + 1).map((h, i) => el('button', {class: 'pick', id: 'hour-' + i, textContent: h.name, ariaPressed: String(Math.min(s.hour, latest) === i), on: () => { s.hour = i; persist(); sfx('tap'); redraw(); }}))),
    el('p', {class: 'empty', id: 'hoursays', textContent: HOURS[Math.min(s.hour, latest)].says}));
  const need = planCost(), missing = need && lacking(need);
  if (need) p.body.append(el('p', {class: 'saving', id: 'saving'}, el('b', {textContent: planName() + '. '}), ...(missing.length ? ['Still needs ', ...missing.flatMap(([k, v], i) => [i ? ', ' : '', el('span', {style: 'color:' + MAT_COLOR[k], textContent: amount(k, v)})]), '. It is marked green on your map.'] : ['You have everything for it.'])));
  const looked = new Set((missing || []).map(([k]) => k));
  for (const id of AREA_ORDER) {
    const a = AREAS[id], open = s.unlocked[id];
    if (!open) { p.body.append(el('div', {class: 'place locked'}, el('h2', {}, a.name), el('p', {textContent: LOCK[id]}))); continue; }
    const hour = lateAt(id), omen = omenOf(id), grown = growth(st, a.tier, hour), hard = HARD.find(([most]) => danger(st, a.tier, hour) * (1 + grown.hp) * (1 + grown.dmg) < most), below = under(id);
    const heavy = below.filter(d => d.big && !s.hauled[d.big] && looked.has(d.big)).map(d => d.big);
    p.body.append(el('div', {class: 'place'},
      el('h2', {}, a.name, el('span', {textContent: hard[1], style: 'color:' + hard[2]})),
      el('p', {textContent: a.blurb}),
      el('p', {}, 'Holds ' + a.yields + '. For the village: ', ...a.finds.flatMap((k, i) => [i ? ', ' : '', el('span', {style: 'color:' + MAT_COLOR[k] + (looked.has(k) ? ';text-decoration:underline' : ''), textContent: FINDS[k].name})]),
        ...heavy.flatMap(k => [', ', el('span', {style: 'color:' + MAT_COLOR[k] + ';text-decoration:underline', textContent: BURDENS[k].name})]), '. Gear of make ' + (NUMERAL[gradeAt(a.tier, hour)] || 'I') + '.'),
      s.raids ? el('p', {class: 'omen', id: 'omen-' + id}, el('b', {textContent: omen.name + '. '}), omen.text) : null,
      latest > 0 && hour < Math.min(s.hour, latest) ? el('p', {class: 'omen', textContent: 'Only at ' + HOURS[hour].name.toLowerCase().replace('the ', '') + ', until ' + below.find(d => d.main).name + ' is cleared ' + (hour ? 'at midnight.' : 'at dusk.')}) : null,
      s.raids && grown.hp >= 0.3 ? el('p', {class: 'grown', textContent: grown.hp >= 0.8 ? 'It has fed well since you first carved here. So have they.' : 'It has grown since you first carved here.'}) : null,
      el('div', {class: 'meta'}, el('span', {textContent: `${s.found[id].length} of ${a.places} places · ${below.filter(d => cleared(d.id)).length} of ${below.length} depths cleared`}),
        el('button', {textContent: 'Set out', id: 'go-' + id, on: () => { closePanel(); sfx('gate'); gate.out(id); }}))));
  }
  p.foot.append(closeButton('Stay'));
}
