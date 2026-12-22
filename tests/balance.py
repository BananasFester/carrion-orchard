"""A bot plays each area and reports the damage taken. Use it after changing combat numbers.

    python balance.py none orchard 0.6          gear: none | mid | good
    python balance.py mid orchard,chapel,mill 0.85   last number is skill, 0 to 1
"""
import asyncio, json, sys
from pathlib import Path
from harness import *
bot = (Path(__file__).parent / 'bot.js').read_text()
GEAR = sys.argv[1] if len(sys.argv) > 1 else 'none'
AREAS = (sys.argv[2] if len(sys.argv) > 2 else 'orchard').split(',')
SKILL = float(sys.argv[3]) if len(sys.argv) > 3 else 0.6
async def main():
    async with async_playwright() as p:
        b, pg, errs = await open_page(p, w=390, h=750, scale=0.5)
        ev = pg.evaluate
        await ev('window.game.manual(true)'); await pg.click('#enter'); await ev(bot + '\n;0')
        for area in AREAS:
            setup = {'none': '', 'mid': "s.up={smith:1,setter:1,stitcher:1,widow:1}; s.gear=[{id:'x1',type:'weapon',base:'sword',rarity:1,perks:[],name:'Fine Short Sword'}]; s.weapon='x1'; s.tonics=2;",
                     'good': "s.up={smith:2,setter:2,stitcher:2,widow:2}; s.burned=4; s.gear=[{id:'x2',type:'weapon',base:'greatsword',rarity:2,perks:['leech'],name:'Grim Greatsword'}]; s.weapon='x2'; s.tonics=3;"}[GEAR]
            await ev('(()=>{const s=window.game.G.save; s.unlocked.chapel=s.unlocked.mill=true; ' + setup + '})()')
            await ev(f'window.game.go("{area}")')
            await ev('window.game.step(0.2)')
            st = json.loads(await ev('JSON.stringify([window.game.R.st.maxHp, window.game.R.st.dmg, window.game.R.enemies.length, window.game.R.weapon&&window.game.R.weapon.name])'))
            print(f'== {area} with {GEAR} gear: hp {st[0]}, damage {st[1]:.2f}, {st[2]} enemies, weapon {st[3] or "knives"}')
            pois = json.loads(await ev('JSON.stringify(window.game.R.pois.map(p=>[p.id,p.x,p.z,p.r||7]))'))
            await ev('window.bot = window.runBot({skill:%f}); 0' % SKILL)
            for pid, x, z, r in pois:
                await ev(f'window.game.warp({x},{z+min(r,7)+1.5})')
                res = await ev(f'JSON.stringify(window.bot([{x},{z}], {max(r,8)}, 45))')
                res = json.loads(res)
                print(f'   {pid:9s} {res}')
                if res['over']: break
            tot = await ev('JSON.stringify({bag:[window.game.R.bag.t,window.game.R.bag.s,window.game.R.bag.b,window.game.R.bag.c,window.game.R.bag.h], gear:window.game.R.bag.gear.map(g=>g.name), tonicsLeft:window.game.R.free+window.game.R.bag.tonics+window.game.G.save.tonics, carved:window.game.R.carved, left:window.game.R.enemies.length, time:Math.round(window.game.R.t), keys:window.game.R.bag.keys})')
            print('   total', tot)
            await ev('window.game.village()')
        report(errs)
        await b.close()
asyncio.run(main())
finish()
