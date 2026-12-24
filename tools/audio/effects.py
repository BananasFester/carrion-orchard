"""Every sound effect, cut and layered from real recordings. Builds audio/sfx.json and audio/loops/*.mp3.

A sound is a list of versions, and a version is a list of layers. The game picks a version at random, so nothing
that happens often sounds the same twice. The dead are voiced by bison, bears, a fox and an elk.
"""
import base64
import json
import tempfile
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

import numpy as np
from scipy import signal

import lib
from lib import SR, Score, db, loudest


def L(name, level=0, at=0.0, speed=1.0, cut=None, hp=110, lp=None, into=0.002, out=0.04, back=False):
    """One layer. level in dB, at in seconds, cut=(start, length) in the recording, speed also moves the pitch."""
    return dict(name=name, level=level, at=at, speed=speed, cut=cut, hp=hp, lp=lp, into=into, out=out, back=back)


def far(*layers, wet=1.0, rt=2.6):
    """The same layers, heard from a long way off."""
    return dict(layers=layers, wet=wet, rt=rt)


slice1, slice2 = dict(cut=(0.165, 0.2)), dict(cut=(0.2, 0.17))   # only the rush of air, so the peak lands with the blow
pops = [(3.94, 0.12), (4.12, 0.1), (4.27, 0.12), (4.46, 0.12), (4.66, 0.14), (4.84, 0.12)]   # a bear clacking its jaws


def rattle(level=0, at=0.0, speed=1.0, n=6, gap=0.07):
    return [L('grizzly_huff', level - (i % 2) * 3, at + i * gap, speed * (1 + 0.06 * (i % 3)), cut=pops[i % 6], hp=260) for i in range(n)]


