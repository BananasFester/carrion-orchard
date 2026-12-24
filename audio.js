// Music, ambience and sound effects. Every sound is a recording or a sampled instrument: tools/audio/ makes them.
//   out <- effects
//       <- ambience (the wind, the water)
//       <- fray <- drums (fades in while something awake is close)
//               <- dread (a heart and a breath, louder the more the place has noticed you)
//       <- duck <- calm <- music
// and out goes through a limiter, so a crowded fight cannot distort
const STORE = 'co-sound';
export const PIECES = {hearth: 'Two Beds', candle: 'One Candle', rows: 'The Rotting Rows', nave: 'The Count', wheel: 'The Stopped Wheel', stones: 'Thirty-One Men', hands: 'Every Hand Went Up', given: 'He Said Yes', below: 'One Step More', lots: 'Draw Your Lots', kept: 'What It Was Told to Keep'};
const FIGHT = ['lots', 'kept'];   // these go round and round until whoever brought them has fallen
const SCENES = {
  village: {music: ['hearth', 'candle'], air: 'hearth', level: 0.8, far: ['crow', 'timber', 'raven', 'crow'], every: [16, 38]},
  orchard: {music: ['rows'], air: 'wind', level: 1, far: ['crow', 'raven', 'timber', 'crow', 'fox', 'timber', 'knocks'], every: [10, 26]},
  chapel: {music: ['nave'], air: 'hollow', level: 1, far: ['timber', 'knocks', 'timber', 'raven', 'toll'], every: [14, 32]},
  mill: {music: ['wheel'], air: 'water', level: 0.9, far: ['timber', 'raven', 'elk', 'crow', 'fox'], every: [12, 28]},
  quarry: {music: ['stones'], air: 'wind', level: 1, far: ['raven', 'timber', 'mine', 'crow'], every: [12, 28]},
  lowmere: {music: ['hands'], air: 'wind', level: 0.8, far: ['timber', 'knocks', 'crow', 'timber'], every: [12, 30]},
  barrows: {music: ['given'], air: 'wind', level: 1.2, far: ['raven', 'elk', 'timber'], every: [16, 36]},
  // under the ground
  crypt: {music: ['below', 'nave'], air: 'hollow', level: 1, far: ['knocks', 'timber'], every: [14, 32]},
  cave: {music: ['below'], air: 'hollow', level: 1.1, far: ['timber', 'knocks', 'timber'], every: [14, 32]},
  drowned: {music: ['below', 'wheel'], air: 'water', level: 0.55, far: ['timber', 'knocks'], every: [14, 32]},
  mine: {music: ['stones', 'below'], air: 'hollow', level: 1, far: ['mine', 'mine', 'timber', 'knocks'], every: [10, 26]},
  barrow: {music: ['given', 'below'], air: 'hollow', level: 0.9, far: ['knocks', 'timber'], every: [18, 38]},
};
for (const [theme, like] of Object.entries({ossuary: 'crypt', cellar: 'cave', cells: 'crypt', ice: 'barrow'})) SCENES[theme] = SCENES[like];
const FAINT = {mine: 0.3};   // what is loud close by, when it is far off
const TURN = {wind: 24, hollow: 20, water: 16, hearth: 20, fire: 6, fight: 16, dread: 16};   // seconds before each loop repeats
// name: [loudness, shortest gap in ms, how far the pitch may wander, seconds to hold the music down]
const LEVEL = {
  swing: [0.3, 60, 0.07], heave: [0.42, 80, 0.06], hit: [0.5, 45, 0.08], carve: [0.75, 60, 0.07], crack: [0.45, 70, 0.1], lunge: [0.45, 80, 0.06], hurt: [0.85, 110, 0.05],
  step: [0.12, 90, 0.08], stone: [0.13, 90, 0.08], snow: [0.15, 90, 0.08], drink: [0.5, 200, 0.03],
  grab: [0.25, 60, 0.08], clack: [0.28, 50, 0.1], coin: [0.3, 60, 0.06], page: [0.4, 80, 0.04], put: [0.3, 80, 0.04], equip: [0.4, 80, 0.05], blade: [0.38, 80, 0.05], off: [0.32, 80, 0.05],
  tap: [0.2, 40, 0.05], pluck: [0.26, 60, 0.04], open: [0.48, 120, 0.05], pry: [0.5, 120, 0.05], gate: [0.5, 900, 0.03], locked: [0.45, 200, 0.03], dig: [0.5, 150, 0.07], chop: [0.55, 100, 0.06],
  mine: [0.42, 100, 0.07], snap: [0.5, 100, 0.05], rubble: [0.5, 100, 0.06], place: [0.5, 100, 0.05], apart: [0.45, 100, 0.05], thud: [0.95, 120, 0.05], knock: [0.6, 300, 0.02], anvil: [0.3, 200, 0.04],
  rise: [0.5, 260, 0.07], notice: [0.42, 260, 0.08], groan: [0.36, 200, 0.1], snarl: [0.38, 200, 0.08], roar: [0.7, 400, 0.05], moan: [0.32, 140, 0.1], cast: [0.36, 150, 0.06], bolt: [0.42, 70, 0.08],
  scream: [0.6, 900, 0.03], miller: [0.9, 900, 0.02, 3],
  creak: [0.4, 500, 0.08], scratch: [0.4, 700, 0.1], burrow: [0.55, 220, 0.09], howl: [0.55, 4000, 0.05], stir: [0.7, 900, 0, 4], hunted: [0.8, 900, 0, 5], awake: [0.9, 900, 0, 6],
  spin: [0.65, 100, 0.03], splinter: [0.6, 100, 0.04], flare: [0.6, 100, 0.03], oil: [0.65, 100, 0.03], hands: [0.75, 100, 0.03], ward: [0.55, 100, 0.03], block: [0.55, 70, 0.08], shatter: [0.5, 100, 0.05],
  horn: [0.7, 900, 0, 5], crow: [0.15, 0, 0.04], raven: [0.13, 0, 0.05], fox: [0.11, 0, 0.05], elk: [0.11, 0, 0.05], timber: [0.13, 0, 0.1], knocks: [0.2, 0, 0.03],
  find1: [0.4, 200, 0, 1.4], find2: [0.45, 200, 0, 2.2], find3: [0.6, 200, 0, 5], level: [0.6, 500, 0, 4], learn: [0.5, 200, 0, 2.2], ready: [0.13, 100, 0], discover: [0.55, 500, 0, 5], home: [0.6, 500, 0, 7],
  death: [0.65, 500, 0, 8], down: [0.75, 500, 0, 6], built: [0.42, 200, 0, 1.6], bell: [0.45, 300, 0, 2], toll: [0.45, 300, 0, 2], pray: [0.5, 300, 0, 3], key: [0.5, 300, 0, 3], no: [0.3, 150, 0], dread: [0.7, 900, 0, 3], gem: [0.42, 300, 0, 1.6],
};

