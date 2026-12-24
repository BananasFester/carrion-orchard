"""Music and sound effects, checked by measuring. Nobody listens here: do that on a phone."""
import asyncio, json, sys, time
from harness import *

# listens to what leaves the game, left and right
EAR = '''(()=>{ const join=AudioNode.prototype.connect; window.mix={peak:0,sum:0,n:0};
  AudioNode.prototype.connect=function(to,...rest){
    if (!(to instanceof AudioDestinationNode)||window.ears) return join.call(this,to,...rest);
    const c=window.ctx=to.context, split=c.createChannelSplitter(2), buf=new Float32Array(2048); window.ears=[0,1].map(i=>{const a=c.createAnalyser(); a.fftSize=2048; join.call(split,a,i); return a});
    setInterval(()=>{for(const a of window.ears){a.getFloatTimeDomainData(buf); for(const v of buf){const m=Math.abs(v); if(m>mix.peak) mix.peak=m; mix.sum+=v*v; mix.n++;}}},35);
    join.call(this,split); return join.call(this,to,...rest); }; })()'''

async def start(p):
    b, pg, errs = await open_page(p, w=390, h=750, scale=1, init=EAR)
    ev = pg.evaluate
    state = lambda: ev('window.game.sound.state()')
    async def until(test, seconds=20):   # waits for something to become true, and says whether it did. Long, because a busy computer starts sounds late
        end = time.monotonic() + seconds
        while time.monotonic() < end:
            if test(await state()): return True
            await pg.wait_for_timeout(100)
        return False
    async def mix(seconds):
        await ev('Object.assign(window.mix,{peak:0,sum:0,n:0})'); await pg.wait_for_timeout(int(seconds * 1000))
        m = await ev('window.mix'); return m['peak'], (m['sum'] / max(1, m['n'])) ** 0.5
    await ev('window.game.manual(true)')
    check('silent until the first tap', (await state())['state'] == 'none')
    await pg.tap('#enter')
    return b, pg, errs, ev, state, until, mix

