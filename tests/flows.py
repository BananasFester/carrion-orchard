"""Plays the whole loop once: village, upgrades, building, a raid, getting home, dying, reloading."""
import asyncio, json
from harness import *
async def main():
    async with async_playwright() as p:
        b, pg, errs = await open_page(p, w=390, h=750, scale=1)
        ev = pg.evaluate
        await ev('window.game.manual(true)')
        async def step(s=0.3): await ev(f'window.game.step({s}); window.game.render()')
        async def shot(n): await pg.screenshot(path=f'{SHOTS}/f_{n}.png')
        async def tap(sel):
            if sel == '#act' and await visible('#card'):   # a page can turn up a second after the thing that held it
                print('  late card', await ev('document.querySelector("#card h2").textContent'))
                await pg.click('#cardok' if await visible('#cardok') else '#keepit'); await step(0.3)
            try:
                await pg.click(sel, timeout=6000)
            except Exception:
                if not await visible('#card'): raise   # a late page got in the way: put it down and try again
                await pg.click('#cardok' if await visible('#cardok') else '#keepit'); await step(0.3)
                await pg.click(sel, timeout=8000)
            await step(0.1)
        async def visible(sel): return await ev(f'(()=>{{const e=document.querySelector("{sel}"); if(!e||e.closest("[hidden]")) return false; const r=e.getBoundingClientRect(), c=getComputedStyle(e); return r.width>0&&r.height>0&&c.visibility!=="hidden"&&c.display!=="none"}})()')
        async def mats(): return await ev('JSON.stringify([window.game.G.save.mats, window.game.G.save.silver, window.game.G.save.hearts])')

        await tap('#enter'); await step(0.5)
        # 1 talk to the smith
        spot = json.loads(await ev('JSON.stringify(window.game.V.folkList().map(f=>[f.id,f.x,f.z]))'))
        folk = {i:(x,z) for i,x,z in spot}
        x,z = folk['smith']; await ev(f'window.game.warp({x+1.3},{z+0.6})'); await step(0.4)
        check('talk button at smith', await visible('#act'), await ev('document.querySelector("#act span").textContent'))
        await tap('#act'); await step(0.3); await shot('smith')
        check('smith panel', await visible('#panel'))
        check('upgrade disabled when poor', await ev('document.getElementById("upgrade").disabled'))
        await ev('const s=window.game.G.save; s.mats.t=60; s.mats.s=60; s.mats.b=40; s.silver=200; s.hearts=2')
        await tap('#pclose'); await tap('#act'); await tap('#upgrade')
        check('smith upgrade bought', await ev('window.game.G.save.up.smith==1'), await mats())
        await tap('#forge-sword')
        check('forged sword is carried', await ev('(()=>{const s=window.game.G.save; const g=s.gear.find(g=>g.id===s.weapon); return g && g.base==="sword" && !!window.game.hero.weapon})()'))
        await shot('smith2'); await tap('#pclose')
        for who in ['setter','widow','tally','stitcher']:
            x,z = folk[who]; await ev(f'window.game.warp({x},{z+1.4})'); await step(0.3)
            await ev(f'window.game.folk("{who}")'); await step(0.1); await shot(who); await tap('#pclose')
        # 2 build
        await ev('window.game.warp(2,4)'); await step(0.5)
        await tap('#buildbtn'); await step(0.6); await shot('build')
        n0 = await ev('window.game.G.save.layout.length'); m0 = await mats()
        await tap('#build-cottage'); await step(0.4); await shot('ghost')
        ok = await ev('window.game.V.build.ok')
        # drag the ground to move the ghost
        await pg.mouse.move(195, 330); await pg.mouse.down(); await pg.mouse.move(250, 390, steps=6); await pg.mouse.up(); await step(0.3); await shot('ghost2')
        if not await ev('window.game.V.build.ok'):
            for dx,dz in [(1,0),(0,1),(-2,0),(0,-2),(3,3),(-3,3),(4,-4),(-5,5),(6,6)]:
                await ev(f'window.game.V.build.cam.x+={dx}; window.game.V.build.cam.z+={dz}'); await step(0.2)
                if await ev('window.game.V.build.ok'): break
        await tap('#bturn'); await tap('#bplace'); await step(0.3)
        check('cottage placed', await ev('window.game.G.save.layout.length') == n0+1, m0 + ' -> ' + await mats())
        await shot('placed')
        # select it again, move, then remove
        sx = await ev('(()=>{const s=window.game.G.save.layout; const it=s[s.length-1]; window.game.V.build.cam.x=it.x; window.game.V.build.cam.z=it.z; return [it.x,it.z]})()'); await step(1.5)
        await ev('window.game.V.tapAt(innerWidth/2, innerHeight/2)')
        picked = await ev('window.game.V.selected() && window.game.V.selected().it.t')
        check('tap selects it', picked == 'cottage', str(picked))
        m1 = await mats()
        await ev('window.game.tray()'); await step(0.1); await shot('selected')
        await tap('#bremove')
        check('removed and refunded', await ev('window.game.G.save.layout.length') == n0, m1 + ' -> ' + await mats())
        await tap('#tab-Lights'); await tap('#build-lantern'); await tap('#bplace'); 
        await tap('#tab-Fences'); await tap('#build-fence'); await tap('#bplace'); await step(0.3)
        check('fence keeps coming', await ev('!!window.game.V.build.ghost')); await tap('#bplace'); await tap('#bcancel')
        await tap('#broof'); await step(0.2); await shot('roof')
        await tap('#bdone')
        check('left build mode', not await ev('window.game.V.build.on'))
        # 3 gate
        await ev('window.game.warp(0,-12)'); await step(0.6); await shot('gate_open')
        await ev('window.game.stick(0,-1)'); await step(1.2); await ev('window.game.stick(0,0)')
        check('walking into the gate opens the map', await visible('#panel') and await visible('#go-orchard'))
        await tap('#go-orchard')
        check('raid started', await ev('window.game.mode()') == 'raid')
        check('no exit button on arrival', not await visible('#act'))
        z0 = await ev('window.game.hero.z'); await ev('window.game.stick(0,-1)'); await step(1.5); await ev('window.game.stick(0,0)'); await step(0.2)
        check('walks north', await ev('window.game.hero.z') < z0 - 5, f"{z0} -> {await ev('window.game.hero.z')}")
        await ev('window.game.stick(0,-0.4)'); await step(0.5)
        check('gentle push creeps', await ev('window.game.hero.sneak')); await ev('window.game.stick(0,0)')
        # only the riser is met here: the rest of the dead have their own test, nights.py
        await ev('(async()=>{const D=await import("./dead.js"),R=window.game.R; for (const e of R.enemies.splice(0)) {D.putAway(e); e.actor.dispose()}})()')
        god = 'const R=window.game.R; R.st.maxHp=900; R.hp=900'
        await ev(god)
        async def go_act(kind, pick='0', secs=3):
            a = json.loads(await ev(f'JSON.stringify(window.game.R.acts.filter(a=>a.kind==="{kind}"&&!a.used).map(a=>[a.x,a.z]))'))
            x,z = a[int(pick)]
            await ev(f'window.game.warp({x},{z+1.4})'); await step(0.2)
            lab = await ev('document.querySelector("#act span").textContent')
            await tap('#act'); await step(secs); return lab
        async def close_cards():
            seen=[]
            for i in range(5):
                if not await visible('#card'): break
                seen.append(await ev('document.querySelector("#card h2").textContent'))
                if await visible('#cardok'): await tap('#cardok')
                elif await visible('#keepit'): await tap('#keepit')
            return seen
        lab = await go_act('chest'); await shot('chest_card')
        print('  chest ->', lab, await close_cards())
        await step(1.5)
        check('chest paid out', await ev('window.game.R.bag.c>0 && window.game.R.bag.gear.length>0'), await ev('JSON.stringify([window.game.R.bag.c, window.game.R.bag.gear.map(g=>g.name)])'))
        await go_act('node'); await ev('window.game.hero.z -= 1.4'); await step(1)   # to where it stood, so that nothing lies out of reach
        check('harvest node', await ev('window.game.R.bag.t+window.game.R.bag.s+window.game.R.bag.b>0'), await ev('JSON.stringify(window.game.R.bag)'))
        e0 = await ev('window.game.R.enemies.length')
        sk = await ev('window.game.R.acts.findIndex(a=>a.kind==="grave"&&!a.used)'); await ev(f'window.game.R.acts[{sk}].loot={{c:[8,14],riser:"minion"}}')
        a = json.loads(await ev(f'JSON.stringify([window.game.R.acts[{sk}].x, window.game.R.acts[{sk}].z])'))
        await ev(f'window.game.warp({a[0]},{a[1]+1.2})'); await step(0.2); await tap('#act'); await step(1.9); await shot('grave')
        check('grave gives a riser', await ev('window.game.R.enemies.length') == e0+1)
        await step(1); print('  cards', await close_cards()); await step(7)   # there may be a letter under it
        check('auto swing kills the riser', await ev('window.game.R.enemies.length') <= e0, f"carved {await ev('window.game.R.carved')}")
        print('  cards', await close_cards())
        # notes
        await go_act('note', secs=1); await shot('note'); c = await close_cards(); check('note read', len(c)>0, str(c))
        # the crypt: locked, then with the key
        await go_act('crypt', secs=0.3)
        check('crypt locked without key', await ev('window.game.R.acts.some(a=>a.kind==="crypt"&&!a.used)'))
        await go_act('trunk', pick=str(await ev('window.game.R.acts.filter(a=>a.kind==="trunk"&&!a.used).findIndex(a=>a.loot.key==="crypt")')), secs=1); await step(2); print('  cards', await close_cards())
        check('crypt key in hand', await ev('window.game.R.bag.keys.includes("crypt")'))
        clear = 'const R=window.game.R; for (const e of R.enemies.splice(0)) e.actor.group.visible=false; R.action=null'
        await ev('window.game.warp(0,-22.5)'); await ev(clear)
        await go_act('crypt', secs=2.5); await shot('crypt_open')
        await step(6); await ev(god); await ev('window.game.warp(0,-25)'); await ev(clear)
        ch = await ev('window.game.R.acts.findIndex(a=>a.kind==="chest"&&a.loot&&a.loot.key==="chapel"&&!a.used)')
        a = json.loads(await ev(f'JSON.stringify([window.game.R.acts[{ch}].x, window.game.R.acts[{ch}].z])'))
        await ev(f'window.game.warp({a[0]},{a[1]+1.5})'); await step(0.2); await tap('#act'); await step(3); await shot('chapel_key'); print('  cards', await close_cards())
        await step(2); print('  cards', await close_cards())
        check('chapel unlocked', await ev('window.game.G.save.unlocked.chapel'))
        await step(1.6); print('  cards', await close_cards())   # the page that lay under it
        # get home
        bag = await ev('JSON.stringify([window.game.R.bag.t, window.game.R.bag.s, window.game.R.bag.b, window.game.R.bag.c, window.game.R.bag.gear.length])')
        before = await mats(); g0 = await ev('window.game.G.save.gear.length')
        await go_act('exit', secs=3); await shot('result')
        check('result screen', await visible('#result'), 'bag ' + bag)
        await tap('#rNext'); await step(0.6); await shot('home')
        check('loot kept', await ev('window.game.G.save.gear.length') > g0, before + ' -> ' + await mats())
        check('back inside the village', await ev('window.game.mode()') == 'village' and await ev('window.game.hero.z') < -9)
        # stash
        await ev('window.game.stash()'); await step(0.1); await shot('stash'); await tap('#pclose')
        # die once
        await ev('window.game.go("orchard", {omen:"none", walker:null, scenes:{door:0, crypt:0}})'); await step(0.5)
        before = await mats()
        await ev('const R=window.game.R; R.bag.t=9; R.bag.c=50; R.hp=5; window.game.warp(0,-19)'); await step(1)
        for i in range(12):
            await step(1)
            if await visible('#result'): break
        await shot('death')
        check('death shows result', await visible('#result'), await ev('document.getElementById("rTitle").textContent'))
        check('death loses the satchel', before == await mats())
        await tap('#rNext'); await step(0.3)
        check('village after death', await ev('window.game.mode()') == 'village')
        # reload keeps the village
        saved = await ev('localStorage.getItem("co-save2").length')
        await pg.reload(); await until_ready(pg, 'window.game && window.game.ready', errs)
        check('save survives reload', await ev('window.game.G.save.up.smith==1 && window.game.G.save.unlocked.chapel'), f'{saved} bytes, button: ' + await ev('document.getElementById("enter").textContent'))
        report(errs)
        await b.close()
asyncio.run(main())
finish()