export const sound = {music: 0.7, effects: 0.85, muted: false, changed() {}};
try { const s = JSON.parse(localStorage.getItem(STORE)); if (s) for (const k of ['music', 'effects']) if (s[k] >= 0 && s[k] <= 1) sound[k] = s[k]; if (s) sound.muted = !!s.muted; } catch (e) {}
const keep = () => { try { localStorage.setItem(STORE, JSON.stringify({music: sound.music, effects: sound.effects, muted: sound.muted})); } catch (e) {} sound.changed(); };

export const ear = {x: 0, z: 0};   // where the listener stands
let ctx = null, node = {}, clips = {}, loops = {}, lastAt = {}, voices = 0;
let where = 'village', boss = false, danger = 0, stopped = false, air = null, drums = null, farAt = 0, stage = 0, heart = null;
const music = {el: null, now: null, last: null, restUntil: 0, failed: false, changing: 0};
export const heard = {};   // how often each sound has played, for the tests

/* ---------- starting ---------- */
const gain = (to, v = 1) => { const g = ctx.createGain(); g.gain.value = v; g.connect(to); return g; };
function limiter() {
  const lid = ctx.createDynamicsCompressor();
  for (const [k, v] of Object.entries({threshold: -6, knee: 0, ratio: 20, attack: 0.002, release: 0.15})) lid[k].value = v;
  lid.connect(gain(ctx.destination, 0.6745));   // a compressor also turns everything up: this takes exactly that much off again
  return lid;
}
const ease = (g, v, time) => { g.gain.cancelScheduledValues(ctx.currentTime); g.gain.setTargetAtTime(v, ctx.currentTime, Math.max(0.01, time / 3)); };
export function audioInit() {   // safe to call from any tap: phones only allow sound that begins inside one
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  try {
    if (!ctx) {
      ctx = new AC();
      node.out = gain(limiter(), sound.muted ? 0 : 1);
      node.effects = gain(node.out);
      node.air = gain(node.out, 0);
      node.fray = gain(node.out, stopped ? 0 : 1);
      node.fires = gain(node.effects, stopped ? 0 : 1);
      node.drums = gain(node.fray, 0);
      node.dread = gain(node.fray, 0);
      node.duck = gain(node.out);
      node.calm = gain(node.duck);
      node.music = gain(node.calm);
      node.fade = gain(node.music, 0);
      music.el = new Audio();
      music.el.preload = 'auto';
      ctx.createMediaElementSource(music.el).connect(node.fade);   // a phone ignores the volume of a bare media element
      music.el.addEventListener('ended', ended);
      music.el.addEventListener('error', () => { if (music.now) { music.failed = true; music.now = null; } });
      levels();
      start(boss || fromPool());   // the first play has to happen inside the tap as well
      loadPack();
      setInterval(tick, 250);
    }
    if (ctx.state !== 'running' && !document.hidden) { const r = ctx.resume(); if (r && r.catch) r.catch(() => {}); }
    if (music.now && music.el.src && music.el.paused && !music.el.ended && allowed()) play();   // a phone may have refused it before
  } catch (e) { ctx = null; }
}
for (const t of ['pointerup', 'touchend', 'click', 'keydown']) document.addEventListener(t, audioInit, {capture: true, passive: true});

