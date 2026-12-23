"""The menu: it stops a raid, it saves, its options do what they say, and a save can be copied out and in.

    python menu.py              everything
    python menu.py pause copies only these parts
"""
import asyncio, json, sys
from datetime import date
from harness import *

AWAY = 'v => { Object.defineProperty(document, "hidden", {configurable: true, get: () => v}); document.dispatchEvent(new Event("visibilitychange")); }'
KEEP = "if(!sessionStorage.x){sessionStorage.x=1; localStorage.clear(); localStorage.setItem('co-save2', JSON.stringify(%s))}"
VILLAGE = {'v': 2, 'mats': {'t': 12, 's': 9, 'b': 31}, 'silver': 77, 'hearts': 1, 'burned': 2, 'tonics': 1, 'gear': [], 'layout': [{'t': 'tavern', 'x': 5, 'z': 5, 'r': 1}], 'roof': 'moss', 'raids': 4, 'xp': 400, 'seenHelp': True, 'kit': 1}

async def start(p, enter=True, **how):
    b, pg, errs = await open_page(p, scale=how.pop('scale', 1), **how)
    await pg.evaluate('window.game.manual(true)')
    if enter:
        await pg.tap('#enter', timeout=20000); await pg.evaluate('window.game.step(0.3)')
    return b, pg, errs, pg.evaluate

async def pause(p):
    b, pg, errs, ev = await start(p)
    shut, title = '() => document.getElementById("panel").hidden', '() => document.getElementById("ptitle").textContent'
    await pg.tap('#vmenu'); check('the menu opens in the village', await ev(title) == 'Menu' and not await pg.query_selector('#m-giveup'))
    await pg.tap('#pclose'); check('and closes', await ev(shut))
    await ev('window.game.G.save.raids = 3; window.game.go("orchard", {omen: "none", walker: null, grown: 0}); window.game.step(0.2)')
    # a fight, with the stick held, a blow on its way and an ability cooling down: all of it waits
    await ev('''async () => { const g = window.game, D = await import('./dead.js'); window.D = D; const e = D.makeEnemy('minion', g.hero.x, g.hero.z - 2.5, {}); e.state = 'chase'; e.cd = 0; g.R.arts.cd.spin = 5; g.stick(0.1, -1);
        for (let i = 0; i < 60 && e.state !== 'windup'; i++) g.step(1 / 30); window.look = () => JSON.stringify([g.R.t, g.hero.x, g.hero.z, g.R.hp, g.R.night.stir, g.R.arts.cd, g.R.enemies.map(e => [e.x, e.z, e.state, e.t])]); }''')
    was = await ev('look()'); await pg.tap('#rmenu'); await ev('window.game.stick(1, 0); window.game.step(6)')
    check('a paused raid stands still, whatever is on its way', await ev('look()') == was and '"windup"' in was and await ev(title) == 'Paused')
    check('and says where you are', await ev('document.getElementById("pquote").textContent') == 'The Near Orchard. A still night.')
    await ev('window.game.render()'); await pg.screenshot(path=f'{SHOTS}/menu.png')
    await pg.tap('#pclose'); await ev('window.game.stick(0, 0); window.game.step(0.5)'); check('then it goes on', await ev('look()') != was)
    # every way in and out
    ways = []
    for key in ('Escape', 'p'):
        await pg.keyboard.press(key); a = await ev(shut); await pg.keyboard.press(key); ways.append((a, await ev(shut)))
    await pg.tap('#rmenu'); await pg.mouse.click(200, 60); ways.append((False, await ev(shut)))
    check('Escape, P and a tap beside it work too', ways == [(False, True)] * 3, str(ways))
    # the phone goes into a pocket, or something comes down over the game
    await ev(AWAY, True); await ev(AWAY, False); a = await ev(title), await ev(shut); await pg.tap('#pclose')
    await ev('window.dispatchEvent(new Event("blur"))'); c = await ev(title), await ev(shut); await pg.tap('#pclose')
    check('a raid pauses by itself when you look away', a == ('Paused', False) and c == a, str((a, c)))
    # a page to read or a find is a pause of its own, and falling is no time for a menu
    r = await ev('''() => { const g = window.game, R = g.R, p = document.getElementById('panel'); R.events.note('cart'); window.dispatchEvent(new Event('blur')); const one = p.hidden; document.getElementById('cardok').click();
        R.enemies.length = 0; R.hp = 0; g.step(0.1); R.over = true; const two = g.menu(), three = p.hidden; R.over = false; R.hp = 50; return [one, two === undefined, three]; }''')
    check('not on top of a page, nor when it is over', r == [True, True, True], str(r))
    # giving up: asked twice, and what you carried is gone
    r = await ev('() => { const g = window.game; g.go("orchard"); g.R.bag.t = 9; g.R.bag.gear.push(g.makeGear("hood", "cowl", 1)); g.step(0.2); return [g.G.save.mats.t, g.G.save.raids]; }')
    await pg.tap('#rmenu'); await pg.tap('#m-giveup'); ask = await ev('[document.getElementById("m-giveup").textContent, window.game.R.over]')
    await pg.tap('#m-giveup'); await ev('window.game.step(1.5)')
    end = await ev('[window.game.mode(), document.getElementById("rTitle").textContent, window.game.G.save.mats.t, window.game.G.save.raids, window.game.G.save.gear.some(g => g.base === "cowl" && g.rarity === 1), JSON.parse(localStorage["co-save2"]).raid]')
    check('giving up asks first, then leaves everything behind', ask == ['Tap again to give up', False] and end == ['result', 'You turned back', r[0], r[1] + 1, False, None], str((ask, end)))
    await pg.tap('#rNext'); await ev('window.game.step(0.3)'); check('and you are at the gate', await ev('window.game.mode()') == 'village')
    # changing your mind in between
    await ev('window.game.go("orchard"); window.game.step(0.2)'); await pg.tap('#rmenu'); await pg.tap('#m-giveup'); await pg.tap('#pclose'); await pg.tap('#rmenu')
    check('one tap by mistake is forgotten', 'Tap again' not in await ev('document.getElementById("m-giveup").textContent') and not await ev('window.game.R.over'))
    await pg.tap('#m-help'); check('how to play', await ev('document.querySelectorAll(".told").length') >= 7 and await ev(title) == 'How to play'); await pg.screenshot(path=f'{SHOTS}/menu_help.png'); await pg.tap('#m-back'); check('and back', await ev(title) == 'Paused')
    # while building in the village
    await pg.tap('#pclose'); await ev('window.game.village(); window.game.step(0.3)'); await pg.tap('#buildbtn'); await ev('window.game.V.beginNew("tavern"); window.game.tray(); window.game.step(0.2)'); await pg.tap('#vmenu'); await pg.tap('#m-leave')
    check('leaving in the middle of building', await ev('[window.game.mode(), window.game.V.build.on, document.getElementById("tray").hidden]') == ['title', False, True])
    await pg.tap('#enter'); await ev('window.game.step(0.3)'); check('and in again', await ev('window.game.mode()') == 'village' and not await ev('document.getElementById("buildbtn").hidden'))
    report(errs); await b.close()

