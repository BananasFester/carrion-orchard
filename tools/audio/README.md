# Rebuild the sound

Only needed to change the music or the effects. The game plays the finished files in `audio/`.

Nothing here is synthesised. The music is written note by note in `music.py` and played by sampled instruments. Every effect in `effects.py` is cut and layered from real recordings. `sources.txt` lists where they come from.

## What you need

1. Python 3.12 and `pip install -r requirements.txt`. That includes an ffmpeg: `python -c "import imageio_ffmpeg as f; print(f.get_ffmpeg_exe())"` prints where it is.
2. [FluidSynth](https://github.com/FluidSynth/fluidsynth/releases) 2.
3. The soundfont: `git clone --depth 1 https://github.com/mrbumpy409/GeneralUser-GS`
4. The two Kenney packs named in `sources.txt`, cloned into folders of their own.
5. The park recordings: `python fetch.py recordings`

Keep all of this outside the repo.

## Build

```
python music.py   --ffmpeg FFMPEG --fluidsynth FLUIDSYNTH --soundfont GeneralUser-GS.sf2 --work work
python effects.py --ffmpeg FFMPEG --fluidsynth FLUIDSYNTH --soundfont GeneralUser-GS.sf2 --work work --foley kenney-rpg kenney-impact recordings
```

Together they take about a minute and write into `audio/`. The same source always gives the same files, so git only shows what you changed. The music needs about 8 GB of free memory. `--only` builds some of it:

- `music.py --only rows` writes that one piece.
- `effects.py --only swing hit` measures those effects but leaves `sfx.json` alone. Build without `--only` to update it.
- `effects.py --only loops` writes the wind, the water, the fires and the drums.

Both print measurements. For music: length, loudness every six seconds, and any held tune note that does not fit its chord. For effects: peak, loudness, and how much is left on a phone's speaker, with `LOW` beside anything a phone would lose.

## Change something

| To change | Look in |
|---|---|
| A tune | `music.py`. The notation is explained at the top |
| What an effect is made of | `SOUNDS` in `effects.py` |
| Wind, water and fires | `LOOPS` in `effects.py` |
| How loud an effect is in the game | `LEVEL` in `audio.js` |
| What plays where | `SCENES` in `audio.js` |

A new effect needs a name in both `SOUNDS` (or `cues`) and `LEVEL`. `python tests/sound.py` says when one is missing.
