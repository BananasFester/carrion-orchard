// Screens, buttons, touch, and the main loop.
import {THREE, $, renderer, scene, camera, loadAssets, resize, updateFx, clearFx, audioInit, setMuted, audio, sfx, say, aim, setRoof, toScreen, hemi, moon, clamp} from './core.js';
import {G, persist, loadSave, resetSave, stats, gearById, canPay, pay, FOLK, BUILD, CATS, BUILD_BY_ID, WEAPONS, RARITY, NOTES, MAT_NAMES, MAT_COLOR, makeGear, gearLines, addGear, villagePerks} from './items.js';
import {hero, equip} from './hero.js';
import {AREAS, AREA_ORDER} from './areas.js';
import * as V from './village.js';
import * as Raid from './raid.js';
const R = Raid.R;

let mode = 'loading';
const stick = {x: 0, y: 0};
const ZERO = {x: 0, y: 0};
let cat = 'Homes', hudKey = '', actKey = '', mapClock = 0, hintUntil = 0;

/* ---------- small builders ---------- */
function el(tag, props, ...kids) {
  const n = document.createElement(tag);
  for (const [k, v] of Object.entries(props || {})) {
    if (k === 'on') n.addEventListener('click', v); else if (k === 'class') n.className = v; else if (k === 'style') n.style.cssText = v; else n[k] = v;
  }
  for (const k of kids) if (k !== null && k !== undefined && k !== false) n.append(k);
  return n;
}
const stock = k => k === 'c' ? G.save.silver : k === 'h' ? G.save.hearts : G.save.mats[k];
const word = (k, n) => MAT_NAMES[k] + (k === 'h' && n !== 1 ? 's' : '');
function costLine(cost) {
  return el('span', {class: 'cost'}, ...Object.entries(cost).map(([k, v]) => el('span', {class: stock(k) >= v ? '' : 'short', style: 'color:' + MAT_COLOR[k], textContent: v + ' ' + word(k, v)})));
}
function chips(box, extra = []) {
  box.textContent = '';
  const list = [['t', G.save.mats.t], ['s', G.save.mats.s], ['b', G.save.mats.b], ['c', G.save.silver], ['h', G.save.hearts]];
  for (const [k, v] of list) box.append(el('span', {class: 'chip'}, el('b', {style: 'color:' + MAT_COLOR[k], textContent: v}), ' ' + word(k, v)));
  for (const t of extra) box.append(el('span', {class: 'chip', textContent: t}));
}

/* ---------- screens ---------- */
function syncUI() {
  const vill = mode === 'village', raid = mode === 'raid', building = vill && V.build.on;
  $('vtop').hidden = !vill;
  $('rtop').hidden = !raid;
  $('lunge').hidden = !raid;
  $('tonic').hidden = !raid;
  $('buildbtn').hidden = !vill || building;
  $('tray').hidden = !building;
  $('buildhead').hidden = !building;
  document.body.classList.toggle('village', vill);
  if (!raid) $('boss').hidden = true;
  $('banner').hidden = mode === 'result';
  $('fx').style.visibility = mode === 'result' ? 'hidden' : '';
  $('title').hidden = !(mode === 'title' || mode === 'loading');
  $('result').hidden = mode !== 'result';
  if (!vill && !raid) { $('act').hidden = true; $('hint').hidden = true; for (const a of arrows) a.hidden = true; }
  if (!raid) $('mapbtn').classList.remove('big');
  endTouch();
  hudKey = ''; actKey = '';
}
const paused = () => !$('panel').hidden || !$('card').hidden;

let bannerTimer = 0, bannerQueue = [];
function banner(title, sub) {
  bannerQueue.push([title, sub]);
  if (bannerQueue.length > 3) bannerQueue.splice(1, 1);
  if (!bannerTimer) nextBanner();
}
function nextBanner() {
  const b = $('banner');
  if (!bannerQueue.length) { bannerTimer = 0; return; }
  const [title, sub] = bannerQueue.shift();
  b.querySelector('h2').textContent = title;
  b.querySelector('p').textContent = sub || '';
  b.classList.add('on');
  bannerTimer = setTimeout(() => { b.classList.remove('on'); bannerTimer = setTimeout(nextBanner, 450); }, sub ? 2700 : 1700);
}
function clearBanners() { bannerQueue = []; clearTimeout(bannerTimer); bannerTimer = 0; $('banner').classList.remove('on'); }
let waiting = null;
function hint(text, seconds = 6) { waiting = {text, seconds}; }
function showHint() {
  if (!waiting || bannerTimer) return;   // after the banner, not on top of it
  const h = $('hint');
  h.textContent = waiting.text; h.hidden = false;
  hintUntil = performance.now() + waiting.seconds * 1000;
  waiting = null;
}

