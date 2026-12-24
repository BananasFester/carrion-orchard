# Carrion Orchard

Phone-first dark fantasy looter. Browser prototype in Three.js (ES modules, no build step). Godot is the intended engine later. Porting has not started, so do not start it unless asked.

Read `DESIGN.md` for the game and story, `README.md` for the file layout.

## What the owner wants

These come from the owner's playtest feedback. Keep to them unless told otherwise.

- Its own world with depth. It must not feel like a Warhammer 40k remake.
- Mature, dark and violent is welcome when it has meaning. Cut anything that is only there to shock.
- Adventure, discovery and looting, then the trip home. No constant swarms of enemies.
- Big maps, with places to go down into, like dungeons and caves in Diablo. When all of it is cleared easily, there is too little of it.
- The village is a place you actually walk around in and customise. Villagers give bonuses, in the spirit of Tarkov's hideout. It should take thought where a thing goes.
- Loot has to matter for the village: what comes home decides what can be built.
- Raids start by walking out through the main gate and choosing where to go.
- The current look is well liked. Do not restyle it without being asked.
- Rejected earlier: a clunky, too-easy, one-on-one hack and slash.
- The first level (the Near Orchard) must be neither easy nor predictable. It once was both.
- The music must be grim. The first version, with harp, guitar and major chords, was not. Keep it low, slow and sour.

## Working on it

```
python serve.py                  # http://localhost:8000
python tests/flows.py            # run after any gameplay change
python tests/nights.py           # run after changing the dead, the omens or the raid maps
python tests/depths.py           # run after changing the floors under a place, the keepers or a raid map
python tests/village.py          # run after changing the village, what can be built or what it gives
python tests/touch.py            # run after any input or layout change
python tests/menu.py             # run after changing the menu, the options or how the game saves
python tests/kept.py             # run after changing how a raid is built, what happens in one, or the dead
python tests/saves.py            # run after any change to the save
python tests/gear.py             # run after changing gear, the satchel or how clothes look
python tests/skills.py           # run after changing skills or abilities
python tests/sound.py            # run after changing audio
python tests/balance.py mid orchard,chapel,mill 0.85 5   # after combat numbers change. Targets are at the top of the file
python tests/career.py 0.85 40   # after prices, loot or strength change: a bot plays the whole game, several minutes
```

Every suite but the short ones has parts (`python tests/depths.py chapel mill`), named at the top of the file. Run parts side by side, not more than about ten at once, or time limits run out. Test setup is in `README.md`. To look at a change, read the screenshots in `tests/shots/`.

`window.game` is a test handle (end of `game.js`): `manual(true)` stops the real-time loop, then `step(seconds)`, `render()`, `go(area, force)`, `down('crypt/2')` and `down('')` for back up, `village()`, `warp(x, z)`, `stick(x, y)`. Every raid is drawn anew, so a test that needs one night in particular asks for it: `go('orchard', {omen: 'fog', walker: 'sexton', grown: 0, hour: 1, scenes: {door: 0, crypt: 1}})`.

## Rules that are easy to break