const decode = data => new Promise((ok, no) => { const p = ctx.decodeAudioData(data, ok, no); if (p && p.catch) p.catch(no); });
async function loadPack() {
  try {
    const pack = await (await fetch('./audio/sfx.json')).json();
    const jobs = Object.entries(pack).flatMap(([name, list]) => { clips[name] = []; return list.map(text => [name, text]); });
    const worker = async () => {
      for (let j; (j = jobs.shift());) {
        const raw = atob(j[1]), bytes = new Uint8Array(raw.length);
        for (let i = 0; i < raw.length; i++) bytes[i] = raw.charCodeAt(i);
        try {
          const buf = await decode(bytes.buffer), d = buf.getChannelData(0), end = Math.min(d.length, ctx.sampleRate * 0.12);
          let i = 0;
          while (i < end && Math.abs(d[i]) < 0.004) i++;   // step over the silence an encoder leaves in front
          clips[j[0]].push({buf, from: i >= end ? 0 : Math.max(0, i / ctx.sampleRate - 0.002)});
        } catch (e) {}
      }
    };
    await Promise.all([worker(), worker(), worker(), worker()]);
    sound.ready = true;
    breathe();
    loadLoop('fight');
  } catch (e) {}   // no sound is better than no game
}
function loadLoop(name) {
  if (!loops[name]) loops[name] = fetch('./audio/loops/' + name + '.mp3').then(r => r.arrayBuffer()).then(decode).catch(() => { loops[name] = null; return null; });
  return loops[name];
}
function startLoop(buf, name, to) {
  const src = ctx.createBufferSource();
  src.buffer = buf; src.loop = true;
  src.loopStart = 0.1; src.loopEnd = 0.1 + TURN[name];   // the file holds a little more than one turn, so both ends are inside it
  src.connect(to);
  src.start(0, 0.1);
  return src;
}

