"""A whole game from the first night on, played by the bot of bot.js. It really dies, rests when hurt, turns back in time, and spends what it
brings home the way somebody would: health and blade first, then what the village is good for. Shows how long the game lasts and where it is hard.

    python career.py 0.85 40            skill, and how many raids at most
    TRY=1,1.3 python career.py 0.7 40   with the dead that much tougher, and hitting that much harder
    KEEP=dir python career.py ...       writes the save down whenever another place opens, and when the last of them is done
    START=dir/quarry.json python career.py 0.85 12     goes on from such a save, so the later places can be looked at on their own

One line a raid, and at the end the raid on which each place was opened.
"""
import asyncio, json, os, sys
from pathlib import Path
from harness import *
bot = (Path(__file__).parent / 'bot.js').read_text()
SKILL, RAIDS = float(sys.argv[1]) if len(sys.argv) > 1 else 0.85, int(sys.argv[2]) if len(sys.argv) > 2 else 40
TRY, KEEP, START = [float(v) for v in os.environ.get('TRY', '1,1').split(',')], os.environ.get('KEEP'), os.environ.get('START')
LIFE = """async ([skill, hp, dmg]) => {
  const g = window.game, I = await import('./items.js'), B = await import('./build.js'), K = await import('./skills.js'), F = await import('./floors.js'), Q = await import('./kinds.js');
  for (const t of Q.TIER) { t.hp *= hp; t.dmg *= dmg; }
  const S = () => g.G.save, spent = {}, made = {sold: 0, found: 0, rites: 0};
  /* ---------- at home ---------- */
  const score = x => x.type === 'weapon' ? I.bladeOf(x) / I.WEAPONS[x.base].cd ** 0.9 * (1 + 0.1 * x.perks.length) * (I.WEAPONS[x.base].reach / 2) ** 0.4 : I.gearGives(x).reduce((n, y) => n + (y.hp || 0) + 12 * Object.keys(y).filter(k => k !== 'hp').length, 0);
  function dress() { for (const {id} of I.SLOTS) { const best = S().gear.filter(x => x.type === id).sort((a, b) => score(b) - score(a))[0]; if (best) I.setWorn(id, best); } for (const x of I.spareGear()) { made.sold += I.worth(x); I.sellGear(x); } }
  const ORDER = 'sharp spin skin sharp skin spin quick hands sharp skin quick spin hands splinter quick ward hands ward ward thief thief notyet first first splinter breath splinter trim cup cup trim trim soft soft soft'.split(' ');
  function learn() { let more = true; while (more) { more = false; for (const id of new Set(ORDER)) { const want = ORDER.filter(x => x === id).length; if (K.rank(id) < want && K.canLearn(id)) { K.learn(id); more = true; break; } } } const sl = ['spin', K.rank('ward') ? 'ward' : 'hands']; S().slots = sl.map(id => K.rank(id) ? id : null); }
  // what somebody would want, best first
  const WANT = [['up', 'setter'], ['up', 'smith'], ['garden', 1], ['up', 'smith', 2], ['up', 'setter', 2], ['cottage', 2], ['tavern', 1], ['windmill', 1], ['garden', 2], ['up', 'stitcher', 1], ['up', 'smith', 3], ['up', 'setter', 3], ['yard', 1], ['shrine', 1], ['cottage', 4], ['tavern', 2], ['windmill', 2],
    ['up', 'widow', 1], ['store', 1], ['up', 'stitcher', 2], ['lumber', 1], ['mason', 1], ['names', 1], ['chandler', 1], ['garden', 3], ['up', 'smith', 4], ['up', 'setter', 4], ['windmill', 3], ['tavern', 3], ['yard', 2], ['shrine', 2], ['up', 'smith', 5], ['up', 'setter', 5], ['up', 'widow', 2], ['watch', 1], ['bell', 1], ['store', 2], ['up', 'stitcher', 3],
    ['yard', 3], ['shrine', 3], ['chandler', 2], ['names', 2], ['watch', 2], ['mason', 2], ['lumber', 2], ['up', 'stitcher', 4], ['up', 'widow', 3], ['bell', 2], ['store', 3], ['names', 3], ['chandler', 3], ['watch', 3], ['mason', 3], ['lumber', 3], ['bell', 3], ['up', 'widow', 4], ['up', 'stitcher', 5], ['up', 'widow', 5]];
  const buy = (cost, what) => { if (!cost || !I.canPay(cost)) return false; I.pay(cost); for (const [k, v] of Object.entries(cost)) spent[k] = (spent[k] || 0) + v; got.push(what); return true; };
  let got = [];
  function spend() {
    const s = S(); got = [];
    while (s.hearts > 0 && s.burned < 4) { s.hearts--; s.burned++; got.push('burn'); }
    for (let more = true; more;) {
      more = false;
      for (const [a, b, c] of WANT) {
        if (a === 'up') { if (s.up[b] < (c || 1) && buy(I.FOLK[b].up.costs[s.up[b]], b + (s.up[b] + 1))) { s.up[b]++; more = true; break; } continue; }
        const def = B.BUILD_BY_ID[a], it = B.placed(a)[0];
        if (a === 'cottage') { if (B.beds() < b + B.saved().length && buy(B.priceOf(def), a)) { s.layout.push({t: a, x: 40, z: 40, r: 0}); more = true; break; } continue; }
        if (it && (it.wip || B.levelOf(it) >= b)) continue;
        if (!it && buy(B.priceOf(def), a)) { s.layout.push({t: a, x: 40, z: -40, r: 0, lv: 0, wip: 1}); more = true; break; }
        if (it && buy(B.nextCost(it), a + (B.levelOf(it) + 1))) { it.wip = B.levelOf(it) + 1; more = true; break; }
      }
    }
    for (const id of ['weapon', 'coat', 'hood', 'gloves', 'boots']) { const x = I.wornGear()[id]; let c; while (x && (c = I.betterCost(x)) && buy(c, id + '+')) I.makeBetter({...x, lv: x.lv}) || (x.lv = (x.lv || 0) + 1); }
    // the Tallyman has timber and stone, for whoever is short of nothing else
    for (let i = 0; i < 6 && s.silver > 180; i++) { const l = nearly(); if (!l) break; const [k, price] = l === 't' ? ['t', 30] : ['s', 34]; s.silver -= price; s.mats[k] += 10; spent.c = (spent.c || 0) + price; got.push('10' + k); }
    if (!s.rest && s.mats.b >= 60) { s.mats.b -= 40; s.rest = 1; spent.b = (spent.b || 0) + 40; made.rites++; got.push('rite'); }
    while (s.silver >= 25 && s.tonics < 3) { s.silver -= 25; s.tonics++; spent.c = (spent.c || 0) + 25; got.push('tonic'); }
  }
  function nearly() { for (const [a, b, c] of WANT) { const it = a !== 'up' && B.placed(a)[0], cost = a === 'up' ? S().up[b] < (c || 1) && I.FOLK[b].up.costs[S().up[b]] : a === 'cottage' ? null : it ? !it.wip && B.levelOf(it) < b && B.nextCost(it) : B.priceOf(B.BUILD_BY_ID[a]); if (!cost) continue; const l = B.lacking(cost).map(e => e[0]); if (l.length === 1 && 'ts'.includes(l[0])) return l[0]; } return ''; }
  // what the next few things on the list still need
  function lacks() {
    const out = new Set(), s = S();
    let n = 0;
    for (const [a, b, c] of WANT) {
      const it = a !== 'up' && B.placed(a)[0], cost = a === 'up' ? s.up[b] < (c || 1) && I.FOLK[b].up.costs[s.up[b]] : a === 'cottage' ? null : it ? !it.wip && B.levelOf(it) < b && B.nextCost(it) : B.priceOf(B.BUILD_BY_ID[a]);
      if (!cost) continue;
      for (const [k] of B.lacking(cost)) out.add(k);
      if (++n > 5) break;
    }
    return [...out];
  }
  /* ---------- where to ---------- */
  const seen = {}, main = {orchard: 'crypt', chapel: 'undercroft', mill: 'race', quarry: 'gallery', lowmere: 'reeve', barrows: 'long'};
  // what has to be done in each place before the next one opens
  const goal = {orchard: {deep: ['crypt'], most: 1}, chapel: {deep: ['undercroft'], most: 1}, mill: {deep: [], most: 2, first: 'yard'}, quarry: {deep: ['gallery'], most: 1}, lowmere: {deep: ['reeve'], most: 1}, barrows: {deep: ['long'], most: 1}};
  function where() {
    const s = S(), open = I.REACH.filter(id => s.unlocked[id]), at = open[open.length - 1], n = seen[at] = (seen[at] || 0) + 1;
    if (s.deep.long) {   // the last of them has fallen: later hours, from the front
      const [id, h] = I.REACH.flatMap(id => [1, 2].map(h => [id, h])).filter(([id, h]) => s.hours[id] >= h && (s.deep[main[id]] || 0) <= h).sort((a, b) => a[1] - b[1])[0] || ['orchard', 0];
      return {id, hour: h, plan: 'late', deep: [main[id]], most: 1};
    }
    const sides = F.under(at).filter(d => !d.main && !s.deep[d.id]).map(d => d.id), step = (n - 1) % 5;
    if (n === 1 || step === 3) return {id: at, hour: 0, plan: 'look around', deep: [], most: 9};
    if ((step === 1 || step === 4) && sides.length) return {id: at, hour: 0, plan: 'under: ' + sides[0], deep: [sides[0]], most: 1};
    return {id: at, hour: 0, plan: 'the way on', ...goal[at]};
  }
  window.life = {
    home() { dress(); learn(); spend(); dress(); const s = S(), st = g.stats(); return {bought: got.join(' '), level: K.levelOf(s.xp), hp: st.maxHp, blade: +(st.dmg / st.cd * 0.54).toFixed(1), left: K.points()}; },
    where, set(to) { const s = S(); s.seenHelp = true; s.hour = to.hour; },
    play(to) {
      const R = g.R, r = window.runBot({skill})({seconds: 1500, deep: to.deep, most: to.most, first: to.first, mortal: {hp: 0.45, load: to.deep.length ? 2 : 1.35, time: 900, nodes: to.deep.length ? 0 : 5, want: lacks()}}), x = R.result || {};
      return {home: !!x.home, t: r.time, took: +(r.took / r.max).toFixed(1), carved: r.carved, xp: x.xp, places: (x.places || []).length, cleared: x.cleared || [], laid: (x.laid || []).length, why: r.why, lost: r.lost, by: Object.entries(r.from).sort((a, b) => b[1] - a[1]).slice(0, 2).map(e => e[0]).join(' '), bag: {t: x.t, s: x.s, b: x.b, c: x.c, h: x.h, ...x.finds}, gear: (x.gear || []).length, over: R.over, grown: +R.night.grown.toFixed(2), harder: +R.night.harder.toFixed(2), stage: r.stage, at: R.at || ''};
    },
    open: () => I.REACH.filter(id => S().unlocked[id]), deep: () => S().deep, spent, freed: () => Object.keys(S().freed), stock: () => ({...S().mats, c: S().silver, h: S().hearts}), names: () => S().names.length, made: (c = 0) => { made.found += c; return made; },
  };
}"""
async def main():
    async with async_playwright() as p:
        b, pg, errs = await open_page(p, w=390, h=750, scale=0.5)
        ev = pg.evaluate
        pg.on('console', lambda m: print('   ', m.text) if m.text.startswith('LOST') else None)
        await ev('window.game.manual(true)'); await pg.click('#enter', timeout=60000); await ev(bot + '\n;0'); await ev(LIFE, [SKILL, *TRY])
        if START: await ev('was => { Object.assign(window.game.G.save, JSON.parse(was)); }', Path(START).read_text())
        opened, clock, since = {k: 0 for k in await ev('window.life.open().concat(window.life.deep().long ? ["done"] : [])')}, 0, {}
        for n in range(1, RAIDS + 1):
            me = await ev('window.life.home()'); to = await ev('window.life.where()'); await ev('to => window.life.set(to)', to)
            await ev(f'window.game.go("{to["id"]}"); window.game.step(0.2)')
            r = await ev('to => window.life.play(to)', to)
            clock += r['t']; k = to['id'] + ('' if not to['hour'] else ' ' + '*' * to['hour']); a = since.setdefault(k, [0, 0, 0]); a[0] += 1; a[1] += r['t']; a[2] += not r['home']
            print(f"{n:3} {k:10} {to['plan']:16} {'home' if r['home'] else 'FELL' if r['over'] else 'LATE'}{' lifted out' if r['lost'] else ''} {r['t']:4} s {r['took']:4} lives {r['carved']:3} carved xp {r['xp'] or 0:4} | level {me['level']:2} health {me['hp']:3} blade {me['blade']:5} grown {r['grown']} {r['harder']} | {r['why'] or '-':5} {r['at']:12} by {r['by']:16} | {' '.join(r['cleared'])} | {me['bought'][:70]} | {' '.join(f'{k}{v}' for k, v in r['bag'].items() if v)}", flush=True)
            await ev('c => window.life.made(c)', (r['bag'].get('c') or 0) if r['home'] else 0); await ev('window.game.village()')
            for id in await ev('window.life.open().concat(window.life.deep().long ? ["done"] : [])'):
                if id not in opened:
                    opened[id] = n
                    if KEEP: Path(KEEP).mkdir(parents=True, exist_ok=True); (Path(KEEP) / f'{id}.json').write_text(await ev('JSON.stringify(window.game.G.save)'))
        print('SUM opened after raid: ' + ', '.join(f'{k} {v}' for k, v in opened.items()) + f' | {clock / 3600:.1f} h of game time | ' + ', '.join(f'{k}: {v[0]} raids, {v[1] // 60} min, fell {v[2]}' for k, v in since.items()))
        print('spent ' + json.dumps(await ev('window.life.spent')) + ' left ' + json.dumps(await ev('window.life.stock()')) + ' deep ' + json.dumps(await ev('window.life.deep()')) + ' freed ' + json.dumps(await ev('window.life.freed()')) + ' names ' + str(await ev('window.life.names()')) + ' silver ' + json.dumps(await ev('window.life.made()')))
        report(errs)
        await b.close()
asyncio.run(main())
finish()
