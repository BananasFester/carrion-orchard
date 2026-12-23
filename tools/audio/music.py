"""The music, written out note by note. Builds audio/music/*.mp3 (see README.md, "Rebuild the sound").

Notation: A4:1.5 is a note and its length in beats, r is a rest, | ends a bar. One tune runs through all of it
but the lullaby: A D E F, first heard in "Two Beds". It comes back in brass when the Miller draws his lots.
"""
import json
import sys
from concurrent.futures import ProcessPoolExecutor

import numpy as np

import lib
from lib import Score


def hearth():
    """The village. A ballad in D minor that keeps reaching for F major and falling back."""
    s = Score('hearth', 'Two Beds', 80, 3, 11)
    s.stem('recorder', 74, role=0, pan=-0.12, send=0.5)
    s.stem('violin', 40, role=0, pan=0.18, send=0.5)
    s.stem('whistle', 75, 24, role=-1, pan=-0.1, send=0.5)
    s.stem('solo', 42, role=0, pan=0.05, send=0.45)
    s.stem('second', 74, role=-6, pan=-0.3, send=0.5)
    s.stem('cello', 42, role=-6, pan=0.3, send=0.4)
    s.stem('harp', 46, role=-7, pan=-0.25, send=0.35)
    s.stem('strings', 49, role=-12, send=0.45)
    s.stem('bass', 43, role=-10, send=0.2)
    s.stem('celeste', 8, role=-12, pan=0.35, send=0.5)
    s.chords(0, 'Dm | C | Bb | A')
    s.chords(4, 'Dm | Dm | C | Am | Bb | F | Gm | A')
    s.chords(12, 'Dm | Dm | C | Am | Bb | F | Gm:1 A:2 | Dm')
    s.chords(20, 'F | C | Dm | Bb | Gm | F | Gm | A')
    s.chords(28, 'Dm | Bb | F | C | Gm | Dm/F | A7 | Dm')
    s.chords(36, 'Dm | Dm | C | Am | Bb | F | Gm:1 A:2 | Dm')
    s.chords(44, 'Gm | Dm/F | Bb | A | Dm | Dm')
    tune = 'A4:1 D5:1.5 E5:.5 | F5:1.5 E5:.5 D5:1 | E5:2 C5:1 | A4:3 | D5:1 F5:1.5 E5:.5 | C5:2 A4:1 | '
    s.line('recorder', 4, tune + 'Bb4:1.5 A4:.5 G4:1 | A4:3', 78)
    s.line('violin', 12, tune + 'Bb4:1 A4:1 C#5:1 | D5:3', 80)
    s.line('whistle', 20, 'C5:1 F5:1 G5:1 | G5:2 E5:1 | F5:1.5 E5:.5 D5:1 | D5:3 | Bb4:1 D5:1 G5:1 | A5:1.5 G5:.5 F5:1 | G5:1.5 F5:.5 D5:1 | E5:2 C#5:1', 84)
    s.line('solo', 28, 'D4:2 A3:1 | Bb3:1.5 C4:.5 D4:1 | C4:2 A3:1 | G3:2 E3:1 | Bb3:1 A3:1 G3:1 | A3:1.5 G3:.5 F3:1 | E3:1 G3:1 C#4:1 | D4:3', 84)
    s.line('violin', 36, tune + 'Bb4:1 A4:1 C#5:1 | D5:3', 92)
    s.below('second', 'violin', 36, 44, 'D E F G A Bb C')
    counter = 'F3:2 E3:1 | D3:2 F3:1 | G3:3 | E3:2 C3:1 | D3:2 F3:1 | A3:3 | G3:1 E3:2 | F3:2 A3:1'
    s.line('cello', 12, counter, 70, tune=False)
    s.line('cello', 36, counter, 80, tune=False)
    s.line('recorder', 44, 'Bb4:1 D5:1.5 C5:.5 | A4:3 | D5:1 F5:1.5 E5:.5 | E5:2 C#5:1 | D5:3 | r:3', 68)
    s.arp('harp', 0, 4, '0 2 4 . 3 .', 0.5, 50, 58)
    s.arp('harp', 4, 24, '0 2 3 5 4 3', 0.5, 50, 58)
    s.arp('harp', 28, 8, '0 2 4 3 . .', 0.5, 50, 54)
    s.arp('harp', 36, 8, '0 2 3 5 4 3', 0.5, 50, 66)
    s.arp('harp', 44, 5, '0 2 4 . 3 .', 0.5, 50, 52)
    s.arp('celeste', 36, 8, '. . . . 7 .', 0.5, 50, 58)
    s.arp('celeste', 44, 5, '. . 6 . . .', 0.5, 50, 48)
    s.pad('strings', 12, 38, 53, 70)
    s.bass('bass', 4, 46, 38)
    for name in ('recorder', 'violin', 'whistle', 'solo', 'cello', 'second'):
        s.breathe(name, 4, 46)
    s.swell('strings', 12, 8, 50, 80, 74)
    s.swell('strings', 20, 8, 74, 104, 84)
    s.swell('strings', 28, 8, 70, 78, 86)
    s.swell('strings', 36, 8, 92, 120, 100)
    s.swell('strings', 44, 6, 90, 50, 26)
    s.slow(46, 4, 58)
    return s, dict(wet=0.26, rt=2.2)


