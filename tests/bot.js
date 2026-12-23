window.runBot = function (opts) {
  const g = window.game, R = g.R, H = g.hero;
  const skill = opts.skill ?? 0.6;
  const decided = new Map();
  let target = null, stuck = 0, lastX = 0, lastZ = 0, side = 1, sideT = 0;
  const awake = e => !['sleep', 'guard', 'patrol', 'return'].includes(e.state);
  function closeCards() {
    const c = document.getElementById('card');
    for (let i = 0; i < 4 && !c.hidden; i++) (document.getElementById('cardok') || document.getElementById('keepit')).click();
  }
  function walkTo(x, z, mag = 1) {
    let dx = x - H.x, dz = z - H.z; const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l;
    if (sideT > 0) { sideT -= 1 / 30; const t = dx; dx = -dz * side; dz = t * side; }
    g.stick(dx * mag, dz * mag);
  }
  function threatLunge() {
    if (R.charges < 1) return;
    for (const e of R.enemies) {
      if (e.state !== 'windup' || e.t < e.windup * 0.55) continue;
      let d = decided.get(e);
      if (!d || d.t > e.t) { d = {go: Math.random() < skill, t: e.t}; decided.set(e, d); }
      d.t = e.t;
      if (!d.go) continue;
      const dx = H.x - e.x, dz = H.z - e.z, dist = Math.hypot(dx, dz);
      let hit = false;
      if (e.type === 'arc') hit = dist < e.k.reach + 0.6;
      else if (e.type === 'slam') hit = Math.hypot(H.x - (e.x + e.dir.x * 1.6), H.z - (e.z + e.dir.z * 1.6)) < e.k.radius + 0.3;
      else if (e.type === 'dash') { const u = dx * e.dir.x + dz * e.dir.z, v = Math.abs(dx * e.dir.z - dz * e.dir.x); hit = u > 0 && u < (e.len || 5) + 1 && v < 1.6; }
      if (hit) { if (e.type === 'dash') g.lunge(-e.dir.z, e.dir.x); else g.lunge(dx / (dist || 1), dz / (dist || 1)); d.go = false; return; }
    }
    for (const o of R.orbs) if (Math.hypot(o.m.position.x - H.x, o.m.position.z - H.z) < 2.2 && Math.random() < skill * 0.25) { g.lunge(-o.vz, o.vx); return; }
  }
  // when each ability is worth using, given the waking dead and how far off they are
  const crowd = (list, r) => list.filter(o => o.d < r).length + 2 * list.filter(o => o.d < r && o.e.k.weight > 2).length;
  const USE = {
    spin: l => crowd(l, R.st.reach + 0.8) >= 2, splinter: l => crowd(l, 5) >= 1, flare: l => crowd(l, 5) >= 2,
    oil: l => crowd(l, 6) >= 2, hands: l => crowd(l, 6) >= 2, ward: l => crowd(l, 4) >= 2,
  };
  function useArts() {
    const list = R.enemies.filter(awake).map(e => ({e, d: Math.hypot(e.x - H.x, e.z - H.z)}));
    if (!list.length || !g.cast) return;
    for (const i of [0, 1]) { const id = g.G.save.slots[i]; if (id && !(R.arts.cd[id] > 0) && USE[id](list) && Math.random() < skill * 0.15) g.cast(i); }
  }
  return function (center, radius, seconds) {
    const t0 = R.t, carved0 = R.carved;
    let low = R.hp, took = 0, was = R.hp;
    for (let i = 0; i < seconds * 30; i++) {
      closeCards();
      if (R.over) break;
      low = Math.min(low, R.hp);
      took += Math.max(0, was - R.hp); was = R.hp;
      const here = R.enemies.filter(e => Math.hypot(e.x - center[0], e.z - center[1]) < radius || (awake(e) && Math.hypot(e.x - H.x, e.z - H.z) < 14));
      if (R.hp < R.st.maxHp * 0.4) g.drink();
      threatLunge();
      useArts();
      let goal = null;
      if (here.length) {
        here.sort((a, b) => (awake(b) - awake(a)) || (Math.hypot(a.x - H.x, a.z - H.z) - Math.hypot(b.x - H.x, b.z - H.z)));
        const e = here[0], d = Math.hypot(e.x - H.x, e.z - H.z);
        if (d > R.st.reach * 0.8) goal = [e.x, e.z]; else g.stick(0, 0);
      } else {
        const acts = R.acts.filter(a => !a.used && a.kind !== 'exit' && a.kind !== 'shrine' && Math.hypot(a.x - center[0], a.z - center[1]) < radius && !(a.kind === 'crypt' && !R.bag.keys.includes('crypt')));
        if (!acts.length) { if (!R.pickups.length) break; const p = R.pickups[0].obj.position; goal = [p.x, p.z]; }
        else {
          acts.sort((a, b) => Math.hypot(a.x - H.x, a.z - H.z) - Math.hypot(b.x - H.x, b.z - H.z));
          const a = acts[0], d = Math.hypot(a.x - H.x, a.z - H.z);
          if (R.action) g.stick(0, 0);
          else if (d < a.reach * 0.85) { g.stick(0, 0); g.act(); if (!R.action && stuck++ > 60) a.used = true; }
          else goal = [a.x, a.z];
        }
      }
      if (goal) {
        walkTo(goal[0], goal[1]);
        if (i % 15 === 0) { if (Math.hypot(H.x - lastX, H.z - lastZ) < 0.6 && !R.lunge) { sideT = 0.5; side = -side; stuck += 5; } lastX = H.x; lastZ = H.z; }
        if (stuck > 90) { g.warp(goal[0], goal[1] + 1.5); stuck = 0; }
      }
      g.step(1 / 30);
    }
    g.stick(0, 0);
    return {secs: +(R.t - t0).toFixed(0), took: Math.round(took), low: Math.round(low), hp: Math.round(R.hp), kills: R.carved - carved0, left: R.enemies.filter(e => Math.hypot(e.x - center[0], e.z - center[1]) < radius).length, over: R.over};
  };
};
