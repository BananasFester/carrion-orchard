"""The music, written out note by note. Builds audio/music/*.mp3 (see README.md, "Rebuild the sound").

Notation: A4:1.5 is a note and its length in beats, r is a rest, | ends a bar, D3+A3 is two notes at once and
A3~G3 slides from one to the other. One tune runs through all of it: A D Eb F, a step up that is always a
semitone too small. In the village the men hum it over a grave. In the Orchard somebody begins it and
something else goes on. It is never allowed to end, except when the Miller draws his lots.

What keeps it grim, and has to stay: low voices, a semitone or a tritone nearly always sounding, no chimes, no
harp, no cheerful thirds, no cadence that comes home, and silence. A phone loses everything under about 300 Hz,
so whatever carries the dread also has to have a voice above that. grim.py measures it.
"""
import json
import sys
from concurrent.futures import ProcessPoolExecutor

import numpy as np

import lib
from lib import Score, pitch

OUT_OF_TUNE = 14   # cents, for bellows, old organs and tired strings


def strike(s, stem, beat, level, speed):
    """A dull blow: the weight of one recording and the slap of another, which is the part a phone can play."""
    s.cut(stem, beat, 'impact_punch_medium_001', 0, 0.4, speed, level, 0.003, 0.2, hp=45)
    s.cut(stem, beat, 'impact_soft_heavy_000', 0, 0.45, speed * 0.75, level - 4, 0.003, 0.25, hp=40)


def hearth():
    """The village, by day. A burial song. The men hum it, because nobody will sing the words."""
    s = Score('hearth', 'Two Beds', 48, 3, 11)
    s.stem('cello', 42, role=0, pan=0.08, send=0.5, sing=0.45, wail=44)
    s.stem('men', 52, role=-1, pan=-0.1, send=0.6, slow=2, sing=0.35, lp=2000)
    s.stem('over', 52, role=-5, pan=0.14, send=0.6, slow=2, sing=0.35, lp=1800)
    s.stem('fiddle', 110, role=-4, pan=0.26, send=0.75, sing=0.5, wail=60, lp=3600)
    s.stem('bellows', 20, role=-10, pan=-0.2, send=0.4, drift=OUT_OF_TUNE, lp=2200)
    s.stem('shiver', 44, role=-14, send=0.6, lp=3200)
    s.stem('low', 49, role=-9, send=0.4, slow=2, grit=0.2)
    s.stem('bass', 43, role=-10, send=0.25, grit=0.4)
    s.tape('drum', role=-6, send=0.55, grit=0.7, hp=60, lp=2200)
    s.stem('bell', 14, 8, role=-6, pan=-0.15, send=0.95, slow=2, drift=5)
    s.chords(0, 'D5 | D5 | D5 | D5')
    song = 'Dm | Dm | Cm | Dm | Dm | Fm | Cm | D-9'
    s.chords(4, song)
    s.chords(12, song)
    s.chords(20, 'Dm | Cm | Gm7/Bb | A-9 | Ddim | Cm | Fm/Ab | A-9')
    s.chords(28, song)
    s.chords(36, 'D5 | D5 | D-9 | D-9 | D5 | D-9')
    tune = 'A2:1 D3:1.5 Eb3:.5 | F3:1.5 Eb3:.5 D3:1 | Eb3:2 C3:1 | D3:3 | D3:1 F3:1.5 G3:.5 | Ab3:2 F3:1 | G3:1 F3:.5 Eb3:.5 D3:1 | Eb3~D3:3'
    s.line('cello', 4, tune, 84)
    s.line('men', 12, tune, 78)
    s.line('over', 12, tune, 72, shift=7, tune=False)   # the same thing a fifth higher all the way, as monks did it
    s.line('cello', 12, 'r:1 A3:2 | Bb3~A3:3 | G3:2 Eb3:1 | F3~Eb3:2 D3:1 | r:1 A3:1 D4:1 | C4~Ab3:3 | G3:1 Ab3:1 G3:1 | Bb3~A3:3', 74)
    s.line('fiddle', 20, 'r:1 A4:.5 D5:1.5 | Eb5~D5:3 | r:1 D5:.5 F5:1.5 | F5~E5:3 | r:1 F5:.5 Ab5:1.5 | G5:1.5 F5:.5 Eb5:1 | C5:1.5 Bb4:.5 Ab4:1 | Bb4~A4:3', 84)
    s.line('men', 24, 'D3:3 | C3:3 | C3:3 | Bb2~A2:3', 62)
    s.line('men', 28, tune, 100)
    s.line('over', 28, tune, 94, shift=7, tune=False)
    s.line('cello', 28, tune, 96, shift=12)
    s.line('fiddle', 28, 'A5:3 | Bb5~A5:3 | G5:3 | F5~D5:3 | D5:1 F5:1 A5:1 | C6~Ab5:3 | G5:1 Ab5:1 G5:1 | Bb5~A5:3', 86)
    s.line('cello', 37, 'A2:1 D3:2 | Eb3:3 | r:3 | A2:1 D3:2 | Eb3:3', 70)   # and no further
    for bar in range(0, 40, 4):
        s.line('bellows', bar, 'D2+A2+D3:3 | D2+A2+D3:3 | D2+A2+D3:3 | D2+A2+D3:3' if bar % 8 == 0 else 'D2+A2+Eb3:3 | D2+A2+Eb3:3 | D2+A2+D3:3 | D2+A2+D3:3', 70, tune=False)
    for bar in range(20, 28):
        s.line('shiver', bar, 'D4+Eb4+A4:3', 60, tune=False)
    s.pad('low', 20, 16, 38, 57, vel=70)
    s.bass('bass', 12, 24, 26, 74)
    for first, bars, beats in ((2, 10, (0,)), (12, 8, (0, 2)), (28, 8, (0, 2, 2.5)), (36, 3, (0,))):   # a slack skin, hit with something wrapped in cloth
        for bar in range(first, first + bars):
            for i, beat in enumerate(beats):
                strike(s, 'drum', bar * 3 + beat, -5 if i or first == 36 else 0, 0.78)
    for bar in (0, 3, 11, 19, 23, 27, 28, 30, 32, 34, 36, 39):
        s.note('bell', bar * 3, 3, pitch('D3'), 96 if 28 <= bar < 36 else 78)
    s.swell('bellows', 0, 4, 20, 90, 80)
    s.swell('bellows', 4, 32, 80, 96, 84, 100, 110)
    s.swell('bellows', 36, 4, 90, 40, 10)
    s.swell('shiver', 20, 8, 10, 60, 40, 112)
    s.swell('low', 20, 16, 40, 84, 72, 118, 122, 100)
    s.slow(36, 6, 38)
    return s, dict(wet=0.34, rt=3.0, dark=0.35, target=-18.5, tail=5)


def candle():
    """The village, late. Elias's music box. It runs down, somebody knocks, and it starts again by itself, lower."""
    s = Score('candle', 'One Candle', 63, 3, 12)
    s.stem('box', 10, role=0, pan=0.12, send=0.5, drift=17, rate=0.9)
    s.stem('comb', 10, role=-7, pan=0.05, send=0.5, drift=17, rate=0.9)
    s.stem('hum', 53, role=-3, pan=-0.35, send=0.6, sing=0.45, wail=20, lp=1500, drift=9)
    s.stem('men', 52, role=-1, pan=-0.1, send=0.6, slow=2, sing=0.35, lp=1700)
    s.stem('over', 52, role=-6, pan=0.15, send=0.6, slow=2, sing=0.35, lp=1500)
    s.stem('cello', 42, role=-3, pan=0.25, send=0.55, sing=0.5, wail=46)
    s.stem('low', 49, role=-8, send=0.45, slow=2, grit=0.25)
    s.stem('ghost', 0, role=-8, pan=-0.2, send=0.8, back=True, lp=2600)
    s.tape('heart', role=-8, send=0.2, grit=0.8, hp=70, lp=2200)
    s.tape('house', role=-19, send=0.3, lp=1600)
    s.tape('knock', role=-1, pan=-0.05, send=0.7, grit=0.2)
    s.chords(0, 'D5 | D5')
    s.chords(2, 'Dm | Cm | Gm | Dm | Dm | Fm | Cm | Dm')
    s.chords(10, 'D5 | D5')
    s.chords(12, 'C#m | Bm | F#m | C#m | C#m | Em | Bm | C#m | C#m | D')
    s.chords(22, 'Dm | Cm | Gm/Bb | A-9 | Dm | Fm/Ab | Cm/G | D-9')
    s.chords(30, 'D5 | D5 | D5 | D5')
    # he never got to the end of it either
    s.line('box', 2, 'A4:1 D5:1 F5:1 | Eb5:2 D5:1 | Bb4:1 D5:1 Bb4:1 | A4:3 | A4:1 D5:1 F5:1 | Ab5:2 F5:1 | Eb5:1 D5:1 C5:1 | r:3', 80)
    s.arp('comb', 2, 7, '0 2 1', 1, 57, 62, ring=1.6)
    s.slow(2, 8, 37)
    s.pace(10, 60)
    s.pace(12, 55)
    s.line('box', 12, 'A4:1 r:1 F5:1 | Eb5:2 r:1 | Bb4:1 D5:1 r:1 | A4:3 | A4:1 r:2 | Ab5:2 r:1 | Eb5:1 r:2 | r:3', 78, shift=-1)   # teeth gone from the comb
    s.arp('comb', 12, 3, '0 . 1', 1, 56, 56, ring=1.6)
    s.arp('comb', 16, 2, '0 . .', 1, 56, 52, ring=1.6)
    s.slow(12, 8, 34)
    s.pace(20, 48)
    # somebody in the room knows it, half a beat behind
    s.line('hum', 14, 'r:.5 Bb4:1 D5:1.5 | r:.5 A4:2.5 | r:.5 A4:1 D5:1.5 | r:.5 Ab5~F5:2.5 | r:.5 Eb5:1 D5:1.5 | r:.5 C5:2.5 | A4:1 D5:1 F5:1 | Eb5~D5:3', 74, shift=-13, tune=False)
    s.pace(22, 46)
    grave = 'A4:1 D5:1 F5:1 | Eb5:2 C5:1 | Bb4:1 D5:1 Bb4:1 | Bb4~A4:3 | A4:1 D5:1 F5:1 | Ab5:2 F5:1 | Eb5:1 D5:1 C5:1 | Eb5~D5:3'
    s.line('men', 22, grave, 92, shift=-24)
    s.line('over', 22, grave, 82, shift=-17, tune=False)
    s.line('cello', 22, 'F3:3 | G3:2 Ab3:1 | G3~D3:3 | E3:3 | D4:2 C4:1 | C4~Ab3:3 | G3:2 Ab3:1 | Bb3~A3:3', 82, tune=False)
    s.line('box', 24, 'r:2 F5:1 | r:1 Eb5:2 | r:3 | r:1 Ab5:2 | r:3 | r:2 Eb5:1', 58, tune=False)
    s.pad('low', 22, 8, 38, 57, vel=78)
    s.pace(30, 42)
    s.line('box', 30, 'r:3 | A4:1 D5:1 F5:1 | r:3 | A4:1 D5:1 r:1', 66, tune=False)
    s.slow(30, 4, 28)
    for bar in list(range(0, 10)) + list(range(12, 20)) + list(range(22, 32)):   # a heart, two beats close together
        strike(s, 'heart', bar * 3, 0, 0.92)
        strike(s, 'heart', bar * 3 + 0.42, -5, 0.8)
    for beat, key in ((3, 'D3'), (3, 'Ab3'), (33, 'Db3'), (33, 'D4'), (60, 'C3'), (60, 'Db3'), (63, 'D2'), (63, 'A3')):
        s.note('ghost', beat, 3, pitch(key), 86)
    for beat, level in ((30.6, 0), (31.5, -1), (32.6, -2), (92.0, -7)):
        s.cut('knock', beat, 'impact_wood_heavy_003', 0, 0.4, 1.5, level, 0.002, 0.2, hp=80)
        s.cut('knock', beat, 'impact_plank_medium_002', 0, 0.7, 1.25, level - 3, 0.002, 0.3, hp=200)
    s.bed('house', 'wind_cabin', 1.5, 0.6, hp=130)
    s.swell('low', 22, 8, 50, 96, 88, 122, 96)
    return s, dict(wet=0.32, rt=2.8, dark=0.35, target=-19.5, tail=5)