/* ---------- note and find cards ---------- */
let cards = [];
function queueCard(fn) { cards.push(fn); if ($('card').hidden) nextCard(); }
function nextCard() {
  const box = $('card');
  box.textContent = '';
  if (!cards.length) { box.hidden = true; return; }
  endTouch();
  box.hidden = false;
  cards.shift()(box);
}
function noteCard(title, text) {
  queueCard(box => box.append(el('div', {class: 'paper'}, el('h2', {textContent: title}), el('p', {textContent: text}), el('button', {textContent: 'Put it away', id: 'cardok', on: nextCard}))));
}
function findCard(g) {
  queueCard(box => {
    const cur = g.type === 'weapon' ? R.weapon : R.charm;
    const card = el('div', {class: 'find', style: '--c:' + RARITY[g.rarity].color},
      el('h2', {textContent: g.name}),
      el('p', {textContent: g.type === 'weapon' ? WEAPONS[g.base].note : 'A charm'}),
      ...gearLines(g).map(t => el('p', {textContent: t})),
      el('p', {class: 'was', textContent: 'Now: ' + (cur ? cur.name : g.type === 'weapon' ? 'Carving Knives' : 'no charm') + (cur ? ' (' + gearLines(cur).join(', ') + ')' : '')}),
      el('div', {class: 'two'},
        el('button', {textContent: 'Keep in satchel', id: 'keepit', on: nextCard}),
        el('button', {class: 'go', textContent: g.type === 'weapon' ? 'Carry it now' : 'Wear it now', id: 'useit', style: 'font-size:17px;padding:9px', on: () => {
          if (g.type === 'weapon') { Raid.swapWeapon(g); G.save.weapon = g.id; } else { Raid.swapCharm(g); G.save.charm = g.id; }
          nextCard();
        }})));
    box.append(card);
  });
}

/* ---------- panels ---------- */
let panelRender = null;
function openPanel(render) {
  panelRender = render;
  endTouch();
  $('panel').hidden = false;
  $('pbody').scrollTop = 0;
  redraw();
}
function redraw() {
  if (!panelRender) return;
  const top = $('pbody').scrollTop;
  $('pbody').textContent = ''; $('pfoot').textContent = ''; $('pstock').textContent = ''; $('pquote').textContent = '';
  panelRender({title: $('ptitle'), quote: $('pquote'), stock: $('pstock'), body: $('pbody'), foot: $('pfoot')});
  $('pbody').scrollTop = top;
}
function closePanel() {
  $('panel').hidden = true;
  const was = panelRender;
  panelRender = null;
  if (was && was.isGate) hero.z = Math.max(hero.z, -12.6);
  hudKey = '';
}
const closeButton = text => el('button', {textContent: text || 'Done', id: 'pclose', on: closePanel});
const row = (title, small, text, extra, buttons) => el('div', {class: 'row'},
  el('h2', {}, title, small ? el('small', {textContent: small}) : null),
  text ? el('p', {textContent: text}) : null,
  extra || null,
  el('div', {class: 'side'}, ...buttons));
function spend(cost, then) {
  return () => { if (!canPay(cost)) return; pay(cost); then(); persist(); audioInit(); sfx.coin(); redraw(); };
}
function button(label, id, enabled, on) { return el('button', {textContent: label, id, disabled: !enabled, on}); }

