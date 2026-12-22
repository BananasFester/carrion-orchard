# Carrion Orchard

A dark fantasy looter for phones. The ground no longer keeps the dead. Walk your village, go out through the main gate, search the places beyond it, and get home alive with what you found.

This is a playable browser prototype built with Three.js. There is no build step, and it is not a Godot project yet.

## Play it

The game uses JavaScript modules, so double-clicking `index.html` will not work. Run the small server (Python 3):

```
python serve.py          # then open http://localhost:8000
python serve.py --lan    # also prints an address for your phone on the same Wi-Fi
```

Only use `--lan` on a network you trust. An internet connection is needed for the 3D library and fonts.

## Put it on your phone with GitHub Pages

1. Push this folder to your repo.
2. On GitHub: **Settings > Pages > Deploy from a branch > main, / (root)**.
3. Open `https://<your-user>.github.io/<repo>/` on your phone.

On a free GitHub account the repo has to be public for Pages. A private repo needs a paid plan, and the game page itself is public either way.

Progress is saved in the browser, per address. A new address starts a new village.

## Controls

| Action | Touch | Keyboard |
|---|---|---|
| Walk | Drag (a gentle push creeps) | WASD or arrows |
| Lunge | Flick, tap a second finger, or tap Lunge | Space |
| Talk, open, search | Action button | E |
| Drink a tonic | Tonic button | Q |

Your blade swings on its own when something is in reach.

## Layout

| Path | What it is |
|---|---|
| `index.html` | Page, styles and screens |
| `game.js` | Screens, panels, input, main loop |
| `core.js` | Renderer, camera, loading, characters, effects, sound |
| `items.js` | Weapons, gear, villagers, buildings, notes, saving |
| `village.js` | The walkable village, build mode, the gate |
| `areas.js` | The three raid maps |
| `raid.js` | Enemies, combat, looting, the raid map |
| `hero.js` | The player character |
| `m/` | Models and textures |
| `tools/` | Rebuilds the model files from the KayKit packs |
| `tests/` | Browser tests |
| `DESIGN.md` | Game design and story (spoilers) |
| `CLAUDE.md` | Notes for Claude Code |

## Tests

```
pip install -r tests/requirements.txt
python -m playwright install chromium
python tests/flows.py                      # the whole loop once
python tests/touch.py                      # real touch events
python tests/saves.py                      # old and missing saves
python tests/balance.py none orchard 0.6   # a bot fights: gear, area, skill
```

They run headless with software rendering, so they take a few minutes. Screenshots land in `tests/shots/`.

## Credits

- 3D models: [KayKit](https://www.kaylousberg.com) by Kay Lousberg, CC0. License files are in `licenses/`.
- [Three.js](https://threejs.org) 0.170.0 (MIT), loaded from jsDelivr.
- IM Fell English fonts, loaded from Google Fonts.