def rows():
    """The Near Orchard. You begin the tune, something in the rows goes on with it a tritone lower, and it walks:
    a step and a dragged foot, far apart at first."""
    s = Score('rows', 'The Rotting Rows', 54, 4, 13)
    s.stem('horn', 69, role=0, pan=-0.12, send=0.6, sing=0.5, wail=24, lp=2600)
    s.stem('answer', 70, role=0, pan=0.3, send=0.75, slow=2, sing=0.4, drift=12, lp=2000)
    s.stem('drone', 110, role=-9, pan=-0.05, send=0.4, slow=2, drift=18, grit=0.15, lp=1500)
    s.stem('gather', 48, role=-5, pan=0.1, send=0.6, slow=2, grit=0.2, lp=2600)
    s.stem('shriek', 44, role=-4, pan=0.2, send=0.6, lp=5200)
    s.stem('ghost', 0, role=-6, pan=-0.25, send=0.7, back=True, lp=2400)
    s.stem('thud', 0, role=-5, send=0.6, slow=2, grit=0.4)
    s.stem('foot', 45, role=-1, pan=-0.42, send=0.45, slow=1.5, grit=0.6, hp=70)
    s.tape('tread', role=-4, pan=-0.38, send=0.5, grit=0.6, hp=70, lp=2400)
    s.stem('bones', 57, role=0, pan=0.12, send=0.5, sing=0.2, grit=0.1)
    s.stem('tuba', 58, role=-6, pan=-0.1, send=0.4, grit=0.2)
    s.stem('choir', 52, role=0, send=0.7, slow=2, lp=3200)
    s.stem('bass', 43, role=-10, send=0.25, grit=0.45)
    s.stem('timpani', 47, role=-6, send=0.5, grit=0.3, lp=1800)
    s.tape('drag', role=-2, pan=-0.3, send=0.5, lp=4200)
    s.tape('earth', role=-11, send=0.6, grit=0.35, lp=800)
    s.tape('wail', role=-9, pan=0.35, send=1.0, lp=2400, drift=20)
    s.tape('knock', role=1, send=0.75, grit=0.2)
    s.chords(0, 'D5 | D5 | D5 | D5')
    s.chords(4, 'D5 | D-9 | D-9 | Dm | D-9 | D-9 | D5 | D-9 | D5 | D-9')
    s.chords(14, 'D-9 | D-9 | D-9 | D-9')
    s.chords(18, 'D5 | Cm | Fm/Ab')
    s.chords(21, ' | '.join(['Dtri-9'] * 13))
    s.line('horn', 4, 'A3:2 D4:2 | Eb4:3 r:1', 82)
    s.line('answer', 6, 'Eb3:1 Ab3:1 A3~Ab3:2', 78, tune=False)
    s.line('horn', 7, 'A3:1 D4:1 F4:2 | Eb4~D4:4', 86)
    s.line('answer', 9, 'Eb3:1 Ab3:1 B3~Bb3:2', 84, tune=False)
    s.line('horn', 10, 'A3:1 D4:3', 88)
    s.line('answer', 11, 'Eb3:.5 Ab3:1.5 A3~Eb3:2', 92, tune=False)   # sooner every time
    s.line('horn', 12, 'A3:2 r:2', 88)
    s.line('answer', 12, 'r:2 Eb3:2 | Ab3:2 A3~Ab3:2', 100, tune=False)
    # what is behind you: a step, then the other foot dragged after it. Then it hurries
    walk = [2, 8, 15, 20, 26, 32, 37.5, 42, 46, 49.5, 52.5, 55, 57, 59, 60.5, 62, 63.25, 64.5, 65.5, 66.5, 67.25, 68, 68.75, 69.5, 70, 70.5, 71, 71.5]
    for i, beat in enumerate(walk):
        for octave in (0, 12):
            s.note('foot', beat, 1.5, pitch('D2') + octave + (0 if beat < 40 else int((beat - 40) / 5)) + (6 if i % 4 == 3 else 0), 74 + i)
        strike(s, 'tread', beat, 0, 0.75)
        if beat < 66:
            s.cut('drag', beat + (0.9 if beat < 46 else 0.5), 'footstep_snow_00' + str(i % 5), 0, 0.5, 0.42 if beat < 46 else 0.7, 0 if i % 2 else -3, 0.06, 0.3, hp=200)
    for bar in range(0, 18, 2):
        s.line('drone', bar, 'D2+A2:4 | D2+A2:4' if bar % 6 else 'D2+A2:4 | D2+Ab2:4', 78, tune=False)
    for bar, bars, keys in ((5, 2, 'D3 Eb3 A3'), (8, 2, 'D3 Eb3 Ab3'), (11, 2, 'D3 Eb3 G#3 A3'), (14, 4, 'D3 Eb3 G#3 A3 D4')):
        for k in keys.split():
            s.note('gather', bar * 4, bars * 4, pitch(k), 84)
        s.swell('gather', bar, bars, 6, 34, 78, 124)
    for bar, keys in ((4, 'D2 Ab2'), (7, 'D2 Eb3'), (10, 'D2 Ab2 A3'), (13, 'Eb2 A2 Ab3'), (18, 'D2 Ab2 Eb3 A3')):
        for k in keys.split():
            s.note('ghost', bar * 4 - 3, 3, pitch(k), 92)
        s.note('thud', bar * 4, 4, pitch('D1'), 104)
        s.note('thud', bar * 4, 4, pitch('Ab1'), 88)
    for k, up in (('D4', 6), ('Eb4', 7), ('A4', 6), ('Bb4', 8)):   # the whole section slides up until it screams
        s.note('shriek', 48, 24, pitch(k), 88, up)
    s.swell('shriek', 12, 6, 4, 30, 70, 127)
    s.hits('timpani', 16, 1, 0.25, k38='-.-.-.--------oo')
    s.hits('timpani', 17, 1, 0.25, k38='ooooooooxxxxxxxx')
    for k in ('D3', 'Eb3', 'A3'):
        s.note('choir', 60, 12, pitch(k), 80)
    s.swell('choir', 15, 3, 10, 50, 120)
    # it has caught up. The one time the tune is played out loud
    whole = 'A2:2 D3:2 | Eb3:2 G3:2 | Ab3~G3:4'
    s.line('bones', 18, whole, 118)
    s.line('tuba', 18, whole, 112, shift=-12, tune=False)
    s.line('choir', 18, whole, 116, shift=12, tune=False)
    s.line('choir', 18, whole, 106, shift=19, tune=False)
    s.line('drone', 18, 'D2+Eb2+A2:4 | D2+Eb2+A2:4 | D2+Eb2+Ab2:4', 110, tune=False)
    s.line('gather', 18, 'D3+Eb3+A3:4 | C3+Eb3+G3:4 | C3+F3+Ab3+D4:4', 112, tune=False)
    s.swell('choir', 18, 3, 118, 122, 127)
    s.swell('gather', 18, 3, 120, 120, 127)
    s.hits('timpani', 18, 3, 0.5, k38='x...x.oo')
    for beat in (72, 74, 76, 78, 80):
        s.note('thud', beat, 2.5, pitch('D1'), 118)
        s.note('thud', beat, 2.5, pitch('A1'), 100)
    # nothing. Then three knocks, from under the floor of the world
    for beat, level in ((89.0, 0), (90.15, -1), (91.5, -1), (123.5, -4)):
        s.cut('knock', beat, 'impact_wood_heavy_003', 0, 0.4, 1.35, level, 0.002, 0.2, hp=80)
        s.cut('knock', beat, 'impact_plank_medium_002', 0, 0.7, 1.15, level - 2, 0.002, 0.3, hp=200)
    for bar in range(24, 34, 2):
        s.line('drone', bar, 'Eb2+A2:4 | Eb2+A2:4', 74, tune=False)
    s.line('horn', 27, 'A3:2 D4:2 | Eb4:3 r:1', 74, tune=False)
    s.line('horn', 30, 'A3:2 D4:2', 68, tune=False)
    s.line('answer', 31, 'r:1 Eb3:3 | F3~Eb3:4', 82, tune=False)   # it knows how the tune ends
    for i, beat in enumerate((97, 104.5, 113, 121, 134.5)):
        for octave in (0, 12):
            s.note('foot', beat, 1.5, pitch('D2' if i < 4 else 'Eb2') + octave, 92 if i < 4 else 122)
        strike(s, 'tread', beat, 0 if i < 4 else 4, 0.75)
        if i < 4:
            s.cut('drag', beat + 0.95, 'footstep_snow_00' + str(i), 0, 0.5, 0.4, 0, 0.06, 0.3, hp=200)
    s.bass('bass', 4, 17, 26, 76)
    for bar, start, level in ((0, 26.1, 0), (3, 20.4, -2), (8, 23.0, 0), (13, 26.1, 2), (24, 20.4, 0), (29, 26.1, -2)):
        s.cut('earth', bar * 4, 'bison_long', start, 1.7, 0.26, level, 1.2, 2.2)
    for beat, rec, start, length, speed, level in ((6, 'elk_2', 12.7, 3.6, 0.36, -6), (99, 'elk_2', 2.0, 3.0, 0.33, 0), (126, 'crow', 11.22, 1.42, 0.27, -5)):
        s.cut('wail', beat, rec, start, length, speed, level, 1.0, 2.5, hp=200)
    s.swell('drone', 0, 4, 10, 70, 60)
    s.swell('drone', 4, 14, 64, 84, 78, 116)
    s.swell('drone', 24, 10, 20, 76, 70, 60, 30)
    return s, dict(wet=0.38, rt=3.2, dark=0.32, target=-19, tail=5)


