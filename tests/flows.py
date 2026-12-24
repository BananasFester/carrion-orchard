"""Plays the whole loop once: village, upgrades, building, a raid with a floor under it, getting home, dying, reloading.

    python flows.py              everything
    python flows.py home raid    only these parts
"""
import asyncio, json, sys
from harness import *

class Play:   # a page, and hands to play it with
    def __init__(self, pg): self.pg, self.ev = pg, pg.evaluate
    async def step(self, s=0.3): await self.ev(f'window.game.step({s}); window.game.render()')
    async def shot(self, n): await self.pg.screenshot(path=f'{SHOTS}/f_{n}.png')
    async def visible(self, sel): return await self.ev(f'(()=>{{const e=document.querySelector("{sel}"); if(!e||e.closest("[hidden]")) return false; const r=e.getBoundingClientRect(), c=getComputedStyle(e); return r.width>0&&r.height>0&&c.visibility!=="hidden"&&c.display!=="none"}})()')
    async def put_down(self): await self.pg.click('#cardok' if await self.visible('#cardok') else '#notnow' if await self.visible('#notnow') else '#keepit'); await self.step(0.3)
    async def tap(self, sel):
        if sel == '#act' and await self.visible('#card'):   # a page can turn up a second after the thing that held it
            print('  late card', await self.ev('document.querySelector("#card h2").textContent')); await self.put_down()
        try: await self.pg.click(sel, timeout=6000)
        except Exception:
            if not await self.visible('#card'): raise   # a late page got in the way: put it down and try again
            await self.put_down(); await self.pg.click(sel, timeout=8000)
        await self.step(0.1)
    async def cards(self):
        seen = []
        for i in range(6):
            if not await self.visible('#card'): break
            seen.append(await self.ev('document.querySelector("#card h2").textContent')); await self.put_down()
        return seen
    async def mats(self): return await self.ev('JSON.stringify([window.game.G.save.mats, window.game.G.save.silver, window.game.G.save.hearts])')
    async def alone(self): await self.ev('(async()=>{const D=await import("./dead.js"),R=window.game.R; for (const e of R.enemies.splice(0)) D.letGo(e); R.after=[]; R.action=null})()')
    async def strong(self): await self.ev('const R=window.game.R; R.st.maxHp=9000; R.hp=9000')
    async def act(self, kind, pick='0', secs=3, near=1.4):
        a = await self.ev(f'window.game.R.acts.filter(a=>a.kind==="{kind}"&&!a.used).map(a=>[a.x,a.z])')
        x, z = a[int(pick)]
        await self.ev(f'window.game.warp({x},{z + near})'); await self.step(0.2)
        lab = await self.ev('document.querySelector("#act span").textContent')
        await self.tap('#act'); await self.step(secs); return lab

async def start(p):
    b, pg, errs = await open_page(p, w=390, h=750, scale=1)
    h = Play(pg); await h.ev('window.game.manual(true)'); await h.tap('#enter'); await h.step(0.5)
    return b, pg, errs, h, h.ev

