// Screens, buttons, touch, and the main loop.
import {$, renderer, scene, camera, view, loadAssets, resize, sharpen, updateFx, clearFx, say, aim, setRoof, toScreen, clamp} from './core.js';
import {G, persist, write, loadSave, newerSave, resetSave, wornGear, FOLK, BURDENS, RARITY, NOTES, MAT_COLOR, WINTERS, makeGear, gearLines, gearNote, titleOf, stats} from './items.js';
import {beds, saved, says, costWords} from './build.js';
import {SKILLS, levelOf, progress, points, rank} from './skills.js';
import {sfx, ear, soundscape, holdBreath, soundState, skipToEnd, endRest, nextPiece} from './audio.js';
import {prefs} from './prefs.js';
import {hero} from './hero.js';
import {AREAS} from './areas.js';
import {DUNGEONS} from './floors.js';
import {HOURS, MARKS, NAMES_AT} from './kinds.js';
import {icon} from './icons.js';
import {el, word, amount, chips, heard, closePanel, panelOpen, queueCard, nextCard, dropCards, noteCard} from './ui.js';
import {openSatchel, freshGear} from './satchel.js';
import {gate, openGate} from './gate.js';
import {openFolk, openWork} from './folk.js';
import {yard, openYard, renderTray, tickTray} from './tray.js';
import {menu, openMenu} from './menu.js';
import {bringHome} from './kept.js';
import {drawMirror} from './mirror.js';
import * as Arts from './abilities.js';
import * as V from './village.js';
import * as Raid from './raid.js';
import {awake} from './dead.js';
import {STAGES} from './night.js';
const R = Raid.R;

let mode = 'loading';
const stick = {x: 0, y: 0};
const ZERO = {x: 0, y: 0};
let hudKey = '', actKey = '', mapClock = 0, hintUntil = 0, saveClock = 0;

/* ---------- screens ---------- */
function syncUI() {
  const vill = mode === 'village', raid = mode === 'raid', building = vill && V.build.on;
  $('vtop').hidden = !vill;
  $('rtop').hidden = !raid;
  $('lunge').hidden = !raid;
  $('tonic').hidden = !raid;
  $('bag').hidden = !(raid || (vill && !building));
  $('buildbtn').hidden = !vill || building;
  $('tray').hidden = !building;
  $('buildhead').hidden = !building;
  document.body.classList.toggle('village', vill);
  if (!raid) $('boss').hidden = true;
  $('banner').hidden = mode === 'result' || mode === 'title';
  $('fx').style.visibility = mode === 'result' ? 'hidden' : '';
  $('title').hidden = !(mode === 'title' || mode === 'loading');
  $('result').hidden = mode !== 'result';
  if (!vill && !raid) { $('act').hidden = true; $('hint').hidden = true; for (const a of arrows) a.hidden = true; }
  if (!raid) $('mapbtn').classList.remove('big');
  showArts();
  endTouch();
  hudKey = ''; actKey = '';
}
const paused = () => panelOpen() || !$('card').hidden;
heard.opened = () => endTouch();
heard.closed = was => { if (was.isGate) hero.z = Math.max(hero.z, -12.6); hudKey = ''; showArts(); };

// the two ability buttons, once there is something to put on them
const shownArts = [null, null];
function showArts() {
  for (const i of [0, 1]) {
    const id = G.save.slots[i], b = $('art' + i);
    b.hidden = mode !== 'raid' || !id || !rank(id);
    if (!id || shownArts[i] === id) continue;
    shownArts[i] = id;
    b.replaceChildren(icon(id), el('em'));
    b.ariaLabel = SKILLS[id].name;
  }
  document.body.classList.toggle('two', !$('art1').hidden);
}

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