def nave():
    """Hollow Chapel. The bell counts, and the men answer with as many notes. Seven were counted. Then it goes on."""
    s = Score('nave', 'The Count', 46, 4, 14)
    s.stem('men', 52, role=0, pan=-0.06, send=0.75, slow=2, sing=0.25, lp=2400)
    s.stem('over', 52, role=-4, pan=0.16, send=0.75, slow=2, sing=0.25, lp=2200)
    s.stem('rub', 52, role=-9, pan=0.3, send=0.8, slow=2, sing=0.25, drift=16, lp=1900)
    s.stem('high', 52, role=-9, pan=-0.3, send=1.0, drift=12, sing=0.3, lp=3000)
    s.stem('cello', 42, role=0, pan=0.1, send=0.6, sing=0.5, wail=50)
    s.stem('organ', 19, 8, role=-10, send=0.5, drift=8, lp=1500)
    s.stem('low', 49, role=-9, send=0.45, slow=2, grit=0.2)
    s.stem('bell', 14, 8, role=-3, pan=-0.12, send=0.9, slow=2, drift=4)
    s.stem('ghost', 52, role=-9, pan=0.2, send=0.9, back=True, lp=2200)
    s.tape('breath', role=-15, send=0.5, grit=0.15, lp=1000)
    s.chords(0, 'C5 | C5 | C5 | C5 | C5 | Cm | C-9 | C5 | Cm | C-9')
    s.chords(10, 'Cm | Fm/Ab | Fm-6 | G-9')
    s.chords(14, 'C5 | Cm | Fm/Ab | Cm')
    s.chords(18, 'C-9 | Cm | Fm-6/Ab | C-9')
    s.chords(22, ' | '.join(['C-9'] * 7))
    s.line('men', 1, 'C3:4', 74)
    s.line('men', 3, 'C3:2 Db3~C3:2', 78)
    three, four = 'C3:2 Eb3:2 | Db3~C3:4', 'G3:2 F3:1 Eb3:1 | Db3~C3:4'
    s.line('men', 5, three, 82)
    s.line('over', 5, three, 76, shift=7, tune=False)
    s.line('men', 8, four, 88)
    s.line('over', 8, four, 82, shift=7, tune=False)
    s.line('rub', 9, 'Db4:4', 70, tune=False)
    # the cello knows what was counted
    s.line('cello', 10, 'G3:1.5 Ab3:.5 G3:2 | F3:1 Ab3:1 C4:2 | Db4~C4:3 Ab3:1 | Ab3~G3:4', 90)
    six = 'C3:2 Db3:2 | Eb3:2 G3:2 | Ab3:4 | G3~F#3:4'
    s.line('men', 14, six, 94, tune=False)
    s.line('over', 14, six, 88, shift=7, tune=False)
    s.line('rub', 14, 'r:4 | r:2 Ab3:2 | A3:4 | Ab3~G3:4', 84, tune=False)
    s.line('cello', 14, 'r:4 | r:4 | r:2 F3:2 | Eb3~D3:4', 88, tune=False)
    seven = 'C3:2 Db3:2 | Eb3:2 G3:2 | Ab3:2 G3:2 | Db3:2 r:2'
    s.line('men', 18, seven, 116, tune=False)
    s.line('over', 18, seven, 110, shift=7, tune=False)
    s.line('over', 18, seven, 104, shift=12, tune=False)
    s.line('rub', 18, seven, 104, shift=13, tune=False)
    s.line('high', 18, 'G4+Ab4:4 | G4+Ab4:4 | Ab4+A4:4 | Ab4+G4:2 r:2', 96, tune=False)
    s.line('cello', 18, 'C4:2 Db4:2 | Eb4:4 | F4:2 Eb4:2 | Db4:2 r:2', 108, tune=False)
    # one, two, three, four, five, six, seven
    tolls = [[0], [8, 10], [16, 17.5, 19], [28, 29, 30, 31], [40, 42, 44, 46, 48], [56, 58, 60, 62, 64, 66], [72, 74, 76, 78, 80, 82, 84]]
    for n, beats in enumerate(tolls):
        for beat in beats:
            s.note('bell', beat, 3, pitch('C3'), 80 + 5 * n)
    s.note('bell', 93, 5, pitch('B2'), 98)   # nobody rang this one
    s.line('men', 24, 'C3~B2:4 | r:4 | C3~B2:4', 66, tune=False)
    s.line('rub', 25, 'r:2 Db3:2 | C3:4', 62, tune=False)
    s.line('cello', 27, 'Ab2~G2:4 | r:4', 60, tune=False)
    for bar, keys in ((5, 'C3 G3'), (8, 'C3 Db4'), (14, 'C3 Ab3 Db4'), (18, 'C3 Db3 G3 Ab4'), (24, 'B2 C3 G3')):   # breathed in before they sing
        for k in keys.split():
            s.note('ghost', bar * 4 - 2.5, 2.5, pitch(k), 88)
    s.pad('organ', 0, 22, 36, 55, vel=74)
    s.line('organ', 24, 'C2+G2+Db3:4 | C2+G2+Db3:4 | C2+G2+Db3:4 | C2+G2:4', 66, tune=False)
    s.pad('low', 10, 12, 36, 55, vel=76)
    s.bed('breath', 'dragons_mouth', 34, 0.5, piece=11, blend=7)
    s.swell('organ', 0, 10, 24, 80, 92)
    s.swell('organ', 10, 8, 84, 96, 104)
    s.swell('organ', 18, 4, 116, 127)
    s.swell('organ', 24, 4, 40, 70, 30, 6)
    s.swell('low', 10, 12, 60, 90, 84, 127)
    s.slow(24, 5, 38)
    return s, dict(wet=0.5, rt=4.6, dark=0.34, target=-19, tail=6)


def wheel():
    """The Drowned Mill. A wheel of five paddles with one gone. Where it should strike, the timber groans."""
    s = Score('wheel', 'The Stopped Wheel', 60, 5, 15)
    s.stem('clarinet', 71, role=0, pan=-0.18, send=0.5, slow=2, sing=0.4, lp=2600)
    s.stem('bones', 57, role=0, pan=0.12, send=0.5, sing=0.35)
    s.stem('tuba', 58, role=-6, pan=-0.05, send=0.4, grit=0.15)
    s.stem('drowned', 52, role=-2, pan=-0.1, send=0.7, slow=2, sing=0.4, drift=14, lp=2200)
    s.stem('gears', 70, role=-6, pan=-0.28, send=0.35, slow=2, hold=0.55, lp=2200)
    s.stem('teeth', 45, role=-8, pan=0.3, send=0.35, grit=0.2)
    s.stem('scrape', 110, role=-8, pan=0.3, send=0.6, sing=0.4, wail=90, lp=4200)
    s.stem('paddle', 0, role=-4, send=0.45, slow=2, grit=0.45)
    s.stem('drum', 116, 8, role=-9, send=0.4, grit=0.5, lp=1100)
    s.stem('low', 49, role=-8, send=0.4, slow=2, grit=0.25)
    s.stem('bass', 43, role=-10, send=0.2, grit=0.4)
    s.tape('groan', role=-3, pan=0.2, send=0.6, drift=20)
    s.tape('plank', role=-8, pan=-0.2, send=0.5, grit=0.2)
    s.tape('water', role=-17, send=0.3, lp=1500)
    s.chords(0, 'G5 | G5 | G5 | G5')
    s.chords(4, 'Gm | Gm | Cm | Fm/Ab | Gm | Gm-6 | Cm | G-9')
    s.chords(12, 'Gm | Fm/Ab | Fm | Gm | Cm | Fm/Ab | Gm | G-9')
    s.chords(20, 'Gm | Gm-9 | Cm | G-9')
    s.chords(24, 'G-9 | G-9 | G5 | G5')
    a = 'D3:3 Eb3:2 | D3:5 | G3:2 Ab3:1 G3:2 | F3~Eb3:5 | D3:3 G3:2 | Bb3:3 G3:2 | G3:2 F3:1 Eb3:2 | Eb3~D3:5'
    b = 'G3:3 Bb3:2 | Ab3:5 | F3:2 Ab3:1 C4:2 | Bb3~G3:5 | Eb4:3 C4:2 | C4:2 Bb3:1 Ab3:2 | G3:3 D3:2 | Ab3~G3:5'
    s.line('clarinet', 4, a, 82, tune=False)
    s.line('bones', 12, b, 90)
    s.line('tuba', 12, b, 82, shift=-12, tune=False)
    # they are still in the water, and going down
    s.line('drowned', 8, 'r:3 Bb3~G3:2 | r:5 | r:2 C4~Ab3:3 | D4~B3:5', 74, tune=False)
    s.line('drowned', 12, 'D4~C4:5 | C4~Ab3:5 | Ab3~G3:5 | D4~Bb3:5 | Eb4~C4:5 | F4~Db4:5 | D4~Bb3:5 | Ab3~G3:5', 88, tune=False)
    top = 'G3:2 Ab3:1 Bb3:2 | Bb3~Ab3:5 | Eb4:2 D4:1 C4:2 | Ab3~G3:5'
    s.line('bones', 20, top, 118, tune=False)
    s.line('tuba', 20, top, 112, shift=-12, tune=False)
    s.line('drowned', 20, top, 116, shift=12, tune=False)
    s.line('drowned', 20, 'D4+Eb4:5 | D4+Eb4:5 | C4+Db4:5 | D4~B3+Eb4~C4:5', 104, tune=False)
    s.line('scrape', 12, 'r:5 | r:5 | r:5 | G5~Ab5:5 | r:5 | r:5 | G5~F#5:5 | Ab5~D5:5', 74, tune=False)
    s.line('scrape', 20, 'D5~Eb5:5 | Ab5~G5:5 | G5~Ab5:5 | Ab5~D5:5', 96, tune=False)
    for bar in range(4, 24):
        turn = 'G2:1 Db3:1 C3:1 Ab2:1 r:1' if bar % 4 != 3 else 'G2:1 Db3:1 D3:1 Ab2:1 r:1'
        s.line('gears', bar, turn, 78 + bar, tune=False)
        s.line('teeth', bar, turn, 78 + bar, tune=False)
    # one, two, three, four, and nothing
    rows_ = {1: 'x....', 2: 'x.x..', 3: 'xxxx.', 24: 'xoo..', 25: 'x.o..', 26: 'x....'}
    for bar in range(1, 27):
        row = rows_.get(bar, 'xoxo.')
        for i, ch in enumerate(row):
            if ch != '.':
                vel = (108 if ch == 'x' else 84) + (12 if 20 <= bar < 24 else 0)
                s.note('paddle', bar * 5 + i, 0.9, pitch('G1' if i % 2 == 0 else 'D1'), vel)
                s.note('drum', bar * 5 + i, 0.9, 36, vel)
                s.cut('plank', bar * 5 + i, f'impact_plank_medium_00{i}', 0, 0.8, 0.62, 0 if ch == 'x' else -5, 0.002, 0.4, hp=130)
    for bar in range(27):   # the gap
        rec, start, length, speed = [('creak_2', 0.0, 0.8, 0.27), ('creak_1', 0.1, 0.55, 0.24), ('door_open_1', 0.0, 0.9, 0.36), ('creak_3', 0.0, 0.35, 0.2)][bar % 4]
        s.cut('groan', bar * 5 + 3.6, rec, start, length, speed, 0 if bar % 4 < 2 else -3, 0.15, 0.7, hp=150)
    s.cut('groan', 135.5, 'creak_2', 0.0, 0.8, 0.17, 2, 0.3, 1.0, hp=120)
    s.note('paddle', 143, 4, pitch('G1'), 122)   # the fifth
    s.note('drum', 143, 4, 36, 122)
    s.cut('plank', 143, 'impact_plank_medium_001', 0, 0.8, 0.5, 3, 0.002, 0.4, hp=110)
    s.bed('water', 'stream_romo', 60, 0.5, hp=180, piece=15)
    s.pad('low', 12, 12, 43, 60, vel=80)
    s.bass('bass', 4, 20, 31, 80, repeat=True)
    s.swell('low', 12, 12, 50, 90, 84, 124)
    s.slow(23, 5, 42)
    return s, dict(wet=0.34, rt=3.0, dark=0.36, target=-18.5, tail=5)