SOUNDS = {
    # ---- the carver ----
    'swing': [[L('cloth_1', 0, speed=1.4, cut=(0.11, 0.2), hp=350), L('knife_slice', -7, speed=v, hp=900, **slice1)] for v in (0.82, 0.9, 1.0)]
    + [[L('cloth_3', 0, speed=1.4, cut=(0.02, 0.24), hp=350), L('knife_slice_2', -8, speed=0.85, hp=900, **slice2)]],
    'heave': [[L('cloth_4', 0, speed=0.85, cut=(0.0, 0.2), hp=200), L('knife_slice_2', -4, 0.02, v, hp=450, **slice2), L('cloth_1', -7, 0.03, 0.8, cut=(0.11, 0.2), hp=250)] for v in (0.5, 0.56, 0.63)],
    'hit': [[L('chop', 0, speed=v), L(f'impact_punch_medium_00{i}', -3, speed=1.6), L(f'impact_wood_light_00{i}', -11, speed=1.2)]
            for i, v in enumerate((1.05, 1.18, 0.95, 1.12))],
    'carve': [[L('chop', 0, speed=v), L(f'impact_punch_heavy_00{i}', -2, speed=1.5), L('bighorn', -5, 0.02, 1.15, cut=(5.115, 0.2), hp=300, out=0.12),
               L('knife_slice_2', -10, speed=0.9, hp=900, **slice2), L('bison_eating', -13, 0.05, cut=(24.36, 0.26), hp=600)] for i, v in enumerate((0.78, 0.86, 0.72, 0.92))],
    'crack': [[L('bighorn', 0, speed=v, cut=(5.115, 0.26), hp=350, out=0.16), L('grizzly_huff', -5, 0.03, 1.1, cut=pops[i], hp=300),
               L(f'impact_wood_medium_00{i}', -7, speed=1.8)] for i, v in enumerate((1.25, 1.45, 1.1))],
    'lunge': [[L('cloth_4', 0, speed=0.9, cut=(0.0, 0.2), hp=220), L('draw_knife_2', -6, cut=(0.06, 0.3), hp=700), L('knife_slice', -2, 0.05, v, hp=450, **slice1)] for v in (0.6, 0.68)],
    'hurt': [[L(f'impact_punch_heavy_00{i}', 0, speed=1.45), L(f'impact_soft_heavy_00{i}', -4, speed=1.7), L('chop', -6, 0.01, 0.62), L('cloth_2', -13, 0.03, hp=400)] for i in (0, 2, 4)],
    'step': [[L(f'footstep_grass_00{i}', 0, hp=260), L(f'footstep_snow_00{i}', -9, hp=500)] for i in range(5)],
    'snow': [[L(f'footstep_snow_00{i}', 0, speed=0.92, hp=240), L(f'footstep_snow_00{(i + 2) % 5}', -7, 0.03, 0.7, hp=200), L(f'footstep_grass_00{i}', -14, speed=0.7, hp=180)] for i in range(5)],
    'stone': [[L(f'footstep_concrete_00{i}', 0, hp=260), L(f'footstep_{i}', -6, hp=300)] for i in range(5)],
    'drink': [[L('impact_glass_light_002', -7, speed=0.85), L('stream_muir', 0, 0.1, 1.7, cut=(1.2, 0.95), hp=260, into=0.03, out=0.2), L('cloth_2', -14, 0.55, hp=400)]],
    # ---- hands ----
    'grab': [[L('handle_small_leather', 0, speed=1.3, hp=260)], [L('handle_small_leather_2', 0, speed=1.25, hp=260)], [L('cloth_2', 0, speed=1.6, hp=300)]],
    'clack': [[L(f'impact_wood_light_00{i}', 0, speed=v, hp=300), L(f'impact_wood_light_00{i + 2}', -5, 0.055, v * 1.1, hp=300)] for i, v in enumerate((1.25, 1.4, 1.1))],
    'coin': [[L('handle_coins', 0, speed=v, cut=(0.0, 0.42), out=0.12)] for v in (1.0, 1.1)] + [[L('handle_coins_2', 0)]],
    'page': [[L('book_flip_1')], [L('book_flip_2')], [L('book_flip_3')]],
    'put': [[L('book_close', 0, hp=160), L('book_place_1', -4, 0.05)]],
    'equip': [[L('cloth_belt_2', 0, hp=260), L('metal_latch', -9, 0.16)], [L('belt_handle_1', 0, hp=260), L('drop_leather', -4, 0.12, hp=200)]],
    'blade': [[L('draw_knife_1', 0, hp=400), L('impact_metal_light_001', -17, 0.12, 1.3)], [L('draw_knife_3', 0, hp=400), L('impact_metal_light_003', -17, 0.1, 1.2)]],
    'off': [[L('cloth_3', 0, hp=260), L('drop_leather', -3, 0.1, hp=200)]],
    'tap': [[L('impact_wood_light_002', 0, speed=1.9, cut=(0, 0.12), hp=400), L('handle_small_leather', -6, speed=1.7, cut=(0, 0.12), hp=500)]],
    'pluck': [[L('metal_click', 0, speed=1.1, hp=500), L('drop_leather', -4, 0.03, 1.3, hp=250)]],
    # ---- opening, digging, building ----
    'open': [[L('metal_latch', 0), L('creak_1', -2, 0.12, 0.95), L('impact_wood_medium_002', -5, 0.52, 1.3)], [L('metal_click', -2), L('creak_2', -2, 0.1, 1.05), L('impact_wood_medium_004', -5, 0.6, 1.25)]],
    'pry': [[L('creak_2', 0, speed=0.8), L('split_logs', -7, 0.5, cut=(2.68, 0.4), hp=250, out=0.2), L('impact_plank_medium_001', -4, 0.72, 1.3)]],
    'gate': [[L('creak_3', 0, speed=0.55, hp=160), L('door_open_2', -3, 0.08, 0.8), L('impact_metal_medium_002', -15, 0.3, 0.8)]],
    'locked': [[L('impact_wood_medium_001', 0, speed=1.1), L('impact_metal_light_002', -8, 0.02), L('impact_wood_medium_003', -3, 0.17, 1.15), L('impact_metal_light_000', -10, 0.19)]],
    'dig': [[L(f'footstep_grass_00{i}', 0, speed=0.72, hp=170), L(f'footstep_snow_00{i}', -2, 0.02, 0.8, hp=300), L('bison_eating', -8, 0.05, cut=c, hp=500, out=0.1)] for i, c in enumerate(((24.36, 0.28), (38.97, 0.32), (17.88, 0.28)))],
    'chop': [[L('chop_kindling', 0, cut=(t, 0.3), hp=130, out=0.2)] for t in (3.115, 6.375, 11.795, 17.685)],
    'mine': [[L(f'impact_mining_00{i}', 0, speed=1.5, hp=250), L('impact_generic_light_001', -6, 0.02, 0.8, hp=400)] for i in (0, 2, 4)],
    'snap': [[L('split_logs', 0, cut=(2.345, 0.75), hp=150, out=0.3)]],
    'rubble': [[L('impact_mining_001', 0, speed=1.1, hp=160), L('impact_mining_003', -3, 0.09, 1.3, hp=200), L('footstep_snow_002', -6, 0.16, 0.7, hp=300), L('impact_mining_004', -6, 0.2, 1.6, hp=250)]],
    'place': [[L('impact_plank_medium_001', 0, speed=1.35, hp=220), L('chop_kindling', -5, 0.0, 0.8, cut=(4.0, 0.2), hp=300, out=0.1), L('impact_wood_heavy_002', -7, 0.04, 2.0, hp=160), L('impact_wood_light_003', -6, 0.2, 1.2), L('impact_wood_light_001', -8, 0.31, 1.3)]],
    'apart': [[L('impact_plank_medium_003', 0, speed=1.3, hp=220), L('impact_wood_medium_002', -3, 0.1, 1.2), L('impact_plank_medium_000', -5, 0.22, 1.4), L('impact_wood_light_004', -9, 0.36, 1.1)]],
    'thud': [[L(f'impact_soft_heavy_00{i}', 0, speed=1.2, hp=70), L('bighorn', -2, 0.0, 0.62, cut=(5.115, 0.6), hp=110, out=0.4), L('impact_wood_heavy_001', -3, speed=1.3, hp=90),
              L('avalanche', -10, 0.04, cut=(0.6, 0.9), hp=120, out=0.7)] for i in (0, 3)],
    'knock': [[L('impact_wood_heavy_003', -6, t, 1.9, hp=150) for t in (0, 0.44, 0.88)] + [L('impact_plank_medium_002', 0, t, 1.5, hp=300) for t in (0, 0.44, 0.88)] + [L('impact_wood_light_000', -5, t, 0.9, hp=300) for t in (0, 0.44, 0.88)]],
    'anvil': [[L(f'impact_metal_heavy_00{i}', 0, speed=v, hp=200), L(f'impact_metal_light_00{i}', -8, speed=0.8, hp=400), L(f'impact_metal_heavy_00{i}', -7, 0.24, v * 1.05, hp=250)] for i, v in ((0, 1.1), (2, 1.0), (3, 1.15))],
    # ---- the dead ----
    'rise': [[L('footstep_grass_001', -4, speed=0.6, hp=150), L('footstep_snow_003', -5, 0.12, 0.6, hp=250), L('impact_mining_002', -9, 0.05, 1.0, hp=200),
              L(src, 0, 0.12, v, cut=c, hp=240, lp=3400, into=0.12, out=0.45)] for src, c, v in (('bison_long', (20.45, 1.15), 0.95), ('bison_long', (23.05, 1.3), 1.0), ('bison_bellow', (1.62, 1.15), 0.72))],
    'notice': [[L('grizzly_huff', 0, speed=v, cut=c, hp=250, into=0.03, out=0.2)] for c, v in (((5.86, 0.56), 0.85), ((54.5, 0.62), 0.9), ((64.55, 0.42), 0.8))],
    'groan': [[L('bison_long', 0, speed=1.05, cut=(26.2, 0.75), hp=250, into=0.05, out=0.3), L('grizzly_huff', -6, speed=1.3, cut=(41.3, 0.8), hp=200, into=0.05, out=0.3)],
              [L('bison_long', 0, speed=1.2, cut=(23.1, 0.75), hp=250, into=0.05, out=0.3), L('grizzly_huff', -7, speed=1.4, cut=(16.5, 0.8), hp=200, into=0.05, out=0.3)],
              [L('bison_long', 0, speed=1.1, cut=(20.5, 0.7), hp=250, into=0.05, out=0.3), L('grizzly_huff', -6, speed=1.2, cut=(43.0, 0.8), hp=200, into=0.05, out=0.3)]],
    'snarl': [[L('redfox', 0, speed=v, cut=c, hp=250, out=0.2), L('grizzly_huff', -6, speed=1.1, cut=(33.05, 0.42), hp=300, into=0.04, out=0.2)] for c, v in (((0.67, 0.42), 0.72), ((2.4, 0.34), 0.68), ((4.25, 0.36), 0.76))],
    'roar': [[L('bison_bellow', 0, speed=v, cut=(1.62, 1.32), hp=90, into=0.04, out=0.4), L('grizzly_huff', -4, 0.05, 0.9, cut=c, hp=160, into=0.06, out=0.4)] for v, c in ((0.72, (66.3, 1.3)), (0.8, (68.0, 1.3)))],
    'moan': [[L('bison_long', 0, speed=v, cut=c, hp=230, lp=3800, into=0.02, out=0.45), L('grizzly_huff', -9, 0.03, 0.8, cut=(55.7, 0.5), hp=300, out=0.3)]
             for c, v in (((23.75, 0.8), 0.86), ((27.1, 0.85), 0.92), ((20.7, 0.8), 0.8))],
    'cast': [[L('impact_glass_medium_001', -3, speed=v, back=True, hp=300), L('redfox', -6, 0.1, 0.5, cut=(7.64, 0.5), hp=300, into=0.15, out=0.3), L('cloth_4', -8, speed=0.7, hp=400)] for v in (0.8, 0.9)],
    'bolt': [[L('impact_glass_light_003', 0, speed=v, hp=400), L('fire_near', -4, cut=(47.58, 0.2), hp=350, out=0.14)] for v in (1.0, 1.2)],
    'scream': [far(L('elk_2', 0, speed=0.78, cut=(2.0, 3.0), hp=200, into=0.05, out=0.5), L('redfox', -4, 0.35, 0.62, cut=(0.67, 0.6), hp=250, out=0.3), wet=0.3, rt=1.8)],
    'miller': [far(L('elk_2', 0, speed=0.5, cut=(2.0, 3.0), hp=90, into=0.1, out=1.2), L('bison_bellow', 0, 0.3, 0.5, cut=(1.62, 1.32), hp=80, into=0.08, out=0.6), L('grizzly_huff', -3, 0.5, 0.7, cut=(66.3, 3.0), hp=110, into=0.2, out=1.2), wet=0.3, rt=2.2)],
    # ---- the ones that wait ----
    'creak': [[L('creak_1', 0, speed=v), L('cloth_3', -9, 0.1, 0.7, hp=300), L('footstep_grass_001', -8, 0.25, 0.6, hp=220)] for v in (0.62, 0.74)] + [[L('creak_2', 0, speed=0.7), L('footstep_grass_004', -8, 0.3, 0.6, hp=220)]],
    'scratch': [[L('bison_eating', -i * 2, at, 0.95 + i * 0.08, cut=c, hp=700, out=0.06) for i, (at, c) in enumerate(((0, (24.36, 0.2)), (0.16, (38.97, 0.2)), (0.4, (17.88, 0.24))))] + [L(f'impact_wood_light_00{n}', -9, 0.41, 0.8, hp=300)] for n in (1, 3)],
    'burrow': [[L('avalanche', -2, speed=1.15, cut=(t, 0.55), hp=140, into=0.05, out=0.35), L(f'footstep_snow_00{i}', 0, 0.02, 0.6, hp=220), L(f'footstep_grass_00{i}', -3, 0.14, 0.55, hp=160)] for i, t in enumerate((0.6, 1.4, 2.3))],
    'howl': [far(L('elk_2', 0, speed=0.62, cut=(2.0, 3.0), hp=180, into=0.4, out=1.4), L('redfox', -3, 0.5, 0.4, cut=(0.65, 0.75), hp=180, into=0.1, out=0.6), L('bison_bellow', -5, 0.3, 0.55, cut=(1.62, 1.32), hp=120, into=0.2, out=0.8), wet=1.1, rt=3.6),
             far(L('elk_2', 0, speed=0.5, cut=(12.7, 2.4), hp=180, into=0.5, out=1.4), L('redfox', -2, 1.0, 0.34, cut=(7.62, 0.6), hp=180, into=0.1, out=0.6), wet=1.1, rt=3.6)],
    # ---- what the carver learns ----
    'spin': [[L('cloth_4', 0, speed=0.8, cut=(0.0, 0.2), hp=220), L('knife_slice_2', -2, 0.0, 0.6, hp=450, **slice2), L('knife_slice', -2, 0.17, 0.66, hp=450, **slice1), L('knife_slice_2', -2, 0.36, 0.55, hp=450, **slice2), L('cloth_1', -4, 0.2, 0.9, cut=(0.11, 0.2), hp=300)]],
    'splinter': [rattle(-3, 0, 1.25, 4, 0.045) + [L('bighorn', -3, 0.1, 1.5, cut=(5.115, 0.2), hp=450, out=0.12)] + [L('knife_slice', -4, 0.1 + i * 0.035, 1.0 + i * 0.12, hp=900, **slice1) for i in range(4)]],
    'flare': [[L('cloth_4', -3, speed=0.6, back=True, hp=300), L('fire_near', 0, 0.16, 1.1, cut=(21.5, 1.3), hp=420, into=0.02, out=1.0), L('impact_glass_light_000', -6, 0.16, 1.2), L('impact_glass_light_004', -9, 0.24, 1.5)]],
    'oil': [[L('impact_glass_heavy_002', 0, speed=1.1), L('fire_near', -1, 0.1, 0.95, cut=(37.4, 1.5), hp=350, into=0.05, out=1.0), L('cloth_4', -5, 0.08, 0.6, hp=250)]],
    'hands': [[L('avalanche', 0, speed=0.9, cut=(0.58, 1.3), hp=130, out=0.9), L('footstep_snow_001', -3, 0.0, 0.65, hp=250), L('footstep_snow_004', -4, 0.14, 0.7, hp=250), L('footstep_grass_003', -4, 0.27, 0.6, hp=180),
               L('bison_long', -3, 0.15, 0.68, cut=(26.2, 1.3), hp=130, into=0.15, out=0.7)] + rattle(-8, 0.2, 0.9, 5, 0.1)],
    'ward': [rattle(0, 0, 1.0, 9, 0.055) + [L(f'impact_wood_light_00{i}', -5, 0.03 + i * 0.09, 1.1 + i * 0.12, hp=300) for i in range(5)]],
    'block': [[L(f'impact_wood_medium_00{i}', 0, speed=1.7, hp=200), L('bighorn', -4, speed=1.5, cut=(5.115, 0.2), hp=400, out=0.12), L('grizzly_huff', -7, 0.04, 1.2, cut=pops[i], hp=300)] for i in (0, 3)],
    'shatter': [[L(f'impact_wood_light_00{i}', -2 - i, i * 0.07, 1.5 - i * 0.1, hp=300) for i in range(5)] + [L('impact_glass_light_001', -8, 0.0, 0.8), L('bighorn', -4, cut=(5.115, 0.25), hp=350, out=0.15)]],
    # ---- far away, in the quiet ----
    'crow': [far(L('crow', 0, cut=c, hp=600, into=0.03, out=0.12), wet=0.35, rt=2.2) for c in ((11.22, 1.42), (41.54, 1.4), (81.3, 1.25), (113.7, 1.3))],
    'raven': [far(L('raven_yell', 0, cut=c, hp=500, into=0.03, out=0.12), wet=0.35, rt=2.2) for c in ((3.88, 2.15), (6.55, 1.15))],
    'fox': [far(L('redfox', 0, speed=v, cut=c, hp=400, into=0.02, out=0.3), wet=1.3, rt=3.2) for c, v in (((7.62, 0.6), 0.9), ((0.65, 0.75), 0.84))],
    'elk': [far(L('elk_2', 0, speed=0.82, cut=(12.7, 3.6), hp=300, into=0.1, out=0.6), wet=1.4, rt=3.6)],
    'timber': [far(L(n, 0, speed=v, hp=240, out=0.2), wet=0.8, rt=2.4) for n, v in (('creak_1', 0.55), ('creak_2', 0.6), ('creak_3', 0.45))],
    'knocks': [far(*[L('impact_wood_heavy_003', -5, t, 1.8, hp=170) for t in (0, 0.5, 1.0)], *[L('impact_plank_medium_002', 0, t, 1.4, hp=300) for t in (0, 0.5, 1.0)], wet=1.3, rt=3.4)],
}


