"""The village: what can be built, what comes of it, who moves in, and how it grows.

    python village.py                  everything, one after another
    python village.py things works     only these parts: things, works, people, land, taps
"""
import asyncio, json, sys
from harness import *

HELP = '''async () => {
  const g = window.game, B = await import('./build.js'), V = await import('./village.js'), I = await import('./items.js'), F = await import('./floors.js'), C = await import('./core.js'), D = await import('./dead.js');
  const FRESH = JSON.stringify(g.G.save), T = window.T = {B, V, I, F, C, D};
  T.fresh = rich => { V.stopBuild(); Object.assign(g.G.save, JSON.parse(FRESH)); const s = g.G.save; s.raids = 5; s.seenHelp = true; for (const k in s.told) s.told[k] = 1; s.layout = JSON.parse(FRESH).layout.filter(i => B.BUILD_BY_ID[i.t].fixed); if (rich) T.rich(); g.village(); g.step(0.1); return s; };
  T.rich = (n = 9999) => { const s = g.G.save; s.silver = n; s.hearts = n; for (const k of ['t', 's', 'b', ...Object.keys(I.FINDS)]) s.mats[k] = n; for (const k in I.BURDENS) s.mats[k] = n ? 1 : 0; };
  T.have = () => { const s = g.G.save, out = {}; for (const k of ['t', 's', 'b', 'c', 'h', ...Object.keys(I.FINDS), ...Object.keys(I.BURDENS)]) out[k] = I.stock(k); return out; };
  T.diff = (a, b) => Object.fromEntries(Object.keys(a).filter(k => a[k] !== b[k]).map(k => [k, a[k] - b[k]]));
  // put one down on the first free spot. near: beside this one. room: that much must stay free around it
  T.put = (id, near, room = 0) => {
    if (!V.build.on) V.startBuild();
    V.beginNew(id); const gh = V.build.ghost; let ok = false;
    const at = near ? near : room ? {x: 0, z: V.WALL.z1 - 12} : {x: 0, z: 0}, big = {...gh.def, fp: gh.def.fp.map(n => n + room)};
    for (let r = near ? 1 : 0; r < 40 && !ok; r += 0.5) for (let a = 0; a < 6.28 && !ok; a += near ? 0.3 : 0.5) { gh.it.x = Math.round(2 * (at.x + Math.sin(a) * r)) / 2; gh.it.z = Math.round(2 * (at.z + Math.cos(a) * r)) / 2; ok = V.fits(gh.it, big, null) && (!near || B.beside(gh.it, near)); }
    if (!ok) { V.cancelGhost(); return null; }
    V.build.cam.x = gh.it.x; V.build.cam.z = gh.it.z; g.step(0.05);   // the game holds it where the camera looks
    const done = V.confirmGhost(); if (V.build.ghost) V.cancelGhost(); V.build.chain = null;
    return done ? g.G.save.layout[g.G.save.layout.length - 1] : null;
  };
  T.take = it => { V.pickItem(it); V.removeSelected(); };
  T.home = () => { V.stopBuild(); const out = B.whileAway(); g.village(); g.step(0.1); return out; };
  T.gives = () => B.total(B.villageGives());
}'''

async def start(p):
    b, pg, errs = await open_page(p, w=390, h=750, scale=1)
    ev = pg.evaluate
    await ev('window.game.manual(true)'); await pg.click('#enter', timeout=30000); await ev('window.game.step(0.3)')
    await ev(HELP)
    return b, pg, errs, ev

