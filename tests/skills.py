"""Skills: learning them, and what every ability does to the dead."""
import asyncio, json
from harness import *

# puts five of the dead around the carver, wherever `at` says. Everything else is taken away
STAGE = '''(o)=>{ const g=window.game, s=g.G.save;
  Object.assign(s, {xp: 4180, skills: o.skills, slots: [o.id, null], up: {smith:0,setter:0,stitcher:0,widow:0}});
  g.go('orchard', {omen:'none', walker:null, grown:0, scenes:{door:0,lane:0,gourds:0,hanged:0,widows:0,camp:0,shrine:0,rows:0}}); g.step(0.1); const R=g.R, all=R.enemies.splice(0); g.warp(0, 18);
  const pick=all.filter(e=>e.kind==='minion'&&e.state!=='under').slice(0, o.at.length); all.filter(e=>!pick.includes(e)).forEach(e=>window.letGo(e));
  pick.forEach((e,i)=>{ e.x=e.hx=o.at[i][0]; e.z=e.hz=o.at[i][1]; e.state=o.at[i][2]||'recover'; e.t=0; e.dur=99; e.cd=99; e.hp=e.maxHp=50; e.to=null; R.enemies.push(e); });
  g.hero.yaw=Math.PI; R.swingCd=99; window.dead=()=>R.enemies.map(e=>({lost:+(50-e.hp).toFixed(2), state:e.state, held:+e.held.toFixed(2), x:e.x, z:e.z})); }'''