const FORGE = [['sword', {t: 6, s: 10}], ['hatchet', {t: 4, s: 14}], ['greataxe', {t: 10, s: 24, h: 1}], ['greatsword', {t: 12, s: 22, h: 1}]];
const SELL = [8, 18, 36, 75];
let line = 0;
function openFolk(id) {
  const f = FOLK[id];
  const say_ = f.lines[(G.save.talked[id] || 0) % f.lines.length];
  G.save.talked[id] = (G.save.talked[id] || 0) + 1;
  openPanel(p => {
    p.title.textContent = f.name;
    p.quote.textContent = '"' + say_ + '"';
    chips(p.stock);
    if (f.up) {
      const lv = G.save.up[id], cost = f.up.costs[lv];
      p.body.append(row(f.up.name, 'level ' + lv + ' of 3', f.up.does, cost ? costLine(cost) : null,
        [cost ? button('Upgrade', 'upgrade', canPay(cost), spend(cost, () => { G.save.up[id]++; sfx.home(); })) : button('Done', 'upgrade', false)]));
    }
    if (id === 'smith') {
      p.body.append(el('h3', {textContent: 'Forge a weapon'}));
      for (const [base, cost] of FORGE) {
        const w = WEAPONS[base];
        p.body.append(row(w.name, '', w.note, costLine(cost), [button('Forge', 'forge-' + base, canPay(cost), spend(cost, () => { const g = makeGear('weapon', base, 0); addGear(g); G.save.weapon = g.id; equip(g); sfx.chop(); }))]));
      }
    }
    if (id === 'setter') {
      p.body.append(row('Tonic', 'you hold ' + G.save.tonics, 'Mends nearly half your health. Kept until you drink it.', costLine({c: 25}), [button('Buy', 'buy-tonic', canPay({c: 25}), spend({c: 25}, () => G.save.tonics++))]));
    }
    if (id === 'widow') {
      const done = G.save.burned >= 10;
      p.body.append(el('h3', {textContent: 'The held souls'}));
      p.body.append(row('Burn one free', G.save.burned + ' freed', 'The stone goes dark. You keep 4 more health, always.', done ? null : costLine({h: 1}),
        [button('Burn', 'burn', !done && canPay({h: 1}), spend({h: 1}, () => { G.save.burned++; sfx.bell(); }))]));
    }
    if (id === 'tally') {
      p.body.append(row('Sell a heartstone', '', 'He does not say where it goes. 45 silver.', costLine({h: 1}), [button('Sell', 'sell-heart', canPay({h: 1}), spend({h: 1}, () => G.save.silver += 45))]));
      for (const [k, price] of [['t', 18], ['s', 22], ['b', 24]]) p.body.append(row('10 ' + MAT_NAMES[k], '', null, costLine({c: price}), [button('Buy', 'buy-' + k, canPay({c: price}), spend({c: price}, () => G.save.mats[k] += 10))]));
      const spare = G.save.gear.filter(g => g.id !== G.save.weapon && g.id !== G.save.charm);
      p.body.append(el('h3', {textContent: 'He will buy'}));
      if (!spare.length) p.body.append(el('p', {class: 'empty', textContent: 'Nothing spare in your stash.'}));
      for (const g of spare) p.body.append(row(g.name, '', gearLines(g).join(' · '), null, [button('Sell ' + SELL[g.rarity], 'sell-' + g.id, true, () => { G.save.silver += SELL[g.rarity]; G.save.gear.splice(G.save.gear.indexOf(g), 1); persist(); sfx.coin(); redraw(); })]));
    }
    p.foot.append(closeButton('Leave'));
  });
}
function openStash() {
  openPanel(p => {
    p.title.textContent = 'Your house';
    p.quote.textContent = 'A chest, a cold hearth, and two beds. One is still made.';
    chips(p.stock, [G.save.tonics + (G.save.tonics === 1 ? ' tonic' : ' tonics')]);
    const carry = g => () => { G.save.weapon = g ? g.id : null; equip(g); persist(); redraw(); };
    p.body.append(el('h3', {textContent: 'Weapons'}));
    const held = id => G.save.weapon === id;
    p.body.append(row('Carving Knives', 'always yours', WEAPONS.knives.note, null, [button(!G.save.weapon ? 'Carried' : 'Carry', 'carry-knives', !!G.save.weapon, carry(null))]));
    for (const g of G.save.gear.filter(x => x.type === 'weapon')) p.body.append(row(g.name, '', gearLines(g).join(' · '), null, [button(held(g.id) ? 'Carried' : 'Carry', 'carry-' + g.id, !held(g.id), carry(g))]));
    p.body.append(el('h3', {textContent: 'Charms'}));
    const charms = G.save.gear.filter(x => x.type === 'charm');
    if (!charms.length) p.body.append(el('p', {class: 'empty', textContent: 'None yet. Look in chests and graves.'}));
    for (const g of charms) p.body.append(row(g.name, '', gearLines(g).join(' · '), null, [button(G.save.charm === g.id ? 'Take off' : 'Wear', 'wear-' + g.id, true, () => { G.save.charm = G.save.charm === g.id ? null : g.id; persist(); redraw(); })]));
    p.body.append(el('h3', {textContent: 'What you have read'}));
    if (!G.save.notes.length) p.body.append(el('p', {class: 'empty', textContent: 'Nothing yet.'}));
    for (const id of G.save.notes) p.body.append(el('button', {class: 'note-line quiet', textContent: NOTES[id].title, on: () => noteCard(NOTES[id].title, NOTES[id].text)}));
    p.body.append(el('h3', {textContent: 'Places found'}));
    for (const id of AREA_ORDER) p.body.append(el('p', {class: 'empty', textContent: AREAS[id].name + ': ' + G.save.found[id].length + ' of ' + PLACES[id]}));
    p.foot.append(closeButton('Close'));
  });
}
const PLACES = {orchard: 8, chapel: 6, mill: 5};
const LOCK = {chapel: 'Locked. The key lies in the old crypt of the Near Orchard.', mill: "Locked. You need the Tallyman's page, kept in Hollow Chapel."};
function openGate() {
  if (!$('panel').hidden) return;
  audioInit();
  const render = p => {
    p.title.textContent = 'The main gate';
    p.quote.textContent = 'Where will you go? Whatever you carry is only yours once you are home.';
    for (const id of AREA_ORDER) {
      const a = AREAS[id], open = G.save.unlocked[id];
      p.body.append(el('div', {class: 'place' + (open ? '' : ' locked')},
        el('h2', {}, a.name, el('span', {textContent: ['✚', '✚✚', '✚✚✚'][a.tier], title: 'danger'})),
        el('p', {textContent: open ? a.blurb : LOCK[id]}),
        open ? el('p', {textContent: 'Holds ' + a.yields}) : null,
        el('div', {class: 'meta'}, el('span', {textContent: open ? G.save.found[id].length + ' of ' + PLACES[id] + ' places found' : ''}),
          open ? el('button', {textContent: 'Set out', id: 'go-' + id, on: () => { closePanel(); startRaid(id); }}) : null)));
    }
    p.foot.append(closeButton('Stay'));
  };
  render.isGate = true;
  openPanel(render);
}

