"""Shared setup for the browser tests. See README.md, "Tests".

The game is served to a headless Chromium straight from the repo folder, so no server is needed.
Optional environment variables:
    THREE_DIR  a local copy of the three@0.170.0 npm package (otherwise it loads from jsDelivr)
    CHROME     path to a Chrome or Chromium to use instead of Playwright's own
"""
import mimetypes
import os
import re
import sys
from pathlib import Path

from playwright.async_api import async_playwright  # noqa: F401  (tests import it from here)

sys.stdout.reconfigure(errors='replace')  # not every console can print every sign the game uses
SITE = Path(__file__).resolve().parent.parent
SHOTS = Path(__file__).resolve().parent / 'shots'
SHOTS.mkdir(exist_ok=True)
THREE_DIR = os.environ.get('THREE_DIR')
CHROME = os.environ.get('CHROME')
TYPES = {'.js': 'text/javascript', '.glb': 'model/gltf-binary', '.html': 'text/html', '.png': 'image/png', '.mp3': 'audio/mpeg', '.json': 'application/json'}
FAILED = []


def check(name, ok, extra=''):
    if not ok:
        FAILED.append(name)
    print(('PASS ' if ok else 'FAIL ') + name, extra)


async def site(route):
    path = route.request.url.split('?')[0].split('app.test/', 1)[1] or 'index.html'
    file = (SITE / path).resolve()
    if SITE not in file.parents or not file.is_file():
        return await route.fulfill(status=404, body='not found')
    kind = TYPES.get(file.suffix) or mimetypes.guess_type(file.name)[0] or 'application/octet-stream'
    body, wanted = file.read_bytes(), re.fullmatch(r'bytes=(\d+)-(\d*)', route.request.headers.get('range', ''))
    if not wanted:
        return await route.fulfill(body=body, content_type=kind)
    first, last = int(wanted[1]), min(int(wanted[2] or len(body)), len(body) - 1)  # music is asked for in pieces
    await route.fulfill(status=206, body=body[first:last + 1], content_type=kind,
                        headers={'Accept-Ranges': 'bytes', 'Content-Range': f'bytes {first}-{last}/{len(body)}'})


async def cdn(route):
    part = route.request.url.split('three@0.170.0/', 1)[1]
    await route.fulfill(body=(Path(THREE_DIR) / part).read_bytes(), content_type='text/javascript',
                        headers={'Access-Control-Allow-Origin': '*'})


async def launch(p):
    # software rendering, so the tests behave the same with or without a graphics card
    args = ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist']
    return await p.chromium.launch(executable_path=CHROME, args=args)


async def route_all(pg):
    await pg.route('http://app.test/**', site)
    if THREE_DIR:
        await pg.route('https://cdn.jsdelivr.net/**', cdn)
    await pg.route('https://fonts.googleapis.com/**', lambda r: r.abort())  # tests do not need the fonts


async def until_ready(pg, wait, errs):
    for _ in range(480):
        if await pg.evaluate('!!(' + wait + ')'):
            return
        await pg.wait_for_timeout(250)
    raise RuntimeError('The game never became ready: ' + str(errs[-12:]))


async def open_page(p, w=390, h=750, scale=2, init=None, wait='window.game && window.game.ready'):
    browser = await launch(p)
    ctx = await browser.new_context(viewport={'width': w, 'height': h}, device_scale_factor=scale,
                                    is_mobile=True, has_touch=True)
    if init:
        await ctx.add_init_script(init)
    pg = await ctx.new_page()
    errs = []
    pg.on('pageerror', lambda e: errs.append('PAGEERROR ' + str(e)))
    pg.on('console', lambda m: errs.append(m.text) if m.type in ('error', 'warning') else None)
    await route_all(pg)
    await pg.goto('http://app.test/index.html')
    await until_ready(pg, wait, errs)
    return browser, pg, errs


def report(errs):
    noise = ('GPU stall', 'Failed to load resource', 'fonts.googleapis', 'GroupMarkerNotSet', 'WebGL-')
    keep = [e for e in errs if not any(s in e for s in noise)]
    if keep:
        FAILED.append('page errors')
    print('errors:', keep[:12] if keep else 'none')


def finish():
    if FAILED:
        print('FAILED:', ', '.join(FAILED))
        sys.exit(1)
    print('All good.')
