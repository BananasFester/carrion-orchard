// A stand-in for a player: walks from place to place, goes down whatever leads down, fights what it meets, opens what it finds, then heads home.
// skill, 0 to 1: how often it answers a warning on the ground in time, lunges at the right moment and finishes a body.
window.runBot = function ({skill = 0.6} = {}) {
  const g = window.game, R = g.R, H = g.hero, chance = p => Math.random() < p;
  const standing = e => !['sleep', 'guard', 'patrol', 'return', 'seek', 'rounds', 'digging', 'rise', 'under', 'still', 'down', 'sink', 'burrow', 'burst', 'hidden', 'slip'].includes(e.state);
  const far = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
  const seen = new Map(), bodies = new Map();   // what it has made up its mind about
  let way = null, wayTo = '', stuck = 0, lastX = 0, lastZ = 0, side = 1, sideT = 0, frame = 0, took = 0, low = 0, was = 0, fell = 0;
  const from = {};   // damage by what did it

  function closeCards() {
    const c = document.getElementById('card');
    for (let i = 0; i < 4 && !c.hidden; i++) (document.getElementById('bring') || document.getElementById('cardok') || document.getElementById('notnow') || document.getElementById('keepit')).click();   // whoever asks may come along
  }
  /* ---------- walking ---------- */
  const cell = (x, z) => { const G = R.grid; return [Math.min(G.w - 1, Math.max(0, Math.floor(x - G.x0))), Math.min(G.h - 1, Math.max(0, Math.floor(z - G.z0)))]; };
  function plan(x, z, near = 0) {   // steps to there from everywhere, around walls and water. near: whatever is free that close counts as there, for somebody squeezed in beside something
    const G = R.grid, d = new Int16Array(G.w * G.h).fill(-1), [i, j] = cell(x, z), line = [j * G.w + i];
    for (let p = -near; p <= near; p++) for (let q = -near; q <= near; q++) { const u = i + p, v = j + q, k = v * G.w + u; if (near && u >= 0 && v >= 0 && u < G.w && v < G.h && G.free[k]) line.push(k); }
    for (const k of line) d[k] = 0;
    for (let n = 0; n < line.length; n++) {
      const c = line[n], a = c % G.w, b = (c - a) / G.w;
      for (const [p, q] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const u = a + p, v = b + q, k = v * G.w + u;
        if (u >= 0 && v >= 0 && u < G.w && v < G.h && d[k] < 0 && G.free[k]) { d[k] = d[c] + 1; line.push(k); }
      }
    }
    return d;
  }
  function push(dx, dz, mag = 1) {
    const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l;
    if (sideT > 0) { sideT -= 1 / 30; const t = dx; dx = -dz * side; dz = t * side; }
    g.stick(dx * mag, dz * mag);
  }
  function walkTo(x, z) {
    if (Math.hypot(x - H.x, z - H.z) < 3.5) { push(x - H.x, z - H.z); return; }
    const key = Math.round(x) + ',' + Math.round(z), G = R.grid;
    if (key !== wayTo) { wayTo = key; way = plan(x, z); }
    let [i, j] = cell(H.x, H.z), best = way[j * G.w + i] < 0 ? 1e9 : way[j * G.w + i], to = null;
    for (let n = 0; n < 2; n++) {
      let next = null;
      for (let p = -1; p <= 1; p++) for (let q = -1; q <= 1; q++) {
        const u = i + p, v = j + q, k = v * G.w + u;
        if (u < 0 || v < 0 || u >= G.w || v >= G.h || way[k] < 0 || way[k] >= best || (p && q && (!G.free[j * G.w + u] || !G.free[v * G.w + i]))) continue;
        best = way[k]; next = [u, v];
      }
      if (!next) break;
      [i, j] = next; to = next;
    }
    if (!to && best > 1e8) {   // squeezed in between two things: straight out of there first
      let least = 1e9;
      sideT = 0;
      for (let p = -4; p <= 4; p++) for (let q = -4; q <= 4; q++) { const u = i + p, v = j + q; if (u < 0 || v < 0 || u >= G.w || v >= G.h || way[v * G.w + u] < 0) continue; const d = Math.hypot(G.x0 + u + 0.5 - H.x, G.z0 + v + 0.5 - H.z) + (frame % 90 > 45 ? Math.random() * 2 : 0); if (d < least) { least = d; to = [u, v]; } }
    }
    if (to) push(G.x0 + to[0] + 0.5 - H.x, G.z0 + to[1] + 0.5 - H.z); else push(x - H.x, z - H.z);
  }
  /* ---------- fighting ---------- */
  function inside(e, more) {   // would this blow land where it stands?
    const m = e.move, dx = H.x - e.x, dz = H.z - e.z, d = Math.hypot(dx, dz), along = dx * e.dir.x + dz * e.dir.z, off = Math.abs(dx * e.dir.z - dz * e.dir.x);
    if (m.how === 'arc') return d < m.reach + 0.3 + more && along / (d || 1) > Math.cos(m.wide + 0.25);
    if (m.how === 'dash') return along > 0 && along < m.len + 0.6 && off < 0.95 + e.k.girth + more;
    if (m.how === 'line') return along > 0 && along < m.len + 0.4 && off < 0.8 + more;
    if (m.how === 'mark') return Math.hypot(H.x - e.at.x, H.z - e.at.z) < m.radius + 0.2 + more;
    if (m.how === 'slam') return Math.hypot(H.x - e.x - e.dir.x * m.ahead, H.z - e.z - e.dir.z * m.ahead) < m.radius + 0.2 + more;
    return false;
  }
  // The ground itself: is this spot about to be struck, and how soon?
  function doomed(x, z, soon) {
    let least = 9;
    for (const o of R.zones) {
      const left = o.wind - o.t;
      if (o.t < -0.25 || left > soon || left > least) continue;
      const dx = x - o.x, dz = z - o.z;
      if (o.r) { const d = Math.hypot(dx, dz); if (d > o.r + 0.45 || d < (o.r0 || -9) - 0.45) continue; }
      else { const s = Math.sin(o.a), c = Math.cos(o.a), along = dx * s + dz * c; if (along < -0.45 || along > o.l + 0.45 || Math.abs(dx * c - dz * s) > o.w / 2 + 0.45) continue; }
      least = left;
    }
    return least;
  }
  // Somebody who plays with their head: stands still a while when hurt, and turns back when there is nothing left to drink or no room in the bag
  let wise = null, resting = 0;
  const drinks = () => R.free + R.bag.tonics + g.G.save.tonics;
  const burden = () => { const b = R.bag; return (b.t + b.s + b.b + 2 * Object.values(b.finds || {}).reduce((a, c) => a + c, 0) + 16 * (b.big || []).length) / R.st.capacity; };
  const weary = () => !!wise && (R.t > wise.time ? 'late' : burden() > wise.load ? 'laden' : R.hp < R.st.maxHp * wise.hp && drinks() < 1 ? 'hurt' : '');
  let flee = null;
  function sidestep() {   // out of what is drawn, by the shortest way, and not into the next one
    if (!R.zones.length) { flee = null; return false; }
    const now = doomed(H.x, H.z, 1.6);
    if (now > 1.6) { flee = null; return false; }
    if (!flee) flee = {go: chance(0.35 + 0.65 * skill), t: 0.12 + Math.random() * 0.25};
    if (!flee.go || (flee.t -= 1 / 30) > 0) return false;
    let best = null, most = -1e9;
    for (let i = 0; i < 24; i++) for (const d of [1, 2.2, 3.6]) {
      const a = i / 24 * 6.283, x = H.x + Math.sin(a) * d, z = H.z + Math.cos(a) * d, [p, q] = cell(x, z);
      if (!R.grid.free[q * R.grid.w + p]) continue;
      const free = doomed(x, z, 1.6), score = Math.min(free, 1.7) * 6 - d - (d / 5 > now ? 3 : 0);
      if (score > most) { most = score; best = [x - H.x, z - H.z, d]; }
    }
    if (!best) return false;
    if (now < 0.34 && R.charges >= 1) { g.lunge(best[0], best[1]); return true; }
    push(best[0], best[1]);
    return true;
  }
  function dodge() {   // returns true while it is busy getting out of the way
    if (sidestep()) return true;
    for (const e of R.enemies) {
      if ((e.state !== 'windup' && e.state !== 'burst') || !e.move || e.move.how === 'draw') continue;
      let s = seen.get(e);
      if (!s || s.t > e.t) seen.set(e, s = {go: chance(skill), at: 0.3 + Math.random() * 0.45});
      s.t = e.t;
      const u = e.t / e.dur;
      if (!s.go || u < s.at || !inside(e, 0)) continue;
      const cx = e.at ? e.at.x : e.x + e.dir.x * (e.move.ahead || 0), cz = e.at ? e.at.z : e.z + e.dir.z * (e.move.ahead || 0);
      let dx = H.x - cx, dz = H.z - cz;
      if (e.move.how === 'dash') { const k = (H.x - e.x) * e.dir.z - (H.z - e.z) * e.dir.x < 0 ? -1 : 1; dx = e.dir.z * k; dz = -e.dir.x * k; }
      if (R.charges >= 1 && u > 0.6) {
        if (chance(0.5) && e.state === 'windup') g.lunge(e.x - H.x, e.z - H.z); else g.lunge(dx, dz);   // half the time straight through it
        s.go = false;
        return true;
      }
      push(dx, dz);
      return true;
    }
    for (const o of R.orbs) if (Math.hypot(o.m.position.x - H.x, o.m.position.z - H.z) < 2.6 && chance(skill * 0.2)) { push(-o.vz, o.vx); return true; }
    return false;
  }
  // when each ability is worth using, given the waking dead and how far off they are
  const crowd = (list, r) => list.filter(o => o.d < r).length + 2 * list.filter(o => o.d < r && o.e.k.weight > 2).length;
  const USE = {
    spin: l => crowd(l, R.st.reach + 0.8) >= 2, splinter: l => crowd(l, 5) >= 1, flare: l => crowd(l, 5) >= 2,
    oil: l => crowd(l, 6) >= 2, hands: l => crowd(l, 6) >= 2, ward: l => crowd(l, 4) >= 2,
  };
  function useArts(list) { for (const i of [0, 1]) { const id = g.G.save.slots[i]; if (id && !(R.arts.cd[id] > 0) && USE[id](list) && chance(skill * 0.15)) g.cast(i); } }

  /* ---------- one frame ---------- */
  function step(goal) {   // goal: () => what to do when nothing is wrong
    closeCards();
    if (!wise) R.st.stubborn = true;   // every time: what it wears and who is laid to rest work its values out afresh
    took += Math.max(0, was - R.hp);
    if (was - R.hp > 0.5) { const e = R.enemies.filter(e => standing(e) || e.state === 'burst').sort((a, b) => far(a, H) - far(b, H))[0], k = e ? e.kind : 'orb'; from[k] = Math.round((from[k] || 0) + was - R.hp); }
    low = Math.min(low, R.hp);
    if (R.spared && !wise) { R.spared = false; fell++; R.hp = R.st.maxHp; }   // it gets up and goes on, so the whole raid can be counted
    was = R.hp;
    if (R.over) return;
    if (R.hp < R.st.maxHp * 0.4) g.drink();
    const list = R.enemies.filter(e => standing(e) && far(e, H) < 11).map(e => ({e, d: far(e, H) - (e.kind === 'mender' || e.state === 'mend' ? 2.5 : 0)})).sort((a, b) => a.d - b.d);   // whoever sews them up again goes first
    if (!R.lunge && !dodge()) {
      if (list.length) {
        useArts(list);
        const {e} = list[0], d = far(e, H);
        if (R.charges > 1 && d < 4 && d > 1.2 && chance(skill * 0.05)) g.lunge(e.x - H.x, e.z - H.z);
        else if (d > R.st.reach * 0.8 + e.k.girth) walkTo(e.x, e.z); else g.stick(0, 0);
      } else {
        const body = R.enemies.find(e => { if (e.state !== 'down' || far(e, H) > 9) return false; if (!bodies.has(e)) bodies.set(e, chance(0.3 + 0.7 * skill)); return bodies.get(e); });
        if (body) { if (far(body, H) > 1.3) walkTo(body.x, body.z); else g.stick(0, 0); }
        else if (wise && (resting = R.hp < R.st.maxHp * 0.5 ? 40 : R.hp > R.st.maxHp * 0.68 ? 0 : resting - 1 / 30) > 0) g.stick(0, 0);
        else goal();
      }
    }
    if (++frame % 15 === 0) {
      const asked = R.stick && Math.hypot(R.stick.x, R.stick.y) > 0.3;
      if (asked && Math.hypot(H.x - lastX, H.z - lastZ) < 0.6 && !R.lunge) { sideT = 0.4; side = -side; stuck++; } else stuck = Math.max(0, stuck - 0.2);
      lastX = H.x; lastZ = H.z;
    }
    g.step(1 / 30);
  }
  const reachable = a => { if (!way) return true; const [i, j] = cell(a.x, a.z), G = R.grid; for (let p = -2; p <= 2; p++) for (let q = -2; q <= 2; q++) { const k = (j + q) * G.w + i + p; if (way[k] >= 0) return true; } return false; };
  const open = a => !a.used && !['exit', 'shrine', 'way'].includes(a.kind) && !(a.kind === 'crypt' && !R.bag.keys.includes('crypt')) && !a.skip;
  let doing = null;
  function loot(near) {   // the nearest thing worth opening. Returns false when there is none
    if (R.action) { g.stick(0, 0); return true; }
    const p = R.pickups.find(p => p.t > 0.8 && !p.magnet && Math.hypot(p.obj.position.x - H.x, p.obj.position.z - H.z) < 6);
    if (p && !p.tries) { p.tries = 0; }
    if (p && p.tries++ < 90) { walkTo(p.obj.position.x, p.obj.position.z); return true; }
    const a = R.acts.filter(a => open(a) && near(a)).sort((a, b) => far(a, H) - far(b, H))[0];
    if (!a) return false;
    if (doing !== a) { doing = a; a.tries = 0; }
    if (++a.tries > 900 || stuck > 8) { a.skip = true; stuck = 0; return true; }
    if (far(a, H) < a.reach * 0.85) { g.stick(0, 0); g.act(); if (!R.action && a.tries++ > 60) a.tries += 60; } else walkTo(a.x, a.z);
    return true;
  }
  /* ---------- under the ground ---------- */
  const about = (steps, o) => { const [i, j] = cell(o.x, o.z), G = R.grid; let best = 1e9; for (let p = -2; p <= 2; p++) for (let q = -2; q <= 2; q++) { const u = i + p, v = j + q, k = v * G.w + u; if (u >= 0 && v >= 0 && u < G.w && v < G.h && steps[k] >= 0) best = Math.min(best, steps[k] + Math.abs(p) + Math.abs(q)); } return best; };
  function clear(end) {   // everything on this floor, nearest first. A guard is left for last
    let at = null, idle = 0, tries = 0;
    while (!R.over && R.t < end && idle < 12 && !weary()) step(() => {
      if (R.action) { g.stick(0, 0); return; }
      const p = R.pickups.find(p => p.t > 0.8 && !p.magnet && Math.hypot(p.obj.position.x - H.x, p.obj.position.z - H.z) < 7);
      if (p && (p.tries = (p.tries || 0) + 1) < 90) { walkTo(p.obj.position.x, p.obj.position.z); return; }
      if (!at || at.used || at.skip || (at.k && (!R.enemies.includes(at) || standing(at) || at.state === 'down'))) {
        const steps = plan(H.x, H.z, 2), all = [...R.acts.filter(open), ...R.enemies.filter(e => !e.skip && !standing(e) && e.state !== 'down')].map(o => [o, about(steps, o) + (o.guard ? 1000 : 0)]).filter(o => o[1] < 1e8).sort((a, b) => a[1] - b[1]);
        at = all.length ? all[0][0] : null; tries = 0;
      }
      if (!at) { g.stick(0, 0); idle++; return; }
      idle = 0;
      if (++tries > 700 || stuck > 8) { at.skip = true; at = null; stuck = 0; return; }
      if (!at.k && far(at, H) < at.reach * 0.85) { g.stick(0, 0); g.act(); if (!R.action) tries += 30; } else walkTo(at.x, at.z);
    });
  }
  function takeWay(to) {   // through the door that leads there
    const here = R.at, end = R.t + 90;
    let tries = 0;
    while (!R.over && R.at === here && R.t < end) step(() => {
      const a = R.acts.find(a => a.kind === 'way' && a.to === to && !a.used);
      if (!a || R.action) { g.stick(0, 0); if (!a) tries += 99; return; }
      if (far(a, H) < a.reach * 0.8) { g.stick(0, 0); g.act(); tries++; } else walkTo(a.x, a.z);
      if (tries > 200) R.t = end;
    });
    way = null; wayTo = '';
    if (R.at === here) R.action = null;   // or it climbs in after all, on its way home
    return R.at !== here;
  }
  let lost = 0;   // how often it had to be lifted out, because it could not find the way
  function climb() {
    while (R.at && !R.over) {
      const [id, n] = R.at.split('/'), up = R.acts.find(a => a.kind === 'way' && a.to === '') || R.acts.find(a => a.kind === 'way' && a.to === id + '/' + (+n - 1));
      if (up && takeWay(up.to)) continue;
      if (!R.over) { lost++; console.log('LOST ' + R.at + ' ' + R.night.seed + ' ' + Math.round(H.x) + ',' + Math.round(H.z) + ' wanted ' + (up ? up.to + ' at ' + Math.round(up.x) + ',' + Math.round(up.z) : 'a way up') + ', near ' + R.enemies.filter(e => far(e, H) < 12).map(e => `${e.kind}:${e.state} ${e.x.toFixed(1)},${e.z.toFixed(1)}`).join(' ') + ', action ' + !!R.action + ' hp ' + Math.round(R.hp / R.st.maxHp * 100) + '%'); g.down(''); way = null; wayTo = ''; }
    }
  }
  function delve(first, end) {   // all the way down, and out again
    const floors = [];
    if (!takeWay(first)) return null;
    for (;;) {
      const t0 = R.t, was0 = took, carved = R.carved;
      clear(Math.min(end, R.t + 260));
      floors.push(R.at + ' ' + JSON.stringify({took: Math.round(took - was0), t: Math.round(R.t - t0), carved: R.carved - carved, stage: R.night.stage, left: R.enemies.length}));
      if (R.over) return floors;
      const [id, n] = R.at.split('/'), ways = R.acts.filter(a => a.kind === 'way');
      const next = !weary() && ways.find(a => a.to === id + '/' + (+n + 1)) || ways.find(a => a.to === '') || ways.find(a => a.to === id + '/' + (+n - 1));
      if (!next || !takeWay(next.to)) { climb(); return floors; }
      if (!R.at) return floors;
      if (next.to.endsWith('/' + (+n - 1))) { climb(); return floors; }
    }
  }
  // the whole raid: every place, nearest first, then what is left over, then home. deep: which of the ways down it takes. true: all of them, false: none
  // most: how many places above the ground, and first: which of them before all others. mortal: it can die, and rests and turns back as somebody would who does not want to
  return function ({seconds = 900, home = true, deep = true, surface = true, most = 99, first = null, mortal = null} = {}) {
    took = fell = 0; was = low = R.hp; wise = mortal;
    const log = [], left = surface ? R.pois.slice() : [], end = R.t + seconds, under = {};
    let seenPlaces = 0;
    const spent = () => ({t: Math.round(R.t), took: Math.round(took), hp: Math.round(R.hp), carved: R.carved, stage: R.night.stage});
    while (left.length && !R.over && R.t < end && seenPlaces++ < most && !weary()) {
      left.sort((a, b) => far(a, H) - far(b, H) + (a.id === 'crypt' || a.id === 'yard' ? 40 : 0) - (b.id === 'crypt' || b.id === 'yard' ? 40 : 0));   // the worst of it last
      const at = Math.max(0, left.findIndex(p => p.id === first)), place = left.splice(at, 1)[0], t0 = R.t, was0 = took, near = a => Math.hypot(a.x - place.x, a.z - place.z) < Math.max(8, place.r);
      let there = false, idle = 0;
      while (!R.over && R.t - t0 < 100 && idle < 12 && !weary()) step(() => {
        if (!there && far(place, H) < 4.5) there = true;
        if (!there) { walkTo(place.x, place.z); if (stuck > 6) { there = true; stuck = 0; } return; }
        if (loot(near)) idle = 0;
        else {
          const e = R.enemies.filter(e => ['sleep', 'guard', 'patrol', 'seek'].includes(e.state) && near(e) && reachable(e)).sort((a, b) => far(a, H) - far(b, H))[0];   // whoever is still about
          if (e && R.t - t0 < 70) { walkTo(e.x, e.z); idle = 0; } else { g.stick(0, 0); idle++; }
        }
      });
      log.push(place.id + ' ' + JSON.stringify({took: Math.round(took - was0), ...spent()}));
    }
    const top = took;
    for (const a of R.acts.filter(a => a.kind === 'node' && !a.used && wise && wise.want.includes({timber: 't', stone: 's', bone: 'b'}[a.res] || a.res)).sort((a, b) => far(a, H) - far(b, H)).slice(0, wise ? wise.nodes : 0)) {   // what the village still needs, if somebody is saving for something
      let n = 0;
      while (!R.over && !a.used && n++ < 1200 && !weary()) step(() => { if (R.action) { g.stick(0, 0); return; } if (far(a, H) < a.reach * 0.85) { g.stick(0, 0); g.act(); n += 20; } else walkTo(a.x, a.z); });
      n = 0; while (!R.over && n++ < 60) step(() => { const p = R.pickups.find(p => Math.hypot(p.obj.position.x - H.x, p.obj.position.z - H.z) < 5); if (p) walkTo(p.obj.position.x, p.obj.position.z); else { g.stick(0, 0); n += 9; } });
    }
    if (deep && !R.at) for (const a of R.acts.filter(a => a.kind === 'way' || a.kind === 'crypt').sort((a, b) => far(a, H) - far(b, H))) {
      const id = a.to.split('/')[0], was0 = took, t0 = R.t;
      if (under[id] || R.over || R.t > end || weary() || (Array.isArray(deep) && !deep.includes(id))) continue;
      if (a.kind === 'crypt' && !a.used) { if (!R.bag.keys.includes('crypt')) R.bag.keys.push('crypt'); let n = 0; while (!a.used && n++ < 1500 && !R.over) step(() => { if (R.action) { g.stick(0, 0); return; } if (far(a, H) < a.reach * 0.85) { g.stick(0, 0); g.act(); } else walkTo(a.x, a.z); }); }
      const floors = delve(a.to, end);
      under[id] = {took: Math.round(took - was0), t: Math.round(R.t - t0), done: R.cleared.includes(id)};
      if (floors) log.push(...floors); else log.push(id + ' not reached');
    }
    const gone = spent();
    if (home) climb();
    if (home && !R.over) { const t0 = R.t; while (!R.over && R.t - t0 < 90) step(() => { if (R.action) { g.stick(0, 0); return; } if (far(R.exit, H) > 1.6) walkTo(R.exit.x, R.exit.z); else { g.stick(0, 0); g.act(); } }); }
    g.stick(0, 0);
    return {log, under, top: Math.round(top), took: Math.round(took), low: Math.round(low), max: R.st.maxHp, time: Math.round(R.t), clear: gone.t, carved: R.carved, stage: R.night.stage, sent: R.night.sent, fell, home: R.over && R.hp > 0, from, why: weary(), lost,
      left: R.enemies.map(e => e.kind + ':' + e.state).join(' ')};
  };
};