/* ---------- going and coming ---------- */
function toVillage(spawn) {
  Raid.stopRaid();
  $('hint').hidden = true; waiting = null;
  clearFx(); clearBanners(); cards = []; $('card').hidden = true; $('panel').hidden = true;
  V.enterVillage(spawn);
  mode = 'village';
  syncUI();
  aim(clamp(hero.x, -9.5, 9.5), hero.z - 1.4, 1, 1, true);
}
function startRaid(id) {
  V.leaveVillage();
  clearFx(); clearBanners(); $('hint').hidden = true; waiting = null;
  Raid.startRaid(id);
  mode = 'raid';
  syncUI();
  banner(AREAS[id].name, 'Take what you can. The lantern behind you is the way home.');
  if (G.save.raids === 0) hint('Push gently to creep. The sleeping dead will not hear you, and a first cut on one hits twice as hard.', 9);
}
function showResult(r) {
  mode = 'result';
  syncUI();
  clearBanners(); cards = []; $('card').hidden = true;
  $('rTitle').textContent = r.home ? 'You made it home' : 'You fell';
  $('rSub').textContent = r.home ? 'From ' + r.area.replace(/^The /, 'the ') + '.' : 'The dead keep what you carried. What you learned stays with you.';
  const ul = $('rList');
  ul.textContent = '';
  const got = ['t', 's', 'b', 'c', 'h'].filter(k => r[k]).map(k => r[k] + ' ' + word(k, r[k]));
  ul.append(el('li', {textContent: got.length ? (r.home ? 'Brought back ' : 'Lost ') + got.join(', ') : r.home ? 'Your satchel is empty.' : 'Your satchel was empty.'}));
  for (const g of r.gear) ul.append(el('li', {style: 'color:' + RARITY[g.rarity].color, textContent: (r.home ? '' : 'Lost: ') + g.name}));
  if (r.places.length) ul.append(el('li', {textContent: 'New places: ' + r.places.join(', ')}));
  ul.append(el('li', {textContent: r.found + ' of ' + r.total + ' places found here'}));
  if (r.notes.length) ul.append(el('li', {textContent: r.notes.length + (r.notes.length === 1 ? ' new page' : ' new pages') + ' for your journal'}));
  ul.append(el('li', {textContent: r.carved + (r.carved === 1 ? ' of the dead put down' : ' of the dead put down')}));
}