# ---------- musical cues ----------
# The same voices as the music, and just as grim. Good news is an open fifth and a bell, never a cheerful chord
def cue(name, bpm=92, beats=4):
    s = Score(name, name, bpm, beats, 5)
    s.stem('strung', 15, role=0, pan=-0.15, send=0.45, lp=4200)
    s.stem('bell', 14, 8, role=-3, pan=0.1, send=0.8, slow=2)
    s.stem('small', 14, 8, role=-6, pan=0.2, send=0.7)
    s.stem('box', 10, role=-3, pan=0.15, send=0.5, drift=14)
    s.stem('cello', 42, role=0, pan=0.08, send=0.5, sing=0.4, wail=40)
    s.stem('men', 52, role=-2, send=0.65, slow=2, sing=0.3, lp=2200)
    s.stem('hum', 53, role=-4, pan=-0.2, send=0.6, sing=0.4, lp=1800)
    s.stem('low', 49, role=-7, send=0.45, slow=2, grit=0.25)
    s.stem('bass', 43, role=-7, send=0.3, grit=0.4)
    s.stem('bones', 57, role=0, pan=0.1, send=0.5, sing=0.2, grit=0.12)
    s.stem('shiver', 44, role=-4, pan=0.15, send=0.5, lp=4500)
    s.stem('ghost', 0, role=-3, pan=-0.2, send=0.7, back=True, lp=2600)
    s.stem('thud', 0, role=-3, send=0.5, slow=2, grit=0.45)
    s.stem('timpani', 47, role=-4, send=0.4, grit=0.3, lp=1800)
    s.stem('heart', 116, 8, role=-3, send=0.2, grit=0.7, lp=1100)
    s.stem('wood', 115, role=-2, send=0.4)
    return s


