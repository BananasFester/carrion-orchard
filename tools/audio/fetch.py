"""Downloads the National Park Service recordings listed in sources.txt, under the names effects.py knows them by.

    python fetch.py <an empty folder>
"""
import sys
import urllib.request
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path


def fetch(line):
    name, url = line.split()[:2]
    ask = urllib.request.Request(url, headers={'User-Agent': 'Mozilla/5.0 (sound sources)'})
    data = urllib.request.urlopen(ask, timeout=60).read()
    (folder / f'{name}.mp3').write_bytes(data)
    return f'{name}: {len(data) // 1024} KB'


if len(sys.argv) != 2:
    sys.exit(__doc__)
folder = Path(sys.argv[1])
folder.mkdir(parents=True, exist_ok=True)
lines = [t for t in (Path(__file__).parent / 'sources.txt').read_text(encoding='utf-8').splitlines() if '://' in t and not t.startswith('#')]
with ThreadPoolExecutor(4) as pool:
    print(*pool.map(fetch, lines), sep='\n')
