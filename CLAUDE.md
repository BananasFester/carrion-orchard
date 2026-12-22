# Carrion Orchard

Phone-first dark fantasy looter. Browser prototype in Three.js (ES modules, no build step). Godot is the intended engine later. Porting has not started, so do not start it unless asked.

Read `DESIGN.md` for the game and story, `README.md` for the file layout.

## What the owner wants

These come from the owner's playtest feedback. Keep to them unless told otherwise.

- Its own world with depth. It must not feel like a Warhammer 40k remake.
- Mature, dark and violent is welcome when it has meaning. Cut anything that is only there to shock.
- Adventure, discovery and looting, then the trip home. No constant swarms of enemies.
- The village is a place you actually walk around in and customise. Villagers give bonuses, in the spirit of Tarkov's hideout.
- Raids start by walking out through the main gate and choosing where to go.
- The current look is well liked. Do not restyle it without being asked.
- Rejected earlier: a clunky, too-easy, one-on-one hack and slash.

## Working on it

```
python serve.py                  # http://localhost:8000
python tests/flows.py            # run after any gameplay change
python tests/touch.py            # run after any input or layout change
python tests/saves.py            # run after any change to the save
python tests/balance.py mid orchard,chapel,mill 0.85   # after combat numbers change
```

Test setup is in `README.md`. To look at a change, read the screenshots in `tests/shots/`.

`window.game` is a test handle (end of `game.js`): `manual(true)` stops the real-time loop, then `step(seconds)`, `render()`, `go(area)`, `village()`, `warp(x, z)`, `stick(x, y)`.

## Rules that are easy to break

- **Saves.** They live in `localStorage` under `co-save2`, with `v: 2`. Existing players must keep their village. New fields need a default in `freshSave()`, and `adopt()` must still accept old saves. Building ids in `BUILD` are stored in saves, so do not rename them.
- **Relative paths only** (`./m/...`), so the game works from a GitHub Pages subfolder.
- **Portrait phone first.** Buttons stay within thumb reach, and nothing scrolls the page.
- **Textures in `m/` are final.** They were recoloured by hand. `tools/pack.mjs` rebuilds only the `.glb` files.
- **Disposal.** Raid and village scenes are rebuilt often. Dispose new textures, geometry and skeletons, or memory climbs on phones.
- The `window.claude.hot` lines in `game.js` are only for a copy hosted on claude.ai. They do nothing elsewhere.

## State of things

- Built: village, building, five villagers, three raid areas, loot, gear, upgrades, notes, one boss.
- Not built: the three endings, grafting, rot, the later story beats in `DESIGN.md`.
- The automated tests use a phone-sized headless Chromium. They do not check sound, frame rate or behaviour on a real iPhone.