/* ---------- building ---------- */
const THUMB = {};
function makeThumbs() {
  if (THUMB.done) return;
  THUMB.done = true;
  const stage = new THREE.Scene();
  stage.background = new THREE.Color('#2a2220');
  const h = hemi.clone(), m = moon.clone();
  h.intensity = 2.4; m.intensity = 2.6; m.color.set('#ffe6c8');
  stage.add(h, m);
  const cam = new THREE.PerspectiveCamera(30, 1.2, 0.1, 100);
  const ratio = renderer.getPixelRatio();
  renderer.setPixelRatio(1);
  renderer.setSize(152, 128, false);
  for (const d of BUILD) {
    if (d.fixed) continue;
    const o = V.makeObject(d.id);
    o.rotation.y = d.cat === 'Fences' ? (d.fp[1] > d.fp[0] ? 1.0 : -0.55) : -0.5;
    stage.add(o);
    o.updateMatrixWorld(true);
    const box = new THREE.Box3();
    o.traverse(c => { if (c.isMesh && c.material.isMeshLambertMaterial) box.expandByObject(c); });
    const c = box.getCenter(new THREE.Vector3()), r = box.getSize(new THREE.Vector3()).length() / 2;
    const dist = r / Math.sin(THREE.MathUtils.degToRad(15)) * 0.74;
    cam.position.set(c.x, c.y + dist * 0.55, c.z + dist * 0.83);
    cam.lookAt(c);
    renderer.render(stage, cam);
    THUMB[d.id] = renderer.domElement.toDataURL('image/jpeg', 0.8);
    stage.remove(o);
  }
  renderer.setPixelRatio(ratio);
  resize();
}
function renderTray() {
  if (!V.build.on) return;
  const tray = $('tray'), head = $('buildhead');
  const keep = tray.querySelector('.items');
  const scrolled = keep && keep.dataset.cat === cat ? keep.scrollLeft : 0;
  tray.textContent = '';
  const g = V.build.ghost, sel = V.selected();
  if (g) {
    head.textContent = 'Drag the ground to move it';
    tray.append(el('p', {class: 'bonus', id: 'tip', textContent: ''}));
    tray.append(el('div', {class: 'trayfoot'},
      button('Cancel', 'bcancel', true, () => { V.cancelGhost(); renderTray(); }),
      button('Turn', 'bturn', true, () => { V.rotateGhost(); renderTray(); }),
      el('button', {class: 'go', textContent: 'Place', id: 'bplace', style: 'font-size:18px;padding:9px', on: () => { if (V.confirmGhost()) { audioInit(); renderTray(); } }})));
    tickTray();
  } else if (sel) {
    head.textContent = sel.def.name;
    tray.append(el('p', {class: 'bonus', textContent: sel.def.bonus ? 'Bonus: ' + sel.def.bonus : sel.def.fixed ? 'This stays in the village, but you can put it where you like.' : ''}));
    tray.append(el('div', {class: 'trayfoot'},
      button('Move or turn', 'bmove', true, () => { V.moveSelected(); renderTray(); }),
      sel.def.fixed ? null : button('Remove, refunded', 'bremove', true, () => { V.removeSelected(); renderTray(); }),
      button('Back', 'bback', true, () => { V.cancelGhost(); renderTray(); })));
  } else {
    head.textContent = 'Drag to look around. Tap anything to move it.';
    const tabs = el('div', {class: 'tabs'}, ...CATS.map(c => el('button', {textContent: c, id: 'tab-' + c, ariaPressed: String(c === cat), on: () => { cat = c; renderTray(); }})));
    const items = el('div', {class: 'items'}, ...BUILD.filter(d => d.cat === cat).map(d => el('button', {class: 'item' + (canPay(d.cost) ? '' : ' no'), id: 'build-' + d.id, on: () => {
      if (!canPay(d.cost)) { $('bonus').textContent = 'You need more for the ' + d.name.toLowerCase() + '. Raid for it, or buy from the Tallyman.'; return; }
      V.beginNew(d.id); renderTray();
    }}, el('img', {src: THUMB[d.id], alt: ''}), el('span', {textContent: d.name}), costLine(d.cost))));
    items.dataset.cat = cat;
    const bonuses = BUILD.filter(d => d.cat === cat && d.bonus).map(d => d.name + ': ' + d.bonus.toLowerCase());
    tray.append(tabs, el('p', {class: 'bonus', id: 'bonus', textContent: bonuses[0] || ''}), items,
      el('div', {class: 'trayfoot'},
        button('Roof color', 'broof', true, () => {
          const all = ['rust', 'slate', 'moss', 'ash'];
          G.save.roof = all[(all.indexOf(G.save.roof) + 1) % all.length];
          setRoof(G.save.roof); V.refreshRoofs(); persist();
        }),
        button('Done', 'bdone', true, () => { V.stopBuild(); syncUI(); })));
    items.scrollLeft = scrolled;
  }
}
function tickTray() {
  const g = V.build.ghost, tip = $('tip'), place = $('bplace');
  if (!g || !tip || !place) return;
  const text = !V.build.ok ? 'It will not fit there.' : g.def.bonus ? 'Bonus: ' + g.def.bonus : g.isNew ? g.def.name + ' costs ' + Object.entries(g.def.cost).map(([k, v]) => v + ' ' + word(k, v)).join(', ') : g.def.name;
  if (tip.textContent !== text) tip.textContent = text;
  place.disabled = !V.build.ok;
}

/* ---------- the action button ---------- */
function updateAct() {
  const b = $('act');
  let label = null, fill = 0;
  if (mode === 'village' && !V.build.on && !paused()) { const n = V.nearby(); if (n) label = n.label; }
  else if (mode === 'raid' && !paused()) {
    if (R.action) { label = R.action.a.label; fill = R.action.t / R.action.a.time; }
    else { const a = Raid.nearAct(); if (a) label = a.label; }
  }
  if (label !== actKey) { actKey = label; b.hidden = !label; if (label) b.querySelector('span').textContent = label; }
  b.querySelector('i').style.width = (fill * 100) + '%';
}
function doAction() {
  audioInit();
  if (paused()) return;
  if (mode === 'raid') { Raid.doAct(); return; }
  if (mode !== 'village' || V.build.on) return;
  const n = V.nearby();
  if (!n) return;
  if (n.kind === 'folk') { V.greet(n.f); openFolk(n.id); }
  else if (n.kind === 'gate') openGate();
  else if (n.kind === 'home') openStash();
  else if (n.kind === 'well') say('Sweet water. Nobody asks why.', hero.x, 3, hero.z);
  else if (n.kind === 'elias') noteCard('Elias Hale', G.save.notes.includes('elias') ? 'The stone has his name. There is nothing under it. He is at the Heart, and he is waiting.' : 'You dug it yourself, the winter the fever took him. You still bring a candle. The ground has not sunk the way graves do.');
}