def lots():
    """The Miller. The burial song with a whip behind it."""
    s = Score('lots', 'Draw Your Lots', 122, 4, 16)
    s.stem('bones', 57, role=0, pan=0.14, send=0.45, grit=0.18)
    s.stem('tuba', 58, role=-4, pan=-0.08, send=0.35, grit=0.25)
    s.stem('men', 52, role=0, pan=-0.05, send=0.55, slow=2)
    s.stem('shout', 52, role=-2, pan=0.05, send=0.5, hold=0.6)
    s.stem('saw', 48, role=-6, pan=-0.22, send=0.3, grit=0.3)
    s.stem('hammer', 0, role=-5, pan=0.1, send=0.25, grit=0.45)
    s.stem('cellos', 42, role=-7, pan=0.24, send=0.25, grit=0.4, hold=0.7)
    s.stem('bass', 43, role=-9, send=0.2, grit=0.4)
    s.stem('shriek', 110, role=-7, pan=0.25, send=0.55, lp=5200)
    s.stem('shiver', 44, role=-10, pan=-0.2, send=0.5, lp=4200)
    s.stem('bell', 14, 8, role=-6, send=0.7, slow=2)
    s.stem('timpani', 47, role=-6, send=0.4, grit=0.25)
    s.stem('taiko', 116, role=-7, send=0.35, grit=0.5)
    s.stem('kit', 48, role=-12, send=0.4, drums=True)
    s.tape('iron', role=-6, pan=-0.2, send=0.5, grit=0.2)
    s.tape('crack', role=-8, pan=0.2, send=0.5)
    s.tape('knock', role=0, send=0.7, grit=0.2)
    s.tape('breath', role=-8, send=0.6, grit=0.5)
    first, second = 'Dm | Dm | Cm | Dm | Dm | Fm/Ab | Cm | D-9', 'Dm | Gm/Bb | Fm/Ab | A-9 | Dm | Bbm | Cm | Dm'
    s.chords(0, 'D-9 | D-9 | D-9 | D-9')
    s.chords(4, first)
    s.chords(12, second)
    s.chords(20, first)
    s.chords(28, ' | '.join(['Dtri-9'] * 8))
    s.chords(36, second)
    ta = 'A2:1.5 D3:1.5 Eb3:1 | F3~Eb3:3 D3:1 | Eb3:2 D3:1 C3:1 | D3:4 | A2:1.5 D3:1.5 F3:1 | Ab3~F3:3 F3:1 | Eb3:2 F3:1 Eb3:1 | Eb3~D3:4'
    tb = 'D4:3 C4:1 | Bb3:4 | Ab3:3 Bb3:1 | Bb3~A3:4 | D4:3 Eb4:1 | F4:4 | Eb4:2 C4:2 | D4:4'
    s.line('bones', 4, ta, 104)
    s.line('tuba', 4, ta, 98, shift=-12, tune=False)
    s.line('men', 12, tb, 104)
    s.line('men', 12, tb, 96, shift=-12, tune=False)
    s.line('bones', 12, tb, 92, shift=-12, tune=False)
    s.line('bones', 20, ta, 116)
    s.line('bones', 20, ta, 106, shift=7, tune=False)
    s.line('tuba', 20, ta, 110, shift=-12, tune=False)
    s.line('men', 20, ta, 104, shift=12, tune=False)
    s.line('men', 36, tb, 120)
    s.line('men', 36, tb, 112, shift=-12, tune=False)
    s.line('men', 36, tb, 104, shift=-5, tune=False)
    s.line('bones', 36, tb, 114, shift=-12, tune=False)
    s.line('tuba', 36, tb, 110, shift=-24, tune=False)
    # three, three, two, on the lowest string, and it will not leave it
    for bar in list(range(0, 28)) + list(range(34, 44)):
        root = lib.pitch('D2') if bar < 12 or bar >= 34 and bar < 36 or 20 <= bar < 28 else 38 + (s.at(bar * 4).bass - 38) % 12 - (12 if (s.at(bar * 4).bass - 38) % 12 > 6 else 0)
        loud = 92 if bar < 12 else 100 if bar < 28 else 110
        for i, up in enumerate((0, 0, 0, 1, 0, 0, 6 if bar % 2 else 3, 0)):
            hard = 14 if i in (0, 3, 6) else 0
            s.note('saw', bar * 4 + i / 2, 0.42, root + 12 + up, loud - 6 + hard)
            s.note('cellos', bar * 4 + i / 2, 0.42, root + up, loud - 6 + hard)
            if hard:
                s.note('hammer', bar * 4 + i / 2, 0.8, root - 12 + up, loud + 4)
                s.note('hammer', bar * 4 + i / 2, 0.8, root + up, loud)
    s.bass('bass', 0, 28, 26, repeat=True, vel=88)
    s.bass('bass', 34, 10, 26, repeat=True, vel=96)
    s.pulse('timpani', 0, 28, 0.5, 'x..x..x.', 38, 88, 1.4)
    s.pulse('timpani', 36, 8, 0.5, 'x..x..xo', 38, 98, 1.4)
    s.hits('taiko', 4, 24, 0.5, k45='x..x..o.')
    s.hits('taiko', 36, 8, 0.25, k45='x.....x...o.x.oo')
    for bar in (3, 7, 11, 21, 23, 25, 27):   # the crowd
        for beat in (1.5, 2, 3) if bar % 4 == 3 else (3, 3.5):
            for k in ('D3', 'Eb3', 'A3', 'Eb4'):
                s.note('shout', bar * 4 + beat, 0.5, pitch(k), 116)
    for bar in (2, 10, 18, 26, 42):
        for k, up in (('A4', 6), ('Bb4', 7), ('Eb5', 5)):
            s.note('shriek', bar * 4, 7.5, pitch(k), 104, up)
        s.swell('shriek', bar, 2, 20, 70, 127)
    for bar in list(range(4, 28)) + list(range(36, 44)):
        s.cut('iron', bar * 4 + 1, 'impact_metal_heavy_00' + str(bar % 5), 0, 0.5, 0.62, -5, 0.001, 0.3, hp=150)
        s.cut('iron', bar * 4 + 3, 'impact_metal_heavy_00' + str((bar + 2) % 5), 0, 0.5, 0.5, 0, 0.001, 0.3, hp=130)
        if bar % 4 == 3:
            s.cut('crack', bar * 4 + 3.5, 'bighorn', 5.115, 0.5, 0.75, 0, 0.001, 0.3, hp=200)
    # the drawing: everybody stops. Whoever it is, they are told by knocking
    for k in ('D4', 'Eb4', 'Ab4'):
        s.note('shiver', 112, 32, pitch(k), 80)
    s.swell('shiver', 28, 8, 20, 60, 50, 127)
    for bar in range(28, 34):
        s.note('taiko', bar * 4, 1, 41, 96)
        s.note('taiko', bar * 4 + 0.55, 1, 40, 72)
    for bar in (28, 30, 32):
        s.note('bell', bar * 4, 6, pitch('D3'), 92)
        for beat, level in ((4, 0), (5, 0), (6, 1)):
            s.cut('knock', bar * 4 + beat, 'impact_wood_heavy_003', 0, 0.4, 1.35, level, 0.002, 0.2, hp=80)
            s.cut('knock', bar * 4 + beat, 'impact_plank_medium_002', 0, 0.7, 1.15, level - 2, 0.002, 0.3, hp=200)
    for beat, start in ((113, 66.3), (121, 68.0), (129, 66.3)):
        s.cut('breath', beat, 'grizzly_huff', start, 1.6, 0.5, 0, 0.4, 1.4, hp=90)
    for k in ('D3', 'Eb3', 'Ab3'):
        s.note('men', 128, 16, pitch(k), 88)
    s.swell('men', 12, 16, 112, 118)
    s.swell('men', 32, 4, 12, 50, 122)
    s.swell('men', 36, 8, 122, 127)
    s.hits('kit', 12, 8, 0.5, k38='..-...-o', k36='x...x...')
    s.hits('kit', 20, 8, 0.5, k38='..o...oo', k36='x..x..x.')
    s.hits('kit', 34, 1, 0.25, k38='----------------')
    s.hits('kit', 35, 1, 0.25, k38='--------ooooxxxx')
    s.hits('kit', 36, 8, 0.5, k38='..o.o.oo', k36='x..x..x.')
    for bar in (4, 20, 36):
        s.note('kit', bar * 4, 2, 57, 84)
    return s, dict(wet=0.26, rt=2.2, dark=0.45, target=-17, tail=0.6)