async def things(p):
    b, pg, errs, ev = await start(p)
    r = await ev('''() => { const T = window.T, {B, V} = T, g = window.game, s = T.fresh(true), out = {n: 0, unpaid: [], notBack: [], noRoom: [], looks: 0, bare: []};
      for (const d of B.BUILD) if (d.need) s.deep[d.need] = 1;
      V.startBuild();
      for (const d of B.BUILD.filter(d => !d.fixed)) { const was = T.have(), cost = B.priceOf(d), it = T.put(d.id); if (!it) { out.noRoom.push(d.id); T.rich(); continue; } out.n++;
        const paid = T.diff(was, T.have()); if (JSON.stringify(Object.entries(paid).sort()) !== JSON.stringify(Object.entries(cost).sort())) out.unpaid.push(d.id + ' ' + JSON.stringify(paid) + ' for ' + JSON.stringify(cost));
        V.pickItem(it); for (let i = 0; i <= (d.looks || []).length; i++) { V.nextLook(); g.render(); out.looks++; const e = V.itemList().find(e => e.it === it); if (!e || !e.obj.children.length) out.bare.push(d.id + ' ' + i); } if (it.v) out.bare.push(d.id + ' did not come round');
        T.take(it); const left = T.diff(was, T.have()); if (Object.keys(left).length) out.notBack.push(d.id + ' ' + JSON.stringify(left)); T.rich(); }
      V.stopBuild(); return out; }''')
    check('everything can be put down', not r['noRoom'] and r['n'] > 70, f'{r["n"]} things {r["noRoom"]}')
    check('it costs what it says', not r['unpaid'], str(r['unpaid'][:3]))
    check('and all of it comes back when it is taken away', not r['notBack'], str(r['notBack'][:3]))
    check('every look of everything has something to show', not r['bare'], f'{r["looks"]} looks {r["bare"][:4]}')
    r = await ev('''() => { const T = window.T, {B, F} = T, out = {ids: 0, bad: []}; const ids = new Set(); for (const d of B.BUILD) { if (ids.has(d.id)) out.bad.push('twice: ' + d.id); ids.add(d.id); for (const l of d.likes || []) if (!B.BUILD_BY_ID[l]) out.bad.push(d.id + ' likes ' + l); if (d.need && !F.DUNGEONS[d.need]) out.bad.push(d.id + ' needs ' + d.need); if (!d.fixed && !B.CATS.includes(d.cat)) out.bad.push(d.id + ' in ' + d.cat);
      for (const c of d.levels ? d.levels.map(l => l.cost) : [d.cost || {}]) for (const k in c) if (!'tsbch'.includes(k) && !T.I.FINDS[k] && !T.I.BURDENS[k]) out.bad.push(d.id + ' costs ' + k); } out.ids = ids.size;
      out.trophies = B.BUILD.filter(d => d.cat === 'Trophies').map(d => d.need).sort().join() === Object.keys(F.DUNGEONS).sort().join(); return out; }''')
    check('the list is sound: likes, costs and places all exist', not r['bad'], f'{r["ids"]} {r["bad"][:5]}')
    check('there is a trophy for every depth', r['trophies'])
    r = await ev('''() => { const T = window.T, {B, V, I} = T, s = T.fresh(true), out = {}; const d = B.BUILD_BY_ID.tr_crypt; out.before = B.mayBuild(d); s.deep.crypt = 1; out.after = B.mayBuild(d); const c = s.silver; T.put('tr_crypt'); out.paid = c - s.silver;
      const w = T.put('tavern'); out.one = !B.mayBuild(B.BUILD_BY_ID.tavern); V.pickItem(w); V.nextRoof(); out.roof = w.roof && w.roof !== s.roof; const seen = new Set([w.roof || s.roof]); for (let i = 0; i < 3; i++) { V.pickItem(w); V.nextRoof(); seen.add(w.roof || s.roof); } out.roofs = seen.size;
      const x = w.x, z = w.z; V.pickItem(w); V.moveSelected(); V.build.cam.x = x; V.build.cam.z = z; V.cancelGhost(); out.still = w.x === x && w.z === z; V.stopBuild(); return out; }''')
    check('a trophy has to be earned, and costs thirty silver to set up', not r['before'] and r['after'] and r['paid'] == 30, json.dumps(r))
    check('one of each work, each with a roof of its own', r['one'] and r['roof'] and r['roofs'] == 4 and r['still'], json.dumps(r))
    # a fence and a path keep coming, end to end, and each can be walked along or over
    r = await ev('''() => { const T = window.T, {V} = T, out = {}; for (const id of ['fence', 'stones', 'iron', 'wall']) { const s = T.fresh(true); s.layout = s.layout.filter(i => false); window.game.village(); V.startBuild({x: -8, z: 2}); V.beginNew(id); const at = []; for (let i = 0; i < 5; i++) { if (!V.build.ghost) break; window.game.step(0.05); const g = V.build.ghost.it; if (!V.confirmGhost()) break; at.push([g.x, g.z]); }
        const gaps = at.slice(1).map((p, i) => Math.hypot(p[0] - at[i][0], p[1] - at[i][1])); out[id] = [at.length, Math.min(...gaps).toFixed(1), Math.max(...gaps).toFixed(1)].join(' '); V.stopBuild(); } T.fresh(); return out; }''')
    check('fences, walls and paths keep coming end to end', all(v.startswith('5 ') and v.split()[1] == v.split()[2] for v in r.values()), json.dumps(r))
    r = await ev('''() => { const T = window.T, {B, V} = T, g = window.game; T.fresh(true); for (const d of B.BUILD) if (d.need) g.G.save.deep[d.need] = 1; const all = B.BUILD.filter(d => !d.fixed && d.cat !== 'Homes'), run = () => { for (const d of all) { const it = T.put(d.id); if (it) { g.render(); T.take(it); T.rich(); } } V.stopBuild(); g.village(); g.step(0.1); g.render(); const m = T.C.renderer.info.memory; return [m.geometries, m.textures]; }; run(); const a = run(), b = run(), c = run(); return [a, b, c]; }''')
    check('putting up and taking down leaves nothing in memory', r[2][0] <= r[0][0] + 1 and r[2][1] <= r[0][1] + 1, str(r))
    report(errs); await b.close()

