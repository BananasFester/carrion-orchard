"""The raids themselves: no two alike, every blow can be seen coming, and what a place does once it has noticed you.

    python nights.py              everything
    python nights.py blows named  only these parts
"""
import asyncio, json, sys
from pathlib import Path
from harness import *

BOT = (Path(__file__).parent / 'bot.js').read_text()
# T.ring() is an empty orchard with the carver in the open. T.put() stands one of the dead in it
HELP = '''(async()=>{ const g=window.game, R=g.R, H=g.hero, D=await import('./dead.js'), C=await import('./core.js');
  window.T={D, C,
    ring(o={}) { g.go('orchard', {omen:'none', walker:null, grown:0, scenes:{door:0}, ...o}); g.step(0.1); for (const e of R.enemies.splice(0)) { D.putAway(e); e.actor.dispose(); }
      R.colliders.length=0; D.survey(); g.warp(0,8); H.yaw=Math.PI; R.swingCd=1e9; R.st.maxHp=R.hp=1e5; },
    put(kind, x, z, o={}) { const e=D.makeEnemy(kind, x, z, {state:'guard', ...o}); if (!o.state) { e.state='chase'; e.cd=1e9; } return e; },
    only(e, move) { e.k={...e.k, moves:{[move]:1}}; e.cd=0; },
    cards(seconds=0) { const c=document.getElementById('card'); for (let i=0;i<=seconds*5;i++) { while (!c.hidden) (document.getElementById('cardok')||document.getElementById('keepit')).click(); if (seconds) g.step(0.2); } },   // a find stops the game until it is put away
    until(test, seconds) { for (let i=0;i<seconds*30;i++) { if (test()) return true; R.swingCd=1e9; g.step(1/30); } return !!test(); },
  }; return true })()'''

async def start(p):
    b, pg, errs = await open_page(p, w=390, h=750, scale=1)
    ev = pg.evaluate
    await ev('window.game.manual(true)'); await pg.tap('#enter'); await ev('window.game.step(0.2)'); await ev(HELP)
    return b, pg, errs, ev

