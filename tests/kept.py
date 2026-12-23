"""A raid left half way: it waits in the save, and is gone back to as it was. Random raids are played by the bot, left at any moment and compared.

    python kept.py                everything
    python kept.py orchard ends   only these parts
"""
import asyncio, json, os, sys
from pathlib import Path
from harness import *

BOT = (Path(__file__).parent / 'bot.js').read_text()
RAIDS = int(os.environ.get('RAIDS', 5))   # in each place, and each of them is left three times
HELP = '''(async()=>{ const g=window.game, R=g.R, H=g.hero, D=await import('./dead.js'), {wear,hurtEnemy}=await import('./raid.js'), sum=(a,by=1)=>{ let n=a.length; for (let i=0;i<a.length;i+=by) n=(n*31+Math.round(a[i]*50))|0; return n; };
  const say=l=>JSON.stringify(l===undefined?null:l), ink=t=>{ const c=document.createElement('canvas'), d=c.getContext('2d',{willReadFrequently:true}); c.width=t.image.width; c.height=t.image.height; d.drawImage(t.image,0,0); return sum(d.getImageData(0,0,c.width,c.height).data,7); };
  const points=o=>{ let n=0; if (!o.isInstancedMesh) o.traverse(m=>{ if (m.isMesh&&!m.isSkinnedMesh) n+=m.geometry.attributes.position.count; }); return n; };
  window.K={D, wear,
    // the place itself: every tree, wall, stone and stroke of paint
    place() { const parts=[]; for (const o of R.root.children) if (o.isInstancedMesh) parts.push(o.count+':'+sum(o.instanceMatrix.array));
      R.root.children.reduce((a,b)=>points(b)>points(a)?b:a).traverse(m=>{ if (m.isMesh) parts.push(m.geometry.attributes.position.count+':'+sum(m.geometry.attributes.position.array)); });   // everything that never moves is one big piece
      return {parts:parts.sort(), ground:ink(R.ground.material.map), paths:ink(R.features.userData.tex), walls:sum(R.colliders.flatMap(c=>[c.x,c.z,c.hw||0,c.hd||0,c.a||0,c.r||0,c.wall?1:0,c.water?1:0])), n:R.colliders.length, exit:[R.exit.x,R.exit.z], lights:R.lights.filter(l=>!R.enemies.some(e=>e.lamp===l)).length}; },
    // and everything that has changed in it since
    now() { return {
      id:R.id, omen:R.night.omen.name, seed:R.night.seed, night:['stir','stage','next','sent','met','walker','grown','first','sight','carry','again','rouse'].map(k=>R.night[k]), stolen:say(R.night.stolen), scenes:R.night.scenes,
      me:[H.x,H.z,...R.swing?[]:[Math.sin(H.yaw),Math.cos(H.yaw)]], own:['hp','charges','recharge','free','t','carved','spared','told','wentOut','saidFull','xp0'].map(k=>R[k]), most:R.st.maxHp, blow:R.st.dmg,
      bag:say({...R.bag, gear:R.bag.gear.map(x=>x.id)}), worn:Object.values(R.worn).map(x=>x&&x.id), held:H.weapon&&H.weapon.id, wait:{...R.arts.cd}, places:R.newPlaces, letters:say(R.letters.map(l=>l.id)),
      acts:R.acts.map(a=>[a.kind,a.x,a.z,!!a.used,say(a.loot),a.note||0,a.says||0,a.label,a.obj?a.obj.visible:0,a.obj?a.obj.scale.y:0,!!(a.col&&a.col.off),a.halo?a.halo.visible:0,a.sack?a.sack.visible:0]),
      lids:R.opening.length||R.rising.length?null:R.acts.map(a=>a.lid?[a.lid.rotation.x,a.lid.position.x,a.used&&Math.round(a.obj.position.y*5)]:0),   // while one is still moving there is nothing to compare
      holes:R.root.children.filter(o=>o.isMesh&&Math.abs(o.position.y-0.04)<1e-6).length, seen:R.pois.map(p=>[p.id,!!p.seen]), fog:Array.from(R.fog).join(''),
      ground:R.pickups.filter(p=>!p.done).map(p=>[p.kind,p.val,p.obj.position.x,p.obj.position.z,p.extra?p.extra.id||p.extra:0]) } },
    dead() { return R.enemies.map(e=>({kind:e.kind, name:e.name, state:e.state, x:e.x, z:e.z, home:[e.hx,e.hz], hp:e.hp, most:e.maxHp, dmg:e.dmg, lost:[...e.lost].sort(), shown:Object.entries(e.limbs).filter(([,l])=>l.some(m=>m.visible)).map(([n])=>n).sort(), to:Array.isArray(e.to)?e.to:null, stops:e.stops, stop:e.stop, spec:say(e.spec), hunter:!!e.hunter, risen:e.risen, wait:e.cd, summoned:!!e.summoned})) },
    // what each of them should be doing afterwards. Whoever is near may already have noticed you again
    after:e=>({down:'sleep', slip:'hunt', hidden:'hunt', seek:e.stops?'rounds':'return', burst:e.name?'chase':'under'})[e.state]||(['sleep','guard','patrol','return','under','still','rounds','digging','hunt'].includes(e.state)?e.state:'chase'),
    diff(a,b,at='',by=0.03) { if (typeof a==='number'&&typeof b==='number') return Math.abs(a-b)<=by?[]:[at+' '+a+' > '+b]; if (a&&b&&typeof a==='object'&&typeof b==='object') return [...new Set([...Object.keys(a),...Object.keys(b)])].flatMap(k=>K.diff(a[k],b[k],at+'.'+k,by)); return (a??null)===(b??null)?[]:[at+' '+say(a).slice(0,60)+' > '+say(b).slice(0,60)]; },
    compare(a,b) { a.now.me.length=b.now.me.length=Math.min(a.now.me.length,b.now.me.length);   // the blade may already be on its way to somebody
      if (!a.now.lids||!b.now.lids) a.now.lids=b.now.lids=null;
      const odd=[...K.diff(a.place,b.place,'place'),...K.diff(a.now,b.now,'now')]; if (a.dead.length!==b.dead.length) return [...odd,'there were '+a.dead.length+' of them, now '+b.dead.length];
      a.dead.forEach((e,i)=>{ const f=b.dead[i], who=e.kind+' '+e.state, want=K.after(e), hid=['sink','burrow','burst','slip','hidden','dash','hop','down'].includes(e.state), near=Math.hypot(e.x-a.now.me[0],e.z-a.now.me[1])<1.6; for (const k of ['kind','name','home','most','dmg','lost','to','stops','stop','spec','summoned']) odd.push(...K.diff(e[k],f[k],who+' '+k));
        if (!hid&&!near) odd.push(...K.diff([e.x,e.z],[f.x,f.z],who+' at',0.35)); if (e.shown.join()!==f.shown.join()) odd.push(who+' limbs '+e.shown+' > '+f.shown); if (Math.abs(f.hp-(e.state==='down'?e.most*0.6:e.hp))>Math.max(0.02,e.most*0.001)) odd.push(who+' hp '+e.hp+' > '+f.hp);
        const next={sleep:['wake'],guard:['alert'],patrol:['alert'],rounds:['alert'],digging:['alert','rounds'],under:['burst'],still:['alert','chase'],hunt:['chase'],return:['chase','guard','patrol'],chase:['hunt','rounds','return','sink','slip','drink','windup']}[want]; if (f.state!==want&&!next.includes(f.state)) odd.push(who+' should be '+want+', is '+f.state); if (f.state==='windup'||f.state==='dash') odd.push(who+' strikes at once'); });
      return odd; },
    all:()=>JSON.parse(JSON.stringify({place:K.place(),now:K.now(),dead:K.dead()})),
    cards(wear) { const c=document.getElementById('card'); while (!c.hidden) (document.getElementById('cardok')||document.getElementById(wear&&Math.random()<0.6?'useit':'keepit')).click(); },
    // a while of an ordinary raid, with more going on than usual
    play(seconds) { window.runBot({skill:0.7})({seconds,home:false}); K.cards();
      for (let i=0;i<4;i++) { const l=R.acts.filter(a=>!a.used&&a.kind!=='exit'), a=l[Math.floor(Math.random()*l.length)]; if (!a) break; if (a.kind==='crypt') R.bag.keys.push('crypt'); g.warp(a.x+(Math.random()-0.5),a.z+1); R.guard=9; g.step(0.1); K.cards(true); g.act(); g.step(a.time*1.3+Math.random()*2); K.cards(true); }
      if (Math.random()<0.5) { const l=R.enemies.filter(e=>!D.awake(e)), e=l[Math.floor(Math.random()*l.length)]; if (e) { g.warp(e.x,e.z+1.5); R.guard=9; for (let i=Math.random()*90;i>=0;i--) { g.step(1/30); K.cards(); } } }
      if (Math.random()<0.35) { const e=R.enemies.find(e=>e.name&&!D.buried(e)); if (e) { hurtEnemy(e,1e6,0,1,false); g.step(Math.random()*2); } }
      K.cards(true); do { g.step(1/30); K.cards(); } while (R.hitStop>0||(!R.over&&R.letters.length&&R.letters[0].now&&R.letters[0].t<0.002));   // not in the very step a page opens: that has a check of its own
      R.hp=Math.max(1,R.st.maxHp*Math.random()); if (Math.random()<0.4) R.arts.cd.spin=Math.random()*9; },
  }; return true })()'''

