// The building tray: everything that can be put down, moved, raised, painted or taken away again.
import {THREE, $, renderer, resize, hemi, moon, setRoof} from './core.js';
import {G, ROOFS, MAT_COLOR, FINDS, BURDENS, FOLK, canPay, persist} from './items.js';
import {BUILD, BUILD_BY_ID, CATS, TOP_LEVEL, MOST, SIDE, levelOf, placed, priceOf, nextCost, mayBuild, cleared, givesOf, total, says, beds, hands, saved, housed, landCost, planName, planCost, lacking} from './build.js';
import {DUNGEONS} from './floors.js';
import {el, amount, costLine, button} from './ui.js';
import * as V from './village.js';
import {sfx} from './audio.js';

export const yard = {done() {}};   // game.js: back to walking about
let cat = 'Works', about = null, sure = null;   // about: what the line above the tray is telling you of

/* ---------- pictures ---------- */
const THUMB = {};
let stage = null;
function thumb(id, what = id) {
  if (THUMB[id]) return THUMB[id];
  if (!stage) {
    stage = new THREE.Scene();
    stage.background = new THREE.Color('#2a2220');
    const h = hemi.clone(), m = moon.clone();
    h.intensity = 2.4; m.intensity = 2.6; m.color.set('#ffe6c8');
    stage.add(h, m);
  }
  const d = BUILD_BY_ID[typeof what === 'string' ? what : what.t], cam = new THREE.PerspectiveCamera(30, 1.2, 0.1, 100), o = V.makeObject(what), box = new THREE.Box3();
  o.rotation.y = d.cat === 'Fences' ? (d.fp[1] > d.fp[0] ? 1.0 : -0.55) : -0.5;
  stage.add(o);
  o.updateMatrixWorld(true);
  o.traverse(c => { if (c.isMesh && c.material.isMeshLambertMaterial) box.expandByObject(c); });
  const c = box.getCenter(new THREE.Vector3()), r = box.getSize(new THREE.Vector3()).length() / 2, dist = r / Math.sin(THREE.MathUtils.degToRad(15)) * 0.74;
  cam.position.set(c.x, c.y + dist * 0.55, c.z + dist * 0.83);
  cam.lookAt(c);
  renderer.render(stage, cam);
  THUMB[id] = renderer.domElement.toDataURL('image/jpeg', 0.8);
  stage.remove(o);
  return THUMB[id];
}
function pictures(list) {   // drawn the first time a page of them is opened
  const need = list.filter(d => !THUMB[d.id]);
  if (!need.length) return;
  const ratio = renderer.getPixelRatio();
  renderer.setPixelRatio(1);
  renderer.setSize(152, 128, false);
  for (const d of need) thumb(d.id);
  renderer.setPixelRatio(ratio);
  resize();
}

/* ---------- what it says about a thing ---------- */
const low = s => s[0].toLowerCase() + s.slice(1);
const pair = (it, from) => V.pairs(it, from).map(p => (p.mine ? BUILD_BY_ID[p.e.it.t].name + ' beside it: ' : p.host.name + ' is glad of it: ') + says(p.each).join(', ').toLowerCase());
function gives(def, lv = 1) {   // in a few words, before it stands there
  if (def.levels) return says(def.levels[Math.max(1, lv) - 1].gives).join('. ');
  if (def.beds) return def.beds + (def.beds > 1 ? ' beds' : ' bed');
  if (def.upTo) return says(def.gives).join(', ') + ' (the first ' + def.upTo + ')';
  const glad = BUILD.filter(b => (b.likes || []).includes(def.id)).map(b => b.name.replace(/^The /, 'the '));
  return glad.length ? 'Does good beside: ' + glad.join(', ') : '';
}
const missing = cost => lacking(cost).flatMap(([k, v], i) => [i ? ', ' : '', el('span', {style: 'color:' + MAT_COLOR[k], textContent: amount(k, v)})]);
const places = cost => lacking(cost).filter(([k]) => FINDS[k] || BURDENS[k]).slice(0, 2).map(([k]) => FINDS[k] ? FINDS[k].name[0].toUpperCase() + FINDS[k].name.slice(1) + ': ' + low(FINDS[k].where) + '.' : BURDENS[k].name + ': the bottom of ' + BURDENS[k].where + '.').join(' ');
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
function pinButton(plan) {
  const now = same(G.save.plan, plan);
  return button(now ? 'Saving for it ✓' : 'Save for it', 'bpin', true, () => { G.save.plan = now ? null : plan; persist(); sfx(now ? 'off' : 'pluck'); renderTray(); });
}
const foot = (...list) => el('div', {class: 'trayfoot'}, ...list.filter(Boolean));