/* ---------- effects ---------- */
// A phone can take the sound away while the game goes on, for a call or an alarm. What is started then would wait, and all go off at once later
const awake = () => ctx && ctx.state === 'running' && !document.hidden;
// opts: at {x, z} in the world, vol, rate, wait (seconds)
export function sfx(name, {at, vol = 1, rate = 1, wait = 0} = {}) {
  const list = clips[name], lv = LEVEL[name];
  if (!lv) { console.error('No such sound: ' + name); return; }
  if (!awake() || !list || !list.length || sound.muted || !sound.effects || voices > 26) return;
  const now = performance.now() + wait * 1000;
  if (now - (lastAt[name] || -1e9) < lv[1]) return;
  let pan = 0;
  if (at) {
    const dx = at.x - ear.x, dz = at.z - ear.z, d = Math.hypot(dx, dz);
    vol /= 1 + (d / 8) ** 2;
    pan = Math.max(-0.75, Math.min(0.75, dx / 9));
    if (vol < 0.04) return;
  }
  lastAt[name] = now;
  let i = Math.floor(Math.random() * list.length);
  if (list.length > 1 && i === list.last) i = (i + 1) % list.length;   // never the same take twice running
  list.last = i;
  const c = list[i], src = ctx.createBufferSource(), g = ctx.createGain(), t = ctx.currentTime + wait;
  src.buffer = c.buf;
  src.playbackRate.value = rate * (1 + (Math.random() * 2 - 1) * lv[2]);
  g.gain.value = lv[0] * vol;
  src.connect(g);
  if (pan && ctx.createStereoPanner) { const p = ctx.createStereoPanner(); p.pan.value = pan; g.connect(p); p.connect(node.effects); } else g.connect(node.effects);
  voices++;
  src.onended = () => { voices--; g.disconnect(); };
  src.start(t, c.from);
  heard[name] = (heard[name] || 0) + 1;
  if (lv[3]) {   // a fanfare: the music steps back for it
    node.duck.gain.cancelScheduledValues(t);
    node.duck.gain.setTargetAtTime(0.3, t, 0.08);
    node.duck.gain.setTargetAtTime(1, t + lv[3] * 0.75, 0.7);
  }
}
// a sound that goes on until it is told to stop, such as a fire
export function hold(name, {at, vol = 1} = {}) {
  let over = false, src = null, g = null;
  if (ctx && !sound.muted) loadLoop(name).then(buf => {
    if (over || !buf || !awake()) return;
    g = gain(node.fires, 0);
    src = startLoop(buf, name, g);
    const d = at ? Math.hypot(at.x - ear.x, at.z - ear.z) : 0;
    ease(g, vol / (1 + (d / 8) ** 2), 0.3);
    heard[name] = (heard[name] || 0) + 1;
  });
  return () => { over = true; if (src) { ease(g, 0, 0.6); src.stop(ctx.currentTime + 1.2); src.onended = () => g.disconnect(); src = null; } };
}