async def works(p):
    b, pg, errs, ev = await start(p)
    r = await ev('''() => { const T = window.T, {B, V, I} = T, out = []; for (const d of B.BUILD.filter(d => d.levels)) { T.fresh(true); const it = T.put(d.id), o = {id: d.id, first: [it.lv, it.wip], none: Object.keys(T.gives()).length, lv: [], parts: [], poor: false, worse: []}; let last = {};
        for (let l = 1; l <= 3; l++) { const back = T.home(); const now = g(); o.lv.push(it.wip ? 0 : it.lv); o.parts.push(B.partsOf(d, it).length); if (back.done.length !== 1) o.worse.push('told ' + back.done); for (const k in last) if (!(now[k] >= last[k])) o.worse.push(l + ' ' + k); last = now;
          if (l < 3) { const was = T.have(), cost = B.nextCost(it); T.rich(0); o.poor = o.poor || V.raise(it); T.rich(); const paid = T.have(); if (!V.raise(it)) o.worse.push('not raised'); if (JSON.stringify(Object.entries(T.diff(paid, T.have())).sort()) !== JSON.stringify(Object.entries(cost).sort())) o.worse.push('paid ' + JSON.stringify(T.diff(paid, T.have()))); if (V.raise(it)) o.worse.push('twice at once'); const mid = g(); if (JSON.stringify(mid) !== JSON.stringify(last)) o.worse.push('too soon'); T.rich(); } }
        o.top = B.nextCost(it); o.gives = last; out.push(o); function g() { return T.gives(); } } return out; }''')
    check('a new work is scaffolding, and gives nothing yet', all(o['first'] == [0, 1] and o['none'] == 0 for o in r), f'{len(r)} works')
    check('it stands when you are home again, and so does every level after', all(o['lv'] == [1, 2, 3] for o in r), str([(o['id'], o['lv']) for o in r if o['lv'] != [1, 2, 3]]))
    check('each level gives more, costs what it says and cannot be had for nothing', not any(o['worse'] or o['poor'] for o in r), str([(o['id'], o['worse'], o['poor']) for o in r if o['worse'] or o['poor']][:3]))
    check('and shows', all(o['parts'][0] < o['parts'][1] < o['parts'][2] for o in r), str([(o['id'], o['parts']) for o in r if not o['parts'][0] < o['parts'][1] < o['parts'][2]]))
    check('three levels, no more', all(o['top'] is None for o in r))
    print('    all twelve, top level:', json.dumps({o['id']: o['gives'] for o in r})[:600])
    # looting for the village: past the first level, everything wants something that has to be brought home from out there
    r = await ev('''() => { const {B, I, F} = window.T, out = {}; for (const d of B.BUILD.filter(d => d.levels)) out[d.id] = d.levels.map(l => Object.keys(l.cost).filter(k => I.FINDS[k] || I.BURDENS[k])); const from = new Set(Object.values(F.DUNGEONS).map(d => d.big).filter(Boolean)); out.big = Object.keys(I.BURDENS).every(k => from.has(k)); return out; }''')
    big = r.pop('big')
    check('from the second level on, every work wants something found out there', all(v[1] and v[2] for v in r.values()), json.dumps(r)[:300])
    check('and every heavy thing lies at the bottom of some depth', big)
    # neighbours
    r = await ev('''() => { const T = window.T, {B, V} = T, out = {bad: []}; for (const d of B.BUILD.filter(d => d.likes)) { T.fresh(true); let it = B.placed(d.id)[0]; if (!it) { it = T.put(d.id); T.home(); } const key = Object.keys(d.each)[0], base = T.gives()[key] || 0; T.B.BUILD_BY_ID[d.likes[0]].levels && 0;
        const like = d.likes.find(l => !B.BUILD_BY_ID[l].levels && !B.BUILD_BY_ID[l].fixed), own = B.givesOf(it).length, n = T.put(like, it); if (!n) { out.bad.push(d.id + ': no room beside'); continue; } const one = B.givesOf(it).length; const m = T.put(like, it), two = B.givesOf(it).length; if (m) T.take(m); T.take(n); const none = B.givesOf(it).length; V.stopBuild(); if (one !== own + 1 || (m && two !== one) || none !== own) out.bad.push([d.id, like, own, one, two, none].join(' ')); } return out; }''')
    check('each building is better for what it likes beside it, once for each kind', not r['bad'], str(r['bad'][:4]))
    # the plan: what it lacks is known, and it is over once it is built
    r = await ev('''() => { const T = window.T, {B, V, I} = T, s = T.fresh(), out = {}; s.mats.t = 5; s.plan = {t: 'tavern', lv: 1}; out.name = B.planName(); out.lacks = Object.fromEntries(B.lacking(B.planCost())); T.rich(); const it = T.put('tavern'); out.over = [s.plan, B.planCost({t: 'tavern', lv: 1})]; T.home(); s.plan = {t: 'tavern', lv: 2}; out.next = B.planName(); s.plan = {land: 'w'}; out.land = B.planName(); s.plan = {up: 'smith'}; out.up = B.planName();
        s.plan = {t: 'tavern', lv: 2}; V.raise(it); out.raised = s.plan; s.plan = {t: 'cottage', lv: 1}; T.put('cottage'); out.put = s.plan; s.plan = {land: 'w'}; V.stopBuild(); V.widen('w'); out.wide = s.plan; s.plan = {land: 'e'}; T.put('barrels'); out.other = s.plan; s.plan = null; return out; }''')
    check('a plan knows what it still needs', r['lacks'] == {'t': 15, 's': 8} and r['name'] == 'Tavern' and r['next'] == 'Tavern, level 2' and 'west' in r['land'] and r['up'], json.dumps(r))
    check('and is over the moment it is built, raised or paid for', r['over'] == [None, None] and r['raised'] is None and r['put'] is None and r['wide'] is None and r['other'] == {'land': 'e'}, json.dumps(r))
    # what the village gives reaches the carver
    r = await ev('''() => { const T = window.T, {B, I} = T; T.fresh(true); const a = I.stats(I.wornGear()); for (const id of ['tavern', 'windmill', 'store', 'yard', 'shrine', 'chandler', 'garden', 'watch']) T.put(id); T.home(); const b = I.stats(I.wornGear()); T.fresh(); return {hp: [a.maxHp, b.maxHp], carry: [a.capacity, b.capacity], lunge: [a.lungeDmg, b.lungeDmg], luck: [a.luck, b.luck], light: [a.light, b.light], tonics: [a.tonics, b.tonics], scout: [a.scout || 0, b.scout || 0]}; }''')
    check('what the works give, the carver has', all(v[1] > v[0] for v in r.values()), json.dumps(r))
    report(errs); await b.close()

