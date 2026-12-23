"""A bot plays each area and reports the damage taken. Use it after changing combat numbers.

    python balance.py none orchard 0.6                gear: none | mid | good
    python balance.py mid orchard,chapel,mill 0.85    last number is skill, 0 to 1
    python balance.py mid mill 0.85 4                 four times over: no two raids are the same

It cannot die: what it loses is given back and counted, so that "lives" says how much health a whole raid costs.
Aim for about this at skill 0.85, taking the average of several runs:
    orchard  2 to 2.5 lives with no gear, 1 mid, 0.6 good      chapel  1 mid      mill  3 mid
Nobody has to clear a place in one go. A first raid that opens a third of the orchard costs about one life.
"""
import asyncio, json, sys
from pathlib import Path
from harness import *
bot = (Path(__file__).parent / 'bot.js').read_text()
GEAR = sys.argv[1] if len(sys.argv) > 1 else 'none'
AREAS = (sys.argv[2] if len(sys.argv) > 2 else 'orchard').split(',')
SKILL = float(sys.argv[3]) if len(sys.argv) > 3 else 0.6
TIMES = int(sys.argv[4]) if len(sys.argv) > 4 else 1
NIGHT = sys.argv[5] if len(sys.argv) > 5 else '{}'   # one night in particular, such as '{"omen":"fog","walker":null}'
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
        await ev('window.game.G.save.raids=5')
        for area in AREAS:
            lives = []
            for turn in range(TIMES):
                await ev('(()=>{const g=window.game, s=g.G.save; s.unlocked.chapel=s.unlocked.mill=true; s.bossDead=false; ' + SETS[GEAR] + '})()')
                await ev(f'window.game.go("{area}", {NIGHT}); window.game.step(0.2)')
                st = json.loads(await ev('JSON.stringify([window.game.R.st.maxHp, window.game.R.st.dmg, window.game.R.enemies.length, window.game.R.night.omen.name, window.game.R.night.walker, +window.game.R.night.grown.toFixed(2)])'))
                await ev('window.bot = window.runBot({skill:%f}); 0' % SKILL)
                r = json.loads(await ev('JSON.stringify(window.bot())'))
                lives.append(r['took'] / st[0])
                if TIMES < 3:
                    for line in r['log']: print('   ', line)
                print(f'{area} {GEAR} {SKILL}: {lives[-1]:.2f} lives, fell {r["fell"]}, {r["carved"]} of {st[2]}+ carved, {r["clear"]} s then home {r["time"]} s, stage {r["stage"]}, {r["sent"]} parties, grown {st[5]}, {st[3]}, walker {st[4]}, from {r["from"]}' + ('' if r['home'] else ', NOT HOME') + (f' | left {r["left"]}' if TIMES < 3 else ''))
                await ev('window.game.village()')
            print(f'SUM {area} {GEAR} {SKILL}: {sum(lives) / len(lives):.2f} lives on average over {len(lives)}')
        report(errs)
        await b.close()
asyncio.run(main())
finish()
