# Carrion Orchard

A dark fantasy looter for phones. The ground no longer keeps the dead. Walk your village, go out through the main gate, search the places beyond it and what lies under them, and get home alive with what you found. Then build with it.

Six places to raid, eighteen crypts, caves, cellars and mines under them, and a village to build, furnish and fill with people.

This is a playable browser prototype built with Three.js. There is no build step, and it is not a Godot project yet.

## Play it

The game uses JavaScript modules, so double-clicking `index.html` will not work. Run the small server (Python 3):

```
python serve.py          # then open http://localhost:8000
python serve.py --lan    # also prints an address for your phone on the same Wi-Fi
```

Only use `--lan` on a network you trust. An internet connection is needed for the 3D library and fonts.

## Put it on your phone with GitHub Pages

1. On GitHub: **Settings > Pages > Source > GitHub Actions**. Do this once, before the first push.
2. Push this folder to `main`. `.github/workflows/pages.yml` publishes it, and does so again on every later push.
3. Open `https://<your-user>.github.io/<repo>/` on your phone. This repo's copy is at <https://bananasfester.github.io/carrion-orchard/>.
4. Add it to your home screen. iPhone: **Share > Add to Home Screen** in Safari. Android: **menu > Add to Home screen** in Chrome.

On a free GitHub account the repo has to be public for Pages. A private repo needs a paid plan, and the game page itself is public either way.