/* ---------- music ---------- */
function fromPool() {
  const pool = SCENES[where].music.filter(n => n !== music.last);
  return pool.length ? pool[Math.floor(Math.random() * pool.length)] : SCENES[where].music[0];
}
const allowed = () => !sound.muted && sound.music > 0 && !document.hidden;
function start(name) {
  music.now = name; music.last = name; music.restUntil = 0; music.failed = false;
  music.el.src = './audio/music/' + name + '.mp3';
  node.fade.gain.cancelScheduledValues(ctx.currentTime);
  node.fade.gain.setValueAtTime(0.0001, ctx.currentTime);
  node.fade.gain.setTargetAtTime(1, ctx.currentTime, FIGHT.includes(name) ? 0.05 : 0.5);
  if (allowed()) play();
}
function play() { const p = music.el.play(); if (p && p.catch) p.catch(() => {}); }   // refused until the next tap: tick() asks again
function change(name, after = 1.1, rest = 1e6) {   // fade what is playing, then begin another, or rest for some seconds
  const turn = ++music.changing;
  if (!ctx) return;
  ease(node.fade, 0, after * 0.8);
  if (name) music.now = name;
  setTimeout(() => {
    if (turn !== music.changing) return;
    music.el.pause();
    if (name) start(name); else { music.now = null; music.restUntil = performance.now() + rest * 1000; }
  }, music.el.paused ? 0 : after * 1000);
}
function ended() {
  if (music.now && music.now === boss) { music.el.currentTime = 0; play(); return; }
  music.now = null;
  music.restUntil = performance.now() + (16 + Math.random() * 24) * 1000;   // a while of nothing but wind
}
export const nowPlaying = () => (music.now && !music.failed ? PIECES[music.now] : '');
export function nextPiece() {
  audioInit();
  if (!ctx) return;
  const all = Object.keys(PIECES).filter(n => !FIGHT.includes(n) || n === boss);
  change(all[(all.indexOf(music.now || music.last) + 1) % all.length], music.now ? 0.5 : 0);
}

/* ---------- where you are ---------- */
export function soundscape(name) {
  const same = where === name && !boss;
  where = name; boss = false; danger = 0;
  farAt = performance.now() + 9000;
  if (!ctx) return;
  breathe();
  if (same && music.now) return;
  if (!SCENES[name].music.includes(music.now)) change(fromPool(), 1.4);
}
export function bossMusic(piece) {   // or nothing, when it is over
  if (boss === (piece || false)) return;
  boss = piece || false;
  if (ctx) change(boss || null, boss ? 0.35 : 2.4, 12);
}
export function hushMusic() { boss = false; danger = 0; if (ctx) change(null, 1.6); }   // you fell: nothing until the next place
export function fightNear(on) { danger = on ? 1 : 0; }
export function holdBreath(on) {   // while the game is paused the drums, the heartbeat and the fires are still. The wind and the music go on
  if (stopped === on) return;
  stopped = on;
  if (ctx) for (const n of [node.fray, node.fires]) ease(n, on ? 0 : 1, on ? 0.4 : 0.8);
}
// 0 to 3: how far the place has noticed you. The music gives way to a heartbeat
export async function dread(level) {
  stage = level;
  if (!ctx || !sound.ready) return;
  ease(node.dread, [0, 0.35, 0.7, 1][level] * sound.effects ** 2 * 0.6, level ? 5 : 2);
  if (level && !heart) {
    const mine = heart = {}, buf = await loadLoop('dread');
    if (heart !== mine) return;
    if (buf) { mine.src = startLoop(buf, 'dread', node.dread); heard.dread = (heard.dread || 0) + 1; }
  } else if (!level && heart) { const old = heart; heart = null; if (old.src) old.src.stop(ctx.currentTime + 2.5); }
}
async function breathe() {   // swap the ambience for this place
  const name = SCENES[where].air;
  if (!ctx || !sound.ready || (air && air.name === name)) return;
  const old = air, mine = air = {name};
  const buf = await loadLoop(name);
  if (old && old.g) { ease(old.g, 0, 1.5); old.src.stop(ctx.currentTime + 3); setTimeout(() => old.g.disconnect(), 3200); loops[old.name] = null; }   // let the old one be freed
  if (!buf || air !== mine) return;
  mine.g = gain(node.air, 0);
  mine.src = startLoop(buf, name, mine.g);
  ease(mine.g, SCENES[where].level, 2);
}

