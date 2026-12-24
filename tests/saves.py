"""Saves must survive updates: older saves, hand-over from the host page, and no storage at all."""
import asyncio, json
from pathlib import Path
from harness import *

# as the game wrote it before there were clothes and skills
BEFORE = {'v': 2, 'mats': {'t': 12, 's': 9, 'b': 31}, 'silver': 77, 'hearts': 1, 'burned': 2, 'tonics': 1, 'weapon': 'gold1', 'charm': 'gold2',
          'gear': [{'id': 'gold1', 'type': 'weapon', 'base': 'hatchet', 'rarity': 2, 'perks': ['leech'], 'name': 'Grim Hatchet'}, {'id': 'gold2', 'type': 'charm', 'base': 'wax', 'rarity': 1, 'perks': ['ward'], 'name': 'Fine Grave Wax'}],
          'up': {'smith': 1, 'setter': 1, 'stitcher': 0, 'widow': 0}, 'layout': [{'t': 'f_smith', 'x': -7, 'z': -6, 'r': 0.35}, {'t': 'tavern', 'x': 5, 'z': 5, 'r': 1}], 'roof': 'moss',
          'found': {'orchard': ['cart', 'sexton', 'crypt'], 'chapel': [], 'mill': []}, 'unlocked': {'orchard': True, 'chapel': True, 'mill': False}, 'notes': ['cart', 'sexton'], 'bossDead': False, 'raids': 4, 'talked': {'smith': 3}, 'seenHelp': True}
DAMAGED = {**BEFORE, 'kit': 1, 'xp': 'lots', 'skills': {'spin': 99, 'nonsense': 3, 'sharp': -1}, 'slots': ['nonsense', 'spin', 'x'], 'weapon': 'odd2', 'charm': 7, 'worn': {'hood': 'nowhere', 'coat': 5},
           'mats': {'t': 'many', 's': -4, 'b': None}, 'silver': None, 'raids': '9', 'roof': 'gold', 'layout': [None, 'x', {'t': 'nothing', 'x': 0, 'z': 0, 'r': 0}, {'t': 'tavern', 'x': 'left', 'z': 5, 'r': 1}, {'t': 'tavern', 'x': 5, 'z': 5, 'r': 1}],
           'found': 3, 'unlocked': [], 'notes': 'none', 'talked': 7, 'told': None, 'up': {'smith': 'high'}, 'omens': {'orchard': 'frogs'}, 'scenes': 'x', 'raid': 'gone', 'at': 'noon',
           'gear': [None, {'id': 'odd1', 'type': 'weapon', 'base': 'spoon', 'rarity': 0, 'perks': []}, {'id': 'odd2', 'type': 'hood', 'base': 'cowl', 'rarity': 9, 'perks': []}, {'id': 'odd3', 'type': 'weapon', 'base': 'sword', 'rarity': 1, 'perks': ['gone'], 'name': 'Fine Short Sword'}]}
