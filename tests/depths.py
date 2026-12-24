"""What lies under the places: every floor of every depth, who keeps it, who is still alive in it, and the ways in and out.

    python depths.py                       everything, one after another
    python depths.py orchard chapel        only what lies under these
    python depths.py rules                 followers, locks, the horn, the later hours, the names and the odd raid
    python depths.py corners               nobody is safe behind the corner of a wall, in a niche or anywhere else
"""
import asyncio, json, sys
from harness import *

AREAS = ['orchard', 'chapel', 'mill', 'quarry', 'lowmere', 'barrows']
HELP = '''async () => {
  const g = window.game, F = await import('./floors.js'), D = await import('./dead.js'), C = await import('./core.js'), Raid = await import('./raid.js'), I = await import('./items.js'), B = await import('./build.js'), Q = await import('./kinds.js');
  const FRESH = JSON.stringify(g.G.save), T = window.T = {F, D, I, B, Raid, first: Q.NAMES_AT[0][0]};
  T.fresh = () => { Object.assign(g.G.save, JSON.parse(FRESH)); const s = g.G.save; s.raids = 5; s.seenHelp = true; for (const k in s.unlocked) s.unlocked[k] = true; s.scenes = {}; s.told = {}; return s; };
  T.shut = () => { for (let i = 0; i < 6 && !document.getElementById('card').hidden; i++) (document.getElementById('cardok') || document.getElementById('notnow') || document.getElementById('keepit')).click(); };
  T.go = (area, force) => { g.go(area, {omen: 'none', walker: null, grown: 0, ...force}); g.step(0.2); g.R.st.maxHp = g.R.hp = 1e6; };
  T.empty = () => { for (const e of g.R.enemies.splice(0)) D.letGo(e); g.R.after = []; g.R.traps = []; };
  // is there a way on foot from where the carver stands? doors: as if every door were open
  T.reaches = doors => {
    const R = g.R, was = R.acts.filter(a => (a.kind === 'door' || a.kind === 'crack') && !a.used);
    if (doors) { for (const a of was) a.col.off = true; D.survey(); }
    const steps = D.stepsTo(g.hero.x, g.hero.z), G = R.grid, near = (x, z) => { for (let r = 0; r < 4; r++) for (let a = -r; a <= r; a++) for (let b = -r; b <= r; b++) { const n = D.square(x + a, z + b); if (steps[n] >= 0) return true; } return false; };
    const lost = [...R.acts.map(a => [a.kind, a.x, a.z]), ...R.enemies.map(e => [e.kind, e.x, e.z])].filter(o => !near(o[1], o[2])).map(o => o[0]);
    if (doors) { for (const a of was) delete a.col.off; D.survey(); }
    return lost;
  };
  T.under = (id, n) => { for (let i = 1; i <= n; i++) { g.down(id + '/' + i); g.step(0.1); } };   // floor by floor, as on foot
  T.leave = () => { g.R.wentOut = true; const e = g.R.acts.find(a => a.kind === 'exit'); g.warp(e.x - g.R.door.out[0] * 1.2, e.z - g.R.door.out[1] * 1.2); g.step(0.1); g.R.action = null; g.act(); for (let i = 0; i < 50 && !g.R.over; i++) g.step(0.1); T.end = g.R.result; g.step(3); };
  T.do = (a, secs) => { g.warp(a.x, a.z + 0.9); g.step(0.1); g.R.action = null; g.act(); g.step(secs ?? a.time + 0.8); T.shut(); };
  T.inside = () => g.R.enemies.filter(e => { const p = {x: e.x, z: e.z}; C.pushOut(p, 0.4, g.R.colliders.filter(c => !c.off)); return Math.hypot(p.x - e.x, p.z - e.z) > 0.2; }).map(e => (g.R.at || g.R.id) + ' ' + e.kind);   // who stands in a wall or a stone
  T.act = kind => g.R.acts.find(a => a.kind === kind && !a.used);
  T.look = () => ({at: g.R.at, x: g.hero.x, z: g.hero.z});
}'''

async def start(p):
    b, pg, errs = await open_page(p, w=390, h=750, scale=0.5)
    ev = pg.evaluate
    await ev('window.game.manual(true)'); await pg.click('#enter', timeout=30000); await ev('window.game.step(0.3)')
    await ev(HELP)
    return b, pg, errs, ev