async def effects(p):
    b, pg, errs, ev, state, until, mix = await start(p)
    check('the pack is read', await until(lambda s: s['ready'], 15))
    pack = await ev('fetch("./audio/sfx.json").then(r=>r.json()).then(p=>[Object.keys(p), Object.values(p).reduce((n,l)=>n+l.length,0)])')
    s = await state()
    check('every clip can be played', s['clips'] == pack[1] and s['names'] == len(pack[0]), f'{s["clips"]} of {pack[1]} clips, {len(pack[0])} sounds')
    check('no sound is missing, none is spare', not s['missing'] and not s['unused'], str(s['missing'] + s['unused']))
    for i in range(0, len(pack[0]), 20):   # played fast, so they are soon over. Only so many may sound at once
        await ev(f'{json.dumps(pack[0][i:i + 20])}.forEach(n=>window.game.sound.play(n,{{rate:5,vol:.1}}))'); await until(lambda s: s['voices'] == 0, 15)
    heard = (await state())['heard']
    check('each one plays when asked', all(heard.get(n) for n in pack[0]), str([n for n in pack[0] if not heard.get(n)]))
    check('and is let go again', await until(lambda s: s['voices'] == 0), f"{(await state())['voices']} still going")
    # a file that is cut short or empty shows in its length
    long = await ev('''Promise.all([...['hearth','candle','rows','nave','wheel','stones','hands','given','below','lots','kept'].map(n=>'music/'+n),...['wind','hollow','water','hearth','fire','fight','dread'].map(n=>'loops/'+n)].map(n=>new Promise(ok=>{const a=new Audio('./audio/'+n+'.mp3'); a.onloadedmetadata=()=>ok([n,Math.round(a.duration*10)/10]); a.onerror=()=>ok([n,0])})))''')
    turns = {'wind': 24, 'hollow': 20, 'water': 16, 'hearth': 20, 'fire': 6, 'fight': 16, 'dread': 16}
    check('every piece and loop has its full length', all((70 < d < 200) if n.startswith('music') else (turns[n[6:]] + 0.1 < d < turns[n[6:]] + 1.5) for n, d in long), str(long))
    # a call or an alarm: the phone takes the sound away, and the game goes on without it
    await ev('window.ctx.suspend()'); await until(lambda s: s['state'] == 'suspended')
    await ev(f'{json.dumps(pack[0])}.forEach(n=>window.game.sound.play(n))'); waiting = (await state())['voices']
    check('nothing piles up while the phone has taken the sound away', waiting == 0, f'{waiting} waiting')
    await pg.tap('#bag'); check('a tap brings it back', await until(lambda s: s['state'] == 'running')); await pg.tap('#pclose')
    # the mix as it leaves the game
    peak, quiet = await mix(1.5); check('the village can be heard', quiet > 0.004, f'level {quiet:.3f}, peak {peak:.2f}')
    await pg.tap('#vmenu'); await pg.tap('#m-options'); await pg.fill('#vol-music', '100'); await pg.fill('#vol-effects', '100'); await pg.tap('#pclose')
    await ev('window.game.go("orchard")'); await ev('window.game.manual(false)')
    await ev('''(()=>{const g=window.game,s=g.G.save,R=g.R; s.xp=4180; s.skills={spin:3,oil:3,flare:1}; s.slots=['spin','oil']; g.go('orchard'); R.st.maxHp=R.hp=9999;
      const near=R.enemies.filter(e=>e.state!=='sleep').slice(0,9); near.forEach((e,i)=>{e.x=g.hero.x+Math.cos(i)*3; e.z=g.hero.z-3+Math.sin(i)*2; e.state='chase'; e.hp=e.maxHp=40});
      window.busy=setInterval(()=>{R.charges=R.st.charges; R.arts.cd={}; g.cast(Math.random()<.5?0:1); if(Math.random()<.5) g.lunge(Math.random()-.5,Math.random()-.5); g.sound.play('thud'); g.sound.play('hurt'); g.sound.play('roar')},350)})()''')
    peak, loud = await mix(6); s = await state(); await ev('clearInterval(window.busy); window.game.manual(true)')
    check('the loudest fight at full volume does not distort', 0.3 < peak < 0.98, f'level {loud:.3f}, peak {peak:.2f}')
    check('a fight is louder than the village', loud > quiet * 1.3)
    check('the drums came in', s['tension'] == 1 and s['drums'])
    # a pause: the drums, the heart and the fires hold their breath, the music does not
    await ev('window.game.menu(); window.game.step(0.1)'); held = await until(lambda s: s['fray'] < 0.02, 4); s = await state()
    await pg.tap('#pclose'); await ev('window.game.step(0.1)'); check('a pause quiets the fight, not the music', held and not s['paused'] and s['time'] > 0 and await until(lambda s: s['fray'] > 0.9, 5), str(s['fray']))
    # muted is muted, and stays so
    await pg.tap('#rmenu'); await pg.tap('#m-mute'); await pg.wait_for_timeout(600); peak, _ = await mix(0.6)
    check('mute is silent', peak < 0.001 and (await state())['paused'], f'peak {peak:.4f}')
    await pg.reload(); await until_ready(pg, 'window.game && window.game.ready', errs)
    await pg.tap('#options'); check('mute is remembered', await ev('document.getElementById("muteall").textContent') == 'Unmute')
    report(errs); await b.close()

