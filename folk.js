// Talking to whoever lives here, and looking at the works they run.
import {G, BELT, FOLK, FORGE, SEW, FINDS, BURDENS, CLOTHES, WEAPONS, RARITY, MAT_NAMES, persist, canPay, wornGear, setWorn, addGear, makeGear, gearLines, spareGear, sellGear, worth, madeLv, madeCost, betterCost, makeBetter, bestLv, titleOf, NUMERAL} from './items.js';
import {BUILD_BY_ID, TOP_LEVEL, levelOf, nextCost, givesOf, total, company, workLevel, housed, beds, saved, says, lacking, planMet} from './build.js';
import {DUNGEONS} from './floors.js';
import {el, chips, costLine, button, row, spend, openPanel, redraw, closeButton} from './ui.js';
import {icon} from './icons.js';
import {dress} from './hero.js';
import {raise} from './village.js';
import {sfx} from './audio.js';

const quoted = text => '“' + text + '”';
// Saving for something: it is shown at the gate, and what it still needs is marked out there
export function pin(plan) {
  const now = JSON.stringify(G.save.plan) === JSON.stringify(plan);
  return button(now ? 'Saving for it ✓' : 'Save for it', 'pin' + (plan.t || plan.up || plan.land), true, () => { G.save.plan = now ? null : plan; persist(); sfx(now ? 'off' : 'pluck'); redraw(); });
}
// where to look for what is missing
export function whereFrom(cost) {
  const far = lacking(cost).filter(([k]) => FINDS[k] || BURDENS[k]);
  return far.length ? el('p', {class: 'where'}, ...far.flatMap(([k]) => FINDS[k] ? [el('span', {textContent: FINDS[k].name[0].toUpperCase() + FINDS[k].name.slice(1) + ': ' + FINDS[k].where[0].toLowerCase() + FINDS[k].where.slice(1) + '. '})]
    : [el('span', {textContent: BURDENS[k].name + ': at the bottom of ' + BURDENS[k].where + '. '})])) : null;
}
const both = (...parts) => { const list = parts.filter(Boolean); return list.length ? el('div', {class: 'under-row'}, ...list) : null; };