/* ---------- a find ---------- */
function findCard(g) {
  queueCard(box => {
    const cur = R.worn[g.type], hand = g.type === 'weapon';
    box.append(el('div', {class: 'find', style: '--c:' + RARITY[g.rarity].color},
      icon(g.base, 'big'),
      el('h2', {textContent: titleOf(g)}),
      el('p', {class: 'quote', textContent: gearNote(g)}),
      ...gearLines(g).map(t => el('p', {textContent: t})),
      el('p', {class: 'was', textContent: cur ? 'Now: ' + titleOf(cur) + ' (' + gearLines(cur).join(', ') + ')' : hand ? 'Now: Carving Knives' : 'You wear nothing there.'}),
      el('div', {class: 'two'},
        el('button', {textContent: 'Keep in satchel', id: 'keepit', on: () => { sfx('grab'); nextCard(); }}),
        el('button', {class: 'go', textContent: hand ? 'Carry it now' : 'Wear it now', id: 'useit', on: () => { delete g.fresh; Raid.wear(g.type, g); sfx(hand ? 'blade' : g.type === 'charm' ? 'pluck' : 'equip'); nextCard(); }}))));
  });
}

/* ---------- somebody alive ---------- */
// They are down there behind a door. Whether they come home is up to you, and it is kept at once
function freedCard(a) {
  const id = a.who, f = FOLK[id], leave = f.leave;
  queueCard(box => box.append(el('div', {class: 'find', style: '--c:var(--amber)'},
    el('h2', {textContent: f.name}),
    el('p', {class: 'plea', textContent: '\u201c' + f.plea + '\u201d'}),
    el('button', {class: 'go', id: 'bring', textContent: 'Walk home with me', on: () => {
      Raid.use(a); G.save.freed[id] = 1; R.rescued.push(id); Raid.restat(); persist(); sfx('find3'); nextCard();
      banner(f.short + ' is on the way home', beds() > saved().length - 1 ? 'There is a bed made up.' : 'There is no bed yet. Build another home.');
    }}),
    leave ? el('button', {id: 'leave', textContent: leave.label, on: () => {
      Raid.use(a); G.save.freed[id] = 2; persist(); sfx('gate', {rate: 0.7}); nextCard();
      Raid.loot({h: leave.h}, a.x, a.z); banner('You shut the door', leave.says);
    }}) : null,
    el('button', {class: 'quiet', id: 'notnow', textContent: 'Not yet', on: () => { sfx('tap'); nextCard(); }}))));
}

