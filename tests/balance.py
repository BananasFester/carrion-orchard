"""A bot plays each place, above the ground and under it, and reports the damage taken. Use it after changing combat numbers.

    python balance.py none orchard 0.85               gear: none | mid | good | far | late | last | best
    python balance.py mid orchard,chapel,mill 0.85    last number is skill, 0 to 1
    python balance.py mid mill 0.85 4                 four times over: no two raids are the same
    python balance.py good orchard 0.85 4 1           at midnight. 0 is dusk, 2 the dead hour
    python balance.py mid orchard 0.85 1 0 '{"omen":"fog","walker":null}'    one night in particular
    DEEP=crypt,cellar python balance.py ...           only these ways down. DEEP=none: stay above, DEEP=only: skip the top
    TRY=1.2,1.5 python balance.py ...                 with the dead so much tougher, and hitting so much harder

It cannot die: what it loses is given back and counted, so that "lives" says how much health a whole place costs.
Aim for about this at skill 0.85, taking the average of several runs:
    place and gear              lives for all of it   of that above ground
    orchard none                18 to 28              8 to 12
    orchard mid                 7 to 12               3 to 5
    chapel mid, then good       18 to 26, 7 to 12     5 to 8, 2 to 4
    mill good                   17 to 26              8 to 12
    quarry far                  25 to 36              5 to 8
    lowmere late                15 to 22              3 to 5
    barrows late, then last     24 to 34, 13 to 20    3 to 5, 2 to 3
    at midnight                 orchard last under 1, quarry last 7 to 12, lowmere best 8 to 13
    in the dead hour            barrows best 17 to 26
All of it is a place and its three depths in one go, which nobody has to do and few should manage on arrival. What a whole game
feels like, raid by raid and with real deaths, is what career.py measures.
"""
import asyncio, json, os, sys
from pathlib import Path
from harness import *
bot = (Path(__file__).parent / 'bot.js').read_text()
arg = lambda i, d: sys.argv[i] if len(sys.argv) > i else d
GEAR, AREAS, SKILL, TIMES, HOUR, NIGHT, DEEP, TRY = arg(1, 'none'), arg(2, 'orchard').split(','), float(arg(3, 0.6)), int(arg(4, 1)), int(arg(5, 0)), arg(6, '{}'), os.environ.get('DEEP', ''), os.environ.get('TRY', '1,1')
WEAR = """s.gear=[]; const put=(type,base,rarity,lv=0,perks=[])=>{const x={...g.makeGear(type,base,rarity,lv),id:base}; x.perks=type==='charm'?[x.perks[0],...perks]:perks; s.gear.push(x); (type==='weapon'||type==='charm'?s:s.worn)[type]=base};
  const works=(lv,...l)=>l.forEach((t,i)=>s.layout.push({t,x:-30+i*4,z:30,r:0,lv})), village=(...up)=>['smith','setter','stitcher','widow'].forEach((w,i)=>s.up[w]=up[i]); """