def under(area):
    async def part(p):
        b, pg, errs, ev = await start(p)
        depths = await ev('area => window.T.F.under(area).map(d => ({id: d.id, floors: d.floors.length, main: !!d.main, who: d.who, big: d.big, key: d.key, guard: d.guard.name, twin: d.guard.twin, note: d.note}))', area)
        check(f'{area}: three depths, one of them the way on', len(depths) == 3 and sum(d['main'] for d in depths) == 1, ', '.join(d['id'] for d in depths))
        for d in depths:
            # down, floor by floor, three nights each. Everything on them can be reached, and there is always a way back
            r = await ev('''([area, d]) => { const T = window.T, g = window.game, out = {lost: [], floors: [], guards: [], freed: 0, up: [], dead: [], inside: []};
              for (let night = 0; night < 3; night++) {
                T.fresh(); g.go(area, {omen: 'none', walker: null, grown: 0}); out.inside.push(...T.inside()); T.go(area);
                for (let n = 1; n <= d.floors; n++) {
                  g.down(d.id + '/' + n); out.inside.push(...T.inside()); g.step(0.1);
                  const R = g.R;
                  if (R.at !== d.id + '/' + n) out.lost.push('not there: ' + n);
                  out.lost.push(...T.reaches(true).map(k => n + ' ' + k));
                  out.floors.push(R.acts.length + ':' + R.enemies.length);
                  const ways = R.acts.filter(a => a.kind === 'way').map(a => a.to).sort().join(' '), want = [n > 1 ? d.id + '/' + (n - 1) : '', n < d.floors ? d.id + '/' + (n + 1) : ''].sort().join(' ');
                  if (ways !== want) out.up.push(n + ': ' + ways + ' not ' + want);
                  if (n === d.floors) { out.guards.push(R.enemies.filter(e => e.guard).map(e => e.name).join('+')); out.freed += R.acts.filter(a => a.kind === 'freed').length; }
                }
                g.down(''); if (g.R.at) out.lost.push('still under');
              } return out; }''', [area, d])
            check(f'{d["id"]}: everything can be reached on all {d["floors"]} floors, three nights', not r['lost'], str(r['lost'][:6]) if r['lost'] else ' '.join(r['floors']))
            check(f'{d["id"]}: nobody stands in a wall or a stone', not r['inside'], str(r['inside'][:6]))
            check(f'{d["id"]}: a way down, a way up, and at the bottom a way out', not r['up'], str(r['up'][:3]))
            who = d['guard'] + ('+' + d['twin'] if d['twin'] else '')
            check(f'{d["id"]}: kept by {who}', all(g == who for g in r['guards']), str(r['guards']))
            check(f'{d["id"]}: ' + (f'{d["who"]} is down there' if d['who'] else 'nobody alive'), r['freed'] == (3 if d['who'] else 0), str(r['freed']))

            # the keeper falls: what that changes, and what it leaves lying there
            r = await ev('''([area, d]) => { const T = window.T, g = window.game, s = T.fresh(); if (d.key) s.unlocked[d.key] = false; if (d.big) s.hauled[d.big] = 0;
              T.go(area); T.under(d.id, d.floors); const R = g.R, before = s.deep[d.id] || 0;
              for (const e of R.enemies.filter(e => !e.guard)) { R.enemies.splice(R.enemies.indexOf(e), 1); T.D.letGo(e); }
              const guards = R.enemies.slice(), out = {n: guards.length, early: 0};
              guards.forEach((e, i) => { if (i) out.early += R.cleared.length; g.warp(e.x, e.z + 2); e.ward = false; e.shield = 0; e.risen = 9; T.Raid.hurtEnemy(e, 1e9, 0, -1, true); });
              T.shut();
              out.cleared = R.cleared.join(); out.deep = s.deep[d.id]; out.before = before; out.hours = s.hours[area]; out.opened = R.opened || 0;
              out.key = !d.key || R.pickups.some(p => p.kind === 'key' && p.extra === d.key); out.big = !d.big || R.pickups.some(p => p.kind === 'big' && p.extra === d.big); out.gear = R.pickups.filter(p => p.kind === 'gear').length;
              for (let i = 0; i < 40 && R.pickups.length; i++) { const p = R.pickups[0]; g.warp(p.obj.position.x, p.obj.position.z); g.step(0.7); T.shut(); }
              g.step(4); T.shut(); out.open = !d.key || s.unlocked[d.key]; out.bag = !d.big || R.bag.big.includes(d.big); out.note = !d.note || s.notes.includes(d.note);
              // out again by the short way, home, and it counts
              const way = R.acts.find(a => a.kind === 'way' && a.to === ''); g.warp(way.front ? way.front[0] : way.x, way.front ? way.front[1] : way.z + 1); g.step(0.1); g.act(); g.step(1.6); T.shut(); out.at = g.R.at;
              T.empty(); T.leave(); out.home = !!(T.end && T.end.home); out.told = (T.end && T.end.cleared || []).join(); out.hauled = !d.big || s.hauled[d.big] === 1;
              g.village(); // the next time there is nothing of the kind left
              s.hour = 0; T.go(area); T.under(d.id, d.floors); const again = g.R.enemies.filter(e => e.guard)[0]; out.back = !!again;
              for (const e of g.R.enemies.filter(e => e.guard)) { e.risen = 9; e.shield = 0; e.ward = false; T.Raid.hurtEnemy(e, 1e9, 0, -1, true); } out.twice = g.R.pickups.some(p => p.kind === 'big' || p.kind === 'key'); T.shut(); g.village();
              return out; }''', [area, d])
            check(f'{d["id"]}: cleared when the last of its keepers falls', r['cleared'] == d['id'] and r['deep'] == 1 and not r['early'] and r['told'] == d['id'], json.dumps({k: r[k] for k in ('n', 'cleared', 'deep', 'early', 'told')}))
            check(f'{d["id"]}: ' + ('that opens the next hour' if d['main'] else 'the hour stays as it was'), r['hours'] == (1 if d['main'] else 0) and r['opened'] == (1 if d['main'] else 0), f'{r["hours"]} {r["opened"]}')
            check(f'{d["id"]}: leaves gear' + (', the key to the ' + d['key'] if d['key'] else '') + (', the ' + d['big'] if d['big'] else '') + ' and a page', r['gear'] > 0 and r['key'] and r['big'] and r['open'] and r['bag'] and r['note'], json.dumps({k: r[k] for k in ('gear', 'key', 'big', 'open', 'bag', 'note')}))
            check(f'{d["id"]}: out by the short way, and home with it', r['at'] in ('', None) and r['home'] and r['hauled'], json.dumps({k: r[k] for k in ('at', 'home', 'hauled')}))
            check(f'{d["id"]}: the keeper is there the next time, the only ones of their kind are not', r['back'] and not r['twice'])

            if not d['who']: continue
            r = await ev('''([area, d]) => { const T = window.T, g = window.game, out = {};
              for (const answer of ['notnow', 'bring', 'leave']) {
                const s = T.fresh(); T.go(area); T.under(d.id, d.floors); T.empty(); const a = T.act('freed');
                g.warp(a.x + 0.4, a.z + 1.3); g.step(0.1); g.act(); g.step(0.8);
                const button = document.getElementById(answer); out[answer + ' asked'] = !document.getElementById('card').hidden;
                if (!button) { out[answer] = 'no such button'; T.shut(); continue; }
                button.click(); g.step(0.3); out[answer] = [s.freed[d.who] || 0, a.used, g.R.pickups.filter(p => p.kind === 'h').length];
                g.down(''); T.empty(); if (answer === 'bring') { T.leave(); out.told = [T.end.rescued.join(), document.getElementById('rList').textContent.includes(T.I.FOLK[d.who].short + ' came home alive')]; }
                g.step(0.1); g.village(); T.go(area); T.under(d.id, d.floors); out[answer + ' again'] = g.R.acts.filter(a => a.kind === 'freed').length; g.village();
              }
              const s = T.fresh(); s.freed[d.who] = 1; out.bedless = T.B.housed(d.who); s.layout.push({t: 'cottage', x: 3, z: 3, r: 0}); out.housed = T.B.housed(d.who); out.gives = T.B.villageGives().includes(T.I.FOLK[d.who].gives); g.village(); g.step(0.2); out.about = g.V.folkList().some(f => f.id === d.who);
              T.fresh(); return out; }''', [area, d])
            check(f'{d["who"]}: comes along when asked, and is not down there any more', r['bring asked'] and r['bring'][:2] == [1, True] and r['bring again'] == 0, str(r['bring']))
            check(f'{d["who"]}: and that is told when you are home', r['told'] == [d['who'], True], str(r['told']))
            check(f'{d["who"]}: waits when told to', r['notnow asked'] and r['notnow'][:2] == [0, False] and r['notnow again'] == 1, str(r['notnow']))
            check(f'{d["who"]}: can be left behind, for a price' if r['leave'] != 'no such button' else f'{d["who"]}: is not one to be left', r['leave'] == 'no such button' or (r['leave'][0] == 2 and r['leave'][1] and r['leave'][2] > 0 and r['leave again'] == 0), str(r['leave']))
            check(f'{d["who"]}: gives something once there is a bed, and walks about the village', not r['bedless'] and r['housed'] and r['gives'] and r['about'], json.dumps({k: r[k] for k in ('bedless', 'housed', 'gives', 'about')}))
        report(errs); await b.close()
    return part