async def start(p, part):
    b, pg, errs = await open_page(p, scale=1)
    ev = pg.evaluate
    await ev('''() => { const g = window.game, s = g.G.save; g.manual(true); s.raids = 3; s.xp = 400; s.seenHelp = true; s.told.down = 1; s.skills = {spin: 1, sharp: 1}; s.slots = ['spin', null]; s.unlocked.chapel = s.unlocked.mill = true; }''')
    await pg.tap('#enter', timeout=20000); await ev('window.game.step(0.2)'); await ev(HELP); await ev(BOT + '\n;0')
    return b, pg, errs, ev

def area(name):
    async def run(p):
        b, pg, errs, ev = await start(p, name)
        odd, seen, big = [], [], 0
        for i in range(RAIDS):
            r = json.loads(await ev('''([area, i]) => { const g = window.game, R = g.R, pick = l => l[Math.floor(Math.random() * l.length)], out = {odd: [], states: [], big: 0, slow: 0};
                g.go(area, {omen: pick(['none', 'fog', 'soft', 'moon', 'hush']), walker: area === 'orchard' ? [null, 'sexton', 'carver'][i % 3] : null, grown: Math.random() * 1.5});
                const place = K.place();
                for (let n = 0; n < 3; n++) {
                  K.play(8 + Math.random() * 14); if (R.over) break;
                  const was = K.all(); was.place = place; g.title();
                  const text = localStorage['co-save2'], k = JSON.parse(text).raid; out.big = Math.max(out.big, JSON.stringify(k).length); out.states.push(...was.dead.map(e => e.state));
                  if (R.on || g.mode() !== 'title' || !k) out.odd.push('not left');
                  document.getElementById('enter').click(); if (g.mode() !== 'raid') { out.odd.push('not gone back to'); break; }
                  out.odd.push(...K.compare(was, K.all()).map(t => 'seed ' + R.night.seed + ': ' + t)); if (R.guard < 2.9) out.odd.push('no moment to find your feet');
                }
                return JSON.stringify(out); }''', [name, i]))
            odd += r['odd']; seen += r['states']; big = max(big, r['big'])
        check(f'{name}: {RAIDS} raids left {len(set(seen)) and 3 * RAIDS} times are gone back to as they were', not odd, str(odd[:6]))
        # and once more through a real reload, as if the phone had thrown the page out
        was = await ev('''(area) => { window.game.go(area, {grown: 0.4}); const place = K.place(); K.play(15); const was = K.all(); was.place = place; window.game.keep(); return was; }''', name)
        await pg.reload(); await until_ready(pg, 'window.game && window.game.ready', errs)
        door = await ev('window.game.manual(true), document.getElementById("enter").textContent')
        await pg.tap('#enter', timeout=20000); await ev(HELP); await ev(BOT + '\n;0')
        gone = await ev('was => K.compare(was, K.all())', was)
        check(f'{name}: also after the page was closed', not gone and door.startswith('Go back to '), door + ' ' + str(gone[:6]))
        # it goes on from there, all the way home
        r = await ev('''() => { const g = window.game, R = g.R; window.runBot({skill: 0.8})({seconds: 25, home: false}); K.cards(); const t = R.t;
            for (const e of R.enemies.splice(0)) { K.D.putAway(e); e.actor.dispose(); } g.warp(R.exit.x, R.exit.z); R.wentOut = true; g.step(0.1); g.act(); g.step(5); if (t < 35) return ['too soon', t];
            return [g.mode(), document.getElementById('rTitle').textContent, JSON.parse(localStorage['co-save2']).raid]; }''')
        check(f'{name}: and can be finished', r == ['result', 'You made it home', None], str(r))
        print(f'     {name}: {big / 1000:.0f} kB at most, left while they were: {", ".join(sorted(set(seen)))}')
        report(errs); await b.close()
    return run

