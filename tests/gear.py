"""Gear: finding, choosing what to wear, how it looks on you, selling, and what a death costs.

    python gear.py          everything
    python gear.py looks    only that part
"""
import asyncio, json, sys
from harness import *

# the carver on an empty stage, dressed in one thing after another, and how many dots of the picture that changes
LOOK = '''async () => { const C = await import('./core.js'), W = await import('./wardrobe.js'), I = await import('./items.js'), H = await import('./hero.js'), T = C.THREE, g = window.game, N = 300, rt = new T.WebGLRenderTarget(N, N), stage = new T.Scene(), eye = new T.PerspectiveCamera(24, 1, .1, 50);
  stage.add(new T.HemisphereLight('#ffffff', '#555555', 2.5)); eye.position.set(0, 1.6, 6); eye.lookAt(0, 1, 0);
  const shot = (worn, turn = 0.5) => { const a = new C.Actor('hero', {height: 2}); a.play('Idle', {fade: 0}); a.mixer.update(0.3); if (worn) { W.clothe(a, worn); W.arm(a, worn.weapon); } a.group.rotation.y = turn; stage.add(a.group);
    C.renderer.setRenderTarget(rt); C.renderer.render(stage, eye); const px = new Uint8Array(N * N * 4); C.renderer.readRenderTargetPixels(rt, 0, 0, N, N, px); C.renderer.setRenderTarget(null); stage.remove(a.group); a.dispose(); return px; };
  const diff = (a, b, by) => { let n = 0; for (let i = 0; i < a.length; i += 4) if (Math.max(Math.abs(a[i] - b[i]), Math.abs(a[i + 1] - b[i + 1]), Math.abs(a[i + 2] - b[i + 2])) > by) n++; return n; };
  const as = (base, rarity) => { const type = I.CLOTHES[base] ? I.CLOTHES[base].slot : 'charm'; return {[type]: {type, base, rarity, perks: []}}; }, bare = shot({}), back = shot({}, 3.6);
  const out = {seen: diff(bare, new Uint8Array(N * N * 4), 6), front: diff(shot(null), bare, 0), back: diff(shot(null, 3.6), back, 0), shows: {}, rarer: {}};
  for (const base of [...Object.keys(I.CLOTHES), ...Object.keys(I.CHARMS)]) { const a = shot(as(base, 0)); out.shows[base] = Math.max(diff(a, bare, 6), diff(shot(as(base, 0), 3.6), back, 6)); if (I.CLOTHES[base] && base !== 'elias') out.rarer[base] = Math.min(...[1, 2, 3].map(r => diff(shot(as(base, r)), a, 4))); }
  const all = Object.keys(I.CLOTHES), change = n => { for (let i = 0; i < n; i++) { H.dress({...as(all[i % all.length], i % 4), weapon: i % 3 ? null : {type: 'weapon', base: 'sword', rarity: 0, perks: []}}); g.render(); } H.dress({}); g.render(); return JSON.stringify(g.mem()); };
  rt.dispose(); change(60); out.memory = [change(20), change(100)]; return out; }'''