def below():
    """Under the ground. A stair with one step to a bar, going down by the smallest interval there is. Every time
    round there is somebody else on it, and it has one step more than it should."""
    s = Score('below', 'One Step More', 54, 3, 17)
    s.stem('cello', 42, role=0, pan=0.1, send=0.6, sing=0.5, wail=40)
    s.stem('men', 52, role=-1, pan=-0.1, send=0.75, slow=2, sing=0.3, lp=2200)
    s.stem('over', 52, role=-6, pan=0.18, send=0.8, slow=2, sing=0.3, drift=10, lp=2000)
    s.stem('bones', 57, role=-1, pan=0.14, send=0.55, sing=0.3, grit=0.1)
    s.stem('stair', 45, role=-2, pan=-0.16, send=0.5, slow=1.5, grit=0.5, hp=60)
    s.stem('bass', 43, role=-8, send=0.3, grit=0.45)
    s.stem('organ', 19, 8, role=-9, send=0.55, drift=8, lp=1500)
    s.stem('low', 49, role=-8, send=0.5, slow=2, grit=0.25)
    s.stem('answer', 70, role=-1, pan=0.3, send=0.8, slow=2, sing=0.4, drift=12, lp=1900)
    s.stem('ghost', 0, role=-8, pan=-0.25, send=0.8, back=True, lp=2400)
    s.stem('bell', 14, 8, role=-6, pan=-0.12, send=0.95, slow=2, drift=5)
    s.tape('steps', role=-6, pan=-0.3, send=0.75, grit=0.3, hp=90, lp=3600)
    s.tape('others', role=-7, pan=0.34, send=0.95, grit=0.2, hp=90, lp=2400)
    s.tape('drip', role=-13, pan=0.45, send=1.0, lp=4800)
    s.tape('breath', role=-12, send=0.5, grit=0.2, lp=1100)
    down = 'Dm | C#m | Cm | Bdim | Gm/Bb | A-9 | Dtri-9/Ab | D-9'
    s.chords(0, 'D5 | D-9')
    for bar in (2, 10, 18, 26):
        s.chords(bar, down)
    s.chords(34, 'Dtri-9/Ab | A-9 | Gm/Bb | Bdim | Cm | C#m | Dm | D-9')
    s.chords(42, 'D-9 | D-9 | D-9')

    def tread(stem, beat, i, level, speed=0.72):
        s.cut(stem, beat, f'footstep_concrete_00{i % 5}', 0, 0.4, speed, level, 0.003, 0.2, hp=90)
        s.cut(stem, beat, 'impact_soft_heavy_000', 0, 0.45, speed * 0.9, level - 5, 0.003, 0.25, hp=50)
    flight = ['D2', 'C#2', 'C2', 'B1', 'Bb1', 'A1', 'Ab1']
    for turn, first in enumerate((2, 10, 18, 26)):
        for i, k in enumerate(flight):
            beat = (first + i) * 3
            s.note('bass', beat, 2.9, pitch(k), 78 + turn * 8)
            for octave in (0, 12):
                s.note('stair', beat, 2.4, pitch(k) + octave, 82 + turn * 9)
            tread('steps', beat, i, 0)
            for other in range(turn):   # nobody else came down with you
                tread('others', beat + 0.62 + other * 0.71, i + other, -3 + turn - other * 2, 0.62 - other * 0.06)
    word = 'A3:1 D4:1 Eb4:1 | G#3:1 C#4:1 D4:1 | G3:1 C4:1 Db4:1 | F3:1 B3:1 C4:1 | D4:2 Bb3:1 | Bb3~A3:3 | Ab3~D3:3 | r:3'   # the same word on every step
    climb = 'D3:3 | E3:3 | G3:3 | B3:3 | D4:3 | E4:3 | Eb4~D4:3 | r:3'   # and they are trying to get up
    s.line('cello', 10, word, 86)
    s.line('men', 18, climb, 84)
    s.line('over', 18, climb, 76, shift=7, tune=False)
    s.line('cello', 18, word, 74, shift=-12, tune=False)
    s.line('bones', 26, word, 112)
    s.line('bones', 26, word, 100, shift=-12, tune=False)
    s.line('men', 26, climb, 112, tune=False)
    s.line('over', 26, climb, 106, shift=7, tune=False)
    s.line('over', 26, climb, 96, shift=1, tune=False)
    s.pad('organ', 18, 15, 38, 57, vel=78)
    s.pad('low', 10, 23, 38, 57, vel=76)
    s.note('stair', 100.6, 2.4, pitch('G1'), 122)   # one step more
    s.note('stair', 100.6, 2.4, pitch('G2'), 118)
    s.note('bass', 100.6, 2.4, pitch('G1'), 112)
    tread('steps', 100.6, 2, 3, 0.55)
    # something is coming up
    for i, k in enumerate(['Ab1', 'A1', 'Bb1', 'B1', 'C2', 'C#2', 'D2']):
        beat = (34 + i) * 3
        s.note('bass', beat, 2.9, pitch(k), 74 + i * 5)
        feet = (0, 1.7) if i < 3 else (0, 1, 2) if i < 5 else (0, 0.55, 1.1, 1.65, 2.2, 2.65)
        for n, at in enumerate(feet):
            tread('others', beat + at, i + n, -4 + i * 1.3 - (n % 2) * 2, 0.6 + i * 0.02)
            if n % 2 == 0:
                s.note('stair', beat + at, 0.8, pitch(k), 74 + i * 6)
                s.note('stair', beat + at, 0.8, pitch(k) + 12, 70 + i * 6)
    s.line('answer', 34, 'Eb3:1 D3:1 Ab2:1 | r:3 | D3:1 C#3:1 G2:1 | r:3 | Eb3:1 D3:1 G2:1 | E3:1 Eb3:1 G#2:1 | F3:1 E3:1 A2:1 | Eb3~D3:3', 96, tune=False)   # the word, from the wrong end
    s.pad('low', 34, 7, 38, 57, vel=80)
    for beat, keys in ((3, 'D3 Ab3'), (27, 'D2 Ab2'), (51, 'D3 Eb3 A3'), (75, 'D2 Eb3 Ab3'), (99, 'D2 G2 Ab3')):
        for k in keys.split():
            s.note('ghost', beat, 3, pitch(k), 90)
    for bar, k in ((2, 'D3'), (9, 'Ab2'), (17, 'Ab2'), (18, 'D3'), (25, 'Ab2'), (26, 'D3'), (34, 'Ab2')):
        s.note('bell', bar * 3, 4, pitch(k), 90)
    for i, beat in enumerate((1.3, 4.1, 10.4, 16.7, 25.2, 26.6, 34.3, 47.7, 52.1, 73.4, 102.3, 105.8, 113.2, 127.4, 129.9)):
        s.cut('drip', beat, f'impact_glass_light_00{i % 5}', 0, 0.25, 0.55 + (i % 3) * 0.07, -(i % 4), 0.001, 0.15, hp=700)
    for beat, start, level in ((126.3, 66.3, 0), (130.6, 68.0, 2)):
        s.cut('breath', beat, 'grizzly_huff', start, 1.4, 0.5, level, 0.4, 0.8, hp=140)
    tread('steps', 133.6, 1, 5, 0.62)   # beside you
    s.swell('organ', 18, 8, 20, 70, 84)
    s.swell('organ', 26, 7, 90, 116, 127)
    s.swell('low', 10, 16, 40, 70, 66, 96)
    s.swell('low', 26, 7, 100, 127)
    s.swell('low', 34, 7, 24, 60, 122)
    s.swell('men', 18, 8, 60, 90, 118, 100)
    return s, dict(wet=0.46, rt=4.0, dark=0.32, target=-19, tail=5)