def candle():
    """The village, later. A lullaby for Elias on a music box."""
    s = Score('candle', 'One Candle', 66, 3, 12)
    s.stem('box', 10, role=0, pan=0.1, send=0.45)
    s.stem('clarinet', 71, role=0, pan=-0.15, send=0.45)
    s.stem('violin', 40, role=0, pan=0.2, send=0.5)
    s.stem('second', 71, role=-6, pan=-0.3, send=0.45)
    s.stem('high', 40, role=-10, pan=0.35, send=0.6)
    s.stem('guitar', 24, role=-7, pan=-0.25, send=0.3)
    s.stem('strings', 49, role=-12, send=0.5)
    s.stem('bass', 32, role=-10, send=0.15)
    s.chords(0, 'F | F')
    s.chords(2, 'F | C/E | Dm | Bb | F | Gm | C7 | F')
    s.chords(10, 'F | C/E | Dm | Bb | F | Gm | A7 | Dm')
    s.chords(18, 'Dm | Am | Bb | F | Gm | Dm/F | Bb | C7')
    s.chords(26, 'F | C/E | Dm | Bb | F | Gm | C7 | F')
    s.chords(34, 'Dm | Bb | F | C7 | F | F')
    tune = 'A4:1 C5:.5 F5:1.5 | E5:1 D5:.5 C5:1.5 | D5:1 E5:.5 F5:1 D5:.5 | D5:1.5 Bb4:1.5 | C5:1 A4:.5 C5:1 F5:.5 | D5:1 Bb4:.5 G4:1.5 | '
    s.line('box', 2, tune + 'G4:1 A4:.5 Bb4:1 G4:.5 | A4:3', 74)
    s.line('clarinet', 10, tune + 'G4:1 A4:.5 C#5:1 E5:.5 | D5:3', 78)
    s.line('violin', 18, 'F5:1.5 E5:1 D5:.5 | C5:1.5 A4:1.5 | D5:1 F5:.5 D5:1.5 | C5:1.5 A4:1.5 | Bb4:1 D5:.5 G5:1.5 | F5:1 E5:.5 D5:1.5 | D5:1 F5:.5 Bb4:1.5 | C5:1 Bb4:.5 G4:1.5', 84)
    s.line('box', 26, tune + 'G4:1 A4:.5 Bb4:1 G4:.5 | F4:3', 84)
    s.below('second', 'box', 26, 34, 'F G A Bb C D E')
    s.line('high', 26, 'F5:3 | G5:3 | A5:3 | F5:3 | A5:3 | G5:3 | E5:3 | F5:3', 60)
    s.line('box', 34, 'F5:1 E5:.5 D5:1.5 | D5:1.5 Bb4:1.5 | C5:1 A4:.5 F4:1.5 | G4:1 Bb4:.5 E4:1.5 | F4:3 | r:3', 62)
    s.arp('guitar', 0, 2, '0 2 3 4 3 2', 0.5, 41, 56)
    s.arp('guitar', 2, 32, '0 2 3 4 3 2', 0.5, 41, 60)
    s.arp('guitar', 34, 5, '0 2 3 . 4 .', 0.5, 41, 50)
    s.pad('strings', 10, 28, 53, 69)
    s.pulse('bass', 10, 24, 1.5, 'x o', 38, 60, 0.8)
    for name in ('clarinet', 'violin', 'second', 'high'):
        s.breathe(name, 10, 24)
    s.swell('strings', 10, 8, 40, 72, 66)
    s.swell('strings', 18, 8, 72, 108, 84)
    s.swell('strings', 26, 8, 84, 112, 92)
    s.swell('strings', 34, 4, 80, 26)
    s.slow(34, 5, 46)
    return s, dict(wet=0.28, rt=2.4, target=-19)