def run(s, stem, keys, step=0.08, at=0.0, vel=70, ring=2.0):
    for i, k in enumerate(keys.split()):
        s.note(stem, at + i * step, ring, lib.pitch(k), min(120, vel + i * 2))


def held(s, stem, keys, at, length, vel, slide=0):
    for k in keys.split():
        s.note(stem, at, length, lib.pitch(k), vel, slide)


def cues():
    out = {}

    def add(s, **how):
        out[s.name] = (s, {'wet': 0.32, 'rt': 2.4, 'tail': 1.6, 'master': False, 'dark': 0.38, **how})
    s = cue('find1'); run(s, 'strung', 'D3 A3 D4', 0.2, vel=84); s.note('small', 0.4, 2, lib.pitch('A3'), 60); add(s, tail=1.2)
    s = cue('find2'); run(s, 'strung', 'D3 A3 Eb4 D4', 0.24, vel=84); held(s, 'hum', 'D3 A3', 0.5, 2.2, 76); s.note('small', 0.72, 2, lib.pitch('D4'), 74); add(s)
    s = cue('find3', 84)   # a relic. Somebody was buried with it
    s.line('bones', 0, 'A2:.5 D3:.75 Eb3:.75 F3:2 | D3:4', 96); held(s, 'men', 'D3 A3', 1.9, 6, 92); held(s, 'low', 'D2 A2 Eb3', 0, 4, 80); held(s, 'low', 'D2 A2 D3', 4, 4, 84)
    s.note('bell', 0, 4, lib.pitch('D3'), 90); s.note('bell', 4, 4, lib.pitch('D3'), 78); s.note('thud', 0, 3, lib.pitch('D1'), 96); add(s, tail=2.2)
    s = cue('level', 88)   # what the ground taught you
    s.line('cello', 0, 'A2:.5 D3:.5 Eb3:.5 F3:.5 A3:2 | A3:3 r:1', 96); held(s, 'men', 'D3 A3', 2, 4.5, 100); held(s, 'men', 'F3', 4, 2.5, 88); held(s, 'low', 'D2 A2 F3', 2, 4.5, 90)
    s.note('timpani', 0, 1, lib.pitch('D2'), 96); s.note('timpani', 2, 2, lib.pitch('D2'), 118); s.note('thud', 2, 4, lib.pitch('D1'), 110); s.note('bell', 2, 4, lib.pitch('D3'), 92); add(s, tail=2.0)
    s = cue('learn', 96); held(s, 'ghost', 'D3 A3', 0, 1, 90); held(s, 'hum', 'D3 F3 A3', 1, 2.6, 86); s.note('bell', 1, 3, lib.pitch('A3'), 82); s.note('thud', 1, 2, lib.pitch('D2'), 74); add(s)
    s = cue('ready', 120); s.line('strung', 0, 'D4:.25 A4:.75 r:3', 70); add(s, wet=0.2, tail=0.5)
    s = cue('discover', 66)   # a new place, and it was here first
    s.line('cello', 0, 'A2:1 D3:1.5 Eb3~D3:1.5 | D3:3 r:1', 86); held(s, 'hum', 'D3 Eb3', 1, 3, 70); held(s, 'low', 'D2 A2 Eb3', 0, 6.5, 76); held(s, 'bass', 'D2', 0, 6.5, 80)
    s.note('bell', 2.5, 4, lib.pitch('D3'), 74); held(s, 'ghost', 'D2 Ab2', 0.5, 2, 84); add(s, tail=2.2)
    s = cue('home', 66, 3)   # the burial song. They had begun it already
    s.line('men', 0, 'A2:1 D3:1.5 Eb3:.5 | F3:1.5 Eb3:.5 D3:1 | D3:3', 92); s.line('cello', 0, 'r:3 | A3~Ab3:3 | A3:3', 78)
    held(s, 'low', 'D2 A2', 0, 9, 74); held(s, 'bass', 'D2', 0, 9, 78)
    for at in (0, 3, 6):
        s.note('bell', at, 3, lib.pitch('D3'), 84); s.note('heart', at, 1, 38, 92)
    add(s, tail=2.2)
    s = cue('death', 54); s.line('cello', 0, 'F3~Eb3:1.5 D3:1.5 r:1 | Eb3~A2:4', 92)
    held(s, 'men', 'D3 A3', 0, 4, 84, -1); held(s, 'men', 'C#3 G#3', 4, 4, 80, -7); held(s, 'low', 'D2 A2 Eb3', 0, 7, 84)
    s.note('bell', 0, 4, lib.pitch('D3'), 96); s.note('bell', 4, 4, lib.pitch('D3'), 80); s.note('thud', 0, 4, lib.pitch('D1'), 116)
    for at, v in ((0.9, 110), (1.2, 86), (2.2, 100), (2.5, 78), (3.8, 90), (4.2, 66), (6.0, 80)):   # and then it does not
        s.note('heart', at, 0.6, 36, v)
    add(s, tail=2.6)
    s = cue('down', 80)   # the Miller is still. The only time the tune gets home, and it finds nobody there
    s.line('bones', 0, 'A2:.5 D3:.5 Eb3:1 F3:2 | Eb3:1 D3:3', 114); s.line('bones', 0, 'A2:.5 D3:.5 Eb3:1 F3:2 | Eb3:1 D3:3', 104, shift=-12)
    held(s, 'men', 'D3 A3 F4', 2, 2, 108); held(s, 'men', 'D3 A3 D4', 5, 3, 112); held(s, 'low', 'D2 A2 Eb3', 0, 5, 100); held(s, 'low', 'D2 A2', 5, 3, 104)
    s.hits('timpani', 0, 1, 0.25, k38='x..o....--oooxxx'); s.note('timpani', 5, 3, lib.pitch('D2'), 118); s.note('thud', 5, 3, lib.pitch('D1'), 118)
    s.note('bell', 0, 4, lib.pitch('D3'), 92); s.note('bell', 5, 4, lib.pitch('D3'), 104); add(s, tail=2.8)
    s = cue('built', 100); s.note('wood', 0, .3, 52, 100); s.note('wood', .5, .3, 52, 90); run(s, 'strung', 'D3 A3', 0.12, 1, 86); s.note('small', 1, 2.4, lib.pitch('D4'), 66); add(s)
    s = cue('bell', 60); s.note('bell', 0, 4, lib.pitch('D3'), 96); add(s, wet=0.4, rt=3.0)
    s = cue('toll', 60); s.note('bell', 0, 4, lib.pitch('A2'), 104); s.note('bell', 0, 4, lib.pitch('A#2'), 74); held(s, 'low', 'A1', 0, 3, 80); add(s, wet=0.45, rt=3.4)
    s = cue('pray', 66); held(s, 'men', 'D3 A3', 0, 3.4, 92); held(s, 'hum', 'Eb4', 0.4, 1.5, 70, -1); s.note('bell', 0, 3, lib.pitch('A3'), 70); held(s, 'low', 'D2', 0, 3.4, 70); add(s, wet=0.45, rt=3.4)
    s = cue('key', 80); held(s, 'ghost', 'D3 Ab3', 0, 1, 92); s.line('strung', 0, 'r:1 A3:.5 Eb4:.5 D4:2', 88); s.note('bell', 1, 3, lib.pitch('Ab3'), 70); s.note('thud', 1, 3, lib.pitch('D2'), 92); add(s)
    s = cue('horn', 60)   # one long note from the wall, for whoever is still down there. It used to mean: come home
    s.stem('horn', 60, role=0, pan=-0.05, send=0.7, slow=2, sing=0.3, grit=0.1, lp=3200); s.stem('far', 69, role=-9, pan=0.25, send=1.0, slow=2, sing=0.4, drift=10, lp=2000)
    held(s, 'horn', 'D3', 0, 4.2, 110, -1); held(s, 'bones', 'D3', 0.1, 3.6, 78, -1); held(s, 'far', 'A3', 2.4, 3.2, 84, -1); held(s, 'low', 'D2 Eb3', 0.4, 5, 72); s.note('bell', 4.4, 3, lib.pitch('D3'), 62); add(s, wet=0.42, rt=3.6, tail=2.2)
    s = cue('no', 120); s.line('wood', 0, 'G4:.35 D4:3.65', 92); add(s, wet=0.12, rt=0.8, tail=0.1)
    s = cue('dread', 84)   # something with a name has seen you
    held(s, 'shiver', 'D3 Eb3 A3', 0, 3.5, 92); held(s, 'bones', 'D3 Eb3', 0, 3.2, 106, -2); s.swell('shiver', 0, 1, 50, 127, 90, 40)
    s.note('timpani', 0, 1, lib.pitch('D2'), 116); s.note('timpani', 1.5, 2, lib.pitch('D2'), 96); s.note('thud', 0, 3.5, lib.pitch('D1'), 116); held(s, 'low', 'D2 Ab2', 0, 3.5, 104); add(s)
    s = cue('gem', 76); s.note('heart', 0, 0.6, 38, 112); s.note('heart', 0.4, 0.6, 36, 88); held(s, 'hum', 'D3 Eb3 A3', 0, 2.2, 84); s.note('heart', 1.6, 0.6, 38, 96); s.note('small', 0, 2, lib.pitch('Ab3'), 60); add(s)
    # the place has noticed you: it listens, it follows, it is awake
    s = cue('stir', 60); held(s, 'ghost', 'D2 Ab2 A3', 0, 2, 96); s.note('thud', 2, 3, lib.pitch('D1'), 106); s.note('bell', 2, 3, lib.pitch('Ab2'), 84); held(s, 'hum', 'D3 Eb3', 2, 2.6, 74, -1); held(s, 'low', 'D2 Ab2', 0, 4.4, 70); s.swell('low', 0, 1, 10, 90, 110, 50); add(s, wet=0.4, rt=3.0)
    s = cue('hunted', 72); held(s, 'bones', 'D2 Eb2', 0, 3.6, 112, 1); held(s, 'bones', 'A2', 0, 3.6, 106, -1); held(s, 'shiver', 'Eb4 E4 Bb4', 0, 4.4, 92, 3); s.swell('shiver', 0, 1, 10, 60, 124)
    for at, v in ((0, 118), (0.4, 96), (1.6, 112), (2.0, 92), (3.2, 118), (3.6, 100)):
        s.note('timpani', at, 1, lib.pitch('D2'), v); s.note('heart', at, 0.6, 36, v)
    held(s, 'low', 'D2 Ab2 Eb3', 0, 4.4, 100); s.note('thud', 0, 4, lib.pitch('D1'), 112); add(s, wet=0.36, rt=2.8)
    s = cue('awake', 66); held(s, 'bones', 'D3 Eb3 Ab3', 0, 4.4, 122, 2); held(s, 'bones', 'D2', 0, 4.4, 118); held(s, 'men', 'D3 Eb3 A3 Bb3', 0, 5, 118, 1); held(s, 'shiver', 'A4 Bb4 Eb5', 0, 4.6, 112, 6)
    s.swell('shiver', 0, 1, 20, 90, 127); s.swell('men', 0, 1, 60, 127); held(s, 'low', 'D2 A2 Eb3', 0, 5, 112)
    for at in (0, 2, 4):
        s.note('bell', at, 3, lib.pitch('D3'), 106); s.note('timpani', at, 1.5, lib.pitch('D2'), 122); s.note('thud', at, 2, lib.pitch('D1'), 118)
    add(s, wet=0.38, rt=3.2, tail=2.4)
    return out