def stones():
    """The Low Quarry. Thirty-one men, and a song to keep the hammers together. The rock has learned it."""
    s = Score('stones', 'Thirty-One Men', 54, 4, 18)
    s.stem('call', 42, role=0, pan=0.06, send=0.5, sing=0.4, wail=34)
    s.stem('men', 52, role=-1, pan=-0.12, send=0.65, slow=2, sing=0.3, lp=2200)
    s.stem('over', 52, role=-5, pan=0.16, send=0.65, slow=2, sing=0.3, lp=2000)
    s.stem('bones', 57, role=-1, pan=0.12, send=0.5, sing=0.2, grit=0.12)
    s.stem('tuba', 58, role=-6, pan=-0.06, send=0.4, grit=0.2)
    s.stem('under', 70, role=-1, pan=0.3, send=0.85, slow=2, sing=0.4, drift=14, lp=1800)
    s.stem('drone', 110, role=-11, pan=-0.05, send=0.4, slow=2, drift=16, grit=0.15, lp=1400)
    s.stem('low', 49, role=-9, send=0.45, slow=2, grit=0.25)
    s.stem('bass', 43, role=-10, send=0.25, grit=0.45)
    s.stem('timpani', 47, role=-7, send=0.5, grit=0.3, lp=1800)
    s.stem('ghost', 0, role=-8, pan=-0.2, send=0.8, back=True, lp=2400)
    s.stem('shiver', 44, role=-12, pan=0.2, send=0.6, lp=3600)
    s.tape('hammer', role=-5, pan=-0.3, send=0.6, grit=0.35, hp=110, lp=4200)
    s.tape('inside', role=-6, pan=0.42, send=0.95, grit=0.3, hp=80, lp=1900)
    s.tape('earth', role=-6, send=0.6, grit=0.4, hp=60, lp=1100)
    s.chords(0, 'E5 | E5 | E5 | E5')
    s.chords(4, 'Em | Em | Em:2 Dm:2 | E5 | E-9 | Gm | Dm | E-9')
    s.chords(12, 'Am | Am | Gm:2 Dm:2 | E-9 | A-9 | Cm | Gm | E-9')
    s.chords(20, 'Em | Em-9 | Gm:2 Dm:2 | E-9 | E-9 | Gm | Dm | Etri-9')
    s.chords(28, ' | '.join(['Etri-9'] * 12))

    def blow(stem, beat, i, level, speed=0.64):
        s.cut(stem, beat, f'impact_mining_00{(0, 2, 4)[i % 3]}', 0, 0.5, speed, level, 0.002, 0.25, hp=100)
        s.cut(stem, beat, f'impact_metal_heavy_00{i % 5}', 0, 0.5, speed * 0.8, level - 9, 0.001, 0.3, hp=200)
        s.cut(stem, beat, 'impact_soft_heavy_003', 0, 0.45, speed * 1.1, level - 5, 0.003, 0.25, hp=50)
    # one calls and the rest answer
    one = 'B2:1 E3:2 F3:1 | G3:1.5 F3:.5 E3:2 | r:4 | r:4 | B2:1 E3:1 F3:2 | Bb3:2 G3:1 F3:1 | r:4 | r:4'
    all_ = 'r:4 | r:4 | E3:2 D3:2 | B2:4 | r:4 | r:4 | F3:2 E3:1 D3:1 | E3:4'
    s.line('call', 4, one, 88)
    s.line('men', 4, all_, 86)
    s.line('over', 4, all_, 78, shift=7, tune=False)
    two = 'E3:1 A3:2 Bb3:1 | C4:1.5 Bb3:.5 A3:2 | r:4 | r:4 | E3:1 A3:1 Bb3:2 | Eb4:2 C4:1 Bb3:1 | r:4 | r:4'
    rest = 'r:4 | r:4 | G3:2 F3:2 | E3:4 | r:4 | r:4 | Bb3:2 A3:1 G3:1 | F3~E3:4'
    s.line('call', 12, two, 96)
    s.line('men', 12, rest, 96)
    s.line('over', 12, rest, 88, shift=7, tune=False)
    # there is one voice too many in the answer, and it comes from in front of them
    s.line('under', 14, 'r:1 C#3:3 | Bb2:4 | r:4 | r:4 | r:1 E3:3 | B2~Bb2:4', 84, tune=False)
    s.line('bones', 20, one, 116, tune=False)
    s.line('tuba', 20, one, 110, shift=-12, tune=False)
    s.line('men', 20, 'B2:1 E3:2 F3:1 | G3:1.5 F3:.5 E3:2 | E3:2 D3:2 | F3~E3:4 | B2:1 E3:1 F3:2 | Bb3:2 G3:1 F3:1 | F3:2 E3:1 D3:1 | Bb3~E3:4', 118, tune=False)
    s.line('over', 20, 'B2:1 E3:2 F3:1 | G3:1.5 F3:.5 E3:2 | E3:2 D3:2 | F3~E3:4 | B2:1 E3:1 F3:2 | Bb3:2 G3:1 F3:1 | F3:2 E3:1 D3:1 | Bb3~E3:4', 112, shift=7, tune=False)
    s.line('under', 20, 'r:2 F2:2 | Bb2:2 C3:2 | Bb2:4 | r:2 F3:2 | Bb2:2 B2:2 | E3:2 C#3:2 | B2:2 Bb2:2 | F3~Bb2:4', 108, tune=False)
    # the hammers, and what hammers back. It starts out of step and ends in step
    for bar in range(1, 28):
        for n, beat in enumerate((0, 2) if bar < 20 else (0, 1, 2, 3)):
            if bar > 2 or n == 0:
                blow('hammer', bar * 4 + beat, bar + n, 0 if beat in (0, 2) else -5)
    for i, beat in enumerate((25.6, 41.4, 51.3, 57.4, 63.3, 69.2, 73.3, 77.2, 81.2, 83.2, 85.15, 87.15, 89.1, 91.1, 93.1, 95.05, 97.05, 99, 101, 102, 103, 104, 105, 106, 107, 108, 109, 110, 111)):
        blow('inside', beat, i, min(3, -7 + i * 0.45), 0.5)
    # they closed it
    for at, start, level in ((112, 0.6, 3), (113.5, 1.4, 0), (116, 2.2, -4)):
        s.cut('earth', at, 'avalanche', start, 2.6, 0.62, level, 0.02, 2.4, hp=60)
    for k in ('E1', 'E2', 'Bb2', 'F3'):
        s.note('ghost', 109, 3, pitch(k) + 12, 96)
        s.note('timpani', 112, 3, pitch('E2') + (6 if k == 'Bb2' else 0), 118)
    s.line('drone', 0, 'E2+B2:4 | E2+B2:4 | E2+B2:4 | E2+B2:4', 74, tune=False)
    for bar in range(4, 20, 2):
        s.line('drone', bar, 'E2+B2:4 | E2+B2:4' if bar % 4 == 0 else 'E2+B2:4 | E2+Bb2:4', 76, tune=False)
    for bar in range(30, 40, 2):
        s.line('drone', bar, 'E2+Bb2:4 | E2+Bb2:4', 70, tune=False)
    # he is still calling. It is quite a while before anything answers
    s.line('call', 31, 'B2:1 E3:2 F3:1 | G3:1.5 F3:.5 E3:2 | r:4 | r:4 | B2:1 E3:1 F3:2 | r:4 | r:4', 66, tune=False)
    s.line('under', 37, 'E3:1 D3:1 B2:2 | Bb2:4', 92, tune=False)
    for i, (beat, level) in enumerate(((121, -6), (129.5, -7), (138.5, -8), (147, -6))):
        blow('inside', beat, i, level, 0.48)
    blow('hammer', 156.5, 1, 2, 0.5)   # the thirty-second
    for bar in range(20, 28):
        s.line('shiver', bar, 'E4+F4+Bb4:4', 84, tune=False)
    s.pad('low', 12, 16, 40, 57, vel=78)
    s.bass('bass', 4, 24, 28, 80)
    s.swell('shiver', 20, 8, 10, 60, 127)
    s.swell('low', 12, 8, 40, 80, 84)
    s.swell('low', 20, 8, 96, 127)
    s.swell('drone', 0, 4, 20, 90)
    s.swell('drone', 30, 10, 20, 80, 70, 40)
    s.slow(36, 4, 40)
    return s, dict(wet=0.36, rt=3.2, dark=0.34, target=-18.5, tail=5)


def hands():
    """Lowmere. A slow dance for two, and only one of them is playing. In the middle there is a vote."""
    s = Score('hands', 'Every Hand Went Up', 56, 3, 19)
    s.stem('fiddle', 41, role=0, pan=-0.1, send=0.6, sing=0.45, wail=46, lp=3600)
    s.stem('bellows', 20, role=-8, pan=0.18, send=0.45, drift=OUT_OF_TUNE, lp=2000)
    s.stem('men', 52, role=-3, pan=-0.1, send=0.7, slow=2, sing=0.35, lp=2000)
    s.stem('vote', 52, role=0, pan=0.05, send=0.7, slow=2, lp=2600)
    s.stem('bones', 57, role=0, pan=0.14, send=0.55, sing=0.35, grit=0.08)
    s.stem('tuba', 58, role=-5, pan=-0.06, send=0.4, grit=0.18)
    s.stem('late', 70, role=1, pan=0.1, send=0.8, slow=2, drift=10, grit=0.2, lp=1500)
    s.stem('low', 49, role=-9, send=0.45, slow=2, grit=0.25)
    s.stem('bass', 43, role=-9, send=0.25, grit=0.45)
    s.stem('shriek', 44, role=-7, pan=0.2, send=0.6, lp=5000)
    s.stem('ghost', 0, role=-8, pan=-0.2, send=0.8, back=True, lp=2400)
    s.stem('bell', 14, 8, role=-7, pan=-0.15, send=0.95, slow=2, drift=6)
    s.tape('clock', role=-10, pan=-0.4, send=0.6, hp=200, lp=3200)
    s.tape('floor', role=-1, send=0.75, grit=0.3, hp=60, lp=2600)
    s.tape('shutter', role=-9, pan=0.4, send=0.8, lp=3000)
    dance = 'Fm | Bbm | C-9 | Fm | F-9 | Bbm | Gdim | C-9'
    s.chords(0, 'F5 | F5 | F5 | F5')
    s.chords(4, dance)
    s.chords(12, 'Fm | Bbm | Gdim | C-9 | Fm | Ddim | Bbm | C-9')
    s.chords(20, ' | '.join(['F-9'] * 8))
    s.chords(28, 'F-9 | F-9 | F-9 | F-9')
    s.chords(32, dance)
    s.chords(40, 'F-9 | F-9 | F-9 | F-9')
    a = 'C4:1.5 Db4:.5 C4:1 | Bb3:1 Db4:1 F4:1 | E4~Db4:3 | C4:2 r:1 | F4:1.5 Gb4:.5 F4:1 | Db4:1 Bb3:1 Gb3:1 | G3:1 Bb3:1 Db4:1 | Db4~C4:3'
    s.line('fiddle', 4, a, 84)
    # the second part was never written out. You can hear where it goes
    s.line('fiddle', 12, 'Ab4:1 r:2 | F4:1 r:2 | Db4:1 E4:1 r:1 | Db4~C4:3 | C4:1 r:2 | Ab4~F4:3 | Db4:1 r:1 Bb3:1 | G3:3', 90)
    s.line('men', 12, 'r:3 | r:1 Db3:2 | r:3 | r:1 G3~E3:2 | r:3 | r:1 Ab3~D3:2 | r:3 | r:1 Db3~C3:2', 82, tune=False)
    s.line('bellows', 0, 'F2+C3:3 | F2+C3:3 | F2+C3:3 | F2+C3:3', 72, tune=False)
    for first in (4, 12):
        s.line('bellows', first, 'F2+C3:3 | F2+Db3:3 | G2+C3+Db3:3 | F2+C3:3 | F2+Gb2+C3:3 | F2+Db3:3 | G2+Db3:3 | G2+C3+Db3:3', 78, tune=False)
    # hands up. One, and then the next, until it is everybody
    for i, k in enumerate(('F3', 'C4', 'Gb3', 'B3', 'G4', 'E4', 'Db4', 'Ab4')):
        s.note('vote', (20 + i) * 3, (8 - i) * 3 - 0.2, pitch(k), 92 + i * 4)
        s.cut('shutter', (20 + i) * 3, 'cloth_4', 0, 0.5, 0.5, -4 + i * 0.5, 0.05, 0.3, hp=200)
    for k, up in (('C5', 5), ('Db5', 6), ('Gb5', 4)):
        s.note('shriek', 66, 17.8, pitch(k), 96, up)
    s.swell('shriek', 22, 6, 4, 50, 127)
    s.swell('vote', 20, 8, 50, 80, 104, 127)
    # who has not voted?
    s.note('late', 88.5, 6, pitch('F2'), 112)
    s.note('late', 88.5, 6, pitch('Gb2'), 104)
    for beat, level in ((88.5, 3),):
        s.cut('floor', beat, 'impact_wood_heavy_003', 0, 0.5, 1.0, level, 0.002, 0.3, hp=60)
        s.cut('floor', beat, 'impact_plank_medium_002', 0, 0.8, 0.8, level - 2, 0.002, 0.4, hp=120)
        s.cut('floor', beat, 'impact_soft_heavy_000', 0, 0.45, 0.6, level - 3, 0.003, 0.3, hp=45)
    # and then they danced
    s.line('bones', 32, a, 104, shift=-12)
    s.line('tuba', 32, a, 96, shift=-24, tune=False)
    s.line('men', 32, 'C4~Bb3:3 | F4~Db4:3 | E4~Db4:3 | C4~Ab3:3 | Gb4~F4:3 | Db4~Bb3:3 | Bb3~G3:3 | Db4~C4:3', 104, tune=False)
    s.line('fiddle', 32, 'r:3 | r:1 Bb4:2 | r:3 | r:1 Ab4~G4:2 | r:3 | r:1 Gb4:2 | r:3 | E5~Db5:3', 92, tune=False)
    for bar in range(32, 40):
        for beat, level in ((0, 0), (1, -7), (2, -6)):
            strike(s, 'floor', bar * 3 + beat, level - 4, 0.74)
    s.line('bellows', 40, 'F2+Gb2+C3:3 | F2+Gb2+C3:3 | F2+Gb2+C3:3 | F2+Gb2:3', 70, tune=False)
    s.line('fiddle', 40, 'C4:1.5 Db4:.5 C4:1 | r:3 | Db4~B3:3 | r:3', 62, tune=False)
    for beat in list(range(0, 60)) + list(range(96, 126)):   # a clock. Somebody still winds it
        s.cut('clock', beat, 'impact_wood_light_00' + str(beat % 2), 0, 0.2, 0.8 if beat % 2 else 0.95, 0 if beat % 3 == 0 else -4, 0.001, 0.1, hp=300)
    for beat, rec, speed in ((9.4, 'creak_2', 0.4), (33.2, 'creak_1', 0.36), (57.4, 'creak_3', 0.3), (93.2, 'creak_2', 0.3), (127.2, 'creak_1', 0.3)):
        s.cut('shutter', beat, rec, 0, 0.8, speed, 3, 0.1, 0.5, hp=150)
    for beat, keys in ((9, 'F2 C3'), (57, 'F2 Gb3 C4'), (85, 'F2 Gb2'), (93, 'F2 Gb3')):
        for k in keys.split():
            s.note('ghost', beat, 3, pitch(k), 90)
    for bar, k in ((4, 'C3'), (12, 'C3'), (20, 'F3'), (32, 'C3'), (36, 'Gb2'), (40, 'C3')):
        s.note('bell', bar * 3, 4, pitch(k), 84)
    s.pad('low', 12, 16, 41, 58, vel=76)
    s.pad('low', 32, 8, 41, 58, vel=84)
    s.bass('bass', 4, 16, 29, 74)
    s.bass('bass', 32, 8, 29, 88)
    s.swell('low', 12, 8, 30, 70, 80)
    s.swell('low', 20, 8, 80, 104, 127)
    s.swell('low', 32, 8, 90, 116, 100)
    s.swell('bellows', 0, 4, 10, 80)
    s.swell('bellows', 40, 4, 80, 50, 8)
    s.slow(40, 4, 34)
    return s, dict(wet=0.36, rt=3.0, dark=0.34, target=-18.5, tail=5)