def rows():
    """The Near Orchard. Long gaps, a guitar that will not settle, and three knocks from below."""
    s = Score('rows', 'The Rotting Rows', 66, 4, 13)
    s.stem('horn', 69, role=0, pan=-0.15, send=0.55)
    s.stem('viola', 41, role=0, pan=0.2, send=0.5)
    s.stem('flute', 73, role=-4, pan=0.25, send=0.6)
    s.stem('second', 41, role=-7, pan=0.3, send=0.5)
    s.stem('guitar', 24, role=-7, pan=-0.2, send=0.4)
    s.stem('shiver', 44, role=-13, send=0.5)
    s.stem('strings', 49, role=-12, send=0.5)
    s.stem('bass', 43, role=-9, send=0.25)
    s.stem('knock', 115, role=-5, pan=0.05, send=0.7)
    s.stem('drum', 117, role=-8, send=0.6)
    s.stem('glint', 8, role=-13, pan=0.4, send=0.6)
    s.chords(0, 'Am | Am | F | E')
    s.chords(4, 'Am | F | Dm | E | Am | C | Dm | E')
    s.chords(12, 'A5 | A5 | Bb | A5')
    s.chords(16, 'Dm | Am | Bb | E | Dm | Am | Bb | E')
    s.chords(24, 'Am | F | Dm | E | Am | C | Dm:2 E:2 | Am')
    s.chords(32, 'F | Am/E | Bb | E | Am | A5')
    tune = 'E4:2 A4:1 B4:1 | C5:3 r:1 | A4:1.5 F4:.5 D4:2 | E4:3 r:1 | E5:2 D5:1 C5:1 | C5:1.5 B4:.5 G4:2 | '
    s.line('horn', 4, tune + 'F4:1 A4:1 D5:2 | B4:3 r:1', 78)
    s.line('viola', 16, 'F4:2 A4:2 | C5:3 B4:1 | Bb4:2 D5:2 | B4:3 G#4:1 | A4:2 D5:2 | E5:3 C5:1 | D5:2 F5:2 | E5:4', 82)
    s.line('horn', 24, tune + 'F4:1 A4:1 B4:1 G#4:1 | A4:4', 86)
    s.below('second', 'horn', 24, 32, 'A B C D E F G', steps=2)
    s.line('flute', 32, 'A4:1.5 C5:.5 A4:2 | E5:4 | D5:2 Bb4:2 | B4:2 G#4:2 | A4:4 | r:4', 66)
    s.arp('guitar', 0, 12, '0 2 3 4 5 4 3 2', 0.5, 45, 58)
    s.arp('guitar', 14, 2, '0 . 2 . 3 . 2 .', 0.5, 45, 48)
    s.arp('guitar', 16, 8, '0 2 3 5 4 5 3 2', 0.5, 45, 62)
    s.arp('guitar', 24, 8, '0 2 3 4 5 4 3 2', 0.5, 45, 66)
    s.arp('guitar', 32, 5, '0 2 3 . 4 . 3 .', 0.5, 45, 50)
    for bar in (12, 13, 15):   # somebody knocks
        s.hits('knock', bar, 1, 1, k50='xox.' if bar != 13 else 'x...')
        s.hits('drum', bar, 1, 1, k43='xox.' if bar != 13 else 'x...')
    s.pad('shiver', 11, 13, 57, 74, vel=60)
    s.pad('strings', 24, 13, 52, 69)
    s.bass('bass', 0, 38, 33)
    s.arp('glint', 4, 8, '. . . . . . 7 .', 0.5, 45, 52)
    s.arp('glint', 24, 13, '. . . . . . 7 .', 0.5, 45, 52)
    for name in ('horn', 'viola', 'flute', 'second'):
        s.breathe(name, 4, 34)
    s.swell('shiver', 11, 5, 20, 88, 60)
    s.swell('shiver', 16, 8, 60, 112, 40)
    s.swell('strings', 24, 8, 60, 110, 90)
    s.swell('strings', 32, 5, 84, 24)
    s.slow(34, 4, 50)
    return s, dict(wet=0.32, rt=2.7, target=-19)


