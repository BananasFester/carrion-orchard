# Rebuild the sound

Only needed to change the music or the effects. The game plays the finished files in `audio/`.

Nothing here is synthesised. The music is written note by note in `music.py` and played by sampled instruments, with real recordings of animals, timber and wind cut in between. Every effect in `effects.py` is layered from the same recordings. `sources.txt` lists where they come from.

The owner wants the music grim. The first version was not. What that means here is at the top of `music.py`, and `grim.py` puts numbers on it.

## What you need

1. Python 3.12 and `pip install -r requirements.txt`. That includes an ffmpeg: `python -c "import imageio_ffmpeg as f; print(f.get_ffmpeg_exe())"` prints where it is.
2. [FluidSynth](https://github.com/FluidSynth/fluidsynth/releases) 2.
3. The soundfont: `git clone --depth 1 https://github.com/mrbumpy409/GeneralUser-GS`
4. The two Kenney packs named in `sources.txt`, cloned into folders of their own.
5. The park recordings: `python fetch.py recordings`

Keep all of this outside the repo.

## Build

```
python music.py   --ffmpeg FFMPEG --fluidsynth FLUIDSYNTH --soundfont GeneralUser-GS.sf2 --work work --foley kenney-impact kenney-rpg recordings
python effects.py --ffmpeg FFMPEG --fluidsynth FLUIDSYNTH --soundfont GeneralUser-GS.sf2 --work work --foley kenney-rpg kenney-impact recordings
```

Together they take a minute or two and write into `audio/`. The same source always gives the same files, so git only shows what you changed. The music needs about 8 GB of free memory. `--only` builds some of it:

- `music.py --only rows` writes that one piece.
- `effects.py --only swing hit` measures those effects but leaves `sfx.json` alone. Build without `--only` to update it.
- `effects.py --only loops` writes the wind, the water, the fires, the drums and the heartbeat.

Both print measurements. For music: length, loudness every six seconds, the same as a phone would play it, and any held tune note that does not fit its chord. `python grim.py --ffmpeg FFMPEG ../../audio/music/*.mp3` says how sour, slow and dark each piece is. For effects: peak, loudness, and how much is left on a phone's speaker, with `LOW` beside anything a phone would lose.

## Change something

| To change | Look in |
|---|---|
| A tune | `music.py`. The notation is explained at the top |
| How an instrument is treated: slowed to half speed, played backwards, drifting out of tune | `stem()` and `finish()` in `lib.py` |
| What an effect is made of | `SOUNDS` in `effects.py` |
| Wind, water and fires | `LOOPS` in `effects.py` |
| How loud an effect is in the game | `LEVEL` in `audio.js` |
| What plays where | `SCENES` in `audio.js` |

A new effect needs a name in both `SOUNDS` (or `cues`) and `LEVEL`. `python tests/sound.py` says when one is missing.
