// A stand-in for a player: walks from place to place, fights what it meets, opens what it finds, then heads home.
// skill, 0 to 1: how often it answers a warning on the ground in time, lunges at the right moment and finishes a body.
window.runBot = function ({skill = 0.6} = {}) {
  const g = window.game, R = g.R, H = g.hero, chance = p => Math.random() < p;
  const standing = e => !['sleep', 'guard', 'patrol', 'return', 'seek', 'rounds', 'digging', 'rise', 'under', 'still', 'down', 'sink', 'burrow', 'burst', 'hidden'].includes(e.state);
  const far = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
  const seen = new Map(), bodies = new Map();   // what it has made up its mind about
  let way = null, wayTo = '', stuck = 0, lastX = 0, lastZ = 0, side = 1, sideT = 0, frame = 0, took = 0, low = 0, was = 0, fell = 0;
  const from = {};   // damage by what did it

  function closeCards() {
    const c = document.getElementById('card');
    for (let i = 0; i < 4 && !c.hidden; i++) (document.getElementById('cardok') || document.getElementById('keepit')).click();
  }
  /* ---------- walking ---------- */
  const cell = (x, z) => { const G = R.grid; return [Math.min(G.w - 1, Math.max(0, Math.floor(x - G.x0))), Math.min(G.h - 1, Math.max(0, Math.floor(z - G.z0)))]; };
  function plan(x, z) {   // steps to there from everywhere, around walls and water
    const G = R.grid, d = new Int16Array(G.w * G.h).fill(-1), [i, j] = cell(x, z), line = [j * G.w + i];
    d[line[0]] = 0;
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
    if (to) push(G.x0 + to[0] + 0.5 - H.x, G.z0 + to[1] + 0.5 - H.z); else push(x - H.x, z - H.z);
  }
  /* ---------- fighting ---------- */
  function inside(e, more) {   // would this blow land where it stands?
    const m = e.move, dx = H.x - e.x, dz = H.z - e.z, d = Math.hypot(dx, dz), along = dx * e.dir.x + dz * e.dir.z, off = Math.abs(dx * e.dir.z - dz * e.dir.x);
    if (m.how === 'arc') return d < m.reach + 0.3 + more && along / (d || 1) > Math.cos(m.wide + 0.25);
    if (m.how === 'dash') return along > 0 && along < m.len + 0.6 && off < 0.95 + e.k.girth + more;
    if (m.how === 'mark') return Math.hypot(H.x - e.at.x, H.z - e.at.z) < m.radius + 0.2 + more;
    if (m.how === 'slam') return Math.hypot(H.x - e.x - e.dir.x * m.ahead, H.z - e.z - e.dir.z * m.ahead) < m.radius + 0.2 + more;
    return false;
  }
  function dodge() {   // returns true while it is busy getting out of the way
    for (const e of R.enemies) {
      if (e.state !== 'windup' && e.state !== 'burst') continue;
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
    took += Math.max(0, was - R.hp);
    if (was - R.hp > 0.5) { const e = R.enemies.filter(e => standing(e) || e.state === 'burst').sort((a, b) => far(a, H) - far(b, H))[0], k = e ? e.kind : 'orb'; from[k] = Math.round((from[k] || 0) + was - R.hp); }
    low = Math.min(low, R.hp);
    if (R.spared) { R.spared = false; fell++; R.hp = R.st.maxHp; }   // it gets up and goes on, so the whole raid can be counted
    was = R.hp;
    if (R.over) return;
    if (R.hp < R.st.maxHp * 0.4) g.drink();
    const list = R.enemies.filter(e => standing(e) && far(e, H) < 11).map(e => ({e, d: far(e, H)})).sort((a, b) => a.d - b.d);
    if (!R.lunge && !dodge()) {
      if (list.length) {
        useArts(list);
        const {e, d} = list[0];
        if (R.charges > 1 && d < 4 && d > 1.2 && chance(skill * 0.05)) g.lunge(e.x - H.x, e.z - H.z);
        else if (d > R.st.reach * 0.8 + e.k.girth) walkTo(e.x, e.z); else g.stick(0, 0);
      } else {
        const body = R.enemies.find(e => { if (e.state !== 'down' || far(e, H) > 9) return false; if (!bodies.has(e)) bodies.set(e, chance(0.3 + 0.7 * skill)); return bodies.get(e); });
        if (body) { if (far(body, H) > 1.3) walkTo(body.x, body.z); else g.stick(0, 0); } else goal();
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
  const open = a => !a.used && a.kind !== 'exit' && a.kind !== 'shrine' && !(a.kind === 'crypt' && !R.bag.keys.includes('crypt')) && !a.skip;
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
  // the whole raid: every place, nearest first, then what is left over, then home
  return function ({seconds = 900, home = true} = {}) {
    took = fell = 0; was = low = R.hp;
    R.st.stubborn = true;
    const log = [], left = R.pois.slice(), end = R.t + seconds;
    const spent = () => ({t: Math.round(R.t), took: Math.round(took), hp: Math.round(R.hp), carved: R.carved, stage: R.night.stage});
    while (left.length && !R.over && R.t < end) {
      left.sort((a, b) => far(a, H) - far(b, H) + (a.id === 'crypt' || a.id === 'yard' ? 40 : 0) - (b.id === 'crypt' || b.id === 'yard' ? 40 : 0));   // the worst of it last
      const place = left.shift(), t0 = R.t, was0 = took, near = a => Math.hypot(a.x - place.x, a.z - place.z) < Math.max(8, place.r);
      let there = false, idle = 0;
      while (!R.over && R.t - t0 < 100 && idle < 12) step(() => {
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
    const gone = spent();
    if (home && !R.over) { const t0 = R.t; while (!R.over && R.t - t0 < 60) step(() => { if (R.action) { g.stick(0, 0); return; } if (far(R.exit, H) > 1.6) walkTo(R.exit.x, R.exit.z); else { g.stick(0, 0); g.act(); } }); }
    g.stick(0, 0);
    return {log, took: Math.round(took), low: Math.round(low), max: R.st.maxHp, time: Math.round(R.t), clear: gone.t, carved: R.carved, stage: R.night.stage, sent: R.night.sent, fell, home: R.over && R.hp > 0, from,
      left: R.enemies.map(e => e.kind + ':' + e.state).join(' ')};
  };
};