async def home(p):
    b, pg, errs, h, ev = await start(p)
    folk = {i: (x, z) for i, x, z in await ev('window.game.V.folkList().map(f=>[f.id,f.x,f.z])')}
    x, z = folk['smith']; await ev(f'window.game.warp({x+1.3},{z+0.6})'); await h.step(0.4)
    check('talk button at smith', await h.visible('#act'), await ev('document.querySelector("#act span").textContent'))
    await h.tap('#act'); await h.step(0.3); await h.shot('smith')
    check('smith panel', await h.visible('#panel'))
    check('upgrade disabled when poor', await ev('document.getElementById("upgrade").disabled'))
    await ev('const s=window.game.G.save; s.mats.t=60; s.mats.s=60; s.mats.b=40; s.silver=200; s.hearts=2')
    await h.tap('#pclose'); await h.tap('#act'); await h.tap('#upgrade')
    check('smith upgrade bought', await ev('window.game.G.save.up.smith==1'), await h.mats())
    await h.tap('#forge-sword')
    check('forged sword is carried', await ev('(()=>{const s=window.game.G.save; const g=s.gear.find(g=>g.id===s.weapon); return g && g.base==="sword" && !!window.game.hero.weapon})()'))
    await h.shot('smith2'); await h.tap('#pclose')
    for who in ['setter', 'widow', 'tally', 'stitcher']:
        x, z = folk[who]; await ev(f'window.game.warp({x},{z+1.4})'); await h.step(0.3)
        await ev(f'window.game.folk("{who}")'); await h.step(0.1); await h.shot(who); await h.tap('#pclose')
    # building
    await ev('window.game.warp(2,4)'); await h.step(0.5)
    await h.tap('#buildbtn'); await h.step(0.6); await h.shot('build')
    n0 = await ev('window.game.G.save.layout.length'); m0 = await h.mats()
    await h.tap('#tab-Homes'); await h.shot('homes'); await h.tap('#build-cottage'); await h.step(0.4); await h.shot('ghost')
    # drag the ground to move it
    await pg.mouse.move(195, 330); await pg.mouse.down(); await pg.mouse.move(250, 390, steps=6); await pg.mouse.up(); await h.step(0.3); await h.shot('ghost2')
    if not await ev('window.game.V.build.ok'):
        for dx, dz in [(1, 0), (0, 1), (-2, 0), (0, -2), (3, 3), (-3, 3), (4, -4), (-5, 5), (6, 6), (-9, 0), (0, 9), (9, 0)]:
            await ev(f'window.game.V.build.cam.x+={dx}; window.game.V.build.cam.z+={dz}'); await h.step(0.2)
            if await ev('window.game.V.build.ok'): break
    await h.tap('#bturn')
    if not await ev('window.game.V.build.ok'): await h.tap('#bturn')
    await h.tap('#bplace'); await h.step(0.3)
    check('cottage placed', await ev('window.game.G.save.layout.length') == n0 + 1, m0 + ' -> ' + await h.mats())
    await h.shot('placed')
    # select it again, look at it, then take it away
    await ev('(()=>{const s=window.game.G.save.layout; const it=s[s.length-1]; window.game.V.build.cam.x=it.x; window.game.V.build.cam.z=it.z})()'); await h.step(1.5)
    await ev('window.game.V.tapAt(innerWidth/2, innerHeight/2)')
    picked = await ev('window.game.V.selected() && window.game.V.selected().it.t'); check('tap selects it', picked == 'cottage', str(picked))
    m1 = await h.mats(); await ev('window.game.tray()'); await h.step(0.1); await h.shot('selected'); await h.tap('#bremove')
    check('removed and refunded', await ev('window.game.G.save.layout.length') == n0, m1 + ' -> ' + await h.mats())
    await h.tap('#tab-Lights'); await h.tap('#build-lantern')
    if not await ev('window.game.V.build.ok'): await ev('window.game.V.build.cam.x+=3; window.game.V.build.cam.z+=3'); await h.step(0.2)
    await h.tap('#bplace')
    await h.tap('#tab-Fences'); await h.tap('#build-fence')
    for i in range(12):
        if await ev('window.game.V.build.ok'): break
        await ev('window.game.V.build.cam.x-=1.5'); await h.step(0.2)
    await h.tap('#bplace'); await h.step(0.3)
    check('fence keeps coming', await ev('!!window.game.V.build.ghost')); await h.tap('#bcancel')
    await h.tap('#broof'); await h.step(0.2); await h.shot('roof'); await h.tap('#bdone')
    check('left build mode', not await ev('window.game.V.build.on'))
    # the gate
    await ev('window.game.warp(0,-12)'); await h.step(0.6); await h.shot('gate_open')
    await ev('window.game.stick(0,-1)'); await h.step(1.2); await ev('window.game.stick(0,0)')
    check('walking into the gate opens the map', await h.visible('#panel') and await h.visible('#go-orchard')); await h.shot('map')
    await h.tap('#go-orchard')
    check('raid started', await ev('window.game.mode()') == 'raid')
    check('no exit button on arrival', not await h.visible('#act'))
    z0 = await ev('window.game.hero.z'); await ev('window.game.stick(0,-1)'); await h.step(1.5); await ev('window.game.stick(0,0)'); await h.step(0.2)
    check('walks north', await ev('window.game.hero.z') < z0 - 5, f"{z0} -> {await ev('window.game.hero.z')}")
    await ev('window.game.stick(0,-0.4)'); await h.step(0.5); check('gentle push creeps', await ev('window.game.hero.sneak')); await ev('window.game.stick(0,0)')
    report(errs); await b.close()