async def ends(p):
    b, pg, errs, ev = await start(p, 'ends')
    stored = 'JSON.parse(localStorage["co-save2"])'
    # what is carried is still carried, and is yours only at home
    r = await ev('''() => { const g = window.game, R = g.R, s = () => JSON.parse(localStorage['co-save2']); g.go('orchard', {walker: null, grown: 0}); const sword = g.makeGear('weapon', 'sword', 2), t0 = g.G.save.mats.t;
        R.bag.t = 11; R.bag.gear.push(sword); K.wear('weapon', sword); g.title(); const out = [s().mats.t - t0, s().weapon]; document.getElementById('enter').click();
        out.push(R.bag.t, R.worn.weapon.id === sword.id, g.hero.weapon === R.worn.weapon, R.st.w === R.st.w); R.enemies.length = 0; g.warp(R.exit.x, R.exit.z); R.wentOut = true; g.act(); g.step(4); out.push(g.mode(), s().mats.t - t0, s().weapon === sword.id, s().gear.filter(x => x.id === sword.id).length, s().raid); return out; }''')
    check('what you carry comes home with you after going back', r == [0, None, 11, True, True, True, 'result', 11, True, 1, None], str(r))
    # falling is final the moment it happens
    r = await ev('''() => { const g = window.game, R = g.R, s = () => JSON.parse(localStorage['co-save2']); g.village(); g.go('orchard'); R.bag.s = 9; g.title(); const s0 = s().mats.s, n = s().raids; document.getElementById('enter').click();
        const kept = !!s().raid; R.guard = 0; R.st.stubborn = false; for (let i = 0; i < 400 && !R.over; i++) { R.hp = 0.5; R.guard = 0; const e = K.D.makeEnemy('minion', g.hero.x, g.hero.z + 1.2, {}); e.state = 'chase'; e.cd = 0; g.step(0.2); }
        return [kept, R.over, s().raid, s().mats.s - s0, s().raids - n]; }''')
    check('falling is final from the moment it happens', r == [True, True, None, 0, 1], str(r))
    # a page that is just about to open does so on the way back in, or a little later
    r = await ev('''() => { const g = window.game, R = g.R, card = document.getElementById('card'), out = [];
        for (const t of [0.0005, 0.5]) { g.village(); g.G.save.notes = []; g.go('orchard', {walker: null}); g.step(0.5); R.letters.push({id: 'cart', t, now: true}); g.title(); document.getElementById('enter').click(); const at = !card.hidden; g.step(1);
          out.push([at, !card.hidden, g.G.save.notes.join(), R.letters.length]); K.cards(); }
        return out; }''')
    check('a page that was about to open is not lost', r == [[True, True, 'cart', 0], [False, True, 'cart', 0]], str(r))
    # the moment it is put away counts, to the step
    await ev('window.game.step(4); window.game.village(); window.game.go("chapel", {grown: 0}); window.game.step(0.5)')
    r = await ev('''() => { const g = window.game, R = g.R, away = v => { Object.defineProperty(document, 'hidden', {configurable: true, get: () => v}); document.dispatchEvent(new Event('visibilitychange')); };
        g.warp(R.exit.x + 1, R.exit.z - 3); R.bag.b = 5; away(true); const k = JSON.parse(localStorage['co-save2']).raid, shut = document.getElementById('panel').hidden; away(false); return [k.me[0] === Math.round(g.hero.x * 100) / 100, k.bag.b, shut, document.getElementById('ptitle').textContent]; }''')
    check('put away in the middle of a raid: saved to the step, and paused when you look again', r == [True, 5, False, 'Paused'], str(r))
    await pg.tap('#pclose')
    r = await ev('''() => { const g = window.game, R = g.R; g.hero.x += 0.5; const t0 = R.t; for (let i = 0; i < 16; i++) { R.guard = 9; g.step(1); K.cards(); } return JSON.parse(localStorage['co-save2']).raid.now.t - t0; }''')
    check('and by itself every little while', r > 5, f'{r:.1f}')
    # a place that has changed, a raid that will not open, rubbish: you are brought home, with what you had
    noise = len(errs)
    r = await ev('''() => { const g = window.game, R = g.R, s = g.G.save, out = []; g.village();
        const spoil = {'another place': k => { k.print++; }, 'a place that is gone': k => { k.id = 'nowhere'; }, 'an older way of keeping it': k => { k.v = 0; }, 'it failed twice': k => { k.tries = 2; }, 'a hole in it': k => { delete k.me; }, 'no door': k => { k.door = 9; }};
        for (const [name, how] of Object.entries(spoil)) { g.go('orchard', {grown: 0, walker: null}); R.bag.t = 7; R.bag.c = 3; const hood = g.makeGear('hood', 'cowl', 1); R.bag.gear.push(hood); g.title(); how(s.raid); const was = [s.mats.t, s.silver, s.raids];
          document.getElementById('enter').click(); const card = document.querySelector('#card h2'); out.push([name, g.mode(), R.on, s.mats.t - was[0], s.silver - was[1], s.gear.some(x => x.id === hood.id), s.raids - was[2], s.raid, card && card.textContent]); K.cards(); g.step(0.3); }
        return out; }''')
    bad = [x for x in r if x[1:] != ['village', False, 7, 3, True, 1, None, 'The way back is gone']]
    check('if the place cannot be found again you are home, with what you carried', not bad and len(r) == 6, str(bad))
    r = await ev('''() => { const g = window.game, s = g.G.save, out = []; for (const junk of [{}, [], 'text', 5, true, {v: 1}, {v: 1, id: 'orchard'}, {id: 'mill', bag: {t: 'x', gear: [null, 4]}, night: 3}]) { g.title(); s.raid = junk; const was = JSON.stringify(s.mats);
        document.getElementById('enter').click(); out.push([g.mode(), JSON.stringify(s.mats) === was, s.raid]); K.cards(); g.step(0.2); } return out; }''')
    check('nor does rubbish in its place stop the game', all(x == ['village', True, None] for x in r), str(r))
    told = [e for e in errs[noise:] if 'could not be laid out again' in e]
    check('each time it says why, for whoever looks', len(told) == 14, str(len(told)))
    errs[:] = [e for e in errs if e not in told]
    # nothing is left behind by coming and going
    r = await ev('''() => { const g = window.game, R = g.R, out = []; g.go('orchard', {grown: 0, walker: 'sexton'}); for (let i = 0; i < 9; i++) { g.step(0.2); g.render(); g.title(); g.render(); document.getElementById('enter').click(); g.render(); if (i % 4 === 0) out.push(JSON.stringify(g.mem())); } return out; }''')
    check('coming and going holds the same memory', r[1] == r[2], ' '.join(r))
    ms = await ev('() => { const t = performance.now(); for (let i = 0; i < 20; i++) window.game.keep(); return (performance.now() - t) / 20; }')
    print(f'     one save in a raid takes {ms:.1f} ms here')
    report(errs); await b.close()

async def main():
    async with async_playwright() as p:
        parts = {'orchard': area('orchard'), 'chapel': area('chapel'), 'mill': area('mill'), 'ends': ends}
        await asyncio.gather(*[parts[n](p) for n in sys.argv[1:] or parts])
asyncio.run(main())
finish()