# ---------- loops ----------
def drums():
    """A fight, 16 seconds that repeat. Struck skins and wood only, so it sits over any of the music."""
    s = Score('fight', 'fight', 120, 4, 8)
    s.stem('taiko', 116, role=0, send=0.35)
    s.stem('deep', 116, 8, role=-3, send=0.3)
    s.stem('tom', 117, role=-5, pan=0.25, send=0.4)
    s.stem('wood', 115, role=-9, pan=-0.3, send=0.5)
    s.stem('kit', 48, role=-9, send=0.4, drums=True)
    for bar in range(0, 8, 4):
        s.hits('taiko', bar, 3, 0.5, k45='x..x..o.'); s.hits('taiko', bar + 3, 1, 0.5, k45='x..x.xxo')
        s.hits('tom', bar, 3, 0.5, k52='..o...oo'); s.hits('tom', bar + 3, 1, 0.5, k52='..o.oooo')
    s.hits('deep', 0, 8, 1, k41='x...')
    for bar in range(0, 8, 2):
        s.hits('wood', bar, 1, 0.25, k60='....-.......o.-.'); s.hits('wood', bar + 1, 1, 0.25, k60='....-.....o...-.')
    s.hits('kit', 7, 1, 0.25, k38='..........--oooo')
    for v in s.notes.values():   # three turns, note for note the same
        v += [(b + 32 * t, *rest) for t in (1, 2) for b, *rest in v]
    s.loose = 0
    return s


