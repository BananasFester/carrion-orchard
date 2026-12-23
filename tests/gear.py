"""Gear: finding, choosing what to wear, selling, and what a death costs."""
import asyncio, json
from harness import *

async def main():
    async with async_playwright() as p:
        b, pg, errs = await open_page(p, w=390, h=750, scale=1)
        ev = pg.evaluate
        async def step(s=0.2): await ev(f'window.game.step({s}); window.game.render()')
        async def shot(n): await pg.screenshot(path=f'{SHOTS}/g_{n}.png')
        async def tap(sel): await pg.tap(sel, timeout=3000)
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
        check('deep pockets', await ev('window.game.R.st.capacity') == 30 + 11 + 10, str(await ev('window.game.R.st.capacity')))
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
        check('sold', await ev('window.game.G.save.silver') == silver + 8 and not await ev('window.game.G.save.gear.some(g=>g.id==="my-butcher")')); await shot('tally'); await tap('#pclose')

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
asyncio.run(main())
finish()