def given():
    """The White Barrows. The tune when it was new: two notes, and they sang them to a stone. The third is what he said when it was dark."""
    s = Score('given', 'He Said Yes', 50, 4, 20)
    s.stem('men', 52, role=0, pan=-0.08, send=0.8, slow=2, sing=0.3, lp=2200)
    s.stem('over', 52, role=-4, pan=0.16, send=0.8, slow=2, sing=0.3, drift=8, lp=2000)
    s.stem('high', 52, role=-9, pan=0.25, send=1.0, drift=12, sing=0.35, lp=2800)
    s.stem('horn', 60, role=-2, pan=0.2, send=0.9, slow=2, sing=0.35, lp=2400)
    s.stem('bones', 57, role=0, pan=0.12, send=0.55, sing=0.25, grit=0.12)
    s.stem('tuba', 58, role=-5, pan=-0.06, send=0.45, grit=0.2)
    s.stem('hum', 110, role=-8, pan=-0.05, send=0.45, slow=2, drift=20, grit=0.2, lp=1600)
    s.stem('low', 49, role=-9, send=0.5, slow=2, grit=0.25)
    s.stem('bass', 43, role=-10, send=0.3, grit=0.45)
    s.stem('skin', 116, 8, role=-3, send=0.6, slow=1.5, grit=0.6, lp=1500)
    s.stem('shriek', 44, role=-6, pan=-0.2, send=0.6, lp=5000)
    s.stem('ghost', 0, role=-7, pan=-0.2, send=0.85, back=True, lp=2400)
    s.tape('snow', role=-13, send=0.4, lp=2600)
    s.tape('tread', role=-5, send=0.65, grit=0.5, hp=60, lp=2400)
    s.tape('nails', role=-6, pan=0.05, send=0.5, lp=3400)
    s.tape('breath', role=-6, pan=-0.05, send=0.4, grit=0.3, lp=2400)
    s.chords(0, 'D5 | D5 | D5 | D5')
    s.chords(4, 'D5 | D5 | D5 | Asus | D5 | D5 | Gm | A5')
    s.chords(12, 'D5 | Asus | Gm | A5 | D-9 | D-9 | Gm | A-9')
    s.chords(20, 'D-9 | D-9 | D-9 | Dtri-9 | D-9 | D-9 | Dtri-9:2 D-9:2 | Dtri-9')
    s.chords(28, ' | '.join(['Dtri-9'] * 9))
    # two notes, and a long wait, as if they expected something to answer
    s.line('men', 4, 'A2:1 D3:3 | r:4 | A2:1 D3:2 E3:1 | D3:4 | A2:1 D3:3 | r:4 | G3:2 D3:2 | E3~A2:4', 82)
    s.line('men', 12, 'A2:1 D3:3 | D3:2 E3:2 | G3:2 D3:2 | E3~A2:4 | A2:1 D3:2 Eb3:1 | Eb3:4 | G3:2 F3:1 D3:1 | E3~A2:4', 94)
    s.line('over', 12, 'A2:1 D3:3 | D3:2 E3:2 | G3:2 D3:2 | E3~A2:4 | A2:1 D3:2 Eb3:1 | Eb3:4 | G3:2 F3:1 D3:1 | E3~A2:4', 86, shift=5, tune=False)
    s.line('horn', 5, 'r:1 A3:1 D4:2 | r:4 | r:4 | r:4 | r:1 A3:1 D4~C#4:2', 84, tune=False)
    s.line('horn', 13, 'r:4 | r:4 | A3:1 D4:3 | r:4 | r:1 D4:1 Eb4:2 | r:4 | A3:1 Eb4~D4:3', 92, tune=False)
    # yes. Yes. No
    no = 'A2:1 D3:3 | A2:1 D3:3 | A2:1 Eb3:3 | Ab3~Eb3:4 | A2:1 D3:3 | A2:1 Eb3:3 | Ab3:2 A3:2 | Bb3~Ab3:4'
    s.line('men', 20, no, 116, tune=False)
    s.line('over', 20, no, 108, shift=5, tune=False)
    s.line('over', 20, no, 100, shift=12, tune=False)
    s.line('bones', 20, no, 114)
    s.line('tuba', 20, no, 106, shift=-12, tune=False)
    for k, up in (('A4', 5), ('Bb4', 6), ('Eb5', 5)):
        s.note('shriek', 96, 15.8, pitch(k), 100, up)
    s.swell('shriek', 24, 4, 6, 60, 127)
    # stone on wood, once every other bar, and it gets no faster
    for bar in range(2, 28, 2):
        loud = 92 + min(28, bar)
        s.note('skin', bar * 4, 3, 36, loud)
        s.note('skin', bar * 4, 3, 43, loud - 10)
        strike(s, 'tread', bar * 4, 0, 0.6)
        if bar >= 12:
            s.note('skin', bar * 4 + 3.5, 0.5, 38, loud - 26)
            strike(s, 'tread', bar * 4 + 3.5, -8, 0.68)
        if bar >= 20:
            s.note('skin', bar * 4 + 4, 2, 36, loud - 6)
            strike(s, 'tread', bar * 4 + 4, -3, 0.6)
    strike(s, 'tread', 112, 5, 0.5)   # the stone goes down
    s.note('skin', 112, 5, 33, 124)
    s.note('skin', 112, 5, 40, 116)
    # then it was dark
    for beat, start, level in ((117, 66.3, 0), (121.5, 68.0, -1), (126, 66.3, 1), (129.6, 41.3, 2), (132.2, 41.3, 3)):
        s.cut('breath', beat, 'grizzly_huff', start, 1.3, 0.55, level, 0.4, 0.7, hp=140)
    for i, beat in enumerate((119.3, 119.8, 124, 124.5, 125, 128.1, 128.5, 128.9, 131.2, 131.5, 131.8, 132.1, 134.2)):
        s.cut('nails', beat, 'bison_eating', 24.36 if i % 2 else 38.97, 0.24, 0.72, -3 + i * 0.3, 0.01, 0.12, hp=500)
    s.line('high', 34, 'r:4 | A3:1 D4:3 | r:4', 74, tune=False)   # they are still singing it, up there
    s.line('men', 35, 'A2:1 D3:3', 48, tune=False)
    for bar in range(0, 28, 2):
        s.line('hum', bar, 'D2+A2:4 | D2+A2:4' if bar < 16 else 'D2+Eb2+A2:4 | D2+Eb2+A2:4', 78, tune=False)
    s.line('hum', 30, 'D2+Ab2:4 | D2+Ab2:4 | D2+Ab2:4 | D2+Ab2:4 | D2+A2:4 | D2+A2:4', 64, tune=False)
    for bar, keys in ((4, 'D2 A2'), (12, 'D2 A2 E3'), (16, 'D2 Eb3'), (20, 'D2 A2 Eb3'), (24, 'D2 Ab2 Eb3'), (28, 'D2 Ab2 Eb3 A3')):
        for k in keys.split():
            s.note('ghost', bar * 4 - 3, 3, pitch(k), 92)
    s.bed('snow', 'wind_lake', 212, 0.6, hp=220, piece=12, blend=5)
    s.pad('low', 12, 16, 38, 57, vel=78)
    s.bass('bass', 4, 24, 26, 80)
    s.swell('low', 12, 8, 30, 80, 84)
    s.swell('low', 20, 8, 96, 127)
    s.swell('hum', 0, 4, 6, 80)
    s.swell('hum', 4, 24, 74, 90, 100, 127)
    s.swell('hum', 30, 6, 30, 76, 60, 20)
    return s, dict(wet=0.44, rt=4.4, dark=0.32, target=-19, tail=6)