/* ---------- hud ---------- */
const arrows = [];
function pointAt(i, x, z) {
  let a = arrows[i];
  if (!a || !a.isConnected) { a = arrows[i] = el('div', {class: 'arrow'}); $('fx').append(a); }
  const p = toScreen(x, 1, z), W = window.innerWidth, H = window.innerHeight;
  const off = p.behind || p.x < 0 || p.x > W || p.y < 0 || p.y > H;
  a.hidden = !off;
  if (!off) return;
  const cx = W / 2, cy = H / 2;
  let dx = p.x - cx, dy = p.y - cy;
  if (p.behind) { dx = x - hero.x; dy = z - hero.z; }
  const s = Math.min((cx - 24) / Math.abs(dx || 1), (cy - 170) / Math.abs(dy || 1));
  a.style.left = (cx + dx * s - 8) + 'px';
  a.style.top = (cy + dy * s - 9) + 'px';
  a.style.transform = 'rotate(' + Math.atan2(dy, dx) + 'rad)';
}
function updateHud(dt) {
  updateAct();
  showHint();
  if (!$('hint').hidden && performance.now() > hintUntil) $('hint').hidden = true;
  if (mode === 'village') {
    const key = 'v' + Object.values(G.save.mats).join() + G.save.silver + ',' + G.save.hearts;
    if (key !== hudKey) { hudKey = key; chips($('stock')); }
    tickTray();
    $('hurt').style.opacity = 0;
    return;
  }
  if (mode !== 'raid') { $('hurt').style.opacity = mode === 'result' && R.on && R.hp <= 0 ? 0.6 : 0; return; }
  $('hpfill').style.width = (R.hp / R.st.maxHp * 100) + '%';
  const load = Raid.load(), cap = R.st.capacity;
  const key = [load, R.bag.c, R.bag.h, R.bag.gear.length, Raid.tonicCount(), R.bag.keys.length].join();
  if (key !== hudKey) {
    hudKey = key;
    const s = $('satchel');
    s.textContent = 'Satchel ' + load + ' of ' + cap;
    s.classList.toggle('full', load > cap);
    const box = $('loot');
    box.textContent = '';
    if (R.bag.c) box.append(el('span', {style: 'color:' + MAT_COLOR.c, textContent: R.bag.c + ' silver'}));
    if (R.bag.h) box.append(el('span', {style: 'color:' + MAT_COLOR.h, textContent: R.bag.h + ' ' + word('h', R.bag.h)}));
    if (R.bag.gear.length) box.append(el('span', {style: 'color:' + RARITY[R.bag.gear[R.bag.gear.length - 1].rarity].color, textContent: R.bag.gear.length + ' gear'}));
    if (R.bag.keys.includes('crypt')) box.append(el('span', {textContent: 'crypt key'}));
    $('tonics').textContent = Raid.tonicCount();
    $('tonic').disabled = !Raid.tonicCount();
  }
  $('creep').hidden = !(hero.moving && hero.sneak);
  // a named thing that has noticed you gets its own bar
  const big = R.over ? null : R.enemies.find(e => e.name && !['guard', 'sleep', 'patrol', 'return'].includes(e.state) && Math.hypot(e.x - hero.x, e.z - hero.z) < 18);
  $('boss').hidden = !big;
  if (big) { const s = $('boss'); if (s.firstElementChild.textContent !== big.name) s.firstElementChild.textContent = big.name; s.querySelector('i').style.width = Math.max(0, big.hp / big.maxHp * 100) + '%'; }
  const b = $('lunge');
  b.style.setProperty('--fill', R.charges === 2 ? 1 : (R.recharge / R.st.recharge).toFixed(3));
  $('charges').textContent = '●'.repeat(R.charges) + '○'.repeat(2 - R.charges);
  $('hurt').style.opacity = R.hp <= 0 ? 0.75 : Math.max(R.hurtGlow, R.hp < R.st.maxHp * 0.3 ? 0.45 : 0);
  mapClock -= dt;
  if (mapClock <= 0) { mapClock = 0.15; Raid.drawMap($('map')); }
  if (R.exit && !R.over) pointAt(0, R.exit.x, R.exit.z); else if (arrows[0]) arrows[0].hidden = true;
}