async def people(p):
    b, pg, errs, ev = await start(p)
    r = await ev('''() => { const T = window.T, {B, V, I} = T, s = T.fresh(true), out = {}; s.freed.maud = 1; s.freed.edda = 1; out.none = [B.housed('maud'), B.beds()]; T.put('tent'); out.one = [B.housed('maud'), B.housed('edda')]; T.put('tavern'); T.put('mason'); T.home(); const base = T.gives(); out.wait = T.B.whileAway().waiting; T.put('cottage'); out.both = [B.housed('maud'), B.housed('edda')]; const more = T.gives(); out.cheap = [base.cheap || 0, more.cheap || 0]; const d = B.BUILD_BY_ID.longhouse; out.price = [d.cost.t, B.priceOf(d).t];
      window.game.village(); out.about = V.folkList().map(f => f.id); return out; }''')
    check('whoever you brought home needs a bed, first come first served', r['none'] == [False, 0] and r['one'] == [True, False] and r['both'] == [True, True] and r['wait'] == ['edda'], json.dumps(r))
    check('and then runs a work: with Edda there, building is cheaper', r['cheap'][0] == 0 and r['cheap'][1] >= 0.25 and r['price'][1] < r['price'][0], json.dumps(r['cheap'] + r['price']))
    check('they walk about the village', 'maud' in r['about'] and 'edda' in r['about'], str(r['about']))
    r = await ev('''() => { const T = window.T, {B} = T, s = T.fresh(), out = {came: 0, hands: []}; T.rich(); T.put('rowhouse'); T.put('longhouse'); T.put('longhouse'); T.put('longhouse'); T.rich(0); for (let i = 0; i < 14; i++) { s.raids++; const was = s.mats.t + s.mats.s + s.mats.b, b = T.home(); out.came += b.came; out.hands.push(s.mats.t + s.mats.s + s.mats.b - was); } out.n = B.hands(); out.beds = B.beds(); return out; }''')
    check('strangers move in, one after each raid, ten at most', r['n'] == 10 and r['came'] == 10 and r['beds'] == 14, json.dumps(r))
    check('and each brings home something every time', r['hands'][-1] == 10 and r['hands'][0] <= 1, str(r['hands']))
    # the people themselves: every panel opens, says something, and none of it runs off the screen
    r = await ev('''() => { const T = window.T, g = window.game, s = T.fresh(true), out = {bad: []}; for (const id of T.B.FREED) s.freed[id] = 1; T.put('rowhouse'); T.put('longhouse'); g.village(); g.step(0.2);
      for (const f of T.V.folkList()) { g.folk(f.id); g.step(0.05); const p = document.getElementById('panel'); const title = p.querySelector('h1, h2, .title') ; const wide = [...p.querySelectorAll('*')].some(e => e.getBoundingClientRect().right > innerWidth + 1); if (p.hidden || wide || p.textContent.length < 40) out.bad.push(f.id + (wide ? ' too wide' : ' empty')); const close = document.getElementById('pclose') || [...p.querySelectorAll('button')].find(b => /Leave/.test(b.textContent)); close.click(); } out.n = T.V.folkList().length; return out; }''')
    check('everybody can be talked to', not r['bad'] and r['n'] >= 11, json.dumps(r))
    # to and from the stall and the forge
    r = await ev('''async () => { const T = window.T, g = window.game, {I} = T, s = T.fresh(), out = {}; const click = id => { const b = document.getElementById(id); if (!b || b.disabled) return false; b.click(); return true; }; s.silver = 0; s.hearts = 1; const a = I.makeGear('weapon', 'hatchet', 0, 0), b = I.makeGear('weapon', 'sword', 1, 1), c = I.makeGear('weapon', 'hatchet', 0, 0); for (const x of [a, b, c]) I.addGear(x);
      g.folk('tally'); out.worth = I.worth(b); click('sell-' + b.id); out.sold = s.silver === out.worth && !s.gear.some(x => x.id === b.id); const was = s.silver; click('sell-plain'); out.plain = s.silver > was && !s.gear.some(x => x.id === a.id || x.id === c.id); click('sell-heart'); out.heart = s.hearts === 0; click('buy-t'); out.bought = s.mats.t; document.getElementById('pclose').click();
      T.rich(); s.up.smith = 4; const w = I.makeGear('weapon', 'greataxe', 1, 1), lv = w.lv, line = I.gearLines(w)[0]; I.setWorn('weapon', w); I.addGear(w); g.folk('smith'); const cost = I.betterCost(w), had = T.have(); out.better = click('better-weapon'); out.lv = [lv, I.wornGear().weapon.lv]; out.line = [line, I.gearLines(I.wornGear().weapon)[0]]; out.paid = JSON.stringify(Object.entries(T.diff(had, T.have())).sort()) === JSON.stringify(Object.entries(cost).sort()); out.mk = JSON.stringify(cost); document.getElementById('pclose').click(); T.fresh(); return out; }''')
    check('the Tallyman buys what you do not need', r['sold'] and r['plain'] and r['heart'] and r['bought'] >= 10, json.dumps(r))
    # the Widow buries what is left of them. The next place, and only that, takes longer to wake
    q = await ev('''() => { const T = window.T, g = window.game, s = T.fresh(), R = g.R, out = {}, wakes = () => { const was = R.night.stir; for (const e of R.enemies.splice(0)) T.D.letGo(e); R.traps = []; g.step(12); return R.night.stir - was; };
      s.mats.b = 39; g.folk('widow'); out.poor = document.getElementById('bury').disabled; s.mats.b = 45; g.folk('widow'); document.getElementById('bury').click(); out.paid = [s.mats.b, s.rest]; document.getElementById('pclose') && document.getElementById('pclose').click(); g.gate(); out.gate = !!document.getElementById('resting');
      g.go('orchard', {omen: 'none', walker: null, grown: 0}); out.used = [s.rest, R.night.hush]; out.slow = wakes(); g.title(); document.getElementById('enter').click(); out.back = R.night.hush;
      g.village(); g.go('orchard', {omen: 'none', walker: null, grown: 0}); out.next = R.night.hush; out.usual = wakes(); g.village(); return out; }''')
    check('bones can be laid to rest, and the gate says so', q['poor'] and q['paid'] == [5, 1] and q['gate'], json.dumps(q))
    check('the next place takes a quarter longer to wake, also after a break, and only that one', q['used'] == [0, 0.25] and q['back'] == 0.25 and q['next'] == 0 and 0.7 < q['slow'] / q['usual'] < 0.8, json.dumps(q))
    check('the smith makes the weapon you are fond of better', r['better'] and r['lv'] == [1, 2] and r['line'][0] != r['line'][1] and r['paid'], json.dumps({k: r[k] for k in ('lv', 'line', 'mk')}))
    report(errs); await b.close()