async def differ(p):
    b, pg, errs, ev = await start(p)
    # the very first raid is the plain one
    r = await ev('(()=>{const g=window.game,R=g.R; g.go("orchard"); return [R.door===R.area.doors[0], R.night.omen.name, R.night.walker, R.acts.some(a=>a.kind==="trunk"&&a.loot.key==="crypt")]})()')
    check('the first raid of all goes in by the south, on a still night', r == [True, 'A still night', None, True], str(r))
    # then ten in a row, each walked home from
    runs = json.loads(await ev('''JSON.stringify((()=>{const g=window.game,R=g.R,out=[]; for (let i=0;i<10;i++) { g.go('orchard'); const N=R.night;
        out.push({omen:N.omen.name, walker:N.walker, scenes:{...N.scenes}, near:Math.min(...R.enemies.map(e=>Math.hypot(e.x-g.hero.x,e.z-g.hero.z))), n:R.enemies.length});
        for (const e of R.enemies.splice(0)) { T.D.putAway(e); e.actor.dispose(); } R.wentOut=true; R.hp=1e4; g.step(0.1); g.act(); g.step(3); g.village(); } return out})())'''))
    pairs = list(zip(runs, runs[1:]))
    check('nothing stands where it stood last time, and you never come in by the same way', all(u['scenes'][k] != v['scenes'][k] for u, v in pairs for k in v['scenes']), str(runs[0]['scenes']))
    check('the weather changes after every raid', all(u['omen'] != v['omen'] for u, v in pairs), ', '.join(r['omen'] for r in runs))
    check('no two of ten raids are the same', len({json.dumps([r['omen'], r['scenes']]) for r in runs}) == 10)
    check('nothing waits at the lantern', min(r['near'] for r in runs) > 6.9, f"{min(r['near'] for r in runs):.1f}")
    check('about as many of the dead as a phone can carry', all(12 <= r['n'] <= 30 for r in runs), str([r['n'] for r in runs]))
    # whatever is drawn, everything can be reached
    lost = await ev('''(()=>{const g=window.game,R=g.R,lost=[]; for (const area of ['orchard','chapel','mill']) for (let i=0;i<8;i++) { g.go(area, {walker: area==='orchard'?[null,'sexton','carver'][i%3]:null}); const steps=T.D.stepsTo(g.hero.x,g.hero.z), G=R.grid;
        const near=(x,z)=>{for(let a=-2;a<=2;a++)for(let b=-2;b<=2;b++){const i=Math.floor(x-G.x0)+a,j=Math.floor(z-G.z0)+b; if(i>=0&&j>=0&&i<G.w&&j<G.h&&steps[j*G.w+i]>=0)return true} return false};
        for (const a of R.acts) if (!near(a.x,a.z)) lost.push(area+' '+a.kind+' '+a.x.toFixed(1)+','+a.z.toFixed(1)); for (const e of R.enemies) if (!near(e.x,e.z)) lost.push(area+' '+e.kind+' '+e.x.toFixed(1)+','+e.z.toFixed(1)); } return lost})()''')
    check('everything in every place can be reached on foot', not lost, str(lost[:6]))
    # told at the gate, and followed by what it says
    odd = await ev('''(async()=>{const g=window.game,R=g.R,I=await import('./items.js'),odd=[]; for (const [id,o] of Object.entries(I.OMENS)) { g.village(); g.G.save.omens.orchard=id; g.warp(0,-9); g.gate(); const t=document.getElementById('omen-orchard').textContent; if (!t.includes(o.name)||!t.includes(o.text)) odd.push(id+' is not told');
        document.getElementById('go-orchard').click(); const N=R.night; if (N.omen!==o) odd.push(id+' is not kept'); if (o.sight&&N.sight!==o.sight) odd.push(id+' sight'); if (o.thief&&N.walker!=='carver') odd.push('nobody went before'); g.step(0.1); } return odd})()''')
    check('the gate says what kind of night it is, and it is so', not odd, str(odd))
    await ev('window.game.village(); window.game.G.save.omens.orchard="fog"; window.game.warp(0,-9); window.game.gate()'); await pg.wait_for_timeout(100); await pg.screenshot(path=f'{SHOTS}/n_gate.png'); await pg.tap('#pclose')
    # it grows with you
    grown = await ev('''(()=>{const g=window.game,s=g.G.save,R=g.R,out=[]; g.go('orchard'); out.push(R.night.grown); s.up.smith=s.up.setter=2; const w=g.makeGear('weapon','greatsword',2); s.gear.push(w); s.weapon=w.id; g.go('orchard'); out.push(R.night.grown); const t=T.put('minion',0,0); out.push(t.maxHp,t.dmg); g.village(); g.warp(0,-9); g.gate(); out.push(/fed well/.test(document.getElementById('pbody').textContent)); return out})()''')
    check('the place grows with you, and the gate says so', grown[0] < 0.1 and grown[1] > 1 and grown[2] > 6 and grown[4], str(grown))
    report(errs); await b.close()