/* ---------- touch and keys ---------- */
let touch = null, drag = null;
const RADIUS = 52;
function showStick() {
  const s = $('stick');
  s.hidden = false;
  s.style.left = touch.ox + 'px';
  s.style.top = touch.oy + 'px';
  s.firstElementChild.style.transform = `translate(${stick.x * RADIUS * 0.8}px,${stick.y * RADIUS * 0.8}px)`;
}
function endTouch() { touch = null; drag = null; stick.x = stick.y = 0; $('stick').hidden = true; keys.clear(); }
const keys = new Set();
const canvas = renderer.domElement;
canvas.addEventListener('pointerdown', e => {
  if ((mode !== 'village' && mode !== 'raid') || paused()) return;
  e.preventDefault();
  try { canvas.setPointerCapture(e.pointerId); } catch (err) {}
  if (mode === 'village' && V.build.on) { drag = {id: e.pointerId, x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY, t0: e.timeStamp, moved: false}; return; }
  if ($('mapbtn').classList.contains('big')) { $('mapbtn').classList.remove('big'); return; }
  if (touch && !e.isPrimary) { if (mode === 'raid') Raid.lunge(); return; }   // a second finger lunges
  touch = {id: e.pointerId, ox: e.clientX, oy: e.clientY, sx: e.clientX, sy: e.clientY, t0: e.timeStamp};
  stick.x = stick.y = 0;
  showStick();
});
canvas.addEventListener('pointermove', e => {
  if (drag && e.pointerId === drag.id) {
    e.preventDefault();
    if (Math.hypot(e.clientX - drag.sx, e.clientY - drag.sy) > 9) drag.moved = true;
    if (drag.moved) V.pan(e.clientX - drag.x, e.clientY - drag.y);
    drag.x = e.clientX; drag.y = e.clientY;
    return;
  }
  if (!touch || e.pointerId !== touch.id) return;
  e.preventDefault();
  let dx = e.clientX - touch.ox, dy = e.clientY - touch.oy;
  const len = Math.hypot(dx, dy);
  if (len > RADIUS) {   // the stick follows a thumb that strays
    touch.ox = e.clientX - dx / len * RADIUS;
    touch.oy = e.clientY - dy / len * RADIUS;
    dx = e.clientX - touch.ox; dy = e.clientY - touch.oy;
  }
  stick.x = Math.abs(len) < 7 ? 0 : dx / RADIUS;
  stick.y = Math.abs(len) < 7 ? 0 : dy / RADIUS;
  showStick();
});
canvas.addEventListener('pointerup', e => {
  if (drag && e.pointerId === drag.id) {
    const tap = !drag.moved && e.timeStamp - drag.t0 < 450;
    drag = null;
    if (tap && !V.build.ghost) { V.tapAt(e.clientX, e.clientY); renderTray(); }
    return;
  }
  if (!touch || e.pointerId !== touch.id) return;
  const dx = e.clientX - touch.sx, dy = e.clientY - touch.sy;
  const quick = e.timeStamp - touch.t0 < 240 && Math.hypot(dx, dy) > 36;
  touch = null; stick.x = stick.y = 0; $('stick').hidden = true;
  if (quick && mode === 'raid') Raid.lunge(dx, dy);
});
canvas.addEventListener('pointercancel', e => { if ((touch && e.pointerId === touch.id) || (drag && e.pointerId === drag.id)) endTouch(); });
canvas.addEventListener('contextmenu', e => e.preventDefault());
document.addEventListener('touchmove', e => { if (e.target === canvas) e.preventDefault(); }, {passive: false});
let pressedAt = -1e9;
const press = (id, fn) => $(id).addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); pressedAt = e.timeStamp; fn(); });
press('lunge', () => Raid.lunge());
press('tonic', () => { if (mode === 'raid' && !paused()) Raid.drink(); });
press('act', doAction);
// a keyboard or screen reader sends only a click; a finger has already been handled on the way down
for (const [id, fn] of [['lunge', () => Raid.lunge()], ['tonic', () => Raid.drink()], ['act', doAction]]) $(id).addEventListener('click', e => { if (e.timeStamp - pressedAt > 700) fn(); });
$('buildbtn').addEventListener('click', () => {
  if (mode !== 'village') return;
  audioInit();
  makeThumbs();
  $('hint').hidden = true; waiting = null;
  V.startBuild();
  syncUI();
  renderTray();
});
$('mapbtn').addEventListener('click', () => $('mapbtn').classList.toggle('big'));
for (const b of document.querySelectorAll('.mute')) b.addEventListener('click', () => {
  setMuted(!audio.muted);
  for (const o of document.querySelectorAll('.mute')) o.textContent = audio.muted ? 'Unmute' : 'Mute';
});
const KEYMAP = {KeyW: [0, -1], ArrowUp: [0, -1], KeyS: [0, 1], ArrowDown: [0, 1], KeyA: [-1, 0], ArrowLeft: [-1, 0], KeyD: [1, 0], ArrowRight: [1, 0]};
function keyStick() {
  let x = 0, y = 0;
  for (const k of keys) { x += KEYMAP[k][0]; y += KEYMAP[k][1]; }
  const l = Math.hypot(x, y) || 1;
  stick.x = x / l; stick.y = y / l;
}
window.addEventListener('keydown', e => {
  if ((mode !== 'raid' && mode !== 'village') || paused()) return;
  if (KEYMAP[e.code] && !V.build.on) { e.preventDefault(); keys.add(e.code); keyStick(); }
  if (e.code === 'Space' && mode === 'raid') { e.preventDefault(); Raid.lunge(); }
  if (e.code === 'KeyE') doAction();
  if (e.code === 'KeyQ' && mode === 'raid') Raid.drink();
});
window.addEventListener('keyup', e => { if (keys.delete(e.code)) keyStick(); });
window.addEventListener('blur', endTouch);