def kept():
    """Whoever has the lowest room to themselves. Slower than the Miller, and heavier: it has nowhere else to be."""
    s = Score('kept', 'What It Was Told to Keep', 100, 4, 21)
    s.stem('bones', 57, role=0, pan=0.14, send=0.45, grit=0.2)
    s.stem('tuba', 58, role=-4, pan=-0.08, send=0.35, grit=0.25)
    s.stem('men', 52, role=-1, pan=-0.05, send=0.6, slow=2)
    s.stem('shout', 52, role=-3, pan=0.05, send=0.5, hold=0.6)
    s.stem('saw', 48, role=-6, pan=-0.22, send=0.3, grit=0.35)
    s.stem('cellos', 42, role=-6, pan=0.24, send=0.25, grit=0.45, hold=0.7)
    s.stem('hammer', 0, role=-5, pan=0.1, send=0.25, grit=0.5)
    s.stem('organ', 19, 8, role=-9, send=0.45, drift=6, grit=0.1, lp=1900)
    s.stem('bass', 43, role=-9, send=0.2, grit=0.45)
    s.stem('shriek', 44, role=-7, pan=0.25, send=0.55, lp=5200)
    s.stem('bell', 14, 8, role=-6, send=0.75, slow=2)
    s.stem('timpani', 47, role=-6, send=0.4, grit=0.25)
    s.stem('taiko', 116, role=-6, send=0.35, grit=0.5)
    s.stem('kit', 48, role=-13, send=0.4, drums=True)
    s.tape('door', role=-5, pan=-0.15, send=0.55, grit=0.25)
    s.tape('chain', role=-10, pan=0.25, send=0.5)
    s.tape('breath', role=-7, send=0.5, grit=0.5)
    s.chords(0, 'D-9 | D-9 | D-9 | D-9')
    first = 'Dm:2 D-9:2 | D-9 | Cm | Dtri-9 | Dm | Bbm | Cm | D-9'
    s.chords(4, first)
    s.chords(12, 'Gm | Gm | Dm | Dm | Bbm | Bbm | Cm | A-9')
    s.chords(20, 'D-9 | D-9 | D-9 | D-9 | D-9 | D-9')
    s.chords(26, first)
    s.chords(34, first)
    # it says what it was told, and nothing else
    ta = 'D3:1 r:.5 D3:.5 Eb3:2 | D3:3 A2:1 | Eb3:1 r:.5 Eb3:.5 G3:2 | Ab3~D3:4 | D3:1 r:.5 D3:.5 F3:2 | Db3:3 F3:1 | G3:2 Eb3:2 | Eb3~D3:4'
    tb = 'Bb3:3 A3:1 | G3:4 | A3:3 G3:1 | F3:4 | F3:3 Gb3:1 | F3:2 Db3:2 | Eb3:2 G3:2 | Bb3~A3:4'
    s.line('bones', 4, ta, 106)
    s.line('tuba', 4, ta, 100, shift=-12, tune=False)
    s.line('men', 12, tb, 108)
    s.line('men', 12, tb, 98, shift=-5, tune=False)
    s.line('bones', 12, tb, 96, shift=-12, tune=False)
    s.line('bones', 26, ta, 118, tune=False)
    s.line('bones', 26, ta, 108, shift=7, tune=False)
    s.line('tuba', 26, ta, 112, shift=-12, tune=False)
    s.line('men', 26, ta, 108, shift=12, tune=False)
    s.line('men', 34, 'A3:2 Bb3:2 | A3:4 | G3:2 Eb4:2 | D4~Ab3:4 | A3:2 D4:2 | F4~Db4:4 | Eb4:2 C4:2 | Eb4~D4:4', 120, tune=False)
    s.line('men', 34, 'A3:2 Bb3:2 | A3:4 | G3:2 Eb4:2 | D4~Ab3:4 | A3:2 D4:2 | F4~Db4:4 | Eb4:2 C4:2 | Eb4~D4:4', 112, shift=-12, tune=False)
    s.line('bones', 34, ta, 118, tune=False)
    s.line('tuba', 34, ta, 112, shift=-12, tune=False)
    # one figure, over and over: three steps and a turn, three steps and a turn
    for bar in list(range(0, 20)) + list(range(26, 42)):
        root = 38 + (s.at(bar * 4).bass - 38) % 12 - (12 if (s.at(bar * 4).bass - 38) % 12 > 6 else 0)
        loud = 90 if bar < 12 else 98 if bar < 20 else 110
        for i, (beat, up) in enumerate(((0, 0), (0.75, 0), (1.5, 0), (2, 1), (2.75, 0), (3.5, 6 if bar % 2 else 3))):
            hard = 14 if i in (0, 3) else 0
            s.note('saw', bar * 4 + beat, 0.5, root + 12 + up, loud - 6 + hard)
            s.note('cellos', bar * 4 + beat, 0.5, root + up, loud - 4 + hard)
            if i in (0, 3):
                s.note('hammer', bar * 4 + beat, 1.4, root - 12 + up, loud + 6)
                s.note('hammer', bar * 4 + beat, 1.4, root + up, loud)
        s.cut('door', bar * 4, 'impact_wood_heavy_00' + str(bar % 5), 0, 0.6, 0.62, 0, 0.001, 0.35, hp=70)
        s.cut('door', bar * 4 + 2, 'impact_metal_heavy_00' + str((bar + 2) % 5), 0, 0.5, 0.5, -5, 0.001, 0.3, hp=130)
        if bar % 2:
            s.cut('chain', bar * 4 + 3.5, 'impact_metal_light_00' + str(bar % 5), 0, 0.4, 0.55, 0, 0.001, 0.25, hp=300)
    s.bass('bass', 0, 20, 26, repeat=True, vel=90)
    s.bass('bass', 26, 16, 26, repeat=True, vel=100)
    s.pad('organ', 12, 8, 38, 57, vel=84)
    s.pad('organ', 34, 8, 38, 57, vel=104)
    s.hits('taiko', 0, 20, 0.25, k45='x..o..x.x..o..o.')
    s.hits('taiko', 26, 16, 0.25, k45='x..o..x.x.oo..xo')
    s.pulse('timpani', 4, 16, 0.5, 'x...x..o', 38, 88, 1.4)
    s.pulse('timpani', 26, 16, 0.5, 'x..xx..o', 38, 98, 1.4)
    # it stops, and turns its head
    for bar in (20, 22, 24):
        s.note('bell', bar * 4, 6, pitch('D3'), 98)
        s.note('taiko', bar * 4, 1.5, 41, 112)
        s.note('hammer', bar * 4, 4, pitch('D1'), 112)
        s.note('hammer', bar * 4, 4, pitch('Ab1'), 98)
    for beat, start in ((81.5, 66.3), (89.5, 68.0), (97, 66.3)):
        s.cut('breath', beat, 'grizzly_huff', start, 1.6, 0.5, 0, 0.4, 1.2, hp=90)
    for k, up in (('A4', 6), ('Bb4', 7), ('Eb5', 5)):
        s.note('shriek', 80, 23.6, pitch(k), 104, up)
    s.swell('shriek', 20, 6, 6, 40, 127)
    s.hits('timpani', 25, 1, 0.25, k38='--------oooooxxx')
    for bar in (7, 11, 29, 33, 37, 41):
        for beat in (2, 2.5, 3.5):
            for k in ('D3', 'Eb3', 'Ab3', 'Eb4'):
                s.note('shout', bar * 4 + beat, 0.5, pitch(k), 118)
    s.hits('kit', 26, 16, 0.5, k38='..o...oo', k36='x..x..x.')
    for bar in (4, 26, 34):
        s.note('kit', bar * 4, 2, 57, 84)
    return s, dict(wet=0.28, rt=2.6, dark=0.42, target=-17, tail=0.6)


PIECES = [hearth, candle, rows, nave, wheel, lots, below, stones, hands, given, kept]


def build(job):
    name, argv = job
    sys.argv = argv
    a = lib.options('')
    score, how = globals()[name]()
    n, odd = score.audit()
    x, stems = lib.mix(a, score, **how)
    lib.encode(a, x, a.out / 'music' / (score.name + '.mp3'))
    np.save(a.work / (score.name + '.npy'), x.astype(np.float32))
    step = 6 * lib.SR
    curve = [round(lib.loudness(x[i:i + step])) for i in range(0, len(x) - step // 2, step)]
    small = [round(lib.loudness(lib.highpass(x[i:i + step], 350, 4))) for i in range(0, len(x) - step // 2, step)]
    return dict(name=score.name, title=score.title, seconds=round(len(x) / lib.SR, 1), lufs=round(lib.loudness(x), 1), phone=round(lib.loudness(lib.highpass(x, 350, 4)) - lib.loudness(x), 1),
                peak=round(20 * np.log10(np.abs(x).max()), 1), checked=n, odd=odd, curve=curve, small=small, stems={k: round(v) for k, v in stems.items()},
                kb=(a.out / 'music' / (score.name + '.mp3')).stat().st_size // 1024)


if __name__ == '__main__':
    args = lib.options(__doc__)
    jobs = [(p.__name__, sys.argv) for p in PIECES if not args.only or p.__name__ in args.only]
    with ProcessPoolExecutor(min(3, len(jobs))) as pool:   # each piece needs a few GB of memory
        done = list(pool.map(build, jobs))
    (args.work / 'music.json').write_text(json.dumps(done, indent=1))
    for r in done:
        print(f"{r['name']:8s} {r['title']:20s} {r['seconds']:6.1f}s {r['lufs']:6.1f} LUFS  peak {r['peak']:5.1f}  on a phone {r['phone']:5.1f}  {r['kb']} KB  tune notes checked {r['checked']}, outside the chord {len(r['odd'])}")
        print('         every 6 s:', *r['curve'])
        print('        on a phone:', *r['small'])
        for o in r['odd']:
            print('         ', o)