async def blows(p):
    b, pg, errs, ev = await start(p)
    # every blow of everything that walks: thirty times, with the carver standing somewhere else when it falls
    moves = await ev('''(()=>{const R=window.game.R,g=window.game,H=g.hero,{D,C}=T,out=[],ray=new C.THREE.Raycaster(),down=new C.THREE.Vector3(0,-1,0);
      const more={minion:['again'],runner:['stab2'],carver:['cut2'],husk:['again']}; T.ring();
      for (const [kind,k] of Object.entries(D.KIND)) for (const move of new Set([...Object.keys(k.moves),...(more[kind]||[])])) {
        const r={name:kind+' '+move, wind:9, hit:0, missed:0, clean:0, unfair:0, orb:false};
        for (let i=0;i<30;i++) {
          for (const e of R.enemies.splice(0)) { D.putAway(e); e.actor.dispose(); } for (const o of R.orbs) o.life=0;
          g.warp(0,8); R.guard=0; const e=T.put(kind,0,8-(k.moves[move]&&(move==='lurch'||move==='charge'||move==='feint'||move==='cut')?Math.max(2.6,3.3):move==='mark'||move==='orb'||move==='fan'?5:1.3+k.girth)); T.only(e,move);
          if (!T.until(()=>e.state==='windup',4)) { r.hit=-99; break; }
          const m=e.move; r.wind=Math.min(r.wind,e.dur); if (m.how==='orb') { r.orb=true; break; } if (m.sham) { r.sham=true; break; }
          T.until(()=>e.dur-e.t<0.066,3);
          const cx=e.at?e.at.x:e.x+e.dir.x*(m.ahead||0), cz=e.at?e.at.z:e.z+e.dir.z*(m.ahead||0), way=Math.atan2(e.dir.x,e.dir.z), side=(Math.random()-0.5)*3;
          let a=way+(m.how==='arc'?side*m.wide:side*2.1), d=Math.random()*(m.reach||m.radius||0)*1.5; if (m.how==='dash') { const u=Math.random()*m.len*1.2; a=way+Math.atan2(side,u); d=Math.hypot(side,u); }
          H.x=cx+Math.sin(a)*d; H.z=cz+Math.cos(a)*d; if (Math.hypot(H.x-e.x,H.z-e.z)<k.body+0.4) continue;
          e.tele.g.updateMatrixWorld(true); const over=(x,z)=>{ray.set(new C.THREE.Vector3(x,5,z),down); return ray.intersectObject(e.tele.edge).length>0};
          let any=over(H.x,H.z), all=any; for (let q=0;q<12;q++) { const c=Math.cos(q*0.524), s=Math.sin(q*0.524); any=any||over(H.x+c*0.62,H.z+s*0.62); all=all&&over(H.x+c*0.25,H.z+s*0.25); }
          const hp=R.hp, x=H.x, z=H.z; T.until(()=>{H.x=x; H.z=z; return e.move!==m||e.state!=='windup'&&e.state!=='dash'},2);
          const hurt=R.hp<hp; if (all) { r.hit++; if (!hurt) r.missed++; } else if (!any) { r.clean++; if (hurt) r.unfair++; }
        }
        out.push(r); }
      return out})()''')
    for m in moves: print('  ', m['name'].ljust(16), f"{m['wind']:.2f} s", '' if m['orb'] else 'a feint' if m.get('sham') else f"{m['hit']} inside ({m['missed']} not hit), {m['clean']} outside ({m['unfair']} hit)")
    check('every one of the dead uses all it knows', all(m['hit'] >= 0 for m in moves), str([m['name'] for m in moves if m['hit'] < 0]))
    check('no blow falls without a warning', min(m['wind'] for m in moves) >= 0.34, f"{min(m['wind'] for m in moves):.2f} s")
    check('what is drawn on the ground is what hits', sum(m['unfair'] + m['missed'] for m in moves) == 0 and sum(m['hit'] for m in moves) > 60 and sum(m['clean'] for m in moves) > 60)
    # a crowd takes turns, and gets around you
    most, spread = await ev('''(()=>{const g=window.game,R=g.R,H=g.hero; T.ring(); for (let i=0;i<6;i++) { const e=T.put('minion',i-2.5,1); e.cd=Math.random(); } let most=0, spread=0;
      for (let i=0;i<360;i++) { R.swingCd=1e9; g.step(1/30); most=Math.max(most,R.enemies.filter(e=>e.state==='windup'||e.state==='dash').length); const a=R.enemies.map(e=>Math.atan2(e.x-H.x,e.z-H.z)).sort((x,y)=>x-y); let gap=a[0]+6.283-a[a.length-1]; for (let j=1;j<a.length;j++) gap=Math.max(gap,a[j]-a[j-1]); spread=Math.max(spread,6.283-gap); } return [most,spread]})()''')
    check('of six, no more than two strike at once', 1 <= most <= 2, str(most))
    check('and they get around you', spread > 2.6, f'{spread * 57.3:.0f} degrees')
    kinds = await ev('''(()=>{const g=window.game,R=g.R,n={}; T.ring(); const e=T.put('minion',0,6); let was=null; for (let i=0;i<1800;i++) { if (e.state==='chase'&&e.cd>5) e.cd=0.5; R.swingCd=1e9; g.step(1/30); if (e.move!==was&&e.state==='windup') n[e.last]=(n[e.last]||0)+1; was=e.state==='windup'?e.move:null; } return n})()''')
    check('even one thin one is not always the same', len(kinds) >= 3, str(kinds))
    report(errs); await b.close()