export function openFolk(id) {
  const f = FOLK[id], line = f.lines[(G.save.talked[id] || 0) % f.lines.length];
  G.save.talked[id] = (G.save.talked[id] || 0) + 1;
  openPanel(p => {
    p.title.textContent = f.name;
    p.quote.textContent = quoted(line);
    if (f.plea) { drawSaved(p, id, f); p.foot.append(closeButton('Leave')); return; }
    chips(p.stock, true);
    if (f.up) {
      const lv = G.save.up[id], cost = f.up.costs[lv];
      p.body.append(row(f.up.name, 'level ' + lv + ' of ' + f.up.costs.length, f.up.does, cost ? both(costLine(cost), whereFrom(cost)) : null,
        cost ? [button('Upgrade', 'upgrade', canPay(cost), spend(cost, () => { G.save.up[id]++; planMet('up', id); }, 'built')), canPay(cost) ? null : pin({up: id})] : [button('Done', 'upgrade', false)]));
    }
    ({smith: atForge, stitcher: atLoom, setter: atInfirmary, widow: atRite, tally: atStall})[id](p);
    p.foot.append(closeButton('Leave'));
  });
}
const lvName = lv => (lv ? ' ' + NUMERAL[lv] : '');
function makeRows(p, list, does) {
  for (const [base, plain] of list) {
    const type = WEAPONS[base] ? 'weapon' : CLOTHES[base].slot, lv = madeLv(type), cost = madeCost(type, plain), look = {type, base, rarity: 0, perks: [], lv};
    p.body.append(row((WEAPONS[base] || CLOTHES[base]).name + lvName(lv), '', type === 'weapon' ? WEAPONS[base].note + ' ' + gearLines(look)[0] : gearLines(look).join(' · '), costLine(cost), [button(does, (type === 'weapon' ? 'forge-' : 'sew-') + base, canPay(cost), spend(cost, () => {
      const g = makeGear(type, base, 0, lv);
      if (type === 'weapon' || !wornGear()[type]) setWorn(type, g); else g.fresh = true;
      addGear(g); dress(wornGear());
    }, type === 'weapon' ? 'anvil' : 'equip'))]));
  }
}
// what you carry can be worked over again: it stays the thing you are fond of, and keeps up with where you go
function betterRows(p, slots, title, none) {
  const worn = Object.values(wornGear()).filter(g => g && slots.includes(g.type));
  p.body.append(el('h3', {textContent: title}));
  if (!worn.length) { p.body.append(el('p', {class: 'empty', textContent: none})); return; }
  for (const g of worn) {
    const cost = betterCost(g), next = cost && {...g, lv: (g.lv || 0) + 1};
    p.body.append(row(el('span', {class: 'named', style: 'color:' + RARITY[g.rarity].color}, icon(g.base), titleOf(g)), '', cost ? 'Would be: ' + gearLines(next).join(' · ') : gearLines(g).join(' · '), cost ? both(costLine(cost), whereFrom(cost)) : el('p', {class: 'empty', textContent: (g.lv || 0) >= bestLv(g.type) ? 'As good as these tools can make it.' : ''}),
      [button('Improve', 'better-' + g.type, !!cost && canPay(cost), () => { if (makeBetter(g)) { dress(wornGear()); persist(); sfx(g.type === 'weapon' ? 'anvil' : 'equip'); redraw(); } })]));
  }
}
function atForge(p) {
  betterRows(p, ['weapon'], 'What is in your hands', 'Your own two knives. They are as sharp as knives get.');
  p.body.append(el('h3', {textContent: 'Forge a weapon'}));
  makeRows(p, FORGE, 'Forge');
}
function atLoom(p) {
  betterRows(p, ['hood', 'coat', 'gloves', 'boots'], 'What you are wearing', 'Nothing she could mend.');
  p.body.append(el('h3', {textContent: 'Have something sewn'}));
  makeRows(p, SEW, 'Sew');
}
function atInfirmary(p) {
  p.body.append(row('Tonic', 'you hold ' + G.save.tonics, `Mends nearly half your health. Kept until you drink it. You can take ${BELT} of your own out with you.`, costLine({c: 25}), [button('Buy', 'buy-tonic', canPay({c: 25}), spend({c: 25}, () => G.save.tonics++))]));
}
function atRite(p) {
  const done = G.save.burned >= 10;
  p.body.append(el('h3', {textContent: 'The held souls'}));
  p.body.append(row('Burn one free', G.save.burned + ' freed', 'The stone goes dark. You keep 4 more health, always.', done ? null : costLine({h: 1}),
    [button('Burn', 'burn', !done && canPay({h: 1}), spend({h: 1}, () => G.save.burned++, 'pray'))]));
  p.body.append(el('h3', {textContent: 'The ones you carved'}));
  p.body.append(row('Lay them to rest', '', G.save.rest ? 'They are under, and somebody said the words. The next place you go to takes a quarter longer to wake.' : 'You bury what you carried home, and say what can be said. The next place you go to takes a quarter longer to wake.', G.save.rest ? null : costLine({b: 40}),
    [button(G.save.rest ? 'Done' : 'Bury', 'bury', !G.save.rest && canPay({b: 40}), spend({b: 40}, () => { G.save.rest = 1; }, 'pray'))]));
}
function atStall(p) {
  p.body.append(row('Sell a heartstone', '', 'He does not say where it goes. 30 silver.', costLine({h: 1}), [button('Sell', 'sell-heart', canPay({h: 1}), spend({h: 1}, () => G.save.silver += 30))]));
  for (const [k, price] of [['t', 30], ['s', 34], ['b', 20]]) p.body.append(row('10 ' + MAT_NAMES[k], '', null, costLine({c: price}), [button('Buy', 'buy-' + k, canPay({c: price}), spend({c: price}, () => G.save.mats[k] += 10))]));
  const spare = spareGear().sort((a, b) => a.rarity - b.rarity || (a.lv || 0) - (b.lv || 0)), plain = spare.filter(g => g.rarity === 0), total = list => list.reduce((n, g) => n + worth(g), 0);
  const sell = list => () => { for (const g of list) sellGear(g); persist(); sfx('coin'); redraw(); };
  p.body.append(el('h3', {textContent: 'He will buy'}));
  if (!spare.length) p.body.append(el('p', {class: 'empty', textContent: 'Nothing spare. He does not ask for what you are wearing.'}));
  if (plain.length > 1) p.body.append(row('Everything plain', plain.length + ' pieces', null, null, [button('Sell ' + total(plain), 'sell-plain', true, sell(plain))]));
  for (const g of spare) p.body.append(row(el('span', {class: 'named', style: 'color:' + RARITY[g.rarity].color}, icon(g.base), titleOf(g)), '', gearLines(g).join(' · '), null, [button('Sell ' + worth(g), 'sell-' + g.id, true, sell([g]))]));
}
// somebody you walked out of the dark with
function drawSaved(p, id, f) {
  const bed = housed(id), work = f.place && BUILD_BY_ID[f.place], runs = work && workLevel(work.id) > 0;
  p.body.append(row(bed ? 'Has a bed' : 'Has no bed yet', '', bed ? says(f.gives).join('. ') + '.' : 'Sleeps by the well. Build a home, and there will be ' + says(f.gives).join(', ').toLowerCase() + '. There are ' + beds() + ' beds, and ' + saved().length + ' who need one.', null, []));
  if (work) p.body.append(row(work.name, runs ? 'runs it' : 'not built', (runs ? (bed ? '' : 'Once there is a bed: ') : 'Knows how to run one: ') + says(work.kept).join('. ') + '.', null, []));
}