/* ---------- volume ---------- */
function levels() {
  if (!ctx) return;
  ease(node.out, sound.muted ? 0 : 1, 0.05);
  ease(node.effects, sound.effects ** 2, 0.05);
  ease(node.air, sound.effects ** 2 * 0.55, 0.05);
  ease(node.dread, [0, 0.35, 0.7, 1][stage] * sound.effects ** 2 * 0.6, 0.05);
  ease(node.music, sound.music ** 2, 0.05);
  if (!music.el) return;
  if (allowed()) { if (music.now && music.el.paused && !music.el.ended) play(); } else if (!music.el.paused) music.el.pause();
}
export function setVolume(which, v) { sound[which] = Math.max(0, Math.min(1, v)); if (v > 0) sound.muted = false; keep(); audioInit(); levels(); }
export function setMuted(m) { sound.muted = m; keep(); audioInit(); levels(); }
document.addEventListener('visibilitychange', () => {
  if (!ctx) return;
  if (document.hidden) { music.el.pause(); ctx.suspend().catch(() => {}); } else { ctx.resume().catch(() => {}); levels(); }
});

/* ---------- four times a second ---------- */
let tension = 0;
async function tick() {
  if (!ctx || document.hidden) return;
  const now = performance.now();
  if (!music.now && !boss && now > music.restUntil && allowed() && !music.failed) start(fromPool());
  if (music.now && allowed() && music.el.paused && !music.el.ended && music.el.readyState > 1 && node.fade.gain.value > 0.3) play();
  // drums under a fight. They start together with it and leave slowly
  const want = danger && !boss && !sound.muted ? 1 : 0;
  if (want !== tension && sound.ready) {
    tension = want;
    ease(node.drums, want * sound.effects ** 2 * 0.5, want ? 0.7 : 3.5);
    ease(node.calm, want ? 0.35 : [1, 0.85, 0.65, 0.5][stage], want ? 0.6 : 4);
    if (want && !drums) {
      drums = {};
      const buf = await loadLoop('fight');
      if (buf) { drums.src = startLoop(buf, 'fight', node.drums); heard.fight = (heard.fight || 0) + 1; } else drums = null;
    } else if (!want) setTimeout(() => { if (!tension && drums && drums.src) { drums.src.stop(); drums = null; } }, 5000);
  }
  if (stage && !heart && sound.ready) dread(stage);   // the sounds were still loading when the place woke
  // something far off, now and then
  if (now > farAt && sound.ready && !danger && !boss) {
    const s = SCENES[where];
    const a = Math.random() * 6.28, d = 7 + Math.random() * 5;
    const n = s.far[Math.floor(Math.random() * s.far.length)];
    sfx(n, {at: {x: ear.x + Math.cos(a) * d, z: ear.z + Math.sin(a) * d}, vol: 2 * (FAINT[n] || 1), rate: FAINT[n] ? 0.6 : 1});
    farAt = now + (s.every[0] + Math.random() * (s.every[1] - s.every[0])) * 1000;
  }
}

// a look inside, for the tests
export const soundState = () => ({
  state: ctx ? ctx.state : 'none', ready: !!sound.ready, names: Object.keys(clips).length, clips: Object.values(clips).reduce((n, l) => n + l.length, 0),
  missing: Object.keys(LEVEL).filter(n => !clips[n] || !clips[n].length), unused: Object.keys(clips).filter(n => !LEVEL[n]),
  now: music.now, time: music.el ? music.el.currentTime : 0, paused: !music.el || music.el.paused, src: music.el ? music.el.src : '',
  fade: node.fade ? node.fade.gain.value : 0, volume: node.music ? node.music.gain.value : 0, where, boss: !!boss, air: air && air.src ? air.name : null, drums: !!(drums && drums.src), dread: heart && heart.src ? stage : 0, fray: node.fray ? node.fray.gain.value : 0, tension, voices, resting: !music.now, heard: {...heard},
});
export const skipToEnd = () => { music.el.currentTime = Math.max(0, music.el.duration - 0.3); };
export const endRest = () => { music.restUntil = 0; };