def hunted():
    """The place has noticed you. A heart, a breath too close, and nails on the other side of a board. 16 seconds that repeat, with no pitch, so it sits under any of the music."""
    s = Score('dread', 'dread', 60, 4, 9)
    s.tape('heart', role=0, send=0.25, grit=0.8, hp=70, lp=2600)
    s.tape('breath', role=-7, pan=0.3, send=0.4, grit=0.25, lp=2600)
    s.tape('nails', role=-15, pan=-0.45, send=0.6, lp=4200)
    s.tape('deep', role=-13, send=0.3, grit=0.4, lp=700)
    for turn in range(3):
        t = turn * 16
        for i in range(10):
            for at, name, speed, level in ((0, 'impact_punch_medium_001', 0.85, 0), (0, 'impact_soft_heavy_000', 0.62, -5), (0.34, 'impact_punch_medium_000', 0.72, -4), (0.34, 'impact_soft_heavy_003', 0.55, -9)):
                s.cut('heart', t + i * 1.6 + at, name, 0, 0.4, speed, level, 0.004, 0.2, hp=45)
        for at, start, length, level in ((0.6, 66.3, 1.5, 0), (3.6, 41.3, 0.8, -4), (6.0, 68.0, 1.4, -1), (9.0, 43.0, 0.8, -5), (11.4, 66.3, 1.3, 0), (14.2, 41.3, 0.7, -4)):   # in, and out
            s.cut('breath', t + at, 'grizzly_huff', start, length, 0.55, level, 0.5, 0.7, hp=160)
        for at in (4.9, 5.2, 5.45, 12.6, 13.0):
            s.cut('nails', t + at, 'bison_eating', 24.36, 0.22, 0.7, 0, 0.01, 0.1, hp=600)
        for at in (0, 8):
            s.cut('deep', t + at, 'bison_long', 23.0, 2.4, 0.26, 0, 3, 4, hp=45)
    return s