/* ---------- going and coming ---------- */
const openStash = () => openSatchel('home');
gate.out = id => startRaid(id);
yard.done = () => syncUI();
function toVillage(spawn) {
  Raid.stopRaid();
  G.save.raid = null;
  $('hint').hidden = true; waiting = null;
  clearFx(); clearBanners(); dropCards(); closePanel();
  V.enterVillage(spawn);
  soundscape('village');
  mode = 'village';
  syncUI();
  aim(clamp(hero.x, V.WALL.x0 + 5.5, V.WALL.x1 - 5.5), hero.z - 1.4, 1, 1, true);
}
const TELL = {   // said once, the first time it matters
  down: 'It is not finished. Cut it again, or lunge through it, before it gets up.',
  find: 'The village cannot make this for itself. What is it for? Look under Build, in the village.',
  shield: 'It holds a shield toward you. Get behind it, or lunge through.',
  mender: 'It stitches the others back together. Put that one down first.',
  given: 'That one has a name. It was given in a deep winter, and it is stronger for it. Put it to rest and the name comes home with you.',
  vote: 'While they stand by her, she is hard to hurt. Put them down first.',
  way: 'There is more under the ground than on it. What you find down there is only yours once you are home.',
};
function startRaid(id, force) {
  V.leaveVillage();
  clearFx(); clearBanners(); $('hint').hidden = true; waiting = null;
  Raid.startRaid(id, force);
  mode = 'raid';
  syncUI();
  banner(AREAS[id].name, G.save.raids ? R.night.omen.name + '. ' + R.night.omen.text : 'Take what you can. The lantern behind you is the way home.');
  if (G.save.raids > 0 && R.night.hour) hint(HOURS[R.night.hour].name + '. ' + HOURS[R.night.hour].says, 6);
  if (G.save.raids === 0) hint('Push gently to creep. The sleeping dead will not hear you, and a first cut on one hits twice as hard.', 9);
}
// the raid that was left half way. If it cannot be laid out as it was, you are brought home with what you carried
const PLACE = id => AREAS[id].name.replace(/^The /, 'the ');
function goBack() {
  const k = G.save.raid;
  V.leaveVillage();
  clearFx(); clearBanners(); $('hint').hidden = true; waiting = null;
  try {
    k.tries = (k.tries || 0) + 1;
    write();   // if this should bring the whole game down, the third time it is not tried again
    if (k.tries > 2) throw new Error('It does not open');
    Raid.startRaid(k.id, undefined, k);
  } catch (e) {
    console.warn('This raid could not be laid out again.', e);
    toVillage('gate');
    bringHome(k);
    persist();
    noteCard('The way back is gone', 'The place has changed since you were there. You found another way out, and you still have what you carried.');
    return;
  }
  mode = 'raid';
  syncUI();
  banner(AREAS[k.id].name, 'Just as you left it.');
}
// everything goes dark for a moment on the stairs
function dip() { const d = $('dip'); d.classList.remove('on'); void d.offsetWidth; d.classList.add('on'); }
let known = false;
function title() {
  Raid.stopRaid();
  clearFx(); clearBanners(); dropCards(); closePanel(); $('hint').hidden = true; waiting = null;
  setRoof(G.save.roof);
  V.enterVillage('title');
  soundscape('village');
  mode = 'title'; known = true;
  syncUI(); nameDoors();
  aim(0.5, hero.z + 4.5, 1, 1.2, true);
}
function nameDoors() {
  const k = G.save.raid;
  $('enter').textContent = k && AREAS[k.id] ? 'Go back to ' + PLACE(k.id) : known ? 'Return to the village' : 'Enter the village';
  $('fresh').hidden = !known;
}
const toTitle = () => { persist(); title(); };   // a raid that is under way stays in the save
menu.leave = menu.swapped = toTitle;
function pause() {
  if (paused() || (mode !== 'village' && mode !== 'raid') || (mode === 'raid' && R.over)) return;
  $('hint').hidden = true; waiting = null;
  openMenu();
  return true;
}
function showResult(r) {
  mode = 'result';
  syncUI();
  clearBanners(); dropCards(); closePanel();
  $('rTitle').textContent = r.home ? 'You made it home' : r.gaveUp ? 'You turned back' : 'You fell';
  $('rSub').textContent = r.home ? 'From ' + PLACE(r.id) + '.' : (r.gaveUp ? 'You ran, and dropped what you carried.' : 'The dead keep what you carried.') + ' What you learned stays with you.';
  const ul = $('rList');
  ul.textContent = '';
  const got = ['t', 's', 'b', 'c', 'h'].filter(k => r[k]).map(k => amount(k, r[k])).concat(Object.entries(r.finds).map(([k, n]) => amount(k, n)));
  ul.append(el('li', {textContent: got.length ? (r.home ? 'Brought back ' : 'Lost ') + got.join(', ') : r.home ? 'Your satchel is empty.' : 'Your satchel was empty.'}));
  for (const k of r.big) ul.append(el('li', {style: 'color:' + MAT_COLOR[k], textContent: (r.home ? '' : 'Lost: ') + BURDENS[k].name + (r.home ? '. Something in the village waits for it.' : '. It is back where it lay.')}));
  if (r.fetched) ul.append(el('li', {textContent: 'Somebody went out for you, and found ' + costWords(r.fetched) + '.'}));
  for (const g of r.gear) ul.append(el('li', {style: 'color:' + RARITY[g.rarity].color, textContent: (r.home ? '' : 'Lost: ') + titleOf(g)}));
  if (r.laid.length) ul.append(el('li', {style: 'color:#d9b3ff', textContent: r.laid.length + (r.laid.length === 1 ? ' name' : ' names') + ' given back. That makes ' + G.save.names.length + ' of ' + WINTERS + '.'}));
  for (const [n, gives] of NAMES_AT) if (G.save.names.length >= n && G.save.names.length - r.laid.length < n) ul.append(el('li', {style: 'color:#d9b3ff', textContent: 'They remember you: ' + says(gives).join(', ').toLowerCase() + ', always.'}));
  for (const id of r.cleared) ul.append(el('li', {style: 'color:var(--amber)', textContent: 'Cleared: ' + DUNGEONS[id].name}));
  for (const id of r.rescued) ul.append(el('li', {style: 'color:var(--amber)', textContent: FOLK[id].short + ' came home alive.'}));
  if (r.opened) ul.append(el('li', {style: 'color:var(--amber)', textContent: 'You can now go to ' + PLACE(r.id) + ' later in the night: ' + HOURS[r.opened].name.toLowerCase() + '.'}));
  if (r.places.length) ul.append(el('li', {textContent: 'New places: ' + [...new Set(r.places)].join(', ')}));
  ul.append(el('li', {textContent: r.found + ' of ' + r.total + ' places found here'}));
  if (r.notes.length) ul.append(el('li', {textContent: r.notes.length + (r.notes.length === 1 ? ' new page' : ' new pages') + ' for your journal'}));
  ul.append(el('li', {textContent: r.carved + ' of the dead put down'}));
  if (r.sold) ul.append(el('li', {textContent: 'Your chest was full. The Tallyman took the poorest of it for ' + r.sold + ' silver.'}));
  ul.append(el('li', {class: 'learned'}, 'Learned ' + r.xp + ' · level ' + r.level, el('div', {class: 'bar thin'}, el('i', {style: 'width:' + progress(G.save.xp) * 100 + '%'}))));
  if (r.back) {
    const b = r.back, news = [];
    if (b.done.length) news.push('Finished: ' + b.done.join(', ') + '.');
    if (Object.keys(b.brought).length) news.push('They brought in ' + costWords(b.brought) + '.');
    if (b.came) news.push('Somebody new has moved in.');
    if (b.waiting.length) news.push(b.waiting.map(id => FOLK[id].short).join(' and ') + (b.waiting.length > 1 ? ' still need a bed.' : ' still needs a bed.'));
    if (news.length) ul.append(el('li', {class: 'news'}, el('b', {textContent: 'At home '}), news.join(' ')));
  }
  if (points()) ul.append(el('li', {style: 'color:var(--amber)', textContent: points() + (points() === 1 ? ' skill point' : ' skill points') + ' to spend. Open your satchel.'}));
}