async def music(p):
    b, pg, errs, ev, state, until, mix = await start(p)
    async def moving():
        a = (await state())['time']; await pg.wait_for_timeout(700); s = await state(); return s['time'] > a + 0.3 and not s['paused']
    check('music starts with the first tap', await until(lambda s: s['state'] == 'running' and s['time'] > 0.3), str({k: v for k, v in (await state()).items() if k in ('state', 'now', 'time')}))
    check('a village piece', (await state())['now'] in ('hearth', 'candle')); check('and it moves on', await moving())
    check('a fire crackles behind it', await until(lambda s: s['air'] == 'hearth', 15))
    # the options
    await pg.tap('#vmenu'); await pg.tap('#m-options'); await pg.screenshot(path=f'{SHOTS}/a_sound.png')
    await pg.fill('#vol-music', '0'); check('music at zero stops', await until(lambda s: s['paused'], 1) and 'off' in await ev('document.getElementById("nowplaying").textContent'))
    await pg.fill('#vol-music', '60'); check('and comes back', await until(lambda s: not s['paused']) and await moving())
    check('the volume is kept', json.loads(await ev('localStorage.getItem("co-sound")'))['music'] == 0.6)
    was = (await state())['now']; await pg.tap('#nextpiece'); check('Next plays another', await until(lambda s: s['now'] != was and not s['paused'] and s['time'] > 0.2), f"{was} -> {(await state())['now']}")
    check('and names it', await ev('document.getElementById("nowplaying").textContent') in ('One Candle', 'The Rotting Rows', 'Two Beds'), await ev('document.getElementById("nowplaying").textContent'))
    await pg.tap('#pclose')
    await ev('window.game.go("mill")'); check('the mill has its own', await until(lambda s: s['now'] == 'wheel' and s['air'] == 'water' and not s['paused'] and s['time'] > 0.2), str((await state())['now']))
    # a piece ends, then a rest, then another
    await ev('window.game.sound.skip()'); check('a piece ends in quiet', await until(lambda s: s['resting']))
    await ev('window.game.sound.endRest()'); check('and after a rest another begins', await until(lambda s: s['now'] and not s['paused'] and s['time'] > 0.2), str((await state())['now']))
    # the Miller
    await ev('(()=>{const g=window.game,e=g.R.enemies.find(e=>e.kind==="miller"); g.warp(e.x,e.z+4); g.step(0.5)})()')
    check('the Miller brings his own', await until(lambda s: s['boss'] and s['now'] == 'lots' and s['time'] > 0.2), str((await state())['now']))
    await ev('window.game.sound.skip()'); await pg.wait_for_timeout(900); s = await state(); check('it goes round until he falls', s['now'] == 'lots' and s['time'] < 5, f"{s['time']:.1f}")
    await ev('(()=>{const g=window.game,e=g.R.enemies.find(e=>e.kind==="miller"); e.hp=0.1; g.R.hp=100; e.x=g.hero.x; e.z=g.hero.z-1.5; g.lunge(0,-1); g.step(0.5)})()')
    check('then quiet', await until(lambda s: not s['boss'] and s['resting'], 6)); await ev('window.game.sound.endRest()'); check('then the mill again', await until(lambda s: s['now'] == 'wheel', 4))
    # put the phone away
    away = 'Object.defineProperty(document,"hidden",{configurable:true,get:()=>%s}); document.dispatchEvent(new Event("visibilitychange"))'
    await ev(away % 'true'); await pg.wait_for_timeout(300); s = await state(); check('a hidden page is silent', s['paused'] and s['state'] == 'suspended', s['state'])
    await ev(away % 'false'); check('and goes on when you return', await until(lambda s: s['state'] == 'running' and not s['paused']) and await moving())
    await ev('window.game.village()'); check('home again', await until(lambda s: s['now'] in ('hearth', 'candle') and s['air'] == 'hearth', 8), str((await state())['now']))
    report(errs); await b.close()

async def places(p):
    b, pg, errs, ev, state, until, mix = await start(p)
    await until(lambda s: s['ready'])
    # each place has its own, above the ground and under it
    for area, floor, pieces, air in [('orchard', '', ('rows',), 'wind'), ('orchard', 'crypt/1', ('below', 'nave'), 'hollow'), ('chapel', '', ('nave',), 'hollow'), ('mill', 'race/1', ('below', 'wheel'), 'water'), ('quarry', '', ('stones',), 'wind'),
                                     ('quarry', 'gallery/1', ('stones', 'below'), 'hollow'), ('lowmere', '', ('hands',), 'wind'), ('barrows', '', ('given',), 'wind'), ('barrows', 'long/1', ('given', 'below'), 'hollow')]:
        await ev(f'window.game.go("{area}")')
        if floor: await ev(f'window.game.down("{floor}")')
        ok = await until(lambda s: s['now'] in pieces and s['air'] == air and not s['paused'] and s['time'] > 0.2); s = await state()
        check(f'{floor or area} has its own music and air', ok, f"{s['now']}, {s['air']}")
    # whoever has the lowest room to themselves
    find = 'const g=window.game,e=g.R.enemies.find(e=>e.guard);'
    await ev('window.game.go("orchard"); window.game.down("cellar/1"); (()=>{%s g.warp(e.x,e.z+4); g.R.hp=g.R.st.maxHp=1e5; g.step(0.8)})()' % find)
    check('a guard brings music too', await until(lambda s: s['boss'] and s['now'] == 'kept' and s['time'] > 0.2), str((await state())['now']))
    await ev('window.game.title()'); await pg.tap('#enter'); check('which is there again when you go back to a fight', await until(lambda s: s['boss'] and s['now'] == 'kept' and not s['paused']), str((await state())['now']))
    await ev('(()=>{%s e.hp=0.1; e.shield=0; e.ward=false; e.x=g.hero.x; e.z=g.hero.z-1.5; g.lunge(0,-1); g.step(0.5)})()' % find)
    check('and it stops when they do', await until(lambda s: not s['boss'] and s['resting'], 6), str((await state())['now']))
    report(errs); await b.close()

async def main():
    parts = {'effects': effects, 'music': music, 'places': places}
    async with async_playwright() as p:
        await asyncio.gather(*[parts[n](p) for n in (sys.argv[1:] or parts)])
asyncio.run(main())
finish()