/* ---------- the tray ---------- */
export function openYard() {
  about = null; sure = null;
  V.startBuild();
  renderTray();
}
export function showWork(it) { V.pickItem(it); renderTray(); }
export function renderTray() {
  if (!V.build.on) return;
  const tray = $('tray'), head = $('buildhead'), keep = tray.querySelector('.items');
  const scrolled = keep && keep.dataset.cat === cat ? keep.scrollLeft : 0, tabs = tray.querySelector('.tabs'), along = tabs ? tabs.scrollLeft : 0;
  tray.textContent = '';
  if (V.build.ghost) holding(tray, head);
  else if (V.selected()) chosen(tray, head, V.selected());
  else choosing(tray, head, scrolled, along);
}
function holding(tray, head) {
  const g = V.build.ghost;
  head.textContent = g.def.name + (g.isNew ? '' : '. Drag the ground to move it');
  tray.append(el('p', {class: 'bonus', id: 'tip'}));
  tray.append(foot(button('Cancel', 'bcancel', true, () => { V.cancelGhost(); V.build.chain = null; renderTray(); }),
    button('Turn', 'bturn', true, () => { V.rotateGhost(); sfx('tap'); renderTray(); }),
    g.def.looks ? button('Look', 'blook', true, () => { V.nextLook(); sfx('tap'); tickTray(); }) : null,
    el('button', {class: 'go', textContent: 'Place', id: 'bplace', on: () => { if (V.confirmGhost()) renderTray(); }})));
  tickTray();
}
export function tickTray() {   // what it says changes as it is moved over the ground
  const g = V.build.ghost, tip = $('tip'), place = $('bplace');
  if (!g || !tip || !place) return;
  const near = V.build.ok ? pair(g.it, g.from) : [], plain = g.isNew ? [gives(g.def), 'Costs ' + Object.entries(priceOf(g.def)).map(([k, v]) => amount(k, v)).join(', ')].filter(Boolean).join('. ') : gives(g.def, levelOf(g.it));
  const text = !V.build.ok ? 'It will not fit there.' : near.length ? near.slice(0, 2).join('. ') + '.' : plain;
  if (tip.textContent !== text) { tip.textContent = text; tip.classList.toggle('near', near.length > 0); }
  place.disabled = !V.build.ok || (g.isNew && !canPay(priceOf(g.def)));
}
function chosen(tray, head, sel) {
  const {def, it} = sel, lv = levelOf(it), cost = nextCost(it), got = givesOf(it), near = pair(it, sel), asked = sure === it;
  sure = null;   // whatever else is touched in between, it asks again
  head.textContent = def.name + (def.levels && lv ? ', level ' + lv : '');
  const words = it.wip ? 'Level ' + it.wip + ' will stand when you next come home.' : got.length ? says(total(got)).join('. ') + '.' : def.beds ? def.beds + (def.beds > 1 ? ' beds.' : ' bed.') : near.length ? near[0] + '.' : def.fixed ? 'This stays in the village, but you can put it where you like.' : gives(def);
  tray.append(el('p', {class: 'bonus', id: 'tip', textContent: words}));
  if (cost) tray.append(el('p', {class: 'bonus'}, 'Level ' + (lv + 1) + ': ' + says(def.levels[lv].gives).join(', ').toLowerCase() + '. ', costLine(cost)));
  tray.append(foot(
    cost ? canPay(cost) ? el('button', {class: 'go', id: 'braise', textContent: 'Raise it', on: () => { if (V.raise(it)) renderTray(); }}) : pinButton({t: it.t, lv: lv + 1}) : null,
    button('Move', 'bmove', true, () => { V.moveSelected(); renderTray(); }),
    def.looks ? button('Look', 'blook', true, () => { V.nextLook(); sfx('tap'); renderTray(); }) : null,
    def.roof ? button('Roof', 'bpaint', true, () => { V.nextRoof(); sfx('put'); renderTray(); }) : null,
    def.fixed ? null : button(asked ? 'Sure?' : 'Remove', 'bremove', true, () => { if (def.levels && lv > 1 && !asked) sure = it; else V.removeSelected(); renderTray(); }),
    button('Back', 'bback', true, () => { V.cancelGhost(); renderTray(); })));
}
function choosing(tray, head, scrolled, along) {
  head.textContent = 'Drag to look around. Tap anything to change it.';
  const s = G.save, list = BUILD.filter(d => d.cat === cat);
  pictures(list);
  const tabs = el('div', {class: 'tabs'}, ...CATS.map(c => el('button', {textContent: c, id: 'tab-' + c, ariaPressed: String(c === cat), on: () => { cat = c; about = null; sfx('tap'); renderTray(); }})));
  const line = el('div', {class: 'bonus', id: 'bonus'});
  const card = (d, cls, small, on, picture = THUMB[d.id]) => el('button', {class: 'item' + cls, id: 'build-' + d.id, ariaPressed: String(about === d.id), on}, picture ? el('img', {src: picture, alt: ''}) : null, el('span', {textContent: d.name}), small);
  const ask = d => { about = about === d.id ? null : d.id; sfx(about ? 'no' : 'tap'); renderTray(); };
  const items = el('div', {class: 'items'}, ...(cat === 'Land' ? ['w', 'e', 's'].map(side => {
    const cost = landCost(side), d = {id: 'land-' + side, name: 'To the ' + SIDE[side]};
    return card(d, ' land' + (cost && canPay(cost) ? '' : ' no'), cost ? costLine(cost) : el('span', {class: 'cost', textContent: 'as far as it goes'}), () => { if (cost && canPay(cost)) { if (V.widen(side)) renderTray(); } else ask(d); }, null);
  }) : list.map(d => {
    const there = d.levels && placed(d.id)[0];
    if (there) return card(d, ' there', el('span', {class: 'cost', textContent: there.wip ? 'being raised' : 'level ' + levelOf(there) + ' of ' + TOP_LEVEL}), () => { sfx('tap'); V.pickItem(there); renderTray(); });
    if (d.need && !cleared(d.need)) return card(d, ' no', el('span', {class: 'cost', textContent: 'not yet found'}), () => ask(d));
    const cost = priceOf(d);
    return card(d, canPay(cost) ? '' : ' no', costLine(cost), () => { if (!canPay(cost) || !mayBuild(d)) { ask(d); return; } about = null; sfx('grab'); V.beginNew(d.id); renderTray(); });
  })));
  items.dataset.cat = cat;
  tell(line);
  tray.append(tabs, line, items, foot(
    button('All roofs', 'broof', true, () => { s.roof = ROOFS[(ROOFS.indexOf(s.roof) + 1) % ROOFS.length]; setRoof(s.roof); V.refreshRoofs(); persist(); }),
    button('Done', 'bdone', true, () => { V.stopBuild(); yard.done(); })));
  items.scrollLeft = scrolled; tabs.scrollLeft = along;
  const on = tabs.querySelector('[aria-pressed=true]');
  if (on && (on.offsetLeft < tabs.scrollLeft || on.offsetLeft + on.offsetWidth > tabs.scrollLeft + tabs.clientWidth)) tabs.scrollLeft = on.offsetLeft - 40;
}
function tell(line) {
  const d = BUILD_BY_ID[about], side = about && about.startsWith('land-') ? about.slice(5) : '';
  if (d && d.need && !cleared(d.need)) { line.append('Lies at the bottom of ' + DUNGEONS[d.need].name.replace(/^The /, 'the ') + '. Clear it first.'); return; }
  const cost = side ? landCost(side) : d && priceOf(d);
  if (cost && !canPay(cost)) {
    line.append(el('div', {class: 'ask'}, el('p', {}, ...(side ? ['The wall moves out, and you have more ground. '] : [gives(d) ? gives(d) + '. ' : '']), 'You still need ', ...missing(cost), '. ', el('i', {textContent: places(cost)})), pinButton(side ? {land: side} : {t: about, lv: 1})));
    return;
  }
  const L = G.save.land, folk = saved();
  line.append(cat === 'Works' ? (planCost() ? 'Saving for: ' + planName() + '.' : 'These do something for you. Some need what only the depths have.')
    : cat === 'Homes' ? beds() + ' beds, ' + (folk.length + hands()) + ' taken. ' + (folk.some(id => !housed(id)) ? folk.filter(id => !housed(id)).map(id => FOLK[id].short).join(' and ') + ' still sleeps by the well.' : 'Whoever moves in brings a little something for every raid.')
      : cat === 'Land' ? 'The village has been pushed out ' + (L.w + L.e + L.s) + ' of ' + MOST * 3 + ' times.'
        : cat === 'Lights' ? 'Lantern post: ' + gives(BUILD_BY_ID.lantern).toLowerCase() + '.'
          : cat === 'Trophies' ? 'From whoever kept the last floor. Thirty silver to set one up.'
            : cat === 'Paths' || cat === 'Fences' ? 'They keep coming, end to end, until you cancel.' : 'Put them beside the right building, and it is glad of them.');
}