async def raid(p):
    b, pg, errs, h, ev = await start(p)
    await ev('window.game.go("orchard", {omen:"none", walker:null, grown:0, door:0})'); await h.step(0.5)
    # only the riser is met here: the rest of the dead have their own test, nights.py
    await h.alone(); await h.strong()
    lab = await h.act('chest'); await h.shot('chest_card'); print('  chest ->', lab, await h.cards()); await h.step(1.5)
    check('chest paid out', await ev('window.game.R.bag.c>0 && window.game.R.bag.gear.length>0'), await ev('JSON.stringify([window.game.R.bag.c, window.game.R.bag.gear.map(g=>g.name)])'))
    await h.act('node', pick=str(await ev('window.game.R.acts.filter(a=>a.kind==="node"&&!a.used).findIndex(a=>["timber","stone","bone"].includes(a.res))'))); await ev('window.game.hero.z -= 1.4'); await h.step(1)   # to where it stood, so that nothing lies out of reach
    check('harvest node', await ev('window.game.R.bag.t+window.game.R.bag.s+window.game.R.bag.b>0'), await ev('JSON.stringify(window.game.R.bag)'))
    await h.act('node', pick=str(await ev('(async()=>{const {FINDS}=await import("./items.js"); return window.game.R.acts.filter(a=>a.kind==="node"&&!a.used).findIndex(a=>FINDS[a.res])})()'))); await ev('window.game.hero.z -= 1.4'); await h.step(1)
    check('and something the village needs', await ev('Object.values(window.game.R.bag.finds).reduce((a,b)=>a+b,0)>0'), await ev('JSON.stringify(window.game.R.bag.finds)'))
    e0 = await ev('window.game.R.enemies.length')
    sk = await ev('window.game.R.acts.findIndex(a=>a.kind==="grave"&&!a.used)'); await ev(f'window.game.R.acts[{sk}].loot={{c:[8,14],riser:"minion"}}')
    a = await ev(f'[window.game.R.acts[{sk}].x, window.game.R.acts[{sk}].z]')
    await ev(f'window.game.warp({a[0]},{a[1]+1.2})'); await h.step(0.2); await h.tap('#act'); await h.step(1.9); await h.shot('grave')
    check('grave gives a riser', await ev('window.game.R.enemies.length') == e0 + 1)
    await h.step(1); print('  cards', await h.cards()); await h.step(7)   # there may be a letter under it
    check('auto swing kills the riser', await ev('window.game.R.enemies.length') <= e0, f"carved {await ev('window.game.R.carved')}"); print('  cards', await h.cards())
    await h.act('note', secs=1); await h.shot('note'); c = await h.cards(); check('note read', len(c) > 0, str(c))
    # the crypt: locked, then with the key, then down
    await h.act('crypt', secs=0.3); check('crypt locked without key', await ev('window.game.R.acts.some(a=>a.kind==="crypt"&&!a.used)') and not await ev('window.game.R.at'))
    await h.act('trunk', pick=str(await ev('window.game.R.acts.filter(a=>a.kind==="trunk"&&!a.used).findIndex(a=>a.loot.key==="crypt")')), secs=1); await h.step(2); print('  cards', await h.cards())
    check('crypt key in hand', await ev('window.game.R.bag.keys.includes("crypt")'))
    await h.act('crypt', secs=2.5); await h.shot('crypt_open'); await h.step(6)
    way = lambda to: ev(f'window.game.R.acts.filter(a=>a.kind==="way"&&!a.used).findIndex(a=>a.to==="{to}")')
    lab = await h.act('way', pick=str(await way('crypt/1')), secs=1.2, near=1); print('  cards', await h.cards()); await h.step(0.5); await h.shot('floor')
    check('there are steps behind the door', await ev('window.game.R.at') == 'crypt/1', lab)
    await h.alone(); await h.act('way', pick=str(await way('crypt/2')), secs=1.2, near=0.6); print('  cards', await h.cards()); check('and more behind those', await ev('window.game.R.at') == 'crypt/2')
    # whoever is at the bottom has the key to the chapel
    await ev('(async()=>{const {hurtEnemy}=await import("./raid.js"),g=window.game,R=g.R,D=await import("./dead.js"); for (const e of [...R.enemies]) if (!e.guard) { R.enemies.splice(R.enemies.indexOf(e),1); D.letGo(e); } const e=R.enemies[0]; g.warp(e.x,e.z+3); g.step(0.5); hurtEnemy(e,1e6,0,1,false)})()'); await h.strong()
    await h.step(2.5); await h.shot('chapel_key'); print('  cards', await h.cards())
    for i in range(4): await ev('(()=>{const g=window.game,p=g.R.pickups.find(p=>!p.done); if (p) g.warp(p.obj.position.x,p.obj.position.z)})()'); await h.step(1.2); print('  cards', await h.cards())
    check('chapel unlocked', await ev('window.game.G.save.unlocked.chapel')); check('and midnight', await ev('window.game.G.save.hours.orchard') == 1)
    await h.step(2.5); print('  cards', await h.cards())   # the page that lay under it
    ups = await ev('window.game.R.acts.filter(a=>a.kind==="way").map(a=>a.to)'); await h.alone()
    check('there is a short way back to daylight', '' in ups, str(ups)); await h.act('way', pick=str(ups.index('')), secs=1.2, near=0.6); check('which leads there', await ev('window.game.R.at') == '')
    # home
    bag = await ev('JSON.stringify([window.game.R.bag.t, window.game.R.bag.s, window.game.R.bag.b, window.game.R.bag.c, window.game.R.bag.finds, window.game.R.bag.gear.length])')
    before = await h.mats(); g0 = await ev('window.game.G.save.gear.length')
    await h.alone(); await h.act('exit', secs=3); await h.shot('result'); check('result screen', await h.visible('#result'), 'bag ' + bag)
    await h.tap('#rNext'); await h.step(0.6); await h.shot('home')
    check('loot kept', await ev('window.game.G.save.gear.length') > g0, before + ' -> ' + await h.mats())
    check('back inside the village', await ev('window.game.mode()') == 'village' and await ev('window.game.hero.z') < -9)
    await ev('window.game.stash()'); await h.step(0.1); await h.shot('stash'); await h.tap('#pclose')
    # and once without getting there
    await ev('window.game.go("orchard", {omen:"none", walker:null, scenes:{door:0, crypt:0}})'); await h.step(0.5)
    before = await h.mats()
    await ev('const R=window.game.R; R.bag.t=9; R.bag.c=50; R.bag.finds.iron=3; R.hp=5; const e=R.enemies.find(e=>e.kind==="brute"||e.kind==="minion"); window.game.warp(e.x,e.z+1.6)'); await h.step(1)
    for i in range(14):
        if await h.visible('#result'): break
        await ev('window.game.R.st.free=window.game.R.hp=Math.min(5,window.game.R.hp)'); await h.step(1); await h.cards()
    await h.shot('death'); check('death shows result', await h.visible('#result'), await ev('document.getElementById("rTitle").textContent'))
    check('death loses the satchel', before == await h.mats()); await h.tap('#rNext'); await h.step(0.3)
    check('village after death', await ev('window.game.mode()') == 'village')
    # reload keeps the village
    saved = await ev('localStorage.getItem("co-save2").length'); await ev('window.game.G.save.up.smith=1'); await ev('window.game.keep()')
    await pg.reload(); await until_ready(pg, 'window.game && window.game.ready', errs)
    check('save survives reload', await ev('window.game.G.save.up.smith==1 && window.game.G.save.unlocked.chapel'), f'{saved} bytes, button: ' + await ev('document.getElementById("enter").textContent'))
    report(errs); await b.close()

async def main():
    parts = {'home': home, 'raid': raid}
    async with async_playwright() as p:
        await asyncio.gather(*[parts[n](p) for n in (sys.argv[1:] or parts)])
if __name__ == '__main__':
    asyncio.run(main()); finish()