/* ---------- the action button ---------- */
function updateAct() {
  const b = $('act');
  let label = null, fill = 0;
  if (mode === 'village' && !V.build.on && !paused()) { const n = V.nearby(); if (n) label = n.label; }
  else if (mode === 'raid' && !paused()) {
    if (R.action) { label = R.action.a.label; fill = R.action.t / R.action.time; }
    else { const a = Raid.nearAct(); if (a) label = a.label; }
  }
  if (label !== actKey) { actKey = label; b.hidden = !label; if (label) b.querySelector('span').textContent = label; }
  b.querySelector('i').style.width = (fill * 100) + '%';
}
function doAction() {
  if (paused()) return;
  if (mode === 'raid') { Raid.doAct(); return; }
  if (mode !== 'village' || V.build.on) return;
  const n = V.nearby();
  if (!n) return;
  if (n.kind === 'folk') { V.greet(n.f); sfx('tap'); openFolk(n.id); }
  else if (n.kind === 'work') { sfx('tap'); openWork(n.it); }
  else if (n.kind === 'gate') openGate();
  else if (n.kind === 'home') openStash();
  else if (n.kind === 'well') { sfx('drink'); say('Sweet water. Nobody asks why.', hero.x, 3, hero.z); }
  else if (n.kind === 'elias') { sfx('bell'); noteCard('Elias Hale', G.save.notes.includes('elias') ? 'The stone has his name. There is nothing under it. He is at the Heart, and he is waiting.' : 'You dug it yourself, the winter the fever took him. You still bring a candle. The ground has not sunk the way graves do.'); }
}
function openBag(at) {
  if (paused() || (mode !== 'village' && mode !== 'raid') || V.build.on || (mode === 'raid' && R.over)) return;
  $('hint').hidden = true; waiting = null;
  openSatchel('out', at);
}
function castArt(i) { if (mode === 'raid' && !paused()) Arts.cast(i); }