async def bodies(p):
    b, pg, errs, ev = await start(p)
    state = 'const g=window.game,R=g.R,H=g.hero;'
    r = await ev('(()=>{' + state + '''T.ring(); R.night.again=1; const e=T.put('minion',0,6.6); e.hp=0.1; R.swingCd=0; g.step(0.3); const down=e.state, bag=R.pickups.length; const up=T.until(()=>e.state==='chase',11); return [down,bag,up,e.hp/e.maxHp,R.enemies.includes(e)]})()''')
    check('a body cut down whole gets up again', r[0] == 'down' and r[1] == 0 and r[2] and abs(r[3] - 0.6) < 0.01 and r[4], str(r))
    r = await ev('(()=>{' + state + '''const e=R.enemies[0]; e.x=H.x; e.z=H.z-1.4; e.state='recover'; e.t=0; e.dur=9; e.hp=0.1; R.swingCd=0; g.step(0.5); return [R.enemies.length, R.pickups.length>0]})()''')
    check('but only once', r == [0, True], str(r))
    r = await ev('(()=>{' + state + '''T.ring(); R.night.again=1; const e=T.put('minion',0,6.6), o=T.put('minion',0,3.4); o.state='recover'; o.dur=99; e.hp=0.1; R.swingCd=0; g.step(0.3); const down=e.state; R.swingCd=0; g.step(0.4); const spared=R.enemies.includes(e);
      H.x=0; H.z=8; g.lunge(0,-1); g.step(0.4); return [down,spared,R.enemies.includes(e)]})()''')
    check('while others stand the blade leaves it, and a lunge ends it', r == ['down', True, False], str(r))
    r = await ev('(()=>{' + state + '''let left=0; for (let i=0;i<12;i++) { T.ring(); R.night.again=1; const e=T.put('minion',0,5); e.hp=0.1; g.lunge(0,-1); g.step(0.4); left+=R.enemies.length; } return left})()''')
    check('whatever a lunge kills stays down', r == 0, str(r))
    # scarecrows
    r = await ev('(()=>{' + state + '''T.ring(); const e=T.put('husk',0,0,{state:'still'}); g.step(2); const a=e.z; H.yaw=0; g.step(1.2); const b=e.z; H.yaw=Math.PI; g.step(0.1); const c=e.z; g.step(2); const d=e.z; H.yaw=0; const came=T.until(()=>e.state==='chase',4); return [a,b,c,d,came]})()''')
    check('a scarecrow stands still while you look at it', r[0] == 0 and abs(r[3] - r[2]) < 1e-9, str(r))
    check('and comes closer when you do not', r[1] > 2.5 and r[4], str(r))
    # under loose earth
    r = await ev('(()=>{' + state + '''T.ring(); let e=T.put('minion',0,4,{state:'under'}); g.stick(0,-1); const woke=T.until(()=>e.state==='burst',2); g.stick(0,1); const hp=R.hp; T.until(()=>e.state==='rise',2); g.stick(0,0); const away=R.hp===hp, shown=T.until(()=>e.state==='chase',4)&&e.actor.group.visible;
      T.ring(); e=T.put('minion',1.4,4,{state:'under'}); g.stick(0,-0.4); T.until(()=>H.z<1,9); g.stick(0,0); return [woke,away,shown,e.state,H.z<1]})()''')
    check('what is buried bursts out under a heavy step, and can be outrun', r[:3] == [True, True, True], str(r))
    check('and sleeps on if you creep by', r[3:] == ['under', True], str(r))
    # a grave that knocks
    r = await ev('(()=>{' + state + '''g.go('orchard',{walker:null,omen:'none',scenes:{door:0}}); for (const e of R.enemies.splice(0)) { T.D.putAway(e); e.actor.dispose(); } R.hp=R.st.maxHp=1e5; const a=R.acts.find(a=>a.kind==='grave'); a.loot={c:[5,5],riser:'minion'}; let moved=0; g.warp(a.x,a.z+3.5); for (let i=0;i<200;i++) { R.swingCd=1e9; g.step(1/30); moved=Math.max(moved,a.obj.position.y); } const quiet=!a.used; R.night.stage=2; g.warp(a.x,a.z+2.2); g.step(0.1); return [moved>0.02,quiet,a.used,R.enemies.filter(e=>!e.hunter).length]})()''')
    check('an occupied grave knocks, waits for you, and stops waiting once you are hunted', r == [True, True, True, 1], str(r))
    report(errs); await b.close()