- **Saves.** They live in `localStorage` under `co-save2`, with `v: 2`. Existing players must keep their village. New fields need a default in `freshSave()`, and `adopt()` must still accept old saves. Building ids in `BUILD` are stored in saves, so do not rename them.
- **One number, one raid.** A raid left half way is not stored, only the number it was drawn from (`R.night.seed`). So everything that lays one out draws from `rand`, `irand`, `pick`, `chance` or `shuffled` in `core.js`, never from `Math.random()`, and reads what it needs of the save through `R.night`. Something new that changes during a raid needs a line in `kept.js` (whoever turns quicker or harder in a fight does so through `madden()` in `dead.js`, or is tame again once you have been up the stairs), and `use()` in `raid.js` is the one place that says what a used thing looks like. When what `kept.js` writes changes its meaning, raise its `v`: players in the middle of a raid are then brought home with what they carry. Before that, make a save with the old version and put it in `tests/old/`.
- **Every floor has a number of its own**, taken from the raid's (`numberOf` in `raid.js`). The floor you stand on is `R`, the others wait in `R.places` as `packPlace()` wrote them. What belongs to the whole raid must not be reset in `enter()`, and must be reset in `startRaid()`: a horn once worked only once per page load.
- **Options are not in the save.** `prefs.js` (`co-prefs`) and the volume (`co-sound`) belong to the phone. The save can be copied to another one.
- **Say it only if it is so.** `persist()` returns whether it worked. A browser can refuse, and the menu must not claim otherwise.
- **The carver with nothing on** is drawn exactly as the model came, to the pixel. `gear.py` checks it. Clothes are cut from the other KayKit characters in `wardrobe.js`, and `m/` stays as it is.
- **Relative paths only** (`./m/...`, `./audio/...`), so the game works from a GitHub Pages subfolder.
- **Portrait phone first.** Buttons stay within thumb reach, and nothing scrolls the page.
- **Textures in `m/` are final.** They were recoloured by hand. `tools/pack.mjs` rebuilds only the `.glb` files.
- **Warnings are promises.** What `telegraph()` in `dead.js` draws on the ground is what hits, to the centimetre. Change both or neither. `nights.py` checks it. The same goes for what a keeper does to the ground: `zone()` in `bosses.js` draws and strikes one shape, and `indoors()` crops it at the walls.
- **Nobody hidden, nobody stuck.** `HOUSE` in `raid.js` names the models that turn faint while you are behind them. Anything else that is taller than a carver belongs at the north edge. `enter()` moves the dead out of whatever they were placed in, and `depths.py` checks that everything can be reached. The dead reach you wherever you stand, too: whoever gets nowhere tries the other side and squeezes through (`toil()` in `dead.js`), and `depths.py corners` walks one up to you from hundreds of spots.
- **A hunt, not a swarm.** At most three hunters at once (`FEW` in `night.js`), and at most two of the nameless strike at the same time.
- **Ids in saves.** Skill ids in `SKILLS` and the keys of `WEAPONS`, `CLOTHES`, `CHARMS`, `PERKS`, `FINDS`, `BURDENS`, `FOLK`, `NOTES` and `DEEP` (the depths) are stored too. `adopt()` drops what it does not know, so a rename quietly takes things from players.
- **Sound.** Recordings and sampled instruments only, never oscillator beeps. A new effect needs an entry in `audio/sfx.json` and in `LEVEL` in `audio.js`. How to rebuild: `tools/audio/README.md`. New sources go in `sources.txt` there, and in the README credits.
- **iPhone audio.** One reused `<audio>` element plays all music, and it starts inside a tap. The server must answer Range requests, which `serve.py` and GitHub Pages do.
- **Disposal.** Raid and village scenes are rebuilt often. Dispose new textures, geometry and skeletons, or memory climbs on phones. Painted textures go through `dropTexture()` in `core.js`, which empties the canvas too: iPhones allow only so much of it.
- The `window.claude.hot` lines in `game.js` are only for a copy hosted on claude.ai. They do nothing elsewhere.

## State of things

- Built: six raid areas that are laid out anew each time, eighteen depths under them with a keeper each, three hours to go at, omens, a place that wakes and hunts you, the two hundred with their names, loot with a make, six gear slots that show on the character, levels and skills, six abilities, notes, music and sound effects, a menu with pause, saving, options and copies of the save, raids that can be left and gone back to.
- Built in the village: twelve works with three levels, 57 other things to place and eighteen trophies, neighbours that matter, walls that can be pushed out, five villagers and six people to bring home, a pinned plan.
- Not built: the Heart, where Elias is, the three endings, grafting, rot, the later story beats in `DESIGN.md`.
- Balance was set with the bots in `balance.py` and `career.py`. The owner has not played this version yet.
- The automated tests use a phone-sized headless Chromium. `sound.py` measures levels but nobody has listened. Frame rate and behaviour on a real iPhone are not checked.
