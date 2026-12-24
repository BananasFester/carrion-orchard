// Panels, cards, and the small pieces they are built from.
import {$} from './core.js';
import {MAT_NAMES, MAT_COLOR, FINDS, BURDENS, persist, canPay, pay, stock} from './items.js';
import {sfx} from './audio.js';

export const heard = {opened() {}, closed() {}};   // game.js listens: an open panel lets go of the stick

/* ---------- pieces ---------- */
export function el(tag, props, ...kids) {
  const n = document.createElement(tag);
  for (const [k, v] of Object.entries(props || {})) {
    if (k === 'on') n.addEventListener('click', v); else if (k === 'class') n.className = v; else if (k === 'style') n.style.cssText = v; else n[k] = v;
  }
  for (const k of kids) if (k !== null && k !== undefined && k !== false) n.append(k);
  return n;
}
export const word = (k, n) => MAT_NAMES[k] + (k === 'h' && n !== 1 ? 's' : '');
export const amount = (k, v) => (BURDENS[k] ? BURDENS[k].name : v + ' ' + word(k, v));   // there is only one of each heavy thing
export const costLine = cost => el('span', {class: 'cost'}, ...Object.entries(cost).map(([k, v]) => el('span', {class: stock(k) >= v ? '' : 'short', style: 'color:' + MAT_COLOR[k], textContent: amount(k, v)})));
export function chips(box, all) {   // what you own. all: with everything that nobody sells
  box.textContent = '';
  for (const k of ['t', 's', 'b', 'c', 'h', ...(all ? Object.keys(FINDS).filter(stock) : [])]) box.append(el('span', {class: 'chip'}, el('b', {style: 'color:' + MAT_COLOR[k], textContent: stock(k)}), ' ' + word(k, stock(k))));
  if (all) for (const k of Object.keys(BURDENS).filter(stock)) box.append(el('span', {class: 'chip', style: 'color:' + MAT_COLOR[k], textContent: BURDENS[k].name}));
}
export const button = (label, id, enabled, on) => el('button', {textContent: label, id, disabled: !enabled, on});
export const row = (title, small, text, extra, buttons) => el('div', {class: 'row'},
  el('h2', {}, title, small ? el('small', {textContent: small}) : null),
  text ? el('p', {textContent: text}) : null,
  extra || null,
  el('div', {class: 'side'}, ...buttons));
export function spend(cost, then, sound = 'coin') {
  return () => { if (!canPay(cost)) return; pay(cost); then(); persist(); sfx(sound); redraw(); };
}

/* ---------- the panel ---------- */
let render = null;
const PARTS = {quote: 'pquote', stock: 'pstock', tabs: 'ptabs', body: 'pbody', detail: 'pdetail', foot: 'pfoot'};
export const panelOpen = () => !$('panel').hidden;
export function openPanel(fn) {
  render = fn;
  heard.opened();
  $('panel').hidden = false;
  redraw();
  $('pbody').scrollTop = 0;
}
export function redraw() {
  if (!render) return;
  const top = $('pbody').scrollTop, p = {title: $('ptitle'), sheet: $('panel').firstElementChild};
  for (const [name, id] of Object.entries(PARTS)) { p[name] = $(id); p[name].textContent = ''; }
  p.sheet.className = 'sheet';
  render(p);
  const box = $('pbody'), on = [...box.querySelectorAll('[aria-pressed=true]:not(.pick)')].pop();
  box.scrollTop = top;
  if (!on) return;
  const a = on.getBoundingClientRect(), b = box.getBoundingClientRect();   // keep what was tapped in sight when the details take up room
  if (a.bottom > b.bottom - 8) box.scrollTop += a.bottom - b.bottom + 8; else if (a.top < b.top + 8) box.scrollTop -= b.top - a.top + 8;
}
export function closePanel() {
  if (!render) return;
  const was = render;
  render = null;
  $('panel').hidden = true;
  heard.closed(was);
}
export const closeButton = text => el('button', {textContent: text || 'Done', id: 'pclose', on: () => { sfx('tap'); closePanel(); }});

/* ---------- cards: notes and finds ---------- */
let cards = [];
export function queueCard(fn) { cards.push(fn); if ($('card').hidden) nextCard(); }
export function nextCard() {
  const box = $('card');
  box.textContent = '';
  if (!cards.length) { box.hidden = true; return; }
  heard.opened();
  box.hidden = false;
  cards.shift()(box);
}
export function dropCards() { cards = []; $('card').hidden = true; }
export function noteCard(title, text) {
  queueCard(box => box.append(el('div', {class: 'paper'}, el('h2', {textContent: title}), el('p', {textContent: text}), el('button', {textContent: 'Put it away', id: 'cardok', on: () => { sfx('put'); nextCard(); }}))));
}