async def saving(p):
    b, pg, errs, ev = await start(p, init=KEEP % json.dumps(VILLAGE))
    stored, row = '() => JSON.parse(localStorage["co-save2"])', '() => document.getElementById("m-save").textContent'
    await ev('window.game.G.save.silver = 123'); await pg.tap('#vmenu'); before = await ev(row); await pg.tap('#m-save'); s = await ev(stored); after = await ev(row); await pg.tap('#pclose'); await pg.tap('#vmenu')
    check('Save saves, and says so', s['silver'] == 123 and before == 'Save' and 'saved' in after and 'last at' in await ev(row) and abs(s['at'] - await ev('Date.now()')) < 5000, f'{before} > {after} > {await ev(row)}')
    await ev('window.game.G.save.silver = 124'); await pg.tap('#m-leave')
    check('leaving saves as well', (await ev(stored))['silver'] == 124 and await ev('[window.game.mode(), document.getElementById("enter").textContent, document.getElementById("panel").hidden]') == ['title', 'Return to the village', True])
    await pg.screenshot(path=f'{SHOTS}/menu_title.png'); await pg.tap('#enter'); await ev('window.game.step(0.3)'); check('and the village is as it was', await ev('[window.game.mode(), window.game.G.save.silver, window.game.G.save.roof]') == ['village', 124, 'moss'])
    # out of a raid, off to another page, back in
    await ev('window.game.go("orchard", {omen: "fog"}); window.game.R.bag.t = 4; window.game.step(0.3)'); await pg.tap('#rmenu'); await pg.tap('#m-leave')
    a = await ev('document.getElementById("enter").textContent'); await pg.reload(); await until_ready(pg, 'window.game && window.game.ready', errs)
    c = await ev('document.getElementById("enter").textContent'); await pg.screenshot(path=f'{SHOTS}/menu_back.png'); await pg.tap('#enter'); await ev('window.game.manual(true); window.game.step(0.1)')
    check('a raid can be left and gone back to', a == c == 'Go back to the Near Orchard' and await ev('[window.game.mode(), window.game.R.bag.t, window.game.R.night.omen.name]') == ['raid', 4, 'Fog'], c)
    # a building in the hand when the phone is put away is not lost
    r = await ev('''(away) => { const g = window.game, V = g.V, s = () => JSON.parse(localStorage['co-save2']).layout.length; g.village(); g.step(0.2); const n = g.G.save.layout.length; V.startBuild(); V.build.sel = 0; V.moveSelected(); const held = !!V.build.ghost;
        eval('(' + away + ')')(true); const out = [held, s() === n, g.G.save.layout.length === n]; eval('(' + away + ')')(false); V.stopBuild(); return out; }''', AWAY)
    check('nor is a building you were carrying about', r == [True, True, True], str(r))
    # the same game open twice: whoever saved last is right, and looking at the older one harms nothing
    two = await pg.context.new_page(); await route_all(two); await two.goto('http://app.test/index.html'); await until_ready(two, 'window.game && window.game.ready', errs)
    await two.tap('#enter', timeout=20000); await two.evaluate('window.game.manual(true); window.game.go("orchard"); window.game.G.save.silver = 900; window.game.R.bag.b = 3'); await pg.wait_for_timeout(20); await two.evaluate('window.game.keep()')
    await ev('window.game.step(0.2)'); await ev(AWAY, True); left = (await ev(stored))['silver']; await ev(AWAY, False)
    check('two tabs do not undo each other', left == 900 and await ev('[window.game.mode(), window.game.G.save.silver, document.getElementById("enter").textContent]') == ['title', 900, 'Go back to the Near Orchard'], str(left))
    await pg.tap('#enter'); await ev('window.game.step(0.2); window.game.keep()'); check('and the raid goes on in this one', await ev('[window.game.mode(), window.game.R.bag.b]') == ['raid', 3])
    await two.evaluate(AWAY, True); await two.evaluate(AWAY, False); check('while the other steps back', await two.evaluate('window.game.mode()') == 'title' and (await ev(stored))['raid']['bag']['b'] == 3)
    report(errs); await b.close()
    # storage that is shut, or full
    b, pg, errs, ev = await start(p, init="Object.defineProperty(window,'localStorage',{get(){throw new Error('no storage')}})")
    await pg.tap('#vmenu'); await pg.tap('#m-save'); said = await ev(row), await ev('document.getElementById("m-word").textContent')
    check('it does not claim to have saved when it could not', 'nothing is kept' in said[0] and 'saved' not in said[0] and 'keeps nothing' in said[1], str(said))
    await pg.tap('#m-options'); await pg.tap('#o-shake-off'); await pg.tap('#o-hand-left'); await pg.tap('#m-back'); await ev('window.game.G.save.silver = 5'); await pg.tap('#m-leave'); await pg.tap('#enter')
    check('and still works for as long as it is open', await ev('[window.game.mode(), window.game.G.save.silver, document.body.classList.contains("left")]') == ['village', 5, True])
    report(errs); await b.close()

