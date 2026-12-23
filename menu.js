// The menu: a pause, a save, the options and how to play. It opens from the corner of the screen, and by itself when the
// game is put away in the middle of a raid. game.js fills in what leaving and giving up do.
import {G, persist, keeping, adopt, copyOut, copyIn} from './items.js';
import {levelOf} from './skills.js';
import {R, giveUp} from './raid.js';
import {prefs, prefer} from './prefs.js';
import {$} from './core.js';
import {el, openPanel, redraw, closePanel, closeButton} from './ui.js';
import {sfx, sound, setVolume, setMuted, nowPlaying, nextPiece} from './audio.js';

export const menu = {leave() {}, swapped() {}};
let first = 'main', view = 'main', sure = false, saved = false, offer = null, trouble = '';

export function openMenu(at = 'main') {
  first = view = at; sure = saved = false; offer = null; trouble = '';
  openPanel(draw);
}
function draw(p) {
  p.sheet.classList.add('plain');
  ({main: drawMain, options: drawOptions, help: drawHelp})[view](p);
  const shut = closeButton(R.on ? 'Resume' : 'Close');
  if (R.on) shut.classList.add('go');
  p.foot.append(...(view === first ? [] : [el('button', {id: 'm-back', textContent: 'Back', on: () => turnTo('main', p)})]), shut);
}
function turnTo(to, p) { view = to; sure = false; offer = null; trouble = ''; sfx('tap'); redraw(); p.body.scrollTop = 0; }

/* ---------- the first page ---------- */
const clock = t => {
  const d = new Date(t), time = d.toLocaleTimeString([], {hour: '2-digit', minute: '2-digit'});
  return d.toDateString() === new Date().toDateString() ? time : d.toLocaleDateString([], {day: 'numeric', month: 'short'}) + ', ' + time;
};
function drawMain(p) {
  p.title.textContent = R.on ? 'Paused' : 'Menu';
  p.quote.textContent = R.on ? R.area.name + '. ' + R.night.omen.name + '.' : 'Nothing out there is going anywhere.';
  const line = (id, text, on, small, cls = '') => el('button', {id: 'm-' + id, class: 'choice ' + cls, on}, el('span', {textContent: text}), small ? el('small', {textContent: small}) : null);
  const state = !keeping.ok ? 'nothing is kept here' : saved ? 'saved ✓' : G.save.at ? 'last at ' + clock(G.save.at) : '';
  p.body.append(el('div', {class: 'choices'},
    line('save', 'Save', () => {
      saved = persist();
      sfx(saved ? 'learn' : 'no');
      if (saved && navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});   // asks the browser not to clear it when room runs short
      redraw();
    }, state, saved ? 'done' : ''),
    line('options', 'Options', () => turnTo('options', p), 'sound, picture, your save'),
    line('help', 'How to play', () => turnTo('help', p)),
    line('mute', sound.muted ? 'Unmute' : 'Mute', () => { setMuted(!sound.muted); sfx('tap'); redraw(); }),
    line('leave', 'Save and leave', () => { sfx('tap'); menu.leave(); }, 'to the title'),
    R.on ? line('giveup', sure ? 'Tap again to give up' : 'Give up this raid', () => { if (!sure) { sure = true; sfx('tap'); redraw(); return; } closePanel(); giveUp(); }, sure ? '' : 'go home empty', 'grave') : null),
    el('p', {class: 'empty', id: 'm-word', textContent: sure ? 'What you carry stays behind. What you learned is yours.'
      : !keeping.ok ? 'This browser keeps nothing once you close the game. Make a copy of your save under Options first.'
        : R.on ? 'The game saves by itself. Close it whenever you like, and this raid waits for you.' : 'The game saves by itself, after everything you do.'}));
}