def periodic(x, seconds, blend):
    """Fold the end of a recording into its start, so it repeats with no seam."""
    n, b = int(seconds * SR), int(blend * SR)
    x = x[:n + b].copy()
    up = np.sin(np.linspace(0, np.pi / 2, b))[:, None]
    head = x[:b] * up + x[n:n + b] * up[::-1]
    return np.concatenate([head, x[b:n]])


# name: seconds, loudness, layers of (recording, start, speed, high-pass, low-pass, level)
LOOPS = {
    'wind': (24, -24, [('wind_trees', 118, 1.0, 130, 7000, 0), ('wind_lake', 212, 0.9, 260, 6000, -7)]),
    'hollow': (20, -25, [('dragons_mouth', 34, 0.7, 70, 1800, 0), ('wind_cabin', 1.5, 0.8, 90, 1500, -4)]),
    'water': (16, -24, [('stream_romo', 60, 0.92, 160, 8000, 0), ('stream_romo', 150, 0.7, 120, 2500, -4)]),
    'hearth': (20, -26, [('woodstove', 2, 1.0, 350, None, 0), ('wind_lake', 60, 0.8, 200, 2500, -3)]),
    'fire': (6, -20, [('fire_near', 36.5, 1.0, 260, None, 0), ('woodstove', 12, 1.0, 700, None, -9)]),
}


PLAYED = {'fight': (drums, -19), 'dread': (hunted, -21)}