def nave():
    """Hollow Chapel. A chant that keeps count, and a cello that knows what was counted."""
    s = Score('nave', 'The Count', 56, 4, 14)
    s.stem('choir', 52, role=0, send=0.6)
    s.stem('under', 53, role=-5, pan=-0.2, send=0.6)
    s.stem('cello', 42, role=1, pan=0.1, send=0.55)
    s.stem('violin', 40, role=-8, pan=0.3, send=0.6)
    s.stem('organ', 20, role=-13, send=0.5)
    s.stem('bell', 14, role=-6, pan=-0.1, send=0.7)
    s.stem('pulse', 45, role=-10, pan=0.15, send=0.4)
    s.stem('bass', 43, role=-9, send=0.3)
    s.chords(0, 'C5 | C5')
    s.chords(2, 'Cm | Ab | Bb | Gm | Cm | Ab | Fm | G')
    s.chords(10, 'Fm | Cm | Db | G | Fm | Cm | Db:2 G:2 | Cm')
    s.chords(18, 'Cm | Ab | Bb | Gm | Cm | Ab | Fm:2 G:2 | Cm')
    s.chords(26, 'Ab | Fm | Cm | C5')
    tune = 'C4:3 D4:1 | Eb4:2 C4:2 | D4:3 C4:1 | Bb3:4 | Eb4:2 F4:1 G4:1 | Ab4:2 G4:1 F4:1 | '
    s.line('choir', 2, tune + 'F4:2 Eb4:1 C4:1 | D4:4', 76)
    s.line('cello', 10, 'Ab3:1.5 G3:.5 F3:2 | G3:3 Eb3:1 | F3:1 Ab3:1 Db4:2 | B3:2 D4:2 | C4:1.5 Db4:.5 C4:1 Ab3:1 | G3:2 C4:2 | Db4:2 B3:2 | C4:4', 88)
    s.line('choir', 18, tune + 'F4:2 D4:1 B3:1 | C4:4', 92)
    s.below('under', 'choir', 18, 26, 'C D Eb F G Ab Bb', steps=3, vel=80)
    s.line('violin', 18, 'Eb5:4 | Eb5:4 | F5:4 | D5:4 | G5:4 | Eb5:4 | F5:2 D5:2 | Eb5:4', 64)
    s.line('choir', 26, 'C4:4 | F4:2 Ab4:2 | G4:4 | r:4', 66)
    for bar in (0, 2, 6, 10, 14, 18, 22, 26, 28):
        s.note('bell', bar * 4, 4, 60 if bar % 4 == 2 else 67, 84 if bar in (0, 18) else 66)
    s.pad('organ', 0, 30, 48, 67)
    s.pulse('pulse', 10, 8, 1, 'x o . o', 48, 70)
    s.bass('bass', 2, 27, 36)
    for name in ('choir', 'under', 'cello', 'violin'):
        s.breathe(name, 2, 28)
    s.swell('organ', 0, 10, 50, 90, 80)
    s.swell('organ', 10, 8, 70, 96, 80)
    s.swell('organ', 18, 8, 90, 120, 100)
    s.swell('organ', 26, 4, 90, 30)
    s.slow(26, 4, 46)
    return s, dict(wet=0.4, rt=3.6, target=-19, tail=4)