$('enter').addEventListener('click', () => {
  audioInit();
  mode = 'village';
  syncUI();
  if (!G.save.seenHelp) { G.save.seenHelp = true; persist(); hint('This is your village. The main gate at the top leads out to raid. Walk up to anyone to talk.', 9); }
});
let sure = 0;
$('fresh').addEventListener('click', () => {
  if (!sure) { $('fresh').textContent = 'Tap again to erase everything'; sure = setTimeout(() => { sure = 0; $('fresh').textContent = 'Start over'; }, 3000); return; }
  clearTimeout(sure); sure = 0;
  resetSave();
  setRoof(G.save.roof);
  V.enterVillage('title');
  $('fresh').hidden = true;
  $('enter').textContent = 'Enter the village';
});
$('rNext').addEventListener('click', () => toVillage('gate'));

/* ---------- loop ---------- */
let last = performance.now(), manual = false;
function tick(dt) {
  if (mode === 'title') {
    V.updateVillage(dt, ZERO, false);
    aim(0.5, hero.z + 4.5, dt, 1.2);
  } else if (mode === 'village') {
    const atGate = V.updateVillage(dt, paused() ? ZERO : stick);
    if (atGate && !paused()) openGate();
  } else if ((mode === 'raid' && !paused()) || mode === 'result') Raid.updateRaid(dt, mode === 'raid' ? stick : ZERO);
  updateFx(mode === 'raid' && (paused() || R.hitStop > 0) ? 0 : dt);
  updateHud(dt);
}
function frame(now) {
  const dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
  last = now;
  if (!manual && !document.hidden) { tick(dt); renderer.render(scene, camera); }
  requestAnimationFrame(frame);
}

async function boot(data) {
  resize();
  window.addEventListener('resize', resize);
  window.addEventListener('orientationchange', () => setTimeout(resize, 250));
  const known = loadSave(data && data.save);
  window.game = api;
  camera.position.set(0, 20, 16); camera.lookAt(0, 0, -2);
  renderer.render(scene, camera);
  try {
    await loadAssets((n, of) => { $('enter').textContent = 'Raising the dead ' + n + ' of ' + of; });
  } catch (e) {
    $('enter').textContent = 'Could not load. Close and reopen.';
    console.error(e);
    return;
  }
  setRoof(G.save.roof);
  R.events.banner = banner;
  R.events.note = id => noteCard(NOTES[id].title, NOTES[id].text);
  R.events.gear = findCard;
  R.events.end = showResult;
  V.enterVillage('title');
  mode = 'title';
  syncUI();
  aim(0.5, hero.z + 4.5, 1, 1.2, true);
  $('enter').textContent = known ? 'Return to the village' : 'Enter the village';
  $('enter').disabled = false;
  $('fresh').hidden = !known;
  api.ready = true;
  requestAnimationFrame(frame);
}

// a small handle for testing the game without a hand on the screen
const api = {
  ready: false, R, V, G,
  manual(v) { manual = v; },
  step(seconds, bot) { const n = Math.round(seconds * 30); for (let i = 0; i < n; i++) { if (bot) bot(api); tick(1 / 30); } },
  render() { renderer.render(scene, camera); },
  mode: () => mode,
  stick(x, y) { stick.x = x; stick.y = y; },
  go(id) { $('panel').hidden = true; startRaid(id); },
  village(spawn) { toVillage(spawn || 'home'); },
  gate: openGate, folk: openFolk, stash: openStash, act: doAction, tray: renderTray,
  lunge: (x, z) => Raid.lunge(x, z),
  drink: () => Raid.drink(),
  warp(x, z) { hero.x = x; hero.z = z; if (mode === 'raid') aim(x, z - 1.6, 1, 1, true); else aim(x, z - 1.4, 1, 1, true); },
  info: () => renderer.info.render,
  mem: () => renderer.info.memory,
  look(x, z, zoom) { aim(x, z, 1, zoom || 1, true); scene.fog.near = 400; scene.fog.far = 500; renderer.render(scene, camera); },
  hero,
};

const hot = window.claude && window.claude.hot;
if (hot && hot.snapshot) hot.snapshot(() => ({save: G.save}));
if (hot && hot.ready) hot.ready(boot); else boot((hot && hot.data) || {});
