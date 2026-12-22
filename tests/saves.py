"""Saves must survive updates: older saves, hand-over from the host page, and no storage at all."""
import asyncio
from harness import *

async def fresh(p, init=None):
    b, pg, errs = await open_page(p, scale=1, init=init)
    await pg.evaluate('window.game.manual(true)')
    return b, pg, errs

async def main():
    async with async_playwright() as p:
        # progress from the first raid test comes across
        old = "if(!sessionStorage.x){sessionStorage.x=1; localStorage.clear(); localStorage.setItem('co-raid', JSON.stringify({lv:{smith:2,setter:1,stitcher:0,widow:1},parts:17,hearts:2}))}"
        b, pg, errs = await fresh(p, old)
        got = await pg.evaluate('JSON.stringify([window.game.G.save.up, window.game.G.save.mats.b, window.game.G.save.hearts, document.getElementById("enter").textContent])')
        check('old raid test progress carried over', '"smith":2' in got and ',17,2,' in got, got)
        # start over takes two taps
        await pg.tap('#fresh'); check('first tap only asks', await pg.evaluate('window.game.G.save.mats.b') == 17, await pg.evaluate('document.getElementById("fresh").textContent'))
        await pg.tap('#fresh'); check('second tap erases', await pg.evaluate('window.game.G.save.mats.b') == 0 and await pg.evaluate('window.game.G.save.up.smith') == 0)
        report(errs); await b.close()
        # a save handed over by the claude.ai page keeps what you had (that host only)
        hot = "window.claude={hot:{data:{save:{v:2,mats:{t:5,s:6,b:7},silver:8,hearts:1,burned:0,tonics:0,gear:[],up:{smith:1},found:{},unlocked:{chapel:true},notes:[],layout:[{t:'cottage',x:4,z:4,r:0}],talked:{},seenHelp:true}},snapshot(f){window.__snap=f},ready(f){f(window.claude.hot.data)}}}; localStorage.clear()"
        b, pg, errs = await fresh(p, hot)
        got = await pg.evaluate('JSON.stringify([window.game.G.save.mats, window.game.G.save.unlocked, window.game.G.save.layout.length])')
        check('restored after a page update', '"t":5' in got and '"chapel":true' in got, got)
        check('snapshot hands it back', await pg.evaluate('window.__snap().save.silver') == 8)
        report(errs); await b.close()
        # no storage at all (private browsing)
        b, pg, errs = await fresh(p, "Object.defineProperty(window,'localStorage',{get(){throw new Error('no storage')}})")
        await pg.tap('#enter'); await pg.evaluate('window.game.step(0.5); window.game.go("orchard"); window.game.step(1); window.game.village(); window.game.step(0.5)')
        check('plays with no storage', await pg.evaluate('window.game.mode()') == 'village')
        report(errs); await b.close()
asyncio.run(main())
finish()