/* ---------- hud ---------- */
const arrows = [];
function pointAt(i, x, z) {
  let a = arrows[i];
  if (!a || !a.isConnected) { a = arrows[i] = el('div', {class: 'arrow'}); $('fx').append(a); }
  const p = toScreen(x, 1, z), W = view.w, H = view.h;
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
  if (mode === 'village' || mode === 'raid') {
    const n = points(), mark = n ? String(n) : freshGear() ? 'new' : '', b = $('bag').lastElementChild;
    if (b.dataset.mark !== mark) { b.dataset.mark = mark; b.textContent = n || ''; b.hidden = !mark; b.classList.toggle('new', mark === 'new'); }
  }
  if (mode === 'village') {
    const key = 'v' + Object.values(G.save.mats).join() + G.save.silver + ',' + G.save.hearts;
    if (key !== hudKey) { hudKey = key; chips($('stock')); $('buildhead').style.top = $('stock').getBoundingClientRect().bottom + 9 + 'px'; }
    tickTray();
    $('hurt').style.opacity = 0;
    return;
  }
  if (mode !== 'raid') { $('hurt').style.opacity = mode === 'result' && R.on && R.hp <= 0 ? 0.6 : 0; return; }
  $('hpfill').style.width = (R.hp / R.st.maxHp * 100) + '%';
  $('wardfill').style.width = (R.arts.ward ? Math.min(100, R.arts.ward.left / R.st.maxHp * 100) : 0) + '%';
  const load = Raid.load(), cap = R.st.capacity;
  const key = [load, cap, G.save.xp, R.bag.c, R.bag.h, R.bag.gear.length, Raid.tonicCount(), R.bag.keys.length, R.bag.big.length, Object.keys(R.bag.finds).length].join();
  if (key !== hudKey) {
    hudKey = key;
    $('level').textContent = levelOf(G.save.xp);
    $('xpfill').style.width = progress(G.save.xp) * 100 + '%';
    const s = $('satchel');
    s.textContent = 'Satchel ' + load + ' of ' + cap;
    s.classList.toggle('full', load > cap);
    const box = $('loot');
    box.textContent = '';
    if (R.bag.c) box.append(el('span', {style: 'color:' + MAT_COLOR.c, textContent: R.bag.c + ' silver'}));
    if (R.bag.h) box.append(el('span', {style: 'color:' + MAT_COLOR.h, textContent: R.bag.h + ' ' + word('h', R.bag.h)}));
    if (R.bag.gear.length) box.append(el('span', {style: 'color:' + RARITY[R.bag.gear[R.bag.gear.length - 1].rarity].color, textContent: R.bag.gear.length + ' gear'}));
    for (const [k, n] of Object.entries(R.bag.finds)) box.append(el('span', {style: 'color:' + MAT_COLOR[k], textContent: amount(k, n)}));
    for (const k of R.bag.big) box.append(el('span', {style: 'color:' + MAT_COLOR[k], textContent: BURDENS[k].name.replace(/^The /, '')}));
    if (R.bag.keys.includes('crypt')) box.append(el('span', {textContent: 'crypt key'}));
    $('tonics').textContent = Raid.tonicCount();
    $('tonic').disabled = !Raid.tonicCount();
  }
  $('creep').hidden = !(hero.moving && hero.sneak);
  const stir = $('stir');
  if (stir.dataset.at !== String(R.night.stage)) { stir.dataset.at = R.night.stage; stir.textContent = STAGES[R.night.stage]; stir.hidden = !R.night.stage; }
  // a named thing that has noticed you gets its own bar
  const big = R.over ? null : R.enemies.find(e => e.name && awake(e) && e.state !== 'hidden' && Math.hypot(e.x - hero.x, e.z - hero.z) < 18);
  $('boss').hidden = !big;
  if (big) { const s = $('boss'); if (s.firstElementChild.textContent !== big.name) { s.firstElementChild.textContent = big.name; s.children[1].textContent = big.marks.map(m => MARKS[m].name).join(' · '); } s.querySelector('i').style.width = Math.max(0, big.hp / big.maxHp * 100) + '%'; }
  const b = $('lunge');
  b.style.setProperty('--fill', R.charges === R.st.charges ? 1 : (R.recharge / R.st.recharge).toFixed(3));
  $('charges').textContent = '●'.repeat(R.charges) + '○'.repeat(R.st.charges - R.charges);
  for (const i of [0, 1]) {
    const id = G.save.slots[i], a = $('art' + i);
    if (a.hidden) continue;
    const wait = Arts.waitFor(id), text = wait > 0 ? String(Math.ceil(wait)) : '';
    a.style.setProperty('--fill', (1 - wait / Arts.fullWait(id)).toFixed(3));
    a.classList.toggle('wait', wait > 0);
    if (a.lastElementChild.textContent !== text) a.lastElementChild.textContent = text;
  }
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
press('art0', () => castArt(0));
press('art1', () => castArt(1));
// a keyboard or screen reader sends only a click; a finger has already been handled on the way down
for (const [id, fn] of [['lunge', () => Raid.lunge()], ['tonic', () => Raid.drink()], ['act', doAction], ['art0', () => castArt(0)], ['art1', () => castArt(1)]]) $(id).addEventListener('click', e => { if (e.timeStamp - pressedAt > 700) fn(); });
$('buildbtn').addEventListener('click', () => {
  if (mode !== 'village') return;
  sfx('grab');
  $('hint').hidden = true; waiting = null;
  openYard();
  syncUI();
  renderTray();
});
$('mapbtn').addEventListener('click', () => $('mapbtn').classList.toggle('big'));
$('bag').prepend(icon('satchel'));
$('bag').addEventListener('click', () => openBag(points() ? 'skills' : freshGear() ? 'gear' : null));
$('panel').addEventListener('click', e => { if (e.target === $('panel')) { sfx('tap'); closePanel(); } });   // a tap beside the sheet closes it
for (const b of document.querySelectorAll('.menu')) b.addEventListener('click', () => { if (pause()) sfx('tap'); });
$('options').addEventListener('click', () => { if (mode !== 'title') return; sfx('tap'); openMenu('options'); });
prefs.changed = () => { document.body.classList.toggle('left', prefs.left); sharpen(); resize(); };
const KEYMAP = {KeyW: [0, -1], ArrowUp: [0, -1], KeyS: [0, 1], ArrowDown: [0, 1], KeyA: [-1, 0], ArrowLeft: [-1, 0], KeyD: [1, 0], ArrowRight: [1, 0]};
function keyStick() {
  let x = 0, y = 0;
  for (const k of keys) { x += KEYMAP[k][0]; y += KEYMAP[k][1]; }
  const l = Math.hypot(x, y) || 1;
  stick.x = x / l; stick.y = y / l;
}
window.addEventListener('keydown', e => {
  if (e.ctrlKey || e.metaKey || e.altKey) return;   // the browser's own
  if (e.code === 'Escape' || e.code === 'KeyP') { if ($('card').hidden) { if (panelOpen()) closePanel(); else pause(); } return; }
  if ((mode !== 'raid' && mode !== 'village') || paused()) return;
  if (KEYMAP[e.code] && !V.build.on) { e.preventDefault(); keys.add(e.code); keyStick(); }
  if (e.code === 'Space' && mode === 'raid') { e.preventDefault(); Raid.lunge(); }
  if (e.code === 'KeyE') doAction();
  if (e.code === 'KeyQ' && mode === 'raid') Raid.drink();
  if (e.code === 'KeyI') openBag();
  if (e.code === 'Digit1') castArt(0);
  if (e.code === 'Digit2') castArt(1);
});
window.addEventListener('keyup', e => { if (keys.delete(e.code)) keyStick(); });
// put away in the middle of a raid: it waits, and it is in the save in case the phone throws the page out
const keep = () => { if ((mode === 'village' || mode === 'raid') && !newerSave()) persist(); };
window.addEventListener('blur', () => { endTouch(); if (mode === 'raid') pause(); });
document.addEventListener('visibilitychange', () => {
  if (document.hidden) { if (mode === 'raid') pause(); keep(); }
  else if (mode !== 'loading' && newerSave()) { loadSave(); title(); }   // played on in another tab meanwhile
});
window.addEventListener('pagehide', keep);

$('enter').addEventListener('click', () => {
  known = true;
  if (G.save.raid) { goBack(); return; }
  mode = 'village';
  syncUI();
  if (!G.save.seenHelp) { G.save.seenHelp = true; persist(); hint('This is your village. The main gate at the top leads out to raid. Walk up to anyone to talk.', 9); }
  else if (points()) hint('You have ' + points() + (points() === 1 ? ' skill point' : ' skill points') + '. Open your satchel to spend them.', 8);
  else if (G.save.gear.some(g => g.keep && g.fresh)) hint("Elias's coat is in your satchel. Nobody else will wear it.", 8);
});
let sure = 0;
$('fresh').addEventListener('click', () => {
  if (!sure) { $('fresh').textContent = 'Tap again to erase everything'; sure = setTimeout(() => { sure = 0; $('fresh').textContent = 'Start over'; }, 3000); return; }
  clearTimeout(sure); sure = 0;
  resetSave();
  setRoof(G.save.roof);
  V.enterVillage('title');
  known = false;
  nameDoors();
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
  holdBreath(mode === 'raid' && paused());
  if (mode === 'raid' && !paused() && (saveClock += dt) > 15) { saveClock = 0; persist(); }
  ear.x = hero.x; ear.z = hero.z;
  updateFx(mode === 'raid' && (paused() || R.hitStop > 0) ? 0 : dt);
  updateHud(dt);
}
function frame(now) {
  requestAnimationFrame(frame);   // first, so that an error costs one frame and not the game
  const dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
  last = now;
  if (!manual && !document.hidden) { tick(dt); drawMirror(dt); renderer.render(scene, camera); }
}

async function boot(data) {
  prefs.changed();
  window.addEventListener('resize', resize);
  window.addEventListener('orientationchange', () => setTimeout(resize, 250));
  known = loadSave(data && data.save);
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
  R.events.once = what => { if (G.save.told[what] || !TELL[what]) return; G.save.told[what] = 1; persist(); hint(TELL[what], 8); };
  R.events.dip = dip;
  R.events.freed = freedCard;
  R.events.named = e => banner(e.name, 'The name goes home with you.');
  R.events.level = level => { banner('Level ' + level, 'A skill point. Open your satchel to spend it.'); hudKey = ''; };
  V.enterVillage('title');
  mode = 'title';
  syncUI();
  aim(0.5, hero.z + 4.5, 1, 1.2, true);
  nameDoors();
  $('enter').disabled = false;
  $('options').hidden = false;
  api.ready = true;
  requestAnimationFrame(frame);
}

// a small handle for testing the game without a hand on the screen
const api = {
  ready: false, R, V, G,
  manual(v) { manual = v; },
  step(seconds, bot) { const n = Math.round(seconds * 30); for (let i = 0; i < n; i++) { if (bot) bot(api); tick(1 / 30); } },
  render(dt = 0) { drawMirror(dt); renderer.render(scene, camera); },
  mode: () => mode,
  stick(x, y) { stick.x = x; stick.y = y; },
  go(id, force) { $('panel').hidden = true; startRaid(id, force); },   // force: {omen, walker, grown, scenes: {door, lane, ...}} asks for one night in particular
  down(key) { Raid.travel(key); },   // 'crypt/2': a floor under the place you are in. '': back up
  village(spawn) { toVillage(spawn || 'home'); },
  gate: openGate, folk: openFolk, stash: openStash, act: doAction, tray: renderTray,
  lunge: (x, z) => Raid.lunge(x, z),
  drink: () => Raid.drink(),
  bag: openBag, menu: pause, title: toTitle, keep: persist, cast: castArt, stats: () => stats(R.on ? R.worn : wornGear()), makeGear,
  sound: {state: soundState, skip: skipToEnd, endRest, next: nextPiece, play: sfx},
  warp(x, z) { hero.x = x; hero.z = z; if (mode === 'raid') aim(x, z - 1.6, 1, 1, true); else aim(x, z - 1.4, 1, 1, true); },
  info: () => renderer.info.render,
  mem: () => renderer.info.memory,
  look(x, z, zoom) { aim(x, z, 1, zoom || 1, true); scene.fog.near = 400; scene.fog.far = 500; renderer.render(scene, camera); },
  hero,
};

const hot = window.claude && window.claude.hot;
if (hot && hot.snapshot) hot.snapshot(() => { persist(); return {save: G.save}; });
if (hot && hot.ready) hot.ready(boot); else boot((hot && hot.data) || {});