async def main():
    async with async_playwright() as p:
        b, pg, errs = await open_page(p, w=390, h=750, scale=1)
        ev = pg.evaluate
        async def step(s=0.2): await ev(f'window.game.R.swingCd=99; window.game.step({s}); window.game.render()')
        async def shot(n): await pg.screenshot(path=f'{SHOTS}/s_{n}.png')
        async def tap(sel): await pg.tap(sel, timeout=20000)
        async def shown(sel): return await ev(f'(()=>{{const e=document.querySelector("{sel}"); return !!e && !e.closest("[hidden]") && e.getBoundingClientRect().width>0}})()')
        async def stat(k): return await ev(f'window.game.stats().{k}')
        async def dead(): return await ev('window.dead()')
        await ev('window.game.manual(true)'); await ev('(async()=>{window.letGo=(await import("./dead.js")).letGo})()'); await tap('#enter'); await step()

        # the words and the sums
        odd = await ev('''(async()=>{ const S=await import('./skills.js'), {GIVES}=await import('./items.js'), {ICONS}=await import('./icons.js'), odd=[];
          const known=new Set([...Object.keys(GIVES),'charges','tonic','ambush','expose','stubborn']);
          for (const s of Object.values(S.SKILLS)) for (let r=1;r<=s.max;r++) { const t=s.text(r); if (/undefined|NaN/.test(t)||!ICONS[s.id]||(s.ability&&!(s.power[r-1]>0&&s.cd>0))||(!s.ability&&Object.keys(s.gives(r)).some(k=>!known.has(k)))||(r>1&&t.split(' ').length!==s.text(1).split(' ').length)) odd.push(s.id+' '+t); }
          for (const root of Object.keys(S.ROOTS)) { let spent=0; for (const s of Object.values(S.SKILLS).filter(s=>s.root===root)) { if (spent<s.need) odd.push(s.id+' cannot be reached'); spent+=s.max; } }
          for (let l=2;l<=S.TOP;l++) if (S.levelOf(S.xpAt(l))!==l||S.levelOf(S.xpAt(l)-1)!==l-1) odd.push('level '+l);
          return odd})()''')
        check('every skill can be reached, says what it does, and has a picture', not odd, str(odd))

        # learning
        check('a beginner has nothing to spend', await ev('window.game.G.save.xp') == 0 and not await ev('document.querySelector("#bag .badge").classList.contains("new")===false && !document.querySelector("#bag .badge").hidden'))
        await ev('window.game.G.save.xp = 100'); await step(0.1)
        check('two points are marked on the satchel', await ev('document.querySelector("#bag .badge").textContent') == '2')
        await tap('#bag'); await tap('#skill-spin')
        check('the second skill is shut until you spend in its root', await ev('document.getElementById("learn").disabled'), await ev('document.getElementById("learn").textContent'))
        dmg = await stat('dmg'); await tap('#skill-sharp'); await tap('#learn')
        check('a passive skill works at once', 1.055 < await stat('dmg') / dmg < 1.0601)   # what the village gives is added to it
        await tap('#skill-spin'); await tap('#learn')
        check('an ability takes the first button', await ev('JSON.stringify(window.game.G.save.slots)') == '["spin",null]'); await shot('learned')
        await tap('#slot2'); check('and can be moved to the other', await ev('JSON.stringify(window.game.G.save.slots)') == '[null,"spin"]'); await tap('#slot1')
        check('no points left', await ev('document.getElementById("learn").disabled'))
        await tap('#unlearn'); check('forgetting asks first', await ev('window.game.G.save.skills.spin') == 1)
        await tap('#unlearn'); check('forgetting gives the points back', await ev('Object.keys(window.game.G.save.skills).length') == 0 and '2 points' in await ev('document.querySelector(".level").textContent'))
        await tap('#pclose')
        await ev('window.game.go("orchard", {omen:"none", walker:null, scenes:{door:0, lane:0}})'); await step()
        check('no ability, no button', not await shown('#art0') and not await shown('#art1'))

        # experience: from the dead, kept even if you fall
        x0 = await ev('window.game.G.save.xp')
        await ev('(()=>{const g=window.game,R=g.R,e=R.enemies.find(e=>e.kind==="minion"&&e.state!=="under"); R.night.again=0; g.G.save.xp=178; e.hp=0.1; e.state="recover"; e.dur=99; e.x=g.hero.x; e.z=g.hero.z-1.2; R.swingCd=0; g.step(1)})()')
        check('carving teaches, and a level is told', await ev('window.game.G.save.xp') == 182 and await ev('JSON.parse(localStorage.getItem("co-save2")).xp') == 182, f'{x0}, then {await ev("window.game.G.save.xp")}')
        check('it asks you to spend the point', await ev('document.querySelector("#bag .badge").textContent') == '3')

        await tap('#bag'); await tap('#skill-skin'); await tap('#learn'); await tap('#skill-hands'); await tap('#learn'); await tap('#pclose'); await step(0.1)
        check('an ability learned on a raid is ready at once', await shown('#art0') and await ev('window.game.R.st.maxHp') == 110)

        # the six abilities, each cast from its button
        around = [[0, 15.8], [2.2, 18], [0, 20.2], [-2.2, 18]]
        async def stage(id, at, skills=None): await ev(f'({STAGE})({json.dumps({"id": id, "at": at, "skills": skills or {id: 3}})})'); await step(0.1)
        await stage('spin', around); hit = await stat('dmg'); await tap('#art0'); await step(0.5); d = await dead(); await shot('spin')
        check('Reaping Turn cuts all around', all(abs(e['lost'] - 2.4 * hit) < 0.1 for e in d), str([e['lost'] for e in d]))
        await tap('#art0'); await step(0.5); check('and must be waited for', all(abs(e['lost'] - 2.4 * hit) < 0.1 for e in await dead()) and await ev('window.game.R.arts.cd.spin') > 6)
        await step(7.8); check('until it is back', await ev('window.game.R.arts.cd.spin') == 0)
        check('the heading is not left twisted', await ev('window.game.hero.twist') == 0)

        await stage('splinter', [[0, 14], [0, 22]]); await tap('#art0'); await step(0.1); await shot('splinter'); await step(0.6); d = await dead()
        check('Bone Splinters fly at the nearest', d[0]['lost'] >= 0.89 * hit and d[1]['lost'] == 0 or d[1]['lost'] >= 0.89 * hit and d[0]['lost'] == 0, str([e['lost'] for e in d]))
        check('and leave nothing in the air', await ev('window.game.R.arts.bits.length') == 0)

        await stage('flare', [[0, 14.5], [3, 18], [0, 22.3, 'sleep'], [-3.4, 15.5, 'guard'], [0, 4, 'guard']]); await tap('#art0'); await step(0.2); await shot('flare'); d = [e['state'] for e in await dead()]
        check('Flare blinds who is near and awake, and nobody else', d == ['blind', 'blind', 'sleep', 'blind', 'guard'], str(d))
        await step(2.9); check('for a while', 'blind' not in [e['state'] for e in await dead()])

        await stage('oil', [[0, 14], [0, 26]]); n = await ev('window.game.R.lights.length'); await tap('#art0'); await step(1.4); await shot('oil'); await step(3.6); d = await dead()
        check('Burning Oil burns who stands in it', abs(d[0]['lost'] - 1.4 * hit * 4) < 0.5 and d[1]['lost'] == 0, str([e['lost'] for e in d]))
        check('and burns out', await ev('window.game.R.arts.fires.length') == 0 and await ev('window.game.R.lights.length') == n)

        await stage('hands', [[0, 14, 'chase'], [0.8, 14.4, 'chase'], [0, 25, 'chase']]); await tap('#art0'); await step(0.3); a = await dead(); await step(2); await shot('hands'); c = await dead()
        moved = [((u['x'] - v['x']) ** 2 + (u['z'] - v['z']) ** 2) ** 0.5 for u, v in zip(a, c)]
        check('Grave Hands hold whoever stands there', a[0]['held'] > 3 and moved[0] < 0.6 and moved[1] < 0.6 and a[2]['held'] == 0 and moved[2] > 1.5, str([round(m, 2) for m in moved]))
        await step(3); check('then let go', all(e['held'] == 0 for e in await dead()) and await ev('window.game.R.arts.graves.length') == 0)

        await stage('ward', [[0, 16.4]]); await tap('#art0'); await step(0.3); await shot('ward')
        bite = 'const e=window.game.R.enemies[0]; e.dmg=%d; e.state="windup"; e.move={how:"arc",reach:1.9,wide:1.1,rest:9}; e.swing=e.actor.play("Idle_Combat"); e.t=0; e.dur=0.1; e.dir={x:0,z:1}; e.x=window.game.hero.x; e.z=window.game.hero.z-1.4'
        await ev(bite % 40); await step(0.4); check('Bone Ward takes the blow', await ev('window.game.R.hp') == 100 and abs(await ev('window.game.R.arts.ward.left') - 20) < 1e-6, str(await ev('window.game.R.hp')))
        await ev(bite % 30); await step(0.4); check('and lets through what it cannot', await ev('window.game.R.hp') == 90 and await ev('window.game.R.arts.ward===null'), str(await ev('window.game.R.hp')))

        # what is always with you
        await stage(None, [[0, 16.4]], {'sharp': 3, 'quick': 3, 'breath': 1}); check('Third Breath', await ev('window.game.R.charges') == 3)
        await stage(None, [[0, 16.4]], {'skin': 3, 'soft': 3, 'notyet': 1}); await ev('window.game.R.hp=5'); await ev(bite % 60); await step(0.4)
        check('Not Yet keeps you standing', await ev('window.game.R.hp') == 1 and not await ev('window.game.R.over'))
        await step(2.2); await ev(bite % 60); await step(0.4); check('once', await ev('window.game.R.over')); await step(2.5)
        await stage(None, [[0, 16.4]], {'first': 2}); hit = await stat('dmg'); await ev('window.game.R.enemies[0].state="guard"; window.game.lunge(0,-1)'); await step(0.4)
        check('First Cut', abs((await dead())[0]['lost'] - 3 * 3 * hit) < 0.1, str((await dead())[0]['lost']))
        await stage('flare', [[0, 16.4]], {'flare': 1, 'nowhere': 1}); await tap('#art0'); await step(0.1); await ev('window.game.lunge(0,-1)'); await step(0.4)
        check('Nowhere to Hide', abs((await dead())[0]['lost'] - 3 * 1.25 * hit) < 0.1, str((await dead())[0]['lost']))

        # nothing is left behind: the same raid over and over holds the same memory
        used = []
        for turn in range(4):
            for id in ['spin', 'splinter', 'flare', 'oil', 'hands', 'ward']:
                await stage(id, around); await tap('#art0'); await step(0.6)   # left in the middle of it
            await ev('window.game.village()'); await step(0.3); used.append(await ev('JSON.stringify(window.game.mem())'))
        m = [json.loads(u) for u in used]; check('abilities leave nothing in memory', m[3]['geometries'] - m[1]['geometries'] < 6 and m[3]['textures'] == m[1]['textures'], ' '.join(used))   # a leak would be six in every round
        report(errs)
        await b.close()
asyncio.run(main())
finish()