/* ---------- options ---------- */
function drawOptions(p) {
  p.title.textContent = 'Options';
  drawSound(p);
  // two buttons, one of them pressed. Nothing is drawn again, so the page stays where the thumb left it
  const either = (id, title, text, choices, now, choose) => {
    const all = choices.map(([value, name]) => el('button', {id: 'o-' + id + '-' + name.toLowerCase(), class: 'pick', textContent: name, ariaPressed: String(now === value), on: () => {
      choose(value); sfx('tap');
      choices.forEach(([v], i) => { all[i].ariaPressed = String(v === value); });
    }}));
    return el('div', {class: 'row'}, el('h2', {textContent: title}), el('p', {textContent: text}), el('div', {class: 'side pair'}, ...all));
  };
  p.body.append(el('h3', {textContent: 'Picture and hands'}),
    either('shake', 'Screen shake', 'Under a heavy blow.', [[true, 'On'], [false, 'Off']], prefs.shake, v => prefer('shake', v)));
  if (window.devicePixelRatio > 1.25) p.body.append(either('sharp', 'Picture', 'Soft is less work for the phone. Try it if the game stutters or runs hot.', [[true, 'Sharp'], [false, 'Soft']], prefs.sharp, v => prefer('sharp', v)));
  p.body.append(either('hand', 'Lunge and abilities', 'Under the thumb you fight with.', [[true, 'Left'], [false, 'Right']], prefs.left, v => prefer('left', v)));
  if (document.fullscreenEnabled) p.body.append(either('full', 'Full screen', 'Hides the bars of the browser.', [[true, 'On'], [false, 'Off']], !!document.fullscreenElement,
    v => { const done = v ? document.documentElement.requestFullscreen({navigationUI: 'hide'}) : document.fullscreenElement && document.exitFullscreen(); if (done && done.catch) done.catch(redraw); }));   // refused: show it as it is
  drawCopies(p);
}
document.addEventListener('fullscreenchange', () => { if ($('o-full-on')) redraw(); });   // it can also be left with a gesture or a key
let playing = 0;
function drawSound(p) {
  const slider = (which, name) => {
    const say = el('output', {textContent: Math.round(sound[which] * 100)});
    return el('label', {class: 'slide'}, el('span', {textContent: name}), el('input', {type: 'range', id: 'vol-' + which, min: 0, max: 100, value: Math.round(sound[which] * 100),
      oninput: e => { setVolume(which, e.target.value / 100); say.textContent = e.target.value; mute.textContent = 'Mute everything'; show(); },   // no redraw here: it would take the slider out of your hand
      onchange: () => { if (which === 'effects') sfx('hit'); }}), say);
  };
  const mute = el('button', {class: 'quiet wide', id: 'muteall', textContent: sound.muted ? 'Unmute' : 'Mute everything', on: () => { setMuted(!sound.muted); mute.textContent = sound.muted ? 'Unmute' : 'Mute everything'; show(); }});
  const now = el('p', {id: 'nowplaying'});
  const show = () => { const t = sound.muted || !sound.music ? 'The music is off.' : nowPlaying() || 'Quiet for a while.'; if (now.textContent !== t) now.textContent = t; };
  show();
  clearInterval(playing);
  playing = setInterval(() => { if (now.isConnected) show(); else clearInterval(playing); }, 400);
  p.body.append(slider('music', 'Music'), slider('effects', 'Effects'),
    el('div', {class: 'row'}, el('h2', {textContent: 'Now playing'}), now, el('div', {class: 'side'}, el('button', {id: 'nextpiece', textContent: 'Next', on: () => { nextPiece(); show(); }}))),
    mute);
}

