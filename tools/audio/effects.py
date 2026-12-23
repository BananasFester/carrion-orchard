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
from lib import SR, Score, db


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
def cue(name, bpm=92, beats=4):
    s = Score(name, name, bpm, beats, 5)
    s.stem('harp', 46, role=0, pan=-0.2, send=0.5)
    s.stem('celeste', 8, role=-5, pan=0.25, send=0.6)
    s.stem('bell', 14, role=-3, send=0.7)
    s.stem('horns', 60, role=0, send=0.5)
    s.stem('recorder', 74, role=0, send=0.5)
    s.stem('cello', 42, role=0, send=0.5)
    s.stem('low', 43, role=-4, send=0.3)
    s.stem('strings', 49, role=-8, send=0.5)
    s.stem('shiver', 44, role=-3, send=0.5)
    s.stem('choir', 52, role=-4, send=0.6)
    s.stem('trumpet', 56, role=-6, send=0.5)
    s.stem('timpani', 47, role=-5, send=0.4)
    s.stem('glass', 92, role=-6, send=0.6)
    s.stem('wood', 115, role=-2, send=0.4)
    return s


def run(s, stem, keys, step=0.08, at=0.0, vel=70, ring=2.0):
    for i, k in enumerate(keys.split()):
        s.note(stem, at + i * step, ring, lib.pitch(k), min(120, vel + i * 2))