async def named(p):
    b, pg, errs, ev = await start(p)
    state = 'const g=window.game,R=g.R,H=g.hero;'
    r = await ev('(()=>{' + state + '''g.go('orchard',{walker:'sexton',omen:'none',scenes:{door:0}}); const t=R.acts.find(a=>a.kind==='trunk'&&a.note==='sexton'), e=R.enemies.find(e=>e.kind==='sexton'); return [!t.loot.key, !!t.says, e.name, Math.hypot(e.x-H.x,e.z-H.z)>14, e.state]})()''')
    check('some nights the Gravedigger walks, and the key is on him', r == [True, True, 'The Gravedigger', True, 'digging'], str(r))
    r = await ev('(()=>{' + state + '''const e=R.enemies.find(e=>e.kind==='sexton'), n=R.enemies.length, x=e.x, z=e.z; H.x=0; H.z=26; R.hp=R.st.maxHp=1e6; g.step(24); return [Math.hypot(e.x-x,e.z-z), R.enemies.filter(e=>e.state==='under').length]})()''')
    check('he goes from grave to grave', r[0] > 3, str(r))
    r = await ev('(()=>{' + state + '''T.ring(); const e=T.put('sexton',0,4); e.cd=1e9; e.hp=e.maxHp*0.6; const sank=T.until(()=>e.state==='burrow',4); const safe=!T.D.hittable(e)&&!e.actor.group.visible; const under=T.until(()=>e.state==='burst',6), near=Math.hypot(e.x-H.x,e.z-H.z), hp=R.hp, up=T.until(()=>e.state==='chase',5); return [sank,safe,under,near<1&&R.hp<hp,up&&T.D.hittable(e)]})()''')
    check('hurt, he goes to ground and comes up under you', r == [True] * 5, str(r))
    r = await ev('(()=>{' + state + '''T.ring(); const e=T.put('sexton',0,5); e.hp=0.1; e.state='recover'; e.dur=9; g.lunge(0,-1); g.step(1.5); const k=R.pickups.find(p=>p.kind==='key'); if (k) g.warp(k.obj.position.x,k.obj.position.z); T.cards(2); return [R.bag.keys.includes('crypt'), R.pickups.length+R.bag.c>0]})()''')
    check('and gives up the key', r == [True, True], str(r)); await ev('T.cards(4)')
    check('with a page folded under his tongue', await ev('window.game.G.save.notes.includes("digger")')); await ev('T.cards()')
    r = await ev('(()=>{' + state + '''g.go('orchard',{walker:'carver',omen:'thief',scenes:{door:0}}); const box=R.acts.filter(a=>['chest','trunk','coffin'].includes(a.kind)&&a.loot&&!a.loot.key&&!a.loot.riser); return [box.filter(a=>a.used).length, box.length, R.night.stolen.length]})()''')
    check('some nights another carver has been here first', r[0] >= 2 and r[0] < r[1] and r[2] == r[0], str(r))
    r = await ev('(()=>{' + state + '''const e=R.enemies.find(e=>e.kind==='carver'), n=R.night.stolen.length; for (const o of R.enemies.splice(0)) if (o!==e) { T.D.putAway(o); o.actor.dispose(); } R.enemies.push(e); R.hp=R.st.maxHp=1e6; R.swingCd=1e9; g.warp(0,8); e.x=0; e.z=5; e.hp=0.1; e.state='recover'; e.dur=9; g.lunge(0,-1); g.step(0.3); return [R.enemies.length, R.pickups.length>=n, R.night.stolen.length]})()''')
    check('what he took is yours when he falls', r == [0, True, 0], str(r))
    r = await ev('(()=>{' + state + '''T.ring(); const e=T.put('carver',0,5); e.cd=1e9; e.hp=e.maxHp*0.5; const slip=T.until(()=>e.state==='hidden',12), gone=!e.actor.group.visible, back=T.until(()=>e.state==='chase',40); let aside=0; for (let i=0;i<20;i++) { e.state='chase'; e.wary=0; e.x=0; e.z=5; H.x=0; H.z=8; R.charges=2; R.lunge=null; g.lunge(0,-1); if (e.state==='hop') aside++; R.lunge=null; e.hp=e.maxHp*0.5; } return [slip,gone,back,aside]})()''')
    check('he slips off into the dark, and comes back', r[:3] == [True] * 3, str(r)); check('and steps aside from a lunge, sometimes', 3 <= r[3] <= 18, str(r[3]))
    report(errs); await b.close()