def wheel():
    """The Drowned Mill. Five beats to the bar: a water wheel with one paddle gone."""
    s = Score('wheel', 'The Stopped Wheel', 104, 5, 15)
    s.stem('clarinet', 71, role=0, pan=-0.15, send=0.45)
    s.stem('violin', 40, role=0, pan=0.18, send=0.5)
    s.stem('bassoon', 70, role=-6, pan=-0.3, send=0.4)
    s.stem('brass', 60, role=-4, pan=0.25, send=0.5)
    s.stem('choir', 52, role=-9, send=0.6)
    s.stem('pluck', 45, role=-6, pan=0.1, send=0.35)
    s.stem('drip', 8, role=-13, pan=0.4, send=0.7)
    s.stem('shiver', 44, role=-14, send=0.5)
    s.stem('strings', 49, role=-12, send=0.45)
    s.stem('bass', 43, role=-8, send=0.2)
    s.stem('wood', 48, role=-12, pan=-0.35, send=0.5, drums=True)
    s.stem('drum', 116, role=-10, send=0.4)
    s.chords(0, 'Gm | Gm | Gm | Gm')
    first, second = 'Gm | Gm | Eb | D | Gm | Cm | D7 | Gm', 'Eb | Bb | Cm | Gm | Eb | F | Cm:3 D:2 | Gm'
    s.chords(4, first)
    s.chords(12, second)
    s.chords(20, first)
    s.chords(28, second)
    s.chords(36, 'Eb | D | Gm | Gm')
    a = 'D4:2 G4:1 A4:1 Bb4:1 | Bb4:2 A4:1 G4:2 | G4:3 Bb4:2 | A4:3 F#4:2 | D5:2 C5:1 Bb4:1 A4:1 | G4:3 Eb4:2 | F#4:2 A4:1 C5:2 | Bb4:1 A4:1 G4:3'
    b = 'G4:2 Bb4:1 Eb5:2 | D5:3 Bb4:2 | C5:2 Eb5:1 D5:1 C5:1 | Bb4:3 D4:2 | Eb5:2 D5:1 Bb4:2 | C5:3 A4:2 | Eb5:2 C5:1 A4:1 F#4:1 | G4:5'
    s.line('clarinet', 4, a, 78)
    s.line('violin', 12, b, 80)
    s.line('clarinet', 20, a, 88)
    s.below('bassoon', 'clarinet', 20, 28, 'G A Bb C D Eb F', steps=5, vel=78)
    s.line('violin', 28, b, 98)
    s.line('brass', 28, b, 92, shift=-12, tune=False)
    s.line('clarinet', 36, 'G4:3 Eb4:2 | F#4:3 A4:2 | G4:5 | r:5', 64)
    s.arp('pluck', 0, 39, '0 . 2 . 3 . 1 . 2 .', 0.5, 43, 72, ring=1.2)
    s.arp('drip', 2, 37, '. . . 6 . . . . 7 .', 0.5, 43, 54)
    s.hits('wood', 1, 38, 0.5, k77='......x...', k76='.........-')
    s.pulse('drum', 4, 32, 1, 'x..o.', 41, 74)
    s.pad('shiver', 12, 8, 60, 76)
    s.pad('strings', 20, 18, 55, 72)
    s.pad('choir', 28, 8, 58, 74)
    s.bass('bass', 2, 36, 36, repeat=True)
    for name in ('clarinet', 'violin', 'bassoon', 'brass'):
        s.breathe(name, 4, 36)
    s.swell('shiver', 12, 8, 40, 100, 60)
    s.swell('strings', 20, 8, 50, 90, 90)
    s.swell('strings', 28, 8, 90, 122, 104)
    s.swell('strings', 36, 2, 80, 30)
    s.swell('choir', 28, 8, 70, 118, 90)
    s.slow(37, 2, 84)
    return s, dict(wet=0.27, rt=2.3)