LAYOUT = '''() => { const out = {}; for (const id of ['lunge', 'tonic', 'bag', 'act', 'art0', 'art1', 'buildbtn', 'rmenu', 'vmenu', 'map']) { const e = document.getElementById(id), r = e.getBoundingClientRect(); if (r.width && !e.closest('[hidden]')) out[id] = [r.left, r.top, r.right, r.bottom]; } return out; }'''
def over(boxes, w, h):
    odd = [n for n, (x0, y0, x1, y1) in boxes.items() if x0 < 0 or y0 < 0 or x1 > w or y1 > h]
    names = list(boxes)
    for i, a in enumerate(names):
        for c in names[i + 1:]:
            p, q = boxes[a], boxes[c]
            if min(p[2], q[2]) - max(p[0], q[0]) > 1 and min(p[3], q[3]) - max(p[1], q[1]) > 1 and {a, c} not in ({'lunge', 'art0'}, {'lunge', 'art1'}, {'art0', 'art1'}):   # these are round, and their corners may meet
                odd.append(a + ' on ' + c)
    return odd

async def options(p):
    b, pg, errs, ev = await start(p, enter=False, scale=3)
    prefs, ratio = '() => JSON.parse(localStorage["co-prefs"])', '() => { const c = document.getElementById("view"); return c.width / c.clientWidth; }'
    check('options can be had before anything else', await pg.is_visible('#options')); await pg.tap('#options')
    check('and there is no way deeper from there', await pg.query_selector('#m-back') is None and await pg.query_selector('#copy-in') is not None)
    await pg.fill('#vol-music', '30'); await pg.tap('#o-sharp-soft'); soft = await ev(ratio); await pg.tap('#o-sharp-sharp'); sharp = await ev(ratio)
    check('a softer picture draws fewer dots', abs(soft - 1.25) < 0.02 and abs(sharp - 2) < 0.02, f'{sharp:.2f} > {soft:.2f}')
    await pg.tap('#pclose'); await pg.tap('#enter', timeout=20000); await ev('window.game.step(0.3)')
    # shaking: the camera after a heavy blow, with and without
    jolt = '''async () => { const C = await import('./core.js'); const at = () => C.camera.position.clone(); let most = 0; window.game.step(1); const was = at(); C.shake(0.6); for (let i = 0; i < 6; i++) { window.game.step(1 / 30); most = Math.max(most, at().distanceTo(was)); } window.game.step(1); return most; }'''
    on = await ev(jolt); await pg.tap('#vmenu'); await pg.tap('#m-options'); await pg.tap('#o-shake-off'); await pg.tap('#pclose'); off = await ev(jolt)
    check('screen shake can be turned off', on > 0.05 and off < 0.01, f'{on:.2f} > {off:.3f}')
    # the other hand: in the village, in a raid with everything on the screen, upright and on its side
    await ev('() => { const s = window.game.G.save; s.raids = 3; s.xp = 9000; s.skills = {spin: 1, flare: 1}; s.slots = ["spin", "flare"]; }')
    raid = '''() => { const g = window.game; g.go('orchard', {omen: 'none', walker: null, grown: 0}); const a = g.R.acts.find(a => a.kind === 'chest' || a.kind === 'trunk'); g.warp(a.x, a.z + 1.1); g.step(0.2); }'''
    for left in (False, True):
        if left:
            await ev('window.game.village(); window.game.step(0.2)'); await pg.tap('#vmenu'); await pg.tap('#m-options'); await pg.tap('#o-hand-left'); await pg.tap('#pclose')
        odd = []
        for w, h in ((390, 750), (320, 568), (844, 390)):
            await pg.set_viewport_size({'width': w, 'height': h}); await ev('window.game.village(); window.game.step(0.2)'); await pg.wait_for_timeout(60); village = await ev(LAYOUT)
            await ev(raid); await pg.wait_for_timeout(60); boxes = await ev(LAYOUT); side = lambda b: 'left' if b[0] + b[2] < w else 'right'
            odd += [f'{w}: {o}' for o in over(boxes, w, h) + over(village, w, h)]
            if len(boxes) != 8: odd.append(f'{w}: only {sorted(boxes)}')
            fight, other = ('left', 'right') if left else ('right', 'left')
            odd += [f'{w}: {n} is {side(boxes[n])}' for n, s in (('lunge', fight), ('art0', fight), ('act', fight), ('tonic', other), ('bag', other)) if side(boxes[n]) != s]
            if side(village['buildbtn']) != other: odd.append('build')
            if left: await pg.screenshot(path=f'{SHOTS}/left_{w}.png')
        check('everything is in reach of the ' + ('left' if left else 'right') + ' hand, and nothing lies on top of anything', not odd, str(odd))
    await pg.set_viewport_size({'width': 390, 'height': 750}); x, y, x1, y1 = (await ev(LAYOUT))['lunge']; c0 = await ev('window.game.R.charges'); await pg.touchscreen.tap((x + x1) / 2, (y + y1) / 2)
    check('and the button works there', await ev('window.game.R.charges') == c0 - 1)
    # they belong to the phone, not to the save
    await pg.reload(); await until_ready(pg, 'window.game && window.game.ready', errs)
    check('options are remembered', await ev(prefs) == {'shake': False, 'sharp': True, 'left': True} and await ev('document.body.classList.contains("left")') and await ev('JSON.parse(localStorage["co-sound"]).music') == 0.3, str(await ev(prefs)))
    check('and are not part of the save', await ev('() => { const s = JSON.parse(localStorage["co-save2"]); return !("left" in s) && !("shake" in s) && !("music" in s); }'))
    # every page of it fits, on every screen
    await ev('window.game.manual(true)'); await pg.tap('#enter'); await ev('window.game.step(0.3)'); odd = []
    for w, h in ((390, 750), (320, 568), (844, 390)):
        await pg.set_viewport_size({'width': w, 'height': h}); await pg.wait_for_timeout(60)
        if await ev('document.getElementById("panel").hidden'): await pg.tap('#rmenu' if await ev('window.game.mode()') == 'raid' else '#vmenu')
        for page in ('main', 'options', 'help'):
            if page != 'main': await pg.tap('#m-' + page)
            r = await ev('''() => { const box = document.getElementById('pbody'), s = document.querySelector('.sheet').getBoundingClientRect(), f = document.getElementById('pclose').getBoundingClientRect(); return {wide: box.scrollWidth - box.clientWidth, off: [...box.querySelectorAll('*')].filter(e => { const r = e.getBoundingClientRect(); return r.width && (r.left < s.left - 1 || r.right > s.right + 1); }).length, foot: f.bottom <= innerHeight && f.height >= 38, page: scrollY, top: s.top }; }''')
            if r['wide'] > 0 or r['off'] or not r['foot'] or r['page'] or r['top'] < 0: odd.append((w, page, r))
            if page != 'main': await pg.tap('#m-back')
    check('every page of the menu fits on every screen', not odd, str(odd))
    # on the title nobody's name runs through the words, and upright the names are there as ever
    if not await ev('document.getElementById("panel").hidden'): await pg.tap('#pclose')
    odd, names = [], {}
    for w, h in ((390, 750), (320, 568), (844, 390)):
        await pg.set_viewport_size({'width': w, 'height': h}); await pg.wait_for_timeout(150); await ev('window.game.title(); window.game.step(0.3); window.game.render()')   # the game hears of the new size a moment later
        names[w], through = await ev('''() => { const words = [...document.querySelectorAll('#title h1, #title p, #title li, #title button:not([hidden])')].flatMap(e => { const r = document.createRange(); r.selectNodeContents(e); return [...r.getClientRects()]; });
          const tags = [...document.querySelectorAll('.tag:not([hidden])')].filter(t => getComputedStyle(t).visibility === 'visible'), on = t => { const a = t.getBoundingClientRect(); return words.some(b => Math.min(a.right, b.right) - Math.max(a.left, b.left) > 0 && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 0); };
          return [tags.length, tags.filter(on).map(t => t.textContent)]; }''')
        odd += [f'{w}: {n}' for n in through]; await pg.screenshot(path=f'{SHOTS}/title_{w}.png')
    check('no name runs through the words on the title', not odd and names[390] > 1, f'{odd} {names}')
    await ev('window.game.village(); window.game.title(); window.game.step(0.2)'); gone = '() => [...document.querySelectorAll(".tag:not([hidden])")].filter(t => getComputedStyle(t).visibility !== "visible").length'
    away = await ev(gone); await pg.tap('#enter'); await ev('window.game.step(0.2)'); check('and they are back in the village', away > 0 and await ev(gone) == 0 and await ev('window.game.mode()') == 'village', f'{away} kept away')
    report(errs); await b.close()