def main():
    a = lib.options(__doc__)
    files = {p.stem: p for d in a.foley for p in sorted(Path(d).rglob('*')) if p.suffix in ('.ogg', '.mp3')}
    used = {l['name'] for v in SOUNDS.values() for one in v for l in (one['layers'] if isinstance(one, dict) else one)}
    missing = sorted(used - set(files)) + sorted({l[0] for _, _, ls in LOOPS.values() for l in ls} - set(files))
    if missing:
        raise SystemExit('Recordings not found: ' + ', '.join(missing))
    want = [k for k in SOUNDS if not a.only or k in a.only]
    used = sorted({l['name'] for k in want for one in SOUNDS[k] for l in (one['layers'] if isinstance(one, dict) else one)})
    with ThreadPoolExecutor(12) as ex:
        raw = dict(zip(used, ex.map(lambda n: lib.load(a, files[n]), used)))

    def layer(l):
        x = raw[l['name']]
        if l['cut']:
            x = x[int(l['cut'][0] * SR):int((l['cut'][0] + l['cut'][1]) * SR)]
        else:
            loud = np.flatnonzero(np.abs(x) > np.abs(x).max() * 0.02)
            x = x[max(0, loud[0] - 60):loud[-1] + 1]
        x = lib.highpass(np.concatenate([np.zeros(400), x]), l['hp'])[400:]
        if l['lp']:
            x = lib.lowpass(x, l['lp'])
        if l['speed'] != 1:
            x = signal.resample(x, max(8, int(len(x) / l['speed'])))
        i, o = min(len(x) // 2, int(l['into'] * SR)), min(len(x) // 2, int(l['out'] * SR))
        x[:i] *= np.linspace(0, 1, i)
        x[len(x) - o:] *= np.linspace(1, 0, o) ** 1.5
        if l['back']:
            x = x[::-1]
        return x / loudest(x) * db(l['level'])

    def finish(x):
        top = np.abs(x).max()
        x = x[max(0, int(np.argmax(np.abs(x) > top * 0.004)) - 40):]
        end = len(x) - int(np.argmax(np.abs(x[::-1]) > top * 0.0025))
        x = x[:end] * db(-15) / loudest(x)
        x = lib.limit(lib.stereo(x), -3)[:, 0]
        o = min(len(x) // 3, int(0.03 * SR))
        x[-o:] *= np.linspace(1, 0, o)
        x[:40] *= np.linspace(0, 1, 40)
        return x

    def version(one):
        layers = one['layers'] if isinstance(one, dict) else one
        parts = [(int(l['at'] * SR), layer(l)) for l in layers]
        x = np.zeros(max(s + len(p) for s, p in parts))
        for s, p in parts:
            x[s:s + len(p)] += p
        if isinstance(one, dict):
            wet = lib.convolve(lib.stereo(x), lib.room(one['rt'], 3, 0.4))[:, 0]
            wet *= loudest(x) / loudest(wet) * one['wet'] * 0.6
            wet[:len(x)] += x / (1 + max(0, one['wet'] - 0.6))
            x = wet
        return finish(x)

    clips = {}
    with ThreadPoolExecutor(8) as ex:
        for (k, _), x in zip([(k, v) for k in want for v in SOUNDS[k]], ex.map(version, [v for k in want for v in SOUNDS[k]])):
            clips.setdefault(k, []).append(x)
        if not a.only or 'cues' in a.only:
            made = cues()
            for name, (x, _) in zip(made, ex.map(lambda sh: lib.mix(a, sh[0], **sh[1]), made.values())):
                clips.setdefault(name, []).append(finish(lib.highpass(x.mean(1), 40)))

    # loops
    def roll(name):
        if name in PLAYED:   # rendered three times over: the middle turn already holds the ring of the one before
            score, level = PLAYED[name]
            x, _ = lib.mix(a, score(), wet=0.25, rt=1.6, tail=3, master=False)
            at = int(15.95 * SR)   # just before a beat, where nothing is being struck
            return 16, level, lib.squeeze(lib.highpass(x, 40), -24, 2.2)[at:at + 16 * SR]
        sec, level, layers = LOOPS[name]
        out = np.zeros((sec * SR, 2))
        for rec, start, speed, hp, lp, lv in layers:
            r = lib.load(a, files[rec], mono=False, start=start, length=(sec + 3) * speed + 0.1)
            if speed != 1:
                r = signal.resample(r, int(len(r) / speed))
            r = lib.highpass(r, hp)
            if lp:
                r = lib.lowpass(r, lp)
            r = periodic(r, sec, 2.5)
            out += r / np.sqrt((r ** 2).mean()) * db(lv)
        return sec, level, out

    def save_loop(name):
        sec, level, x = roll(name)
        x = lib.limit(x * db(level - lib.loudness(x)), -3)
        np.save(a.work / f'loop_{name}.npy', x.astype(np.float32))
        lib.encode(a, np.concatenate([x, x[:int(1.2 * SR)]]), a.out / 'loops' / f'{name}.mp3', 6)   # a little more than one turn, so the repeat never touches the ends of the file
    if not a.only or 'loops' in a.only:
        with ThreadPoolExecutor(6) as ex:
            list(ex.map(save_loop, [*PLAYED, *LOOPS]))

    # pack
    pack, rows = {}, []
    with tempfile.TemporaryDirectory() as tmp, ThreadPoolExecutor(8) as ex:
        jobs = [(k, i, x) for k, v in clips.items() for i, x in enumerate(v)]

        def one(job):
            k, i, x = job
            p = Path(tmp) / f'{k}{i}.mp3'
            lib.encode(a, x, p, 5 if len(x) < 2 * SR else 7)
            return base64.b64encode(p.read_bytes()).decode()
        for (k, i, x), text in zip(jobs, ex.map(one, jobs)):
            pack.setdefault(k, []).append(text)
            f = np.abs(np.fft.rfft(x)) ** 2
            hz = np.fft.rfftfreq(len(x), 1 / SR)
            small = 10 * np.log10(f[hz > 350].sum() / f.sum())
            rows.append((k, i, len(x) / SR, 20 * np.log10(np.abs(x).max()), 20 * np.log10(loudest(x)), (f * hz).sum() / f.sum(), small))
    np.savez(a.work / 'clips.npz', **{f'{k}.{i}': x.astype(np.float32) for k, v in clips.items() for i, x in enumerate(v)})
    if not a.only:
        (a.out / 'sfx.json').write_text(json.dumps(pack, separators=(',', ':')))
    print(f'{len(pack)} sounds, {len(rows)} clips, {(a.out / "sfx.json").stat().st_size // 1024 if (a.out / "sfx.json").exists() else 0} KB')
    print('sound        sec   peak   loud   centre Hz   left on a phone speaker')
    for k, i, sec, peak, loud, mid, small in rows:
        print(f'{k + "." + str(i):11s} {sec:5.2f} {peak:6.1f} {loud:6.1f} {mid:8.0f}   {small:5.1f} dB' + ('   LOW' if small < -9 else ''))


if __name__ == '__main__':
    main()