async def rules(p):
    b, pg, errs, ev = await start(p)
    # whoever is close behind you comes down the stairs too. Nobody else does, and a keeper never leaves its floor
    r = await ev('''() => { const T = window.T, g = window.game, H = g.hero; T.fresh(); T.go('orchard'); g.down('holes/1'); g.step(0.1); T.empty(); const R = g.R;
      const put = (kind, dx, state) => T.D.makeEnemy(kind, H.x + dx, H.z + 2, {state}); put('minion', 1, 'chase'); put('runner', -1, 'chase'); put('minion', 2, 'sleep'); const far = put('runner', 1, 'chase'); far.x += 14;
      g.down('holes/2'); const now = R.after.length, here = R.enemies.length; let came = 0; for (let i = 0; i < 40; i++) { const n = R.enemies.length; g.step(0.1); came += Math.max(0, R.enemies.length - n); }
      const hunts = R.enemies.filter(e => e.hunter).length; g.down('holes/1'); g.step(0.1); const left = R.enemies.map(e => e.kind + ':' + e.state).sort();
      T.empty(); const boss = T.D.makeEnemy('elder', H.x + 1, H.z + 2, {state: 'chase', guard: 'crypt'}); g.down(''); const followed = R.after.length; return {now, came, hunts, left, followed}; }''')
    check('two of them come after you down the stairs, a moment later', r['now'] == 2 and r['came'] == 2 and r['hunts'] >= 2, json.dumps(r))
    check('sleepers, and whoever was too far off, stay where they were', len(r['left']) == 2 and any('sleep' in x for x in r['left']), str(r['left']))
    check('a keeper stays with what it keeps', r['followed'] == 0)

    # hundreds of floors, only drawn: no two rooms touch at a corner alone, where neither you nor they could pass or strike
    r = await ev('''async () => { const F = await import('./floors.js'), C = await import('./core.js'), A = (await import('./areas.js')).AREAS, out = {n: 0, bad: []};
      for (const D of Object.values(F.DUNGEONS)) for (let f = 1; f <= D.floors.length; f++) for (let k = 0; k < 40; k++) { C.drawFrom(5000 + k * 131 + f); const p = F.openFloor(D.id + '/' + f, A[D.area]).plan; if (p.kind !== 'brick') break; out.n++; const N = p.n, at = (i, j) => p.cell[j * N + i] >= 0;
        for (let j = 1; j < N; j++) for (let i = 1; i < N; i++) if (at(i, j) === at(i - 1, j - 1) && at(i - 1, j) === at(i, j - 1) && at(i, j) !== at(i, j - 1)) out.bad.push(D.id + '/' + f + ' ' + (5000 + k * 131 + f)); }
      C.drawFrom(); return out; }''')
    check('no two rooms touch at a corner alone', r['n'] > 500 and not r['bad'], f"{r['n']} floors, {r['bad'][:5]}")

    # locks: the crypt wants its key, once open it stays open. Doors and cracked walls can be opened and stay so
    r = await ev('''() => { const T = window.T, g = window.game, out = {}; T.fresh(); T.go('orchard'); T.empty(); let c = T.act('crypt'); g.warp(c.x, c.z + 1); g.step(0.1); out.shut = g.act() !== true && !g.R.action; g.step(0.4);
      g.R.bag.keys.push('crypt'); T.do(c); out.open = c.used; const w = g.R.acts.find(a => a.kind === 'way' && a.to === 'crypt/1'); out.way = !!w; g.warp(w.x, w.z + 1); g.step(0.1); g.act(); g.step(1.2); out.down = g.R.at; g.down(''); g.step(0.1); out.still = g.R.acts.some(a => a.kind === 'way' && a.to === 'crypt/1') && g.R.acts.filter(a => a.kind === 'crypt').every(a => a.used);
      let tried = 0, opened = 0, kept = 0, kinds = new Set();
      for (let n = 0; n < 200 && kinds.size < 2; n++) { T.fresh(); T.go('chapel'); g.down('undercroft/1'); g.step(0.1); T.empty(); for (const a of g.R.acts.filter(a => a.kind === 'door' || a.kind === 'crack')) { if (kinds.has(a.kind)) continue; kinds.add(a.kind); tried++;
        const G = g.R.grid, was = [...G.free].filter(Boolean).length; T.do(a, a.time * 1.2 + 1); const now = [...g.R.grid.free].filter(Boolean).length; if (a.used && now > was) opened++; const i = g.R.acts.indexOf(a); g.down('undercroft/2'); g.step(0.1); g.down('undercroft/1'); g.step(0.1); if (g.R.acts[i].used) kept++; T.empty(); break; } }
      return {...out, tried, opened, kept}; }''')
    check('the crypt is locked without its key, and stays open after', r['shut'] and r['open'] and r['way'] and r['down'] == 'crypt/1' and r['still'], json.dumps(r))
    check('doors and cracked walls open a way, and it stays open', r['tried'] == 2 and r['opened'] == 2 and r['kept'] == 2, json.dumps({k: r[k] for k in ('tried', 'opened', 'kept')}))

    # what the horn is good for
    r = await ev('''() => { const T = window.T, g = window.game, out = {}; let s = T.fresh(); T.go('lowmere'); g.down('reeve/2'); g.step(0.1); T.empty(); out.without = T.Raid.canCall();
      s = T.fresh(); s.layout.push({t: 'watch', x: 3, z: 3, r: 0, lv: 3}); T.go('lowmere'); T.empty(); out.above = T.Raid.canCall(); g.down('reeve/2'); g.step(0.1); T.empty(); out.under = T.Raid.canCall(); const button = () => { document.getElementById('bag').click(); return document.getElementById('horn'); }; const b = button(); out.button = !!b && !b.disabled; b.click(); g.step(1); out.wait = g.R.at; g.step(3.2); out.up = g.R.at; out.none = !button(); document.getElementById('pclose').click(); g.down('reeve/1'); g.step(0.1); T.empty(); out.twice = T.Raid.canCall(); out.blown = button().disabled; document.getElementById('pclose').click(); return out; }''')
    check('the horn calls you up from under the ground, once in a raid', not r['without'] and not r['above'] and r['under'] and r['button'] and r['none'] and r['blown'] and r['wait'] == 'reeve/2' and not r['up'] and not r['twice'], json.dumps(r))

    # later hours: harder, better made, more of the two hundred
    r = await ev('''async () => { const T = window.T, g = window.game, K = await import('./kinds.js'), out = []; for (const hour of [0, 1, 2]) { let hp = 0, dmg = 0, names = 0, marks = 0, lv = new Set();
        for (let n = 0; n < 6; n++) { const s = T.fresh(); s.hours.chapel = 2; s.hour = hour; T.go('chapel', {hour}); const m = T.D.makeEnemy('minion', 0, 0, {}); hp += m.maxHp / 6; dmg += m.dmg / 6; for (let f = 0; f <= 2; f++) { if (f) { g.down('undercroft/' + f); g.step(0.05); } for (const e of g.R.enemies) if (e.winter) { names++; marks += e.marks.length; } }
          T.empty(); T.Raid.loot({gear: 1}, g.hero.x, g.hero.z); for (const p of g.R.pickups) if (p.kind === 'gear') lv.add(p.extra.lv || 0); }
        out.push({hour, hp: +hp.toFixed(1), dmg: +dmg.toFixed(1), names, marks: names ? +(marks / names).toFixed(1) : 0, lv: [...lv].join()}); } T.fresh(); return out; }''')
    check('the later the hour, the harder they are and the better made what lies there', r[0]['hp'] < r[1]['hp'] < r[2]['hp'] and r[0]['dmg'] < r[1]['dmg'] < r[2]['dmg'] and [x['lv'] for x in r] == ['1', '2', '3'], json.dumps(r))
    check('and the more of the two hundred walk', r[0]['names'] < r[2]['names'], str([x['names'] for x in r]))
    r = await ev('''() => { const T = window.T, g = window.game, s = T.fresh(), out = {}; T.go('mill'); T.empty(); const before = s.names.length, e = T.D.makeEnemy('named', g.hero.x + 1, g.hero.z + 1); out.name = e.name; out.winter = e.winter; out.marks = e.marks.length; e.ward = false; e.risen = 9; e.shield = 0; e.marks = []; T.Raid.hurtEnemy(e, 1e9, 0, -1, true); T.shut();
      s.names = Array.from({length: T.first - 1}, (_, i) => 190 - i); T.Raid.restat(); out.most = [g.R.st.maxHp]; const one = T.D.makeEnemy('named', g.hero.x + 1, g.hero.z + 1); one.ward = false; one.risen = 9; one.shield = 0; one.marks = []; const all = JSON.stringify(g.R.st); T.Raid.hurtEnemy(one, 1e9, 0, -1, true); T.shut(); out.gift = JSON.stringify(g.R.st) !== all; s.names = [e.winter]; out.kept = s.names.length - before; out.has = s.names.includes(e.winter); out.gear = g.R.pickups.some(p => p.kind === 'gear' && p.extra.rarity > 0); const again = []; for (let i = 0; i < 40; i++) { const n = T.D.makeEnemy('named', 0, 0); again.push(n.winter); } out.many = again.length; out.again = again.includes(e.winter); out.twice = new Set(again).size === again.length; T.empty(); return out; }''')
    check('enough names, and what they give you counts at once', r['gift'], str(r['gift']))
    check('one with a name gets it back, once and for all', r['name'] and r['winter'] and r['kept'] == 1 and r['has'] and r['gear'] and not r['again'] and r['twice'], json.dumps(r))

    # a raid through a floor under each place, by somebody who only walks: nothing goes wrong on the way
    r = await ev('''async () => { const T = window.T, g = window.game, out = []; for (const d of Object.values(T.F.DUNGEONS)) { T.fresh(); T.go(d.area); for (let n = 1; n <= d.floors.length; n++) { g.down(d.id + '/' + n); g.R.st.maxHp = g.R.hp = 1e6; for (let i = 0; i < 12; i++) { const a = i * 1.3 + n; g.stick(Math.sin(a), Math.cos(a)); g.step(0.5); T.shut(); } if (!Number.isFinite(g.hero.x + g.hero.z) || g.R.at !== d.id + '/' + n) out.push(d.id + '/' + n); } g.stick(0, 0); g.down(''); } g.village(); return out; }''')
    check('six seconds of walking about on each of the 35 floors', not r, str(r))
    report(errs); await b.close()