On an iPhone (iOS 26 or later) the home screen copy opens as its own app with its own save, so it starts a new village. To keep playing your Safari save, turn off **Open as Web App** when you add it, or carry the save across as described under [Saving](#saving).

## Controls

| Action | Touch | Keyboard |
|---|---|---|
| Walk | Drag (a gentle push creeps) | WASD or arrows |
| Lunge | Flick, tap a second finger, or tap Lunge | Space |
| Talk, open, search, go down | Action button | E |
| Drink a tonic | Tonic button | Q |
| Use an ability | The two round buttons beside Lunge, once you have learned one | 1 and 2 |
| Open the satchel | Satchel button | I |
| Pause, save, options | Menu, or Pause in a raid | Esc or P |

Your blade swings on its own when something is in reach.

The satchel holds what you wear, what you have learned and the notes you have found. What you wear shows on the carver.

In the village, **Build** opens the tray. Drag the ground to look around, tap a thing to move, turn, paint, raise or take it down. **Save for it** pins one thing: the gate then says what it still needs and where that is found, and out there it is marked in green.

Options has the music and effects volume, screen shake, a softer picture for slow phones, a left-handed layout, full screen where the browser allows it, and copies of your save.

## Saving

The game saves by itself, and whenever you tap Save. You can leave in the middle of a raid: it waits, and the title takes you back to where you stood. A raid also pauses by itself when you switch away.

The save lives in the browser, per address. Another phone, another browser or another address starts a new village. To carry yours over, use **Menu > Options > Make a copy**, open the file on the other side, and choose **Use a copy** there. It is worth keeping one: clearing the browser's website data erases the village.

## Layout

| Path | What it is |
|---|---|
| `index.html` | Page, styles and screens |
| `game.js` | Screens, input, main loop |
| `core.js` | Renderer, camera, loading, characters, effects |
| `ui.js` | Panels and cards |
| `menu.js` | The menu: pause, save, options, how to play, copies of the save |
| `satchel.js` | The satchel: gear, skills, journal |
| `mirror.js` | The turning figure in the satchel |
| `prefs.js` | Options that belong to the phone, not to the save |
| `items.js` | Weapons, clothes, charms, materials, villagers, notes, saving |
| `skills.js` | Experience, levels and the skills |
| `abilities.js` | What the six abilities do in a raid |
| `audio.js` | Music, ambience and sound effects |
| `icons.js` | Drawn icons for gear, skills and buttons |
| `village.js` | The walkable village and build mode |
| `build.js` | Everything that can be built: cost, levels, what it gives, what it likes beside it. Who lives there, land, plans |
| `tray.js` | The tray of build mode |
| `folk.js` | What the villagers and the works offer when you talk to them |
| `gate.js` | The main gate: where to go, and how late |
| `areas.js`, `far.js` | The raid maps: the first three, and the quarry, Lowmere and the barrows |
| `spots.js` | Small places that turn up somewhere else every night |
| `floors.js` | What lies under the ground: draws every floor of every depth |
| `things.js` | Things drawn in code: heaps, bits of material, the six heavy things |
| `raid.js` | Building a raid, stairs, combat, looting, the raid map |
| `kinds.js` | The dead as numbers and names: who there is, how strong, their marks, the later hours, the two hundred |
| `dead.js` | Everything that walks out there: what it does, how it strikes, how it is warned of |
| `bosses.js` | The keepers of the depths, and the ground they strike |
| `night.js` | What kind of night it is, and how the place wakes up around you |
| `kept.js` | A raid that is left half way: into the save, and out of it again |
| `hero.js` | The player character |
| `wardrobe.js` | How clothes, charms and weapons look on it |
| `m/` | Models and textures |
| `audio/` | Finished music, loops and effects |
| `icons/` | Home screen icon. `icon.svg` is the original, the PNGs are exports of it |
| `manifest.webmanifest` | Tells phones the game's name and icons |
| `tools/` | Rebuilds the model files from the KayKit packs |
| `tools/audio/` | Rebuilds the music and effects, and lists every source |
| `tests/` | Browser tests. `tests/old/` holds saves from earlier versions, which must keep working |
| `DESIGN.md` | Game design and story (spoilers) |
| `CLAUDE.md` | Notes for Claude Code |

## Tests

```
pip install -r tests/requirements.txt
python -m playwright install chromium
python tests/flows.py                      # the whole loop once
python tests/nights.py                     # no two raids alike, every blow can be seen coming, the hunt
python tests/touch.py                      # real touch events
python tests/menu.py                       # pausing, saving, every option, copies of the save
python tests/depths.py                     # every floor under every place: can it be reached, finished and left
python tests/village.py                    # building, what comes of it, people, land, the tray
python tests/kept.py                       # raids left at any moment are gone back to as they were
python tests/saves.py                      # old, damaged and missing saves
python tests/gear.py                       # finding, wearing and selling gear, and how it looks on you
python tests/skills.py                     # levels, and what each ability does
python tests/sound.py                      # every sound loads, plays and stays below clipping
python tests/balance.py none orchard 0.6 5 # a bot walks whole raids: gear, area, skill, how many
python tests/career.py 0.85 40             # a bot plays the whole game from the first night: skill, how many raids
```

They run headless with software rendering. Each is its own process, so you can run them side by side. The longer ones have parts, such as `python tests/nights.py blows named`. What the parts are called is at the top of each file. Screenshots land in `tests/shots/`.

On a busy computer a time limit can run out. Run that part again on its own before looking for the fault in the game.

The sound test measures. It cannot tell whether something sounds good, so listen on a phone after changing the audio.

## Credits

- 3D models: [KayKit](https://www.kaylousberg.com) by Kay Lousberg, CC0. License files are in `licenses/`.
- Music: written for this game, played by the [GeneralUser GS](https://github.com/mrbumpy409/GeneralUser-GS) instruments by S. Christian Collins.
- Sound effects: recordings from the U.S. National Park Service ([Yellowstone](https://www.nps.gov/yell/learn/photosmultimedia/soundlibrary.htm), [Rocky Mountain](https://www.nps.gov/romo/learn/photosmultimedia/soundlibrary.htm), [sound gallery](https://www.nps.gov/subjects/sound/gallery.htm)), four of them made with the MSU Acoustic Atlas, and foley by [Kenney](https://www.kenney.nl), CC0. `tools/audio/sources.txt` names each one.
- [Three.js](https://threejs.org) 0.170.0 (MIT), loaded from jsDelivr.
- IM Fell English fonts, loaded from Google Fonts.