/* ---------- copies of the save ---------- */
// The save lives in this browser and nowhere else. A copy is a small file, to keep or to bring to another phone
async function giveCopy() {
  persist();
  const d = new Date(), day = [d.getFullYear(), d.getMonth() + 1, d.getDate()].map(n => String(n).padStart(2, '0')).join('-');
  const name = 'carrion-orchard-' + day + '.txt', file = new File([copyOut()], name, {type: 'text/plain'});
  if (matchMedia('(pointer: coarse)').matches && navigator.canShare && navigator.canShare({files: [file]})) {
    try { await navigator.share({files: [file]}); return; } catch (e) { if (e.name === 'AbortError') return; }   // put away without choosing: that is an answer too
  }
  const a = el('a', {href: URL.createObjectURL(file), download: name});
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 20000);
}
async function lookAt(file) {
  if (!file) return;
  const text = file.size < 4e6 ? await file.text() : '';
  offer = copyIn(text);
  trouble = offer ? '' : 'There is no save in that file.';
  sfx(offer ? 'page' : 'no');
  redraw();
}
function drawCopies(p) {
  p.body.append(el('h3', {textContent: 'Your save'}),
    el('div', {class: 'row'}, el('h2', {textContent: 'Make a copy'}), el('p', {textContent: 'One small file. Keep it somewhere safe, or open it on another phone. The game can only save in this browser.'}),
      el('div', {class: 'side'}, el('button', {id: 'copy-out', textContent: 'Copy', on: () => { sfx('page'); giveCopy(); }}))));
  if (R.on) return;   // not while you are out there
  if (offer) {
    const raids = Number.isFinite(offer.raids) ? offer.raids : 0, level = levelOf(Number.isFinite(offer.xp) ? offer.xp : 0);
    const box = el('div', {class: 'place', id: 'offer'}, el('h2', {textContent: 'Play this one instead?'}),
      el('p', {textContent: `Level ${level}, ${raids} ${raids === 1 ? 'raid' : 'raids'}` + (Number.isFinite(offer.at) && offer.at ? ', saved ' + clock(offer.at) : '') + '. It takes the place of the village on this phone: level ' + levelOf(G.save.xp) + `, ${G.save.raids} ${G.save.raids === 1 ? 'raid' : 'raids'}.`}),
      el('div', {class: 'meta'}, el('button', {id: 'copy-no', textContent: 'Keep mine', style: 'background:none;border-color:var(--edge)', on: () => { offer = null; sfx('tap'); redraw(); }}),
        el('button', {id: 'copy-yes', textContent: 'Use the copy', on: () => { adopt(offer); offer = null; persist(); sfx('home'); menu.swapped(); }})));
    p.body.append(box);
    requestAnimationFrame(() => box.scrollIntoView({block: 'nearest'}));
    return;
  }
  const pick = el('input', {type: 'file', id: 'copy-file', accept: '.txt,.json,text/plain,application/json', hidden: true, onchange: e => lookAt(e.target.files[0])});
  p.body.append(el('div', {class: 'row'}, el('h2', {textContent: 'Use a copy'}), el('p', {id: 'copy-word', textContent: trouble || 'Choose the file. You are asked again before anything changes.'}),
    el('div', {class: 'side'}, el('button', {id: 'copy-in', textContent: 'Choose', on: () => { sfx('tap'); pick.click(); }}))), pick);
}

/* ---------- how to play ---------- */
const HELP = [
  ['Walking', 'Drag anywhere to walk. A gentle push creeps: the sleeping dead do not hear it, and a first cut on one hits twice as hard.'],
  ['Fighting', 'Your blade swings on its own at whatever is in reach. Red on the ground is where a blow is about to land. Be somewhere else.'],
  ['Lunging', 'Flick, or tap Lunge, to cut straight through. Nothing touches you while you do. Every dot on the button is one lunge.'],
  ['Finishing', 'A body that is only cut down gets up again. Cut it once more, or lunge through it.'],
  ['Being heard', 'Digging, chopping and killing wake the place. First it listens, then it follows you. The longer you stay, the worse it gets.'],
  ['Getting home', 'What you carry is yours once you are back at the lantern. If you fall, the dead keep it. The arrow at the edge of the screen points the way.'],
  ['Growing', 'Spend skill points in your satchel. Choose there what you wear and which abilities you bring. In the village, timber, stone and bone make everyone better at their work.'],
];
const KEYS = 'WASD or arrows walk · Space lunges · E opens and talks · Q drinks · 1 and 2 use abilities · I opens the satchel · Esc pauses';
function drawHelp(p) {
  p.title.textContent = 'How to play';
  for (const [title, text] of HELP) p.body.append(el('h3', {textContent: title}), el('p', {class: 'told', textContent: text}));
  if (matchMedia('(hover: hover)').matches) p.body.append(el('h3', {textContent: 'Keys'}), el('p', {class: 'told', textContent: KEYS}));
}