async def looks(p):
    b, pg, errs = await open_page(p, w=390, h=750, scale=1)
    ev = pg.evaluate
    async def step(s=0.2): await ev(f'window.game.step({s}); window.game.render()')
    async def wears(): return await ev('window.game.hero.actor.wears')
    await ev('window.game.manual(true)'); await pg.tap('#enter', timeout=20000); await step()
    r = await ev(LOOK)
    check('with nothing on, the carver is drawn exactly as the model came', r['seen'] > 8000 and r['front'] == r['back'] == 0, f"{r['front']} and {r['back']} of {r['seen']} dots differ")
    check('every piece of clothing and every charm can be seen', min(r['shows'].values()) >= 100, str({k: v for k, v in r['shows'].items() if v < 200}))
    check('and so can how rare it is', min(r['rarer'].values()) >= 15, str({k: v for k, v in r['rarer'].items() if v < 60}))
    check('changing clothes leaves nothing behind', r['memory'][0] == r['memory'][1], str(r['memory']))
    await ev('window.game.village()'); await step()
    # tried on in the satchel, then worn, then out on a raid
    figure = '() => { const m = document.getElementById("mirror"), c = document.createElement("canvas"), d = c.getContext("2d", {willReadFrequently: true}); c.width = m.width; c.height = m.height; d.drawImage(m, 0, 0); const px = d.getImageData(0, 0, c.width, c.height).data; let n = 0; for (let i = 0; i < px.length; i += 28) n = (n * 31 + px[i] + px[i + 1] * 3 + px[i + 2] * 7) | 0; return n; }'
    bare = await wears(); await pg.tap('#bag'); await ev('window.game.render()'); before = await ev(figure)
    await pg.tap('#item-elias-coat'); await ev('window.game.render()'); tried = await ev(figure)
    check('the figure in the satchel tries it on first', tried != before and await wears() == bare and 'elias' not in bare, bare); await pg.screenshot(path=f'{SHOTS}/g_try.png')
    await pg.tap('#wearit'); await pg.tap('#pclose'); check('worn in the village', 'elias1' in await wears(), await wears())
    await ev('window.game.go("orchard")'); await step(); check('and out there', 'elias1' in await wears())
    await ev("(()=>{const g=window.game,x={...g.makeGear('coat','carver',3),id:'found-coat'}; g.R.bag.gear.push(x); g.R.events.gear(x)})()"); await pg.tap('#useit'); await step(); check('a find shows at once', 'carver3' in await wears(), await wears())
    await pg.tap('#rmenu'); await pg.tap('#m-leave'); check('on the title you stand in what is yours', 'elias1' in await wears() and 'carver' not in await wears(), await wears())
    await pg.tap('#enter'); await step(); check('and in the find again when you go back', 'carver3' in await wears(), await wears())
    await pg.tap('#rmenu'); await pg.tap('#m-giveup'); await pg.tap('#m-giveup'); await step(1.5); await pg.tap('#rNext'); await step(); check('lost with the raid', 'elias1' in await wears() and 'carver' not in await wears(), await wears())
    await ev('Object.assign(window.game.G.save, {mats:{t:50,s:50,b:50}, silver:100}); window.game.folk("stitcher")'); await pg.tap('#sew-thin'); await pg.tap('#pclose'); check('what Wren sews is on your hands', 'thin0' in await wears(), await wears())
    now = await wears(); await pg.reload(); await until_ready(pg, 'window.game && window.game.ready', errs); check('and still there the next day', await wears() == now, now)
    report(errs); await b.close()