def lots():
    """The Miller. The village tune, turned into a march."""
    s = Score('lots', 'Draw Your Lots', 138, 4, 16)
    s.stem('horns', 60, role=0, pan=-0.15, send=0.45)
    s.stem('low', 57, role=-6, pan=0.2, send=0.4)
    s.stem('choir', 52, role=-1, send=0.55)
    s.stem('violins', 48, role=-2, pan=0.2, send=0.45)
    s.stem('trumpet', 56, role=-5, pan=0.1, send=0.45)
    s.stem('saw', 48, role=-6, pan=-0.2, send=0.3)
    s.stem('cellos', 42, role=-8, pan=0.2, send=0.25)
    s.stem('timpani', 47, role=-7, send=0.45)
    s.stem('kit', 48, role=-12, send=0.45, drums=True)
    s.stem('knock', 115, role=-6, send=0.7)
    s.stem('bass', 43, role=-9, send=0.2)
    a, b = 'Dm | Bb | Gm | A | Dm | Bb | Eb | A', 'Gm | Dm | Eb | Dm | Gm | Bb | Eb:2 A:2 | Dm'
    s.chords(0, 'Dm | Dm | Eb | A')
    s.chords(4, a)
    s.chords(12, b)
    s.chords(20, a)
    s.chords(28, 'D5 | D5 | Eb | D5 | D5 | D5 | Eb | A')
    s.chords(36, b)
    s.chords(44, 'Dm | Eb | Dm | A')
    ta = 'A3:1.5 D4:1.5 E4:1 | F4:3 D4:1 | G4:2 Bb4:2 | A4:3 E4:1 | D4:1.5 F4:1.5 A4:1 | Bb4:2 F4:2 | G4:2 Eb4:2 | E4:2 C#4:2'
    tb = 'D5:2 Bb4:2 | A4:3 D5:1 | Eb5:2 G5:2 | F5:3 E5:1 | D5:1 G5:3 | F5:2 D5:2 | Eb5:2 C#5:2 | D5:4'
    s.line('horns', 4, ta, 92)
    s.line('choir', 12, tb, 92)
    s.line('violins', 12, tb, 78, tune=False)
    s.line('horns', 20, ta, 104)
    s.line('violins', 20, ta, 92, shift=12, tune=False)
    s.line('low', 20, ta, 92, shift=-12, tune=False)
    s.line('choir', 28, 'D4:4 | A4:4 | G4:4 | D4:4 | D4:4 | A4:4 | Bb4:4 | A4:4', 74)
    s.line('choir', 36, tb, 108)
    s.line('violins', 36, tb, 98, tune=False)
    s.line('trumpet', 36, tb, 96, tune=False)
    s.line('horns', 44, 'D4:4 | Eb4:4 | F4:4 | E4:4', 98)
    s.arp('saw', 0, 28, '0 0 3 0 2 0 1 0', 0.5, 50, 78, ring=0.8)
    s.arp('saw', 36, 12, '0 0 3 0 2 0 1 0', 0.5, 50, 88, ring=0.8)
    s.pulse('cellos', 4, 24, 0.5, 'x.xoo.xo', 38, 80)
    s.pulse('cellos', 36, 12, 0.5, 'x.xoo.xo', 38, 88)
    s.pulse('timpani', 0, 28, 0.5, 'x..x..x.', 38, 84, 1.4)
    s.pulse('timpani', 36, 12, 0.5, 'x..x..xo', 38, 94, 1.4)
    for bar in range(28, 36, 2):   # the same three knocks as in the orchard
        s.hits('knock', bar, 1, 1, k50='xxx.')
        s.hits('kit', bar, 1, 1, k36='xxx.')
    s.hits('kit', 12, 8, 0.5, k38='..-...-o', k36='x...x...')
    s.hits('kit', 20, 8, 0.5, k38='..o...oo', k36='x..x..x.')
    s.hits('kit', 36, 11, 0.5, k38='..o.o.oo', k36='x..x..x.')
    s.hits('kit', 47, 1, 0.25, k38='--------ooooxxxx')
    for bar in (4, 12, 20, 36, 40, 44):
        s.note('kit', bar * 4, 2, 57, 84)
    s.bass('bass', 0, 48, 33, repeat=True)
    s.swell('horns', 4, 8, 90, 120, 100)
    s.swell('horns', 20, 8, 100, 126, 110)
    s.swell('choir', 28, 8, 50, 90, 112)
    return s, dict(wet=0.22, rt=1.9, target=-17, tail=0.6)


PIECES = [hearth, candle, rows, nave, wheel, lots]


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
    return dict(name=score.name, title=score.title, seconds=round(len(x) / lib.SR, 1), lufs=round(lib.loudness(x), 1),
                peak=round(20 * np.log10(np.abs(x).max()), 1), checked=n, odd=odd, curve=curve, stems={k: round(v) for k, v in stems.items()},
                kb=(a.out / 'music' / (score.name + '.mp3')).stat().st_size // 1024)


if __name__ == '__main__':
    args = lib.options(__doc__)
    jobs = [(p.__name__, sys.argv) for p in PIECES if not args.only or p.__name__ in args.only]
    with ProcessPoolExecutor(min(3, len(jobs))) as pool:   # each piece needs a few GB of memory
        done = list(pool.map(build, jobs))
    (args.work / 'music.json').write_text(json.dumps(done, indent=1))
    for r in done:
        print(f"{r['name']:8s} {r['title']:20s} {r['seconds']:6.1f}s {r['lufs']:6.1f} LUFS  peak {r['peak']:5.1f}  {r['kb']} KB  tune notes checked {r['checked']}, outside the chord {len(r['odd'])}")
        print('         every 6 s:', *r['curve'])
        for o in r['odd']:
            print('         ', o)