async def land(p):
    b, pg, errs, ev = await start(p)
    r = await ev('''() => { const T = window.T, {B, V} = T, g = window.game, s = T.fresh(true), out = {steps: [], bad: []}; T.put('tavern'); T.put('cottage'); T.home(); const things = JSON.stringify(s.layout), gate = [0, -16];
      for (const side of 'wesweswes') { const w = {...V.WALL}, cost = B.landCost(side), had = T.have(); if (!V.widen(side)) { out.bad.push('no ' + side); continue; } const paid = T.diff(had, T.have()); if (JSON.stringify(Object.entries(paid).sort()) !== JSON.stringify(Object.entries(cost).sort())) out.bad.push('paid ' + JSON.stringify(paid)); const n = V.WALL; const moved = side === 'w' ? w.x0 - n.x0 : side === 'e' ? n.x1 - w.x1 : n.z1 - w.z1; if (moved !== 7 || n.z0 !== w.z0) out.bad.push(side + ' moved ' + moved); out.steps.push(cost.t); g.step(0.2); g.render(); T.rich();
        const far = side === 'w' ? {x: n.x0 + 4, z: 2} : side === 'e' ? {x: n.x1 - 4, z: 2} : {x: 0, z: n.z1 - 4}; if (!V.fits({t: 'lantern', x: far.x, z: far.z, r: 0}, B.BUILD_BY_ID.lantern, null)) out.bad.push('cannot build out there: ' + side); g.warp(far.x, far.z); g.step(0.2); if (Math.hypot(g.hero.x - far.x, g.hero.z - far.z) > 1) out.bad.push('cannot walk out there: ' + side); }
      out.more = ['w', 'e', 's'].map(k => B.landCost(k)); out.refused = V.widen('w'); out.same = JSON.stringify(s.layout) === things; out.walls = V.WALL; g.warp(0, -13.6); g.step(0.1); out.gate = V.nearby() && V.nearby().kind; return out; }''')
    check('the wall can be moved out nine times, seven steps each', not r['bad'] and len(r['steps']) == 9, str(r['bad'][:4]))
    check('each time it costs more, and then there is an end to it', r['steps'] == sorted(set(r['steps'])) and r['more'] == [None, None, None] and not r['refused'], str(r['steps']))
    check('nothing in the village has moved, and the gate is where it was', r['same'] and r['gate'] == 'gate', str(r['walls']))
    # a full village: everything is there, everybody can be reached on foot, and nobody is walled in
    r = await ev('''() => { const T = window.T, {B, V, C} = T, g = window.game, s = g.G.save, out = {put: 0, no: []}; for (const d of B.BUILD) if (d.need) s.deep[d.need] = 1; for (const id of B.FREED) s.freed[id] = 1;
      for (const d of B.BUILD.filter(d => !d.fixed && !B.placed(d.id).length)) { T.rich(); if (T.put(d.id, null, d.solid === false ? 0.01 : 1)) out.put++; else out.no.push(d.id); } for (let i = 0; i < 6; i++) { T.rich(); T.put('longhouse', null, 1); } T.home(); T.rich();
      const W = V.WALL, G = 0.5, w = Math.ceil((W.x1 - W.x0) / G), h = Math.ceil((W.z1 - W.z0) / G), hit = V.solidsNow(), free = new Uint8Array(w * h); for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const p = {x: W.x0 + (i + 0.5) * G, z: W.z0 + (j + 0.5) * G}, x = p.x, z = p.z; C.pushOut(p, 0.42, hit); if (Math.hypot(p.x - x, p.z - z) < 0.02 && x > W.x0 + 1 && x < W.x1 - 1 && z < W.z1 - 1 && z > W.z0 + 1) free[j * w + i] = 1; }
      const from = Math.floor((-12.5 - W.z0) / G) * w + Math.floor((0 - W.x0) / G), seen = new Uint8Array(w * h), todo = [from]; seen[from] = 1; while (todo.length) { const n = todo.pop(); for (const m of [n - 1, n + 1, n - w, n + w]) if (m >= 0 && m < w * h && free[m] && !seen[m]) { seen[m] = 1; todo.push(m); } }
      const reach = (x, z, d) => { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) if (seen[j * w + i] && Math.hypot(W.x0 + (i + 0.5) * G - x, W.z0 + (j + 0.5) * G - z) < d) return true; return false; };
      out.far = V.folkList().filter(f => !reach(f.x, f.z, 2.2)).map(f => f.id); out.folk = V.folkList().length; out.things = s.layout.length; g.warp(0, 6); g.step(0.5); g.render(); const i = C.renderer.info; out.draw = [i.render.calls, i.render.triangles, i.memory.geometries, i.memory.textures]; return out; }''')
    check('there is room for one of everything', not r['no'], f'{r["put"]} more, {r["things"]} in all {r["no"]}')
    check('and everybody can still be reached on foot', not r['far'] and r['folk'] >= 11, f'{r["folk"]} {r["far"]}')
    check('a full village is still light enough for a phone', r['draw'][0] < 900 and r['draw'][1] < 900000, str(r['draw']))
    await pg.screenshot(path=f'{SHOTS}/v_full.png')
    r = await ev('''() => { const g = window.game, C = window.T.C, m = () => { const i = C.renderer.info.memory; return [i.geometries, i.textures]; }, out = []; for (let k = 0; k < 20; k++) { g.go('orchard', {seed: 7, omen: 'none', walker: null}); g.step(0.2); g.render(); g.village(); g.step(0.2); g.render(); out.push(m()); } return out; }''')
    check('leaving and coming home leaves nothing in memory', r[19][0] - r[9][0] < 10 and r[19][1] <= r[9][1], str(r[9:]))   # a model is kept once it has been seen, so it still rises now and then
    report(errs); await b.close()