/* ---------- the works ---------- */
export function openWork(it) {
  const def = BUILD_BY_ID[it.t];
  openPanel(p => {
    const lv = levelOf(it), cost = nextCost(it), next = def.levels[lv], by = company(it, null), who = def.keeper && FOLK[def.keeper];
    p.title.textContent = def.name;
    p.quote.textContent = def.says;
    chips(p.stock, true);
    if (it.wip) p.body.append(row(lv ? 'They are at it' : 'The ground is marked out', '', 'Level ' + it.wip + ' will stand when you next come home from a raid.', null, []));
    if (lv) p.body.append(row('What it gives', 'level ' + lv + ' of ' + TOP_LEVEL, says(total(givesOf(it))).join('. ') + '.', null, []));
    if (cost) p.body.append(row('Level ' + (lv + 1), '', 'Then: ' + says(next.gives).join('. ') + '.', both(costLine(cost), whereFrom(cost)),
      [button('Raise it', 'raise', canPay(cost), () => { if (raise(it)) redraw(); }), canPay(cost) ? null : pin({t: it.t, lv: lv + 1})]));
    p.body.append(el('h3', {textContent: 'What does it good'}), el('p', {class: 'empty', textContent: 'Each of these beside it: ' + says(def.each).join(', ').toLowerCase() + '.'}));
    p.body.append(el('div', {class: 'chips wide'}, ...def.likes.map(t => el('span', {class: 'chip' + (by.includes(t) ? ' up' : ''), textContent: BUILD_BY_ID[t].name + (by.includes(t) ? ' ✓' : '')}))));
    if (who) {
      const here = G.save.freed[def.keeper] === 1, from = Object.values(DUNGEONS).find(d => d.who === def.keeper);
      p.body.append(el('h3', {textContent: here ? who.short + ' runs it' : 'Nobody here knows how to run it well'}),
        el('p', {class: 'empty', textContent: here ? (housed(def.keeper) ? says(def.kept).join('. ') + '.' : who.short + ' has no bed yet. With one: ' + says(def.kept).join(', ').toLowerCase() + '.') : G.save.freed[def.keeper] === 2 ? 'There was somebody who did. You shut the door.' : 'Somebody out there does' + (from ? ', if they are still alive in ' + from.name.replace(/^The /, 'the ') : ', up where the snow is') + '. ' + says(def.kept).join('. ') + '.'}));
    }
    p.foot.append(closeButton('Leave'));
  });
}