def cues():
    out = {}

    def add(s, **how):
        out[s.name] = (s, {'wet': 0.32, 'rt': 2.2, 'tail': 1.6, 'master': False, **how})
    s = cue('find1'); s.line('harp', 0, 'D5:.5 A5:1.5 r:2', 78); s.line('celeste', 0, 'r:.5 A5:1.5 r:2', 62); add(s)
    s = cue('find2'); run(s, 'harp', 'D4 A4 D5 F5', 0.16, vel=74); s.line('harp', 0, 'r:.75 A5:1.25 r:2', 84); s.line('celeste', 0, 'r:.75 A5:.5 D6:1.25 r:1.5', 66)
    s.note('choir', 0.6, 2.0, lib.pitch('D4'), 60); s.note('choir', 0.6, 2.0, lib.pitch('A4'), 60); add(s)
    s = cue('find3', 84); run(s, 'harp', 'D3 A3 D4 F4 A4 D5 F5 A5 D6', 0.09, vel=68)   # a relic: the village tune, in horns
    s.line('horns', 0, 'r:1 A3:.5 D4:.5 E4:.5 F4:1.5 | D4:3 r:1', 92); s.line('celeste', 0, 'r:3 A5:.5 D6:.5 | F6:2 r:2', 66)
    for k in ('D4', 'F4', 'A4'):
        s.note('choir', 1.0, 6.0, lib.pitch(k), 74)
    s.note('bell', 2.5, 3, lib.pitch('D4'), 84); s.note('low', 1.0, 6, lib.pitch('D2'), 78); add(s, tail=2.2)
    s = cue('level', 104); run(s, 'harp', 'A3 D4 F4 A4 D5 F5 A5', 0.07, vel=70)
    s.line('horns', 0, 'r:.5 A3:.5 D4:.5 E4:.5 F4:1 G4:1 | A4:3 r:1', 96); s.line('trumpet', 0, 'r:2.5 F4:.5 G4:1 | A4:3 r:1', 80)
    for k in ('F3', 'C4', 'F4'):
        s.note('strings', 4, 3, lib.pitch(k), 84)
    run(s, 'harp', 'F4 A4 C5 F5 A5 C6', 0.08, 4, 74); s.note('bell', 4, 3, lib.pitch('F4'), 80)
    s.hits('timpani', 0, 1, 0.5, k38='.......o'); s.note('timpani', 4, 1.5, lib.pitch('F2'), 96); s.note('low', 4, 3, lib.pitch('F2'), 80); add(s, tail=2.0)
    s = cue('learn', 96); s.line('celeste', 0, 'D5:.5 F5:.5 A5:.5 E5:2.5', 76); run(s, 'harp', 'D3 A3 E4 F4', 0.12, vel=62)
    for k in ('D4', 'A4'):
        s.note('glass', 0, 3.4, lib.pitch(k), 66)
    add(s)
    s = cue('ready', 120); s.line('celeste', 0, 'A5:.25 D6:.75 r:3', 60); add(s, wet=0.2, tail=0.5)
    s = cue('discover', 76)   # a new place
    s.line('horns', 0, 'A3:1 D4:1.5 E4:.5 F4:1 | E4:3 r:1', 74)
    for k in ('D3', 'A3', 'E4'):
        s.note('strings', 0, 7, lib.pitch(k), 74)
    s.note('low', 0, 7, lib.pitch('D2'), 70); s.note('bell', 4, 3, lib.pitch('A4'), 60); run(s, 'harp', 'D3 A3 D4 F4 A4', 0.14, 0, 60); add(s, tail=2.0)
    s = cue('home', 84, 3); s.line('recorder', 0, 'A4:1 D5:1.5 E5:.5 | F5:1.5 E5:.5 D5:1 | D5:3', 82)
    run(s, 'harp', 'D3 A3 D4 F4', 0.5, 0, 60, 3); run(s, 'harp', 'A#2 F3 A#3 D4', 0.5, 3, 60, 3); run(s, 'harp', 'D3 A3 D4 F#4 A4', 0.2, 6, 62, 3)
    s.note('bell', 0, 3, lib.pitch('D4'), 74); s.note('strings', 0, 6, lib.pitch('F3'), 70); s.note('strings', 6, 3, lib.pitch('F#3'), 72); s.note('strings', 0, 9, lib.pitch('A3'), 70); add(s, tail=2.0)
    s = cue('death', 58); s.line('cello', 0, 'F3:1 E3:1 D3:1.5 C#3:.5 | A2:3 r:1', 84)
    s.note('bell', 0, 4, lib.pitch('D4'), 78); s.note('bell', 4, 4, lib.pitch('D4'), 66); s.note('low', 0, 4, lib.pitch('D2'), 76); s.note('low', 4, 3, lib.pitch('A1'), 74)
    for k in ('D3', 'A3', 'F4'):
        s.note('strings', 0, 3.5, lib.pitch(k), 62)
    add(s, tail=2.4)
    s = cue('down', 88)   # the Miller is still
    s.line('horns', 0, 'A3:.5 D4:.5 E4:.5 F4:2.5 | D4:4', 104); s.line('trumpet', 0, 'r:1.5 A4:2.5 | F#4:4', 88)
    for k, a, d in (('D4', 1.5, 2.5), ('F4', 1.5, 2.5), ('D4', 4, 4), ('F#4', 4, 4), ('A4', 1.5, 6.5)):
        s.note('choir', a, d, lib.pitch(k), 92)
    s.hits('timpani', 0, 1, 0.25, k38='x..o....--oooxxx'); s.note('timpani', 4, 3, lib.pitch('D2'), 116); s.note('low', 0, 8, lib.pitch('D2'), 92)
    s.note('bell', 4, 4, lib.pitch('D4'), 96); run(s, 'harp', 'D3 F#3 A3 D4 F#4 A4 D5', 0.08, 4, 72); add(s, tail=2.6)
    s = cue('built', 100); s.note('wood', 0, .3, 52, 100); s.note('wood', .5, .3, 52, 90); s.line('harp', 0, 'r:1 F4:.5 A4:.5 C5:2', 80); s.line('celeste', 0, 'r:2 C5:.25 F5:1.75', 66); add(s)
    s = cue('bell', 60); s.note('bell', 0, 4, lib.pitch('D4'), 96); add(s, wet=0.4, rt=3.0)
    s = cue('toll', 60); s.note('bell', 0, 4, lib.pitch('A3'), 104); s.note('bell', 0, 4, lib.pitch('A#3'), 70); s.note('low', 0, 3, lib.pitch('A1'), 80); add(s, wet=0.45, rt=3.4)
    s = cue('pray', 70)
    for k in ('D4', 'A4', 'D5'):
        s.note('choir', 0, 3.4, lib.pitch(k), 78)
    s.note('bell', 0, 3, lib.pitch('D5'), 60); run(s, 'harp', 'D4 A4 D5 E5 A5', 0.14, 0.2, 56); add(s, wet=0.45, rt=3.2)
    s = cue('key', 84); s.line('celeste', 0, 'A5:.5 Eb5:.5 D5:3', 78); s.line('harp', 0, 'D4:1 D3:3', 64); s.note('glass', 0, 3, lib.pitch('D4'), 70); add(s)
    s = cue('no', 120); s.line('wood', 0, 'G4:.35 D4:3.65', 92); add(s, wet=0.12, rt=0.8, tail=0.1)
    s = cue('dread', 90)   # something with a name has seen you
    for k, v in (('D3', 88), ('Eb3', 80), ('A3', 84)):
        s.note('shiver', 0, 3.5, lib.pitch(k), v)
    s.swell('shiver', 0, 1, 60, 127, 90, 40); s.note('timpani', 0, 1, lib.pitch('D2'), 110); s.note('timpani', 1.5, 2, lib.pitch('D2'), 90); s.note('low', 0, 3.5, lib.pitch('D2'), 96); add(s)
    s = cue('gem', 92); run(s, 'celeste', 'D5 Eb5 A5', 0.2, 0, 72); s.note('glass', 0, 2.4, lib.pitch('A4'), 74); s.note('bell', 0.4, 2, lib.pitch('D5'), 44); add(s)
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
        v += [(b + 32 * t, d, k, vel) for t in (1, 2) for b, d, k, vel in v]
    s.loose = 0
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

    def loudest(x):
        w = int(0.15 * SR)
        p = np.convolve(x ** 2, np.ones(w) / w, 'same') if len(x) > w else np.array([(x ** 2).sum() / w])
        return np.sqrt(p.max())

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
        if name == 'fight':   # rendered three times over: the middle turn already holds the ring of the one before
            x, _ = lib.mix(a, drums(), wet=0.25, rt=1.6, tail=3, master=False)
            at = int(15.95 * SR)   # just before a beat, where nothing is being struck
            return 16, -19, lib.squeeze(lib.highpass(x, 40), -24, 2.2)[at:at + 16 * SR]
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
            list(ex.map(save_loop, ['fight', *LOOPS]))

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