async def wear(p):
    b, pg, errs = await open_page(p, w=390, h=750, scale=1)
    ev = pg.evaluate
    async def step(s=0.2): await ev(f'window.game.step({s}); window.game.render()')
    async def shot(n): await pg.screenshot(path=f'{SHOTS}/g_{n}.png')
    async def tap(sel): await pg.tap(sel, timeout=20000)
    async def shown(sel): return await ev(f'(()=>{{const e=document.querySelector("{sel}"); return !!e && !e.closest("[hidden]") && e.getBoundingClientRect().width>0}})()')
    async def stat(k): return await ev(f'window.game.stats().{k}')
    async def text(sel): return await ev(f'(document.querySelector("{sel}")||{{}}).textContent||""')
    await ev('window.game.manual(true)'); await tap('#enter'); await step()

    # Elias's coat waits in the satchel of every save
    check('something new is marked on the satchel', await ev('!document.querySelector("#bag .badge").hidden'))
    await tap('#bag')
    check('satchel opens on the new thing', await shown('#item-elias-coat'))
    await tap('#item-elias-coat')
    check('the details say what it does', '+11 health' in await text('#pdetail') and 'Creeps' in await text('#pdetail'), await text('#pdetail'))
    hp = await stat('maxHp'); await tap('#wearit')
    check('wearing it helps', await stat('maxHp') == hp + 11, f'{hp} -> {await stat("maxHp")}')
    check('it is saved at once', await ev('JSON.parse(localStorage.getItem("co-save2")).worn.coat') == 'elias-coat')
    await tap('#takeoff'); check('taking it off takes the help away', await stat('maxHp') == hp); await tap('#wearit')

    # one of everything: names, words and pictures
    odd = await ev('''(async()=>{
      const I = await import('./items.js'), {ICONS} = await import('./icons.js'), odd = [];
      const all = [...Object.keys(I.WEAPONS).map(k=>['weapon',k]), ...Object.keys(I.CLOTHES).map(k=>[I.CLOTHES[k].slot,k]), ...Object.keys(I.CHARMS).map(k=>['charm',k])];
      for (const [type, base] of all) for (const r of [0,1,2,3]) {
        if (base === 'elias' && r !== 1) continue;
        for (let i = 0; i < 12; i++) { const g = base === 'elias' ? I.eliasCoat() : I.makeGear(type, base, r), t = [g.name, I.gearNote(g), ...I.gearLines(g)].join('|'); if (!g.name || /undefined|NaN|null/.test(t) || !ICONS[base] || (type !== 'weapon' && !I.gearLines(g).length)) odd.push(t); }
      }
      for (let i = 0; i < 3000; i++) { const g = I.rollGear(i % 3, 0.1); if (!I.SLOTS.some(s => s.id === g.type) || !I.gearNote(g)) odd.push(JSON.stringify(g)); }
      return odd.slice(0, 5)})()''')
    check('every piece has a name, a note, a use and a picture', not odd, str(odd))

    # choose by hand: one piece for each slot, through the screen
    pieces = [('weapon', 'greatsword', 'dmg'), ('hood', 'burial', 'quiet'), ('gloves', 'butcher', 'dmg'), ('boots', 'walker', 'speed'), ('charm', 'coin', 'silver')]
    await ev('''(()=>{const g=window.game; for (const [t,b] of %s) g.G.save.gear.push({...g.makeGear(t,b,0), id:'my-'+b, perks: t==='charm'?['greed']:[]}); })()''' % json.dumps([x[:2] for x in pieces]))
    for slot, base, key in pieces:
        before = await stat(key)
        await tap(f'#slot-{slot}')
        only = await ev('[...document.querySelectorAll(".grid .cell")].map(e=>e.id.slice(5))')
        await tap(f'#item-my-{base}'); await tap('#wearit')
        check(f'{slot}: only its own things are offered, and {base} works', f'my-{base}' in only and 'elias-coat' not in only and await stat(key) > before, f'{before} -> {await stat(key)}')
    await shot('worn')
    check('the blade is in hand', await ev('!!window.game.hero.held && window.game.hero.weapon.base==="greatsword"'))
    await tap('#slot-weapon'); await tap('#item-knives'); await tap('#wearit')
    check('back to the knives', await ev('window.game.G.save.weapon===null && !window.game.hero.held'))
    await tap('#item-my-greatsword'); await tap('#wearit'); await tap('#pclose')

    # out on a raid: what you find is yours to wear, but only yours to keep at home
    await ev('window.game.go("orchard")'); await step()
    check('you leave in what you chose', await ev('Object.values(window.game.R.worn).filter(Boolean).length') == 6, await ev('JSON.stringify(Object.values(window.game.R.worn).map(g=>g&&g.name))'))
    await ev('window.game.R.hp = window.game.R.st.maxHp / 2')
    await ev('''(()=>{const g=window.game,x={...g.makeGear('coat','carver',3),id:'found-coat',perks:['ward'],fresh:true}; g.R.bag.gear.push(x); g.R.events.gear(x)})()''')
    await shot('find'); await tap('#useit')
    check('a find can be worn on the spot', await ev('window.game.R.worn.coat.id==="found-coat" && window.game.G.save.worn.coat==="elias-coat"'))
    check('changing coats does not heal', abs(await ev('window.game.R.hp / window.game.R.st.maxHp') - 0.5) < 0.01)
    t0 = await ev('window.game.R.t'); await pg.keyboard.press('i'); await step(1)
    check('the raid waits while the satchel is open', await shown('#item-found-coat') and await ev('window.game.R.t') == t0)
    check('only what you brought and found is offered', set(await ev('[...document.querySelectorAll(".grid .cell")].map(e=>e.id.slice(5))')) == {'knives', 'elias-coat', 'found-coat', *('my-' + x[1] for x in pieces)})
    await shot('raid'); await pg.keyboard.press('Escape'); check('Escape closes it', not await shown('#panel'))
    await ev('window.game.R.hp = 1; window.game.R.enemies.forEach(e=>{e.dmg=999; if (e.state!=="sleep") {e.state="chase"; e.cd=0; e.x=window.game.hero.x+1; e.z=window.game.hero.z}})')
    for _ in range(12):
        await step(1)
        if await shown('#result'): break
    check('you fell', 'fell' in await text('#rTitle')); await shot('fell')
    await tap('#rNext'); await step()
    check('the found coat is gone, and you are back in your own', await ev('(()=>{const s=window.game.G.save; return !s.gear.some(g=>g.id==="found-coat") && s.worn.coat==="elias-coat" && s.gear.some(g=>g.id==="elias-coat")})()'))
    await tap('#bag'); check('the satchel still opens after a raid', await shown('#panel')); await tap('#pclose')

    # and home again
    await ev('window.game.go("orchard")'); await step()
    await ev('''(()=>{const g=window.game,x={...g.makeGear('coat','drover',2),id:'kept-coat',perks:['deep']}; g.R.bag.gear.push(x); g.R.events.gear(x)})()'''); await tap('#useit')
    check('deep pockets', await ev('window.game.R.st.capacity') == 40 + 11 + 10, str(await ev('window.game.R.st.capacity')))
    await ev('const R=window.game.R; window.game.warp(R.exit.x,R.exit.z); R.wentOut=true; window.game.act()'); await step(3)
    await tap('#rNext'); await step()
    check('brought home, still worn', await ev('window.game.G.save.worn.coat') == 'kept-coat')

    # Wren sews, the Tallyman buys
    await ev('Object.assign(window.game.G.save, {mats:{t:50,s:50,b:50}, silver:100}); window.game.G.save.worn.gloves=null; window.game.folk("stitcher")'); await tap('#sew-thin')
    check('Wren sews what you lack, and you put it on', await ev('(()=>{const s=window.game.G.save, g=s.gear.find(g=>g.id===s.worn.gloves); return g && g.base==="thin" && s.silver===85 && s.mats.b===44})()'))
    await tap('#sew-felt'); check('but not over what you wear', await ev('(()=>{const s=window.game.G.save; return s.worn.boots==="my-walker" && s.gear.some(g=>g.base==="felt" && g.fresh)})()')); await tap('#pclose')
    await ev('window.game.folk("tally")')
    for_sale = await ev('[...document.querySelectorAll("#pbody [id^=sell-]")].map(b=>b.id.slice(5))')
    worn = await ev('(()=>{const s=window.game.G.save; return [s.weapon,s.charm,...Object.values(s.worn)]})()')
    check("he offers nothing for what you wear, or for your brother's coat", not set(for_sale) & {*worn, 'elias-coat'} and 'my-butcher' in for_sale, str(for_sale))
    silver = await ev('window.game.G.save.silver'); await tap('#sell-my-butcher')
    check('sold', await ev('window.game.G.save.silver') == silver + 5 and not await ev('window.game.G.save.gear.some(g=>g.id==="my-butcher")')); await shot('tally'); await tap('#pclose')

    # a chest has a bottom
    kept = await ev('''(()=>{const g=window.game,s=g.G.save; g.go('orchard'); for (let i=0;i<80;i++) g.R.bag.gear.push(g.makeGear('hood','burial',i<70?0:3)); const R=g.R; g.warp(R.exit.x,R.exit.z); R.wentOut=true; g.act(); g.step(3);
      return {n:s.gear.length, relics:s.gear.filter(g=>g.rarity===3).length, coat:s.gear.some(g=>g.id==='elias-coat'), worn:[s.weapon,s.charm,...Object.values(s.worn)].filter(Boolean).every(id=>s.gear.some(g=>g.id===id))}})()''')
    check('a full chest sells only the poorest', kept == {'n': 60, 'relics': 10, 'coat': True, 'worn': True}, str(kept))
    check('and says so', 'Tallyman took' in await text('#rList'), await text('#rList')); await shot('full')
    await tap('#rNext'); await step()
    # it all comes back
    worn = await ev('JSON.stringify([window.game.G.save.weapon, window.game.G.save.worn])')
    await pg.reload(); await until_ready(pg, 'window.game && window.game.ready', errs)
    check('worn gear survives a reload', await ev('JSON.stringify([window.game.G.save.weapon, window.game.G.save.worn])') == worn, worn)
    report(errs)
    await b.close()