SETS = {   # what somebody might bring: a beginner, after some raids, after many, and then to each of the places further out
    'none': WEAR,
    'mid': WEAR + "village(1,1,1,1); s.tonics=2; s.xp=400; s.skills={sharp:2,spin:1,trim:1,flare:1}; s.slots=['spin','flare']; put('weapon','sword',1); put('coat','elias',1); put('hood','burial',0)",
    'good': WEAR + "village(2,2,2,2); s.burned=4; s.tonics=3; s.xp=1300; s.skills={sharp:3,spin:2,quick:1,skin:2,hands:2}; s.slots=['spin','hands']; put('weapon','greatsword',2,1,['leech']); put('coat','carver',2,1,['ward']); put('gloves','butcher',1); put('boots','hob',1); put('charm','wax',1)",
    'far': WEAR + "village(3,3,2,2); s.burned=6; s.tonics=3; s.xp=1900; s.skills={sharp:3,spin:2,quick:2,skin:3,hands:2}; s.slots=['spin','hands']; works(1,'tavern','garden','windmill','yard'); put('weapon','greatsword',2,2,['leech']); put('coat','carver',2,2,['ward']); put('hood','cowl',1,2); put('gloves','butcher',1,1); put('boots','hob',1,2); put('charm','wax',1,2)",
    'late': WEAR + "village(4,4,3,3); s.burned=10; s.tonics=3; s.xp=3500; s.skills={sharp:3,spin:3,quick:3,splinter:1,skin:3,hands:3,ward:1}; s.slots=['spin','hands']; works(2,'tavern','garden','windmill','yard','shrine'); put('weapon','greatsword',3,3,['leech','quick']); put('coat','carver',2,3,['ward']); put('hood','cowl',2,3,['spark']); put('gloves','butcher',2,3,['leech']); put('boots','hob',2,3,['swift']); put('charm','tooth',2,3,['ward'])",
    'last': WEAR + "village(5,5,4,4); s.burned=10; s.tonics=4; s.xp=6100; s.skills={sharp:3,spin:3,quick:3,splinter:2,first:2,breath:1,skin:3,hands:3,ward:3}; s.slots=['spin','ward']; works(2,'tavern','garden','windmill','yard','shrine'); put('weapon','greatsword',3,5,['leech','quick']); put('coat','carver',3,5,['ward','deep']); put('hood','cowl',2,5,['spark']); put('gloves','butcher',3,5,['leech','quick']); put('boots','hob',2,5,['swift']); put('charm','tooth',2,5,['ward'])",
    'best': WEAR + "village(5,5,5,5); s.burned=10; s.tonics=5; s.xp=9600; s.skills={sharp:3,spin:3,quick:3,splinter:3,first:2,breath:1,skin:3,hands:3,ward:3,thief:2,notyet:1}; s.slots=['spin','ward']; s.names=Array.from({length:70},(_,i)=>i+1); works(3,'tavern','garden','windmill','yard','shrine','chandler'); put('weapon','greatsword',3,8,['leech','quick']); put('coat','carver',3,8,['ward','deep']); put('hood','cowl',3,8,['spark','luck']); put('gloves','butcher',3,8,['leech','quick']); put('boots','hob',3,8,['swift','quick']); put('charm','tooth',3,8,['ward'])",
}
async def main():
    async with async_playwright() as p:
        b, pg, errs = await open_page(p, w=390, h=750, scale=0.5)
        ev = pg.evaluate
        await ev('window.game.manual(true)'); await pg.click('#enter', timeout=30000); await ev(bot + '\n;0')
        fresh = await ev('JSON.stringify(window.game.G.save)')
        await ev('async ([hp,dmg]) => { for (const t of (await import("./kinds.js")).TIER) { t.hp*=hp; t.dmg*=dmg; } }', [float(v) for v in TRY.split(',')])
        for area in AREAS:
            lives, falls, times, parts = [], [], [], {}
            for turn in range(TIMES):
                await ev('was => { const g=window.game; Object.assign(g.G.save, JSON.parse(was)); const s=g.G.save; s.raids=5; s.seenHelp=true; for (const k in s.unlocked) s.unlocked[k]=true; for (const k in s.hours) s.hours[k]=2; s.hour=%d; s.bossDead=false; %s }' % (HOUR, SETS[GEAR]), fresh)
                await ev(f'window.game.go("{area}", {NIGHT}); window.game.step(0.2)')
                st = await ev('(()=>{const R=window.game.R, w=R.st; return [w.maxHp, w.dmg, R.enemies.length, R.night.omen.name, R.night.walker, +R.night.grown.toFixed(2), +R.night.harder.toFixed(2), +(w.dmg/w.cd*0.54).toFixed(2)]})()')
                await ev('window.bot = window.runBot({skill:%f}); 0' % SKILL)
                r = await ev('o => window.bot(o)', {'seconds': 2400, 'surface': DEEP != 'only', 'deep': False if DEEP == 'none' else True if DEEP in ('', 'only') else DEEP.split(',')})
                lives.append(r['took'] / st[0]); falls.append(r['fell']); times.append(r['clear']); parts.setdefault('top', []).append((r['top'] / st[0], r['clear'] - sum(u['t'] for u in r['under'].values()), True))
                for d, u in r['under'].items(): parts.setdefault(d, []).append((u['took'] / st[0], u['t'], u['done']))
                if TIMES < 2:
                    for line in r['log']: print('   ', line)
                xp = await ev('window.game.G.save.xp - window.game.R.xp0')
                print(f'{area} {GEAR} {SKILL}{" hour " + str(HOUR) if HOUR else ""}: {lives[-1]:.2f} lives, fell {r["fell"]}, {r["carved"]} carved, {r["clear"]} s then home {r["time"]} s, stage {r["stage"]}, {r["sent"]} parties, health {st[0]}, blade {st[7]}, grown {st[5]} and {st[6]}, {st[3]}, walker {st[4]}, learned {xp}, from {r["from"]}' + ('' if r['home'] else ', NOT HOME') + (f' | left {r["left"]}' if TIMES < 2 else ''))
                await ev('window.game.village()')
            mean = lambda l: sum(l) / len(l)
            print(f'SUM {area} {GEAR} {SKILL}{" hour " + str(HOUR) if HOUR else ""}: {mean(lives):.2f} lives and {mean(falls):.2f} falls in {mean(times):.0f} s, on average over {len(lives)}. ' + ', '.join(f'{k} {mean([x[0] for x in v]):.2f} in {mean([x[1] for x in v]):.0f} s{"" if all(x[2] for x in v) else " (cleared " + str(sum(x[2] for x in v)) + " of " + str(len(v)) + ")"}' for k, v in parts.items()))
        report(errs)
        await b.close()
asyncio.run(main())
finish()