async def hunted(p):
    b, pg, errs, ev = await start(p)
    state = 'const g=window.game,R=g.R,H=g.hero;'
    r = await ev('(()=>{' + state + '''T.ring(); g.warp(0,20); const N=R.night, t0=N.stage; N.stir=50; g.step(0.1); const one=[N.stage,R.enemies.length,document.getElementById('stir').textContent]; N.stir=110; g.step(0.1); return [t0,...one,N.stage]})()''')
    check('noise and time wake the place, a step at a time', r == [0, 1, 0, 'It is listening', 2], str(r))
    r = await ev('(()=>{' + state + '''const N=R.night, seen=[], had=new Set(); let most=0, chased=0; for (let i=0;i<120*30;i++) { R.swingCd=1e9; R.hp=1e5; const at=new Set(R.enemies); g.step(1/30); for (const e of R.enemies) if (!at.has(e)&&!had.has(e)) { had.add(e); seen.push([e.kind,e.state,T.C.inView(e.x,e.z,0.5)]); } most=Math.max(most,R.enemies.filter(e=>e.hunter).length); if (R.enemies.some(e=>e.hunter&&['chase','windup'].includes(e.state))) chased++; } return [N.sent,most,seen,chased]})()''')
    # scarecrows alone may stand there for good: the carver looks the same way all the time
    check('then something comes looking for you', r[0] >= 1 and len(r[2]) >= 1 and (r[3] > 0 or all(k == 'husk' for k, _, _ in r[2])), f'{r[0]} parties: ' + ' '.join(k for k, _, _ in r[2]))
    check('never out of thin air in front of you', not any(v for _, _, v in r[2]), str(r[2]))
    check('and never a swarm', r[1] <= 3, str(r[1]))
    r = await ev('(()=>{' + state + '''T.ring(); g.warp(R.exit.x,R.exit.z); R.wentOut=true; g.act(); const calm=R.action.time; R.action=null; R.night.stage=2; g.act(); const t=R.action.time; R.action=null; const e=T.put('minion',H.x,H.z-1.3); T.only(e,'swipe'); T.until(()=>e.state==='windup',4); g.act(); const began=!!R.action; g.step(0.7); return [calm,Math.round(t*10)/10,began,!R.action&&!R.over]})()''')
    check('leaving takes longer when you are hunted, and a blow stops it', r == [1.1, 2.6, True, True], str(r))
    # what makes a noise
    r = await ev('(()=>{' + state + '''T.ring(); const a=T.put('minion',0,2,{state:'guard'}); a.yaw=Math.PI; const s0=R.night.stir; T.D.noise(0,8,9); const went=a.state; g.step(3); return [went,Math.hypot(a.x-0,a.z-8)<5,R.night.stir>s0]})()''')
    check('a noise brings somebody to look', r == ['seek', True, True], str(r))
    # the bot plays: nothing breaks, nothing is left behind
    await ev(BOT + '\n;0')
    used = []
    for turn in range(4):
        r = await ev('(()=>{const g=window.game; g.go("orchard",{walker:["sexton","carver"][%d%%2]}); g.R.night.stir=100; const r=window.runBot({skill:0.7})({seconds:45,home:false}); g.village(); g.step(0.3); return [r.took,r.carved]})()' % turn)
        used.append(await ev('JSON.stringify(window.game.mem())'))
    check('raid after raid holds the same memory', used[1] == used[3], ' '.join(used))
    report(errs); await b.close()

async def main():
    async with async_playwright() as p:
        parts = {'differ': differ, 'blows': blows, 'bodies': bodies, 'named': named, 'hunted': hunted}
        await asyncio.gather(*[parts[n](p) for n in sys.argv[1:] or parts])
asyncio.run(main())
finish()