async def belt(p):
    b, pg, errs = await open_page(p, w=390, h=750, scale=1)
    ev = pg.evaluate
    await ev('window.game.manual(true)'); await pg.tap('#enter', timeout=20000); await ev('window.game.step(0.2)')
    r = await ev('''async () => { const g = window.game, s = g.G.save, R = g.R, {tonicCount} = await import('./raid.js'), D = await import('./dead.js'), out = {}; s.tonics = 7; g.go('orchard', {omen: 'none', walker: null, grown: 0}); for (const e of R.enemies.splice(0)) D.letGo(e); R.traps = []; g.step(0.2);
      const drink = () => { R.hp = 1; g.drink(); return R.hp > 1; }; out.start = tonicCount(); out.free = R.free; out.drunk = [drink(), drink(), tonicCount()]; g.title(); document.getElementById('enter').click(); for (const e of R.enemies.splice(0)) D.letGo(e); out.back = tonicCount();
      out.last = [drink(), drink(), drink(), s.tonics]; R.bag.tonics = 1; out.found = [tonicCount(), drink(), s.tonics, tonicCount()]; g.village(); g.go('orchard', {omen: 'none', walker: null}); out.next = tonicCount(); return out; }''')
    check('three tonics of your own fit on the belt, however many you own', r['start'] == 3 + r['free'] and r['drunk'] == [True, True, 1 + r['free']] and r['free'] == 1, str(r))   # one is always with you, and is drunk first
    check('and going back to a raid does not fill it again', r['back'] == r['drunk'][2] and r['last'] == [True, True, False, 4], str(r))
    check('what you find comes on top, and the next raid starts with three again', r['found'] == [1, True, 4, 0] and r['next'] == 3 + r['free'], str(r))
    report(errs); await b.close()

async def main():
    async with async_playwright() as p:
        parts = {'wear': wear, 'looks': looks, 'belt': belt}
        await asyncio.gather(*[parts[n](p) for n in sys.argv[1:] or parts])
asyncio.run(main())
finish()
