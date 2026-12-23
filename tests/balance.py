"""A bot plays each area and reports the damage taken. Use it after changing combat numbers.

    python balance.py none orchard 0.6                gear: none | mid | good
    python balance.py mid orchard,chapel,mill 0.85    last number is skill, 0 to 1
    python balance.py mid mill 0.85 4                 four times over: single runs differ a lot
"""
import asyncio, json, sys
from pathlib import Path
from harness import *
bot = (Path(__file__).parent / 'bot.js').read_text()
GEAR = sys.argv[1] if len(sys.argv) > 1 else 'none'
AREAS = (sys.argv[2] if len(sys.argv) > 2 else 'orchard').split(',')
SKILL = float(sys.argv[3]) if len(sys.argv) > 3 else 0.6
TIMES = int(sys.argv[4]) if len(sys.argv) > 4 else 1
WEAR = "s.gear=[]; const put=(type,base,rarity,perks=[])=>{const x={...g.makeGear(type,base,rarity),perks,id:base}; s.gear.push(x); (type==='weapon'||type==='charm'?s:s.worn)[type]=base};"
SETS = {   # what somebody might bring: a beginner, after some raids, after many
    'none': '',
    'mid': WEAR + "s.up={smith:1,setter:1,stitcher:1,widow:1}; s.tonics=2; s.xp=400; s.skills={sharp:2,spin:1,trim:1,flare:1}; s.slots=['spin','flare'];"
                  "put('weapon','sword',1); put('coat','elias',1); put('hood','burial',0)",
    'good': WEAR + "s.up={smith:2,setter:2,stitcher:2,widow:2}; s.burned=4; s.tonics=3; s.xp=1300; s.skills={sharp:3,spin:2,quick:1,skin:2,hands:2}; s.slots=['spin','hands'];"
                   "put('weapon','greatsword',2,['leech']); put('coat','carver',2,['ward']); put('gloves','butcher',1); put('boots','hob',1); put('charm','wax',1,['ward'])",
}
async def main():
    async with async_playwright() as p:
        b, pg, errs = await open_page(p, w=390, h=750, scale=0.5)
        ev = pg.evaluate
        await ev('window.game.manual(true)'); await pg.click('#enter'); await ev(bot + '\n;0')
        for area in [a for a in AREAS for _ in range(TIMES)]:
            await ev('(()=>{const g=window.game, s=g.G.save; s.unlocked.chapel=s.unlocked.mill=true; s.bossDead=false; ' + SETS[GEAR] + '})()')
            await ev(f'window.game.go("{area}")')
            await ev('window.game.step(0.2)')
            st = json.loads(await ev('JSON.stringify([window.game.R.st.maxHp, window.game.R.st.dmg, window.game.R.enemies.length, window.game.R.worn.weapon&&window.game.R.worn.weapon.name])'))
            print(f'== {area} with {GEAR} gear: hp {st[0]}, damage {st[1]:.2f}, {st[2]} enemies, weapon {st[3] or "knives"}')
            pois = json.loads(await ev('JSON.stringify(window.game.R.pois.map(p=>[p.id,p.x,p.z,p.r||7]))'))
            await ev('window.bot = window.runBot({skill:%f}); 0' % SKILL)
            took, low, dead = 0, st[0], False
            for pid, x, z, r in pois:
                await ev(f'window.game.warp({x},{z+min(r,7)+1.5})')
                res = json.loads(await ev(f'JSON.stringify(window.bot([{x},{z}], {max(r,8)}, 45))'))
                print(f'   {pid:9s} {res}')
                took += res['took']; low = min(low, res['low']); dead = res['over']
                if dead: break
            tot = await ev('JSON.stringify({bag:[window.game.R.bag.t,window.game.R.bag.s,window.game.R.bag.b,window.game.R.bag.c,window.game.R.bag.h], gear:window.game.R.bag.gear.map(g=>g.name), tonicsLeft:window.game.R.free+window.game.R.bag.tonics+window.game.G.save.tonics, left:window.game.R.enemies.length, keys:window.game.R.bag.keys})')
            carved, time = await ev('window.game.R.carved'), await ev('Math.round(window.game.R.t)')
            print('   total', tot)
            print(f'   SUM {area} {GEAR}: took {took} of {st[0]} health ({took / st[0]:.2f} lives), lowest {low / st[0]:.0%}, carved {carved}, {time} s' + (', DIED' if dead else ''))
            await ev('window.game.village()')
        report(errs)
        await b.close()
asyncio.run(main())
finish()