async def taps(p):   # by hand, on the screen
    b, pg, errs, ev = await start(p)
    step = lambda s=0.2: ev(f'window.game.step({s}); window.game.render()')
    fits = '''sel => { const r = document.querySelector(sel).getBoundingClientRect(); return r.left >= -1 && r.right <= innerWidth + 1 && r.bottom <= innerHeight + 1 && r.height > 30; }'''
    await ev('window.T.fresh(true)'); await step()
    await pg.click('#buildbtn'); await step()
    check('the tray opens', await ev('!document.getElementById("tray").hidden && window.T.V.build.on'))
    seen, wide = {}, []
    for cat in await ev('window.T.B.CATS'):
        await pg.click(f'#tab-{cat}'); await step(0.05)
        seen[cat] = await ev('document.querySelectorAll("#tray .item").length'); await pg.screenshot(path=f'{SHOTS}/v_{cat.lower()}.png')
        if await ev('[...document.querySelectorAll("#tray button:not(.item)")].filter(b => !b.closest(".tabs")).some(b => { const r = b.getBoundingClientRect(); return r.right > innerWidth + 1 || r.bottom > innerHeight + 1 || r.height < 34; })'): wide.append(cat)
    check('ten pages of things, and every one has a picture', len(seen) == 10 and all(seen.values()) and not await ev('[...document.querySelectorAll("#tray .item img")].some(i => !i.naturalWidth)'), json.dumps(seen))
    check('every button of the tray is on the screen and large enough', not wide, str(wide))
    await pg.click('#tab-Works'); await pg.click('#build-tavern'); await step()
    tip = await ev('document.getElementById("tip").textContent'); await pg.screenshot(path=f'{SHOTS}/v_ghost.png')
    check('what you are about to build says what it does and costs', 'silver' in tip.lower() and 'timber' in tip.lower(), tip)
    await pg.click('#bturn'); await step(); await pg.click('#bplace'); await step()
    check('placed by hand, scaffolding first', await ev('(it => it && it.lv === 0 && it.wip === 1)(window.game.G.save.layout.find(i => i.t === "tavern"))'))
    await ev('window.T.home()'); await step(); await pg.click('#buildbtn'); await step(); await pg.click('#tab-Yard'); await pg.click('#build-bench'); await step()
    r = await ev('''() => { const T = window.T, it = T.B.placed('tavern')[0], G = T.V.build.ghost; for (let r = 1; r < 9; r += 0.25) for (let a = 0; a < 6.28; a += 0.3) { G.it.x = Math.round(2 * (it.x + Math.sin(a) * r)) / 2; G.it.z = Math.round(2 * (it.z + Math.cos(a) * r)) / 2; if (T.V.fits(G.it, G.def, null) && T.B.beside(G.it, it)) { T.V.build.cam.x = G.it.x; T.V.build.cam.z = G.it.z; return true; } } return false; }''')
    await step(0.4)
    tip = await ev('document.getElementById("tip").textContent'); await pg.screenshot(path=f'{SHOTS}/v_beside.png')
    check('beside the tavern a bench says that it does it good', r and 'Tavern is glad of it' in tip, tip)
    await pg.click('#bplace'); await step(); await ev('window.T.V.pickItem(window.T.B.placed("tavern")[0]); import("./tray.js").then(m => m.renderTray())'); await step()
    await pg.screenshot(path=f'{SHOTS}/v_chosen.png')
    head = await ev('document.getElementById("buildhead").textContent'); await pg.click('#braise'); await step()
    check('tapped, it can be raised', head == 'Tavern, level 1' and await ev('window.T.B.placed("tavern")[0].wip === 2'), head)
    await pg.screenshot(path=f'{SHOTS}/v_raising.png')
    await pg.click('#bback'); await step(); await pg.click('#tab-Land'); await step(0.05); await pg.click('#build-land-w'); await step(0.3); await pg.screenshot(path=f'{SHOTS}/v_land.png')
    check('and the wall moved', await ev('window.game.G.save.land.w === 1'))
    # taking away what took long to raise is asked about, once, and only for the one you meant
    await ev('window.T.put("shrine")'); await step()
    ask = 'id => { const it = window.T.B.placed(id)[0]; it.lv = 2; delete it.wip; window.T.V.pickItem(it); return import("./tray.js").then(m => { m.renderTray(); return document.getElementById("bremove").textContent; }); }'
    said = [await ev(ask, 'shrine')]; await pg.click('#bremove'); await step(0.05); said.append(await pg.inner_text('#bremove'))
    said.append(await ev(ask, 'tavern')); await pg.click('#bremove'); await step(0.05); await pg.click('#bpaint'); await step(0.05); said.append(await pg.inner_text('#bremove'))
    left = await ev('window.T.B.placed("shrine").length + window.T.B.placed("tavern").length'); await ev(ask, 'shrine'); await pg.click('#bremove'); await step(0.05); await pg.click('#bremove'); await step(0.05)
    check('what took long to raise is only taken away if you say so twice', said == ['Remove', 'Sure?', 'Remove', 'Remove'] and left == 2 and await ev('window.T.B.placed("shrine").length === 0 && window.T.B.placed("tavern").length === 1'), str([said, left]))
    await ev('Object.assign(window.T.B.placed("tavern")[0], {lv: 1, wip: 2})')
    # poor: it says what is missing and where that lies, and can be saved for
    await ev('window.T.rich(0)'); await pg.click('#tab-Works'); await step(0.05); await pg.click('#build-chandler'); await step(0.05); await pg.screenshot(path=f'{SHOTS}/v_poor.png')
    say = await ev('document.getElementById("bonus").textContent'); await pg.click('#bpin'); await step(0.05)
    check('what you cannot pay for tells you what is missing and where to look', 'You still need' in say and 'wax' in say.lower() and '. ' in say, say)
    check('and can be saved for', await ev('(p => p && p.t === "chandler" && p.lv === 1)(window.game.G.save.plan)'))
    await pg.click('#bdone'); await step(0.3); await ev('window.game.gate()'); await step(0.1); await pg.screenshot(path=f'{SHOTS}/v_gate.png')
    say = await ev('(document.getElementById("saving") || {}).textContent || ""')
    check('the gate remembers it', 'Chandlery' in say, say)
    await ev('document.getElementById("pclose").click()'); await step()
    # a work of yours, looked at on foot
    r = await ev('''() => { const T = window.T, g = window.game, it = T.B.placed('tavern')[0], d = T.B.BUILD_BY_ID.tavern; T.rich(); for (let a = 0; a < 6.3; a += 0.4) { g.warp(it.x + Math.sin(a) * 2.9, it.z + Math.cos(a) * 2.9); g.step(0.1); const n = T.V.nearby(); if (n && n.kind === 'work' && n.it === it) return true; } return false; }''')
    await pg.click('#act'); await step(); await pg.screenshot(path=f'{SHOTS}/v_work.png')
    check('on foot you can look at a work', r and await ev('/level 1 of 3/.test(document.getElementById("panel").textContent)'))
    report(errs); await b.close()

async def main():
    parts = {'things': things, 'works': works, 'people': people, 'land': land, 'taps': taps}
    async with async_playwright() as p:
        for name in sys.argv[1:] or parts: await parts[name](p)
asyncio.run(main())
finish()