async def corners(p):
    b, pg, errs, ev = await start(p)
    # you stand still right behind the corner of a wall, and one of the dead is on the other side of it, a step or two away
    r = await ev('''() => { const T = window.T, g = window.game, H = g.hero, D = T.D, out = {n: 0, slow: [], long: 0};
      for (const [key, seed] of [['crypt/1', 11], ['undercroft/1', 222], ['race/1', 222], ['stair/2', 11], ['cold/2', 11], ['lots/1', 11]]) { T.fresh(); T.go(T.F.DUNGEONS[key.split('/')[0]].area, {seed}); g.down(key); T.empty(); const R = g.R, p = R.area.plan, N = p.n, at = (i, j) => p.cell[j * N + i] >= 0; R.st.dmg = 0;
        for (let j = 1; j < N; j++) for (let i = 1; i < N; i++) { const q = [at(i - 1, j - 1), at(i, j - 1), at(i - 1, j), at(i, j)]; if (q.filter(Boolean).length !== 3) continue; const x = p.x0 + i * 4, z = p.x0 + j * 4, rock = q.indexOf(false), sx = rock % 2 ? 1 : -1, sz = rock > 1 ? 1 : -1;
          for (const [a, b, c, d] of [[-0.2, 0.55, 0.5, -0.4], [0.5, -0.45, -0.45, 0.5], [-0.45, 0.9, 0.9, -0.45]]) { g.warp(x + sx * a, z + sz * b); g.step(0.1); const hx = H.x, hz = H.z, still = () => { H.x = hx; H.z = hz; R.guard = 9; g.step(1 / 30); }; still(); if (Math.hypot(H.x - hx, H.z - hz) > 0.01 || p.field.at(hx, hz) < 0.4) continue;   // only where a body fits
            const e = D.makeEnemy('minion', x + sx * c, z + sz * d, {state: 'chase', hunter: true}); still(); const mine = D.stepsTo(hx, hz, 9), its = D.stepsTo(e.x, e.z, 9), near = mine.some((v, k) => v > 0 && its[k] > 0 && v + its[k] < 9), gone = () => !T.Raid.blocked(e.x, e.z, hx, hz);
            if (near && !gone()) { let t = 0; while (t < 5 && !gone()) { still(); t += 1 / 30; } out.n++; out.long = Math.max(out.long, t); if (t > 2.5) out.slow.push(key + ' ' + seed + ' ' + x + ',' + z); } T.empty(); } } }
      return out; }''')
    check('nobody is safe behind the corner of a wall', r['n'] > 100 and not r['slow'], f"{r['n']} times, {r['long']:.1f} s at most {r['slow'][:5]}")
    # there are niches beside stones and in corners where you fit and a square of the map does not. One of the dead, a dozen steps off and behind a wall, has to find you there too
    r = await ev('''async () => { const T = window.T, g = window.game, H = g.hero, D = T.D, C = await import('./core.js'), out = {n: 0, slow: [], long: 0};
      for (const [key, seed] of [['cold/2', 4001], ['twins/2', 4000], ['holes/2', 4000], ['long/1', 4000], ['gallery/2', 4000], ['race/1', 4001], ['crypt/1', 4000], ['reeve/1', 4000], ['', 4001]]) { T.fresh(); T.go(key ? T.F.DUNGEONS[key.split('/')[0]].area : 'chapel', {seed}); if (key) g.down(key); g.step(0.05); T.empty(); const R = g.R, G = R.grid, q = 4, W = G.w * q, L = G.h * q, fits = new Uint8Array(W * L), seen = new Uint8Array(W * L), p = {}, line = []; R.st.dmg = 0;
        for (let j = 0; j < L; j++) for (let i = 0; i < W; i++) { const x = p.x = G.x0 + (i + 0.5) / q, z = p.z = G.z0 + (j + 0.5) / q; C.pushOut(p, 0.38, D.solids(x, z)); fits[j * W + i] = Math.hypot(p.x - x, p.z - z) < 0.03 ? 1 : 0; }
        const hi = Math.floor((H.x - G.x0) * q), hj = Math.floor((H.z - G.z0) * q); for (let a = -3; a <= 3; a++) for (let b = -3; b <= 3; b++) { const k = (hj + b) * W + hi + a; if (fits[k] && !seen[k]) { seen[k] = 1; line.push(k); } }
        for (let n = 0; n < line.length; n++) for (const d of [1, -1, W, -W]) { const k = line[n] + d; if (fits[k] && !seen[k]) { seen[k] = 1; line.push(k); } }   // wherever you can walk to
        const main = D.stepsTo(H.x, H.z), done = new Set(), spot = c => [G.x0 + c % G.w + 0.5, G.z0 + Math.floor(c / G.w) + 0.5]; let here = 0;
        for (const c of line) { const x = G.x0 + (c % W + 0.5) / q, z = G.z0 + (Math.floor(c / W) + 0.5) / q, k = D.square(x, z); if (here > 3 || done.has(k)) continue; done.add(k); if ((main[k] >= 0 && G.free[k]) || D.stepsTo(x, z, 12).filter(v => v >= 0).length > 39) continue;
          const by = main.reduce((a, v, m) => { const [u, w] = spot(m), d = Math.hypot(u - x, w - z); return v >= 0 && G.free[m] && d < a[1] && !T.Raid.blocked(x, z, u, w) ? [m, d] : a; }, [-1, 3]); if (by[0] < 0) continue;
          const off = D.stepsTo(...spot(by[0])), far = [...off.keys()].filter(m => off[m] > 11 && off[m] < 17 && G.free[m] && T.Raid.blocked(...spot(m), x, z)); if (!far.length) continue;
          g.warp(x, z); const e = D.makeEnemy('minion', ...spot(far[far.length >> 1]), {state: 'chase', hunter: true}), there = () => e.state === 'windup' || Math.hypot(e.x - x, e.z - z) < 2; let t = 0; while (t < 14 && !there()) { H.x = x; H.z = z; R.guard = 9; g.step(1 / 30); t += 1 / 30; }
          out.n++; here++; out.long = Math.max(out.long, t); if (!there()) out.slow.push(key + ' ' + seed + ' ' + x.toFixed(1) + ',' + z.toFixed(1) + ' it stays ' + Math.hypot(e.x - x, e.z - z).toFixed(1) + ' away'); T.empty(); } }
      return out; }''')
    check('and nobody is safe in a niche', r['n'] > 15 and not r['slow'], f"{r['n']} times, {r['long']:.1f} s at most {r['slow'][:5]}")
    # and anywhere else: you stand still, it starts 8 to 16 steps away. A common one and a broad one. Once two in a hundred walked on the spot against a coffin or a pillar for good
    r = await ev('''async () => { const T = window.T, g = window.game, H = g.hero, D = T.D, C = await import('./core.js'), out = {n: 0, slow: []}; let q = 12345; const rnd = () => (q = (q * 48271) % 2147483647) / 2147483647;
      for (const [key, seed] of [['twins/1', 4101], ['cold/1', 4102], ['gallery/2', 4102], ['undercroft/2', 4102], ['eels/1', 4101], ['well/1', 4101], ['quarry', 4101], ['mill', 4101]]) { const id = key.split('/')[0], under = key.includes('/'); T.fresh(); T.go(under ? T.F.DUNGEONS[id].area : id, {seed}); if (under) g.down(key); g.step(0.05); T.empty(); const R = g.R, G = R.grid, p = {}, main = D.stepsTo(H.x, H.z), spot = c => [G.x0 + c % G.w + 0.5, G.z0 + Math.floor(c / G.w) + 0.5], ok = [...main.keys()].filter(m => main[m] >= 0 && G.free[m]);
        for (let n = 0; n < 44; n++) { const [cx, cz] = spot(ok[Math.floor(rnd() * ok.length)]); p.x = cx + (rnd() - 0.5) * 3; p.z = cz + (rnd() - 0.5) * 3; for (let i = 0; i < 6; i++) C.pushOut(p, 0.38, D.solids(p.x, p.z)); const x = p.x, z = p.z; C.pushOut(p, 0.38, D.solids(x, z)); if (Math.hypot(p.x - x, p.z - z) > 0.02 || T.Raid.blocked(x, z, cx, cz)) continue;
          g.warp(x, z); R.st.dmg = 0; const st = D.stepsTo(cx, cz, 30), far = [...st.keys()].filter(m => st[m] > 7 && st[m] < 17 && G.free[m]); if (!far.length) continue; const m = far[Math.floor(rnd() * far.length)], kind = n % 2 ? 'brute' : 'minion', e = D.makeEnemy(kind, ...spot(m), {state: 'chase', hunter: true}), most = st[m] * 1.3 / e.k.speed + 5, there = () => e.state === 'windup' || Math.hypot(e.x - x, e.z - z) < 2; e.hp = e.maxHp = 1e9; let t = 0;
          while (t < most && !there()) { H.x = x; H.z = z; R.guard = 9; g.step(1 / 30); t += 1 / 30; } out.n++; if (!there()) out.slow.push(`${key} ${seed} ${kind} to ${x.toFixed(1)},${z.toFixed(1)} hangs at ${e.x.toFixed(1)},${e.z.toFixed(1)}`); T.empty(); } }
      return out; }''')
    check('wherever you stand, they get to you', r['n'] > 250 and len(r['slow']) < 2, f"{r['n']} times, {r['slow'][:5]}")
    report(errs); await b.close()

async def main():
    parts = {**{a: under(a) for a in AREAS}, 'rules': rules, 'corners': corners}
    async with async_playwright() as p:
        for name in sys.argv[1:] or parts: await parts[name](p)
asyncio.run(main())
finish()