put = lambda save: "if(!sessionStorage.x){sessionStorage.x=1; localStorage.clear(); localStorage.setItem('co-save2', JSON.stringify(%s))}" % json.dumps(save)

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
        # a village from before there were clothes and skills
        b, pg, errs = await fresh(p, put(BEFORE))
        look = """(async()=>{const S=await import('./skills.js'), s=window.game.G.save, kept=m=>Object.fromEntries(Object.entries(m).filter(([k,n])=>n||'tsb'.includes(k))); return {mats:kept(s.mats), silver:s.silver, roof:s.roof, tavern:s.layout.some(i=>i.t==='tavern'), folk:s.layout.filter(i=>i.t.startsWith('f_')).length,
          weapon:s.weapon, charm:s.charm, coats:s.gear.filter(g=>g.id==='elias-coat').length, gear:s.gear.length, xp:s.xp, points:S.points(), slots:s.slots, chapel:s.unlocked.chapel}})()"""
        want = {'mats': BEFORE['mats'], 'silver': 77, 'roof': 'moss', 'tavern': True, 'folk': 8, 'weapon': 'gold1', 'charm': 'gold2', 'coats': 1, 'gear': 3, 'xp': 134, 'points': 2, 'slots': [None, None], 'chapel': True}
        got = await pg.evaluate(look); check('an older village keeps everything, and gains the coat and what it has learned', got == want, str(got))
        await pg.tap('#enter'); await pg.evaluate('window.game.step(0.3); window.game.go("chapel"); window.game.step(0.5)')
        check('and raids with what was carried', await pg.evaluate('window.game.R.worn.weapon.id==="gold1" && window.game.R.st.leech===5 && window.game.R.st.maxHp===100+25+8+20'), str(await pg.evaluate('window.game.R.st.maxHp')))
        await pg.evaluate('window.game.village(); window.game.step(0.2)'); await pg.tap('#bag'); await pg.tap('#pclose')
        await pg.evaluate('(async()=>{(await import("./items.js")).persist()})()')
        await pg.reload(); await until_ready(pg, 'window.game && window.game.ready', errs)
        check('nothing is given twice', await pg.evaluate(look) == want)
        report(errs); await b.close()
        # a raid left half way in the game as it was before the places grew. That place is no more, so you are home, with everything you carried
        old = json.loads((Path(__file__).parent / 'old' / 'raid-1.json').read_text(encoding='utf-8')); bag = old['raid']['bag']
        b, pg, errs = await fresh(p, put(old)); check('a raid from before the places grew can still be gone back to', (await pg.evaluate('document.getElementById("enter").textContent')).startswith('Go back to '))
        await pg.tap('#enter'); await pg.evaluate('window.game.step(0.3)'); said = await pg.evaluate('document.getElementById("card").innerText'); await pg.tap('#cardok')
        got = await pg.evaluate('''(()=>{const s=window.game.G.save; return {mode:window.game.mode(), raid:s.raid, raids:s.raids, mats:['t','s','b'].map(k=>s.mats[k]), silver:s.silver, hearts:s.hearts, gear:s.gear.map(x=>x.id), weapon:s.weapon, worn:s.worn, up:s.up, xp:s.xp, skills:s.skills, layout:s.layout.length, roof:s.roof, notes:s.notes}})()''')
        want = {'mode': 'village', 'raid': None, 'raids': old['raids'] + 1, 'mats': [old['mats'][k] + bag[k] for k in 'tsb'], 'silver': old['silver'] + bag['c'], 'hearts': old['hearts'] + bag['h'], 'gear': [x['id'] for x in old['gear'] + bag['gear']],
                **{k: old[k] for k in ('weapon', 'worn', 'up', 'xp', 'skills', 'roof', 'notes')}, 'layout': len(old['layout'])}
        check('it leads home, with everything you carried', got == want and 'still have what you carried' in said, str(got))
        check('whoever had beaten the Miller finds the way on open, and later hours', await pg.evaluate('(()=>{const s=window.game.G.save; return [s.unlocked.quarry, s.unlocked.lowmere, s.hours.orchard, s.hours.mill, s.hours.quarry]})()') == [True, False, 1, 1, 0])
        errs[:] = [e for e in errs if 'could not be laid out again' not in e]
        report(errs); await b.close()
        # a save with rubbish in it
        b, pg, errs = await fresh(p, put(DAMAGED))
        got = await pg.evaluate('(()=>{const s=window.game.G.save; return {xp:s.xp, skills:s.skills, slots:s.slots, gear:s.gear.map(g=>g.id), mats:Object.values(s.mats).some(n=>n!==0), silver:s.silver, raids:s.raids, roof:s.roof, taverns:s.layout.filter(i=>i.t==="tavern").length, notes:s.notes, smith:s.up.smith, way:s.unlocked.orchard, hearts:s.hearts}})()')
        check('a damaged save is mended', got == {'xp': 0, 'skills': {}, 'slots': [None, None], 'gear': ['odd3'], 'mats': False, 'silver': 0, 'raids': 0, 'roof': 'rust', 'taverns': 1, 'notes': [], 'smith': 0, 'way': True, 'hearts': 1}, str(got))
        await pg.tap('#enter'); await pg.evaluate('window.game.step(0.3)'); check('a raid that is no raid leads home', await pg.evaluate('[window.game.mode(), window.game.G.save.raid]') == ['village', None]); await pg.tap('#cardok')
        errs[:] = [e for e in errs if 'could not be laid out again' not in e]
        await pg.evaluate('window.game.step(0.3); window.game.go("orchard"); window.game.step(1); window.game.village(); window.game.step(0.3)')
        await pg.tap('#bag'); await pg.tap('#see-gear'); await pg.tap('#item-odd3'); await pg.tap('#wearit')
        check('and still plays', await pg.evaluate('window.game.G.save.weapon') == 'odd3')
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