async def copies(p):
    share = "navigator.canShare = d => !!(d && d.files); navigator.share = async d => { window.shared = {name: d.files[0].name, text: await d.files[0].text()}; };"
    b, pg, errs, ev = await start(p, init=share + KEEP % json.dumps(VILLAGE))
    await pg.tap('#vmenu'); await pg.tap('#m-options'); await pg.tap('#copy-out'); await pg.wait_for_timeout(200)
    got = await ev('window.shared'); copy = json.loads(got['text'])
    check('a phone hands the copy on', got['name'] == f'carrion-orchard-{date.today()}.txt' and copy['game'] == 'Carrion Orchard' and copy['save']['silver'] == 77, got['name'])
    # a copy made in the middle of a raid holds the raid
    await pg.tap('#pclose'); await ev('window.game.go("orchard", {omen: "moon"}); window.game.R.bag.s = 6; window.game.step(0.2)'); await pg.tap('#rmenu'); await pg.tap('#m-options')
    check('out there a copy can be made but not used', await pg.query_selector('#copy-in') is None); await pg.tap('#copy-out'); await pg.wait_for_timeout(200)
    raid = (await ev('window.shared'))['text']; report(errs); await b.close()
    # another browser, with a village of its own. This one cannot share, so it gets a download
    b, pg, errs, ev = await start(p, init="Object.defineProperty(navigator, 'canShare', {value: undefined});" + KEEP % json.dumps({**VILLAGE, 'silver': 5, 'xp': 0, 'raids': 1}))
    file = lambda text, name='copy.txt': {'name': name, 'mimeType': 'text/plain', 'buffer': text.encode()}
    await pg.tap('#vmenu'); await pg.tap('#m-options')
    async with pg.expect_download() as d: await pg.tap('#copy-out')
    d = await d.value; text = open(await d.path(), encoding='utf8').read(); check('elsewhere it is saved as a file', d.suggested_filename.endswith('.txt') and json.loads(text)['save']['silver'] == 5, d.suggested_filename)
    mine = 'JSON.stringify([window.game.G.save.silver, window.game.G.save.raids])'; was = await ev(mine)
    for junk in ('', 'hello', '{}', '[1,2]', '{"v":2}', '{"save":{"v":1}}', 'null'): await pg.set_input_files('#copy-file', file(junk)); await pg.wait_for_timeout(60)
    check('a file with no save in it is turned down', 'no save' in await ev('document.getElementById("copy-word").textContent') and await ev(mine) == was)
    await pg.set_input_files('#copy-file', file(raid)); await pg.wait_for_selector('#offer'); said = await ev('document.querySelector("#offer p").textContent'); await pg.wait_for_timeout(80); await pg.screenshot(path=f'{SHOTS}/menu_copy.png')
    check('it says what is in the copy, and what it would replace', '4 raids' in said and '1 raid.' in said and await ev(mine) == was, said)
    await pg.tap('#copy-no'); check('and leaves yours alone if you say no', await ev(mine) == was and await pg.query_selector('#offer') is None)
    await pg.set_input_files('#copy-file', file(raid)); await pg.tap('#copy-yes')
    now = await ev('[window.game.mode(), window.game.G.save.silver, window.game.G.save.roof, JSON.parse(localStorage["co-save2"]).silver, document.getElementById("enter").textContent]')
    check('or takes its place', now == ['title', 77, 'moss', 77, 'Go back to the Near Orchard'], str(now))
    await pg.tap('#enter'); await ev('window.game.step(0.2)'); check('with the raid that was under way', await ev('[window.game.mode(), window.game.R.bag.s, window.game.R.night.omen.name]') == ['raid', 6, 'Hard moon'])
    # an old copy, from before there were clothes, skills and menus
    await ev('window.game.village(); window.game.step(0.2)'); await pg.tap('#vmenu'); await pg.tap('#m-options'); await pg.set_input_files('#copy-file', file(json.dumps({k: v for k, v in VILLAGE.items() if k not in ('kit', 'xp')}), 'old.json')); await pg.tap('#copy-yes'); await pg.tap('#enter')
    await ev('window.game.step(0.3); window.game.go("orchard"); window.game.step(0.5)'); check('an old one still works', await ev('[window.game.mode(), window.game.G.save.kit]') == ['raid', 1])
    report(errs); await b.close()

async def main():
    async with async_playwright() as p:
        parts = {'pause': pause, 'saving': saving, 'options': options, 'copies': copies}
        await asyncio.gather(*[parts[n](p) for n in sys.argv[1:] or parts])
asyncio.run(main())
finish()
