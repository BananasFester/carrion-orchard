"""Shared by music.py and effects.py: notation, MIDI, rendering through FluidSynth, tape work, mixing, MP3.

Nothing here makes a sound by itself. Every note is a sampled instrument from the GeneralUser GS soundfont,
and every effect starts from a real recording. The sources and how to build are in README.md in this folder.
"""
import argparse
import re
import subprocess
import zlib
from concurrent.futures import ThreadPoolExecutor
from fractions import Fraction
from pathlib import Path

import mido
import numpy as np
import pyloudnorm
from scipy import ndimage, signal
from scipy.io import wavfile

SR = 44100
TICKS = 480       # to a beat
SECOND = 960      # MIDI ticks to a second: the files are written in seconds, so the tempo is already worked in
RING = 6          # seconds kept after the last note
HANDS = [c for c in range(16) if c != 9]   # the channels. Each note of a bent or shaped part gets the next one, so what still rings is left alone


def options(about):
    p = argparse.ArgumentParser(description=about)
    p.add_argument('--ffmpeg', required=True, help='an ffmpeg with libmp3lame')
    p.add_argument('--fluidsynth', required=True)
    p.add_argument('--soundfont', required=True, help='GeneralUser-GS.sf2')
    p.add_argument('--foley', nargs='*', default=[], help='folders holding the recordings listed in sources.txt')
    p.add_argument('--work', required=True, help='a scratch folder for stems and reports')
    p.add_argument('--out', default=str(Path(__file__).resolve().parents[2] / 'audio'))
    p.add_argument('--only', nargs='*', help='build just these')
    a = p.parse_args()
    a.work, a.out = Path(a.work), Path(a.out)
    a.work.mkdir(parents=True, exist_ok=True)
    a.out.mkdir(parents=True, exist_ok=True)
    return a


# ---------- notes and chords ----------
STEP = {'C': 0, 'D': 2, 'E': 4, 'F': 5, 'G': 7, 'A': 9, 'B': 11}
QUALITY = {'': (0, 4, 7), 'm': (0, 3, 7), '7': (0, 4, 7, 10), 'm7': (0, 3, 7, 10), 'maj7': (0, 4, 7, 11),
           'sus': (0, 5, 7), '5': (0, 7), 'dim': (0, 3, 6), 'm6': (0, 3, 7, 9), 'm9': (0, 3, 7, 2), 'add9': (0, 4, 7, 2),
           # the sour ones: -9 has the note a semitone above the root in it, -6 the one above the fifth
           '-9': (0, 1, 7), 'm-9': (0, 1, 3, 7), 'm-6': (0, 3, 7, 8), 'tri': (0, 6), 'tri-9': (0, 1, 6)}


def pitch(name):
    m = re.fullmatch(r'([A-G])([#b]?)(-?\d)', name)
    if not m:
        raise ValueError('not a note: ' + name)
    return 12 * (int(m[3]) + 1) + STEP[m[1]] + {'#': 1, 'b': -1, '': 0}[m[2]]


class Chord:
    def __init__(self, text):
        body, _, bass = text.partition('/')
        m = re.fullmatch(r'([A-G][#b]?)(.*)', body)
        pc = lambda s: (STEP[s[0]] + {'#': 1, 'b': -1}.get(s[1:], 0)) % 12
        self.text, self.root = text, pc(m[1])
        self.tones = [(self.root + i) % 12 for i in QUALITY[m[2]]]
        self.bass = pc(bass) if bass else self.root


class Score:
    """A piece, counted in quarter-note beats. Bars are numbered from 0."""

    def __init__(self, name, title, bpm, beats, seed=1):
        self.name, self.title, self.beats = name, title, beats
        self.tempo = [(0, bpm)]
        self.stems, self.notes, self.curves, self.cuts, self.harm, self.tunes = {}, {}, {}, {}, [], []
        self.rng = np.random.default_rng(seed)
        self.loose = 4   # ticks a played note may stray from the beat

    def stem(self, name, program, bank=0, role=0, pan=0.0, send=0.35, drums=False, hold=0.98, slow=1, back=False, sing=0, wail=0, **after):
        """role: loudness against the lead, in dB. hold: how much of its length each note sounds.
        slow: played higher and this many times faster, then slowed like tape. The same notes, from something far bigger.
        back: every note backwards, so that it swells and breaks off where it should have begun.
        sing: how much a long note swells and dies again, 0 to 1. wail: vibrato that comes in late, 0 to 127.
        after: what is done to the finished sound, see finish()."""
        self.stems[name] = dict(program=program, bank=bank, role=role, pan=pan, send=send, drums=drums, hold=hold, slow=slow, back=back, sing=sing, wail=wail, after=after)
        self.notes[name], self.curves[name] = [], []

    def tape(self, name, role=0, pan=0.0, send=0.5, **after):
        """A part cut from recordings of real things instead of played."""
        self.stems[name] = dict(role=role, pan=pan, send=send, after=after)
        self.notes[name], self.cuts[name] = [], []

    def cut(self, stem, beat, recording, start, length, speed=1.0, level=0, into=0.05, out=0.3, back=False, hp=60, lp=None):
        """One piece of tape: `length` seconds of a recording from `start`, played at `speed`, beginning on a beat."""
        self.cuts[stem].append(dict(beat=beat, recording=recording, start=start, length=length, speed=speed, level=level, into=into, out=out, back=back, hp=hp, lp=lp))
        self.notes[stem].append((beat, length / speed * self.tempo[0][1] / 60, 0, 1, 0))

    def bed(self, stem, recording, start, speed=1.0, level=0, hp=60, piece=12, blend=5):
        """One recording under the whole piece: the same stretch again and again, each time faded into the last."""
        end, t = self.seconds(self.end()) + 3, 0
        while t < end:
            self.cuts[stem].append(dict(at=t, recording=recording, start=start, length=piece, speed=speed, level=level, into=blend, out=blend, back=False, hp=hp, lp=None))
            t += piece / speed - blend
        self.notes[stem].append((0, 0.1, 0, 1, 0))

    def note(self, stem, beat, length, key, vel, slide=0):
        """slide: semitones the note glides by before it ends."""
        self.notes[stem].append((beat, length, int(key), int(np.clip(vel, 1, 127)), slide))

    def bars(self, text):
        """Split 'a b | c d' into bars and check that each one is full."""
        out = []
        for i, bar in enumerate(text.split('|')):
            items = [(n, float(d or 0)) for n, _, d in (w.partition(':') for w in bar.split())]
            total = sum(d for _, d in items)
            if abs(total - self.beats) > 1e-6:
                raise ValueError(f'{self.name}: bar {i + 1} lasts {total}, not {self.beats}: {bar.strip()}')
            out.append(items)
        return out

    def chords(self, bar, text):
        """'Dm | Gm:1 A:2 | Dm' : one chord a bar, or several with their lengths."""
        for i, one in enumerate(text.split('|')):
            at, words = (bar + i) * self.beats, one.split()
            if len(words) == 1 and ':' not in words[0]:
                words = [f'{words[0]}:{self.beats}']
            for w in words:
                name, _, d = w.partition(':')
                self.harm.append((at, at + float(d), Chord(name)))
                at += float(d)
            if abs(at - (bar + i + 1) * self.beats) > 1e-6:
                raise ValueError(f'{self.name}: chords do not fill bar {bar + i + 1}: {one}')
        self.harm.sort(key=lambda h: h[0])

    def at(self, beat):
        for a, b, c in self.harm:
            if a - 1e-6 <= beat < b - 1e-6:
                return c
        raise ValueError(f'{self.name}: no chord at beat {beat}')

    def line(self, stem, bar, text, vel=84, shift=0, tune=True):
        """A melody: NOTE:beats, r for a rest, D3+A3 for two at once, A3~G3 to slide from one to the other.
        Counted in the audit unless tune is False."""
        beat = bar * self.beats
        for items in self.bars(text):
            for n, d in items:
                accent = (6 if abs(beat % self.beats) < 1e-6 else 0) + self.rng.integers(-4, 5)
                for one in n.split('+') if n != 'r' else []:
                    a, _, b = one.partition('~')
                    key = pitch(a) + shift
                    self.note(stem, beat, d, key, vel + accent, pitch(b) + shift - key if b else 0)
                    if tune:
                        self.tunes.append((beat, d, key, pitch(b) + shift if b else key, stem))
                beat += d

    def below(self, stem, source, first, last, scale, steps=2, vel=66):
        """Harmony: every note of `source` between two bars, moved down inside the scale."""
        pcs = sorted((STEP[s[0]] + {'#': 1, 'b': -1}.get(s[1:], 0)) % 12 for s in scale.split())
        for beat, d, key, v, _ in list(self.notes[source]):
            if not first * self.beats <= beat < last * self.beats:
                continue
            k, left = key, steps
            while left:
                k -= 1
                if k % 12 in pcs:
                    left -= 1
            tones = self.at(beat).tones
            if d >= 1 and k % 12 not in tones:   # long notes must agree with the chord
                k = min((c for c in range(key - 10, key - 2) if c % 12 in tones), key=lambda c: abs(c - k))
            self.note(stem, beat, d, k, vel)

    def arp(self, stem, bar, bars, pattern, step, low, vel=60, spread=6, ring=1.9):
        """Broken chords. pattern: index into the chord's notes stacked upward from `low`, '.' rests."""
        for b in range(bars):
            for i, p in enumerate(pattern.split()):
                beat = (bar + b) * self.beats + i * step
                if p == '.':
                    continue
                c = self.at(beat)
                base = low + (c.bass - low) % 12
                stack = [base] + [k for k in range(base + 1, base + 48) if k % 12 in c.tones]
                self.note(stem, beat, step * ring, stack[int(p)], vel + (7 if i == 0 else 0) + self.rng.integers(-spread, spread + 1))

    def pad(self, stem, bar, bars, low, high, voices=3, vel=58):
        """Held chords that keep every note they can from one chord to the next."""
        spans = [h for h in self.harm if bar * self.beats - 1e-6 <= h[0] < (bar + bars) * self.beats - 1e-6]
        now, open_ = None, {}
        for a, b, c in spans:
            keys = [k for k in range(low, high + 1) if k % 12 in c.tones]
            if now is None:
                mid = (low + high) / 2
                pick = sorted(sorted(keys, key=lambda k: abs(k - mid))[:voices])
            else:
                pick, free = [], list(keys)
                for k in now:
                    best = min(free, key=lambda x: (abs(x - k), x))
                    free.remove(best)
                    pick.append(best)
            for k in list(open_):
                if k not in pick:
                    s = open_.pop(k)
                    self.note(stem, s, a - s, k, vel)
            for k in pick:
                open_.setdefault(k, a)
            now = pick
        end = spans[-1][1]
        for k, s in open_.items():
            self.note(stem, s, end - s, k, vel)

    def bass(self, stem, bar, bars, low, vel=70, repeat=False):
        """Roots, tied while the chord stays the same."""
        last = None
        for a, b, c in [h for h in self.harm if bar * self.beats - 1e-6 <= h[0] < (bar + bars) * self.beats - 1e-6]:
            k = low + (c.bass - low) % 12
            if last and last[2] == k and not repeat:
                last[1] = b
                continue
            if last:
                self.note(stem, last[0], last[1] - last[0], last[2], vel)
            last = [a, b, k]
        self.note(stem, last[0], last[1] - last[0], last[2], vel)

    def pulse(self, stem, bar, bars, step, row, low, vel=78, ring=0.9):
        """The chord's bass note in a rhythm: x loud, o soft, . silent."""
        for b in range(bars):
            for i, ch in enumerate(row.replace(' ', '')):
                if ch in 'xo':
                    beat = (bar + b) * self.beats + i * step
                    self.note(stem, beat, step * ring, low + (self.at(beat).bass - low) % 12, vel + (12 if ch == 'x' else -8) + self.rng.integers(-4, 5))

    def hits(self, stem, bar, bars, step, **keys):
        """Percussion rows: k87='x..o' puts key 87 on x (loud), o (soft), - (softer)."""
        loud = {'x': 100, 'o': 74, '-': 50}
        for b in range(bars):
            for name, row in keys.items():
                for i, ch in enumerate(row.replace(' ', '')):
                    if ch in loud:
                        self.note(stem, (bar + b) * self.beats + i * step, step, int(name[1:]), loud[ch] + self.rng.integers(-5, 6))

    def swell(self, stem, bar, bars, *levels):
        """Expression (CC11) that moves evenly through the given levels, 0 to 127."""
        self.curves[stem].append((bar * self.beats, (bar + bars) * self.beats, levels))

    def breathe(self, stem, bar, bars, phrase=4, low=78, high=116):
        for b in range(0, bars, phrase):
            self.swell(stem, bar + b, min(phrase, bars - b), low, high, low + 8)

    def pace(self, bar, bpm):
        """From this bar on, a new tempo."""
        self.tempo.append((bar * self.beats, bpm))

    def slow(self, bar, bars, to):
        """Slow down evenly to `to` beats a minute."""
        start = self.tempo[-1][1]
        for i in range(bars * 2):
            self.tempo.append(((bar + i / 2) * self.beats, start + (to - start) * (i + 1) / (bars * 2)))

    def end(self):
        return max(b + d for v in self.notes.values() for b, d, *_ in v)

    def seconds(self, beat):
        t, (at, bpm) = 0.0, self.tempo[0]
        for b, v in self.tempo[1:]:
            if b >= beat:
                break
            t, at, bpm = t + (b - at) * 60 / bpm, b, v
        return t + (beat - at) * 60 / bpm

    def audit(self):
        """Notes of the tune that land on a downbeat or last, but neither start nor end in the chord."""
        odd, n = [], 0
        for beat, d, key, to, stem in self.tunes:
            if abs(beat % self.beats) > 1e-6 and d < 1.5:
                continue
            n += 1
            c = self.at(beat)
            if key % 12 not in c.tones and to % 12 not in c.tones:
                odd.append(f'bar {int(beat // self.beats) + 1} {stem} {key} over {c.text}')
        return n, odd

    def midi(self, name, path):
        s, notes = self.stems[name], self.notes[name]
        up = round(12 * np.log2(s['slow']))
        last = self.seconds(self.end()) + RING

        def tick(beat):
            return max(0, int((last - self.seconds(beat) if s['back'] else self.seconds(beat)) * SECOND / s['slow']))
        bent = not s['drums'] and (s['sing'] or s['wail'] or any(n[4] for n in notes))
        ch = [9] if s['drums'] else HANDS if bent else [0]
        ev = []

        def control(at, order, c, number, value):
            ev.append((at, order, mido.Message('control_change', channel=c, control=number, value=int(np.clip(value, 0, 127)))))
        for c in ch:
            control(0, 0, c, 0, 0 if s['drums'] else s['bank'])   # channel 10 finds the kits by itself
            ev.append((0, 1, mido.Message('program_change', channel=c, program=s['program'])))
            control(0, 2, c, 7, 110)
            control(0, 2, c, 11, 110)
            if bent:   # the wheel reaches an octave each way
                for number, value in ((101, 0), (100, 0), (6, 12), (38, 0)):
                    control(0, 2, c, number, value)
        for a, b, lv in self.curves[name]:
            n = max(2, int((b - a) * 12))
            for i in range(n):
                for c in ch:
                    control(tick(a + (b - a) * i / n), 2, c, 11, np.interp(i / n * (len(lv) - 1), range(len(lv)), lv))
        for i, (beat, d, key, vel, slide) in enumerate(sorted(notes)):
            c = ch[i % len(ch)]
            jitter = 0 if s['drums'] or not self.loose else self.rng.normal(0, self.loose) / TICKS
            first, end = max(0, beat + jitter), beat + d * s['hold']
            on, off = tick(end if s['back'] else first), tick(first if s['back'] else end)
            off = max(on + 20, off)
            ev.append((on, 4, mido.Message('note_on', channel=c, note=key + up, velocity=vel)))
            ev.append((off, 3, mido.Message('note_off', channel=c, note=key + up)))
            if not bent:
                continue
            ev.append((on, 2, mido.Message('pitchwheel', channel=c, pitch=0)))
            control(on, 2, c, 1, 0)
            long = (off - on) * s['slow'] / SECOND   # in seconds of the piece
            fine = max(8, int(long * 60))   # small enough steps that none of them can be heard
            for k in range(1, fine + 1) if slide else []:   # stays, then lets go
                u = k / fine
                ev.append((int(on + (off - on) * (0.42 + 0.44 * u)), 2, mido.Message('pitchwheel', channel=c, pitch=int(np.clip(slide * (3 * u ** 2 - 2 * u ** 3) / 12 * 8191, -8192, 8191)))))
            if s['sing']:
                for k in range(fine + 1):
                    u = k / fine
                    control(int(on + (off - on) * u), 2, c, 7, 110 * (1 - s['sing'] * min(1, long / 2.5) * (1 - np.sin(np.pi * min(1, 0.12 + u * 0.85)) ** 0.8)))
            if s['wail'] and long > 0.9:
                for k in range(25):
                    control(int(on + (off - on) * (0.3 + 0.5 * k / 24)), 2, c, 1, s['wail'] * k / 24)
        control(int(last * SECOND / s['slow']), 5, ch[0], 11, 1)   # keeps the tail
        ev.sort(key=lambda e: (e[0], e[1]))
        track, at = mido.MidiTrack(), 0
        track.append(mido.MetaMessage('set_tempo', tempo=int(1e6 * TICKS / SECOND)))
        for t, _, m in ev:
            track.append(m.copy(time=t - at))
            at = t
        f = mido.MidiFile(ticks_per_beat=TICKS)
        f.tracks.append(track)
        f.save(str(path))


# ---------- sound ----------
def synth(a, mid, wav):
    subprocess.run([a.fluidsynth, '-ni', '-q', '-R', '0', '-C', '0', '-g', '0.45', '-r', str(SR), '-O', 'float', '-T', 'wav',
                    '-o', 'synth.polyphony=512', '-F', str(wav), a.soundfont, str(mid)], check=True, capture_output=True)
    rate, x = wavfile.read(str(wav))
    wav.unlink()
    return x.astype(np.float64)


def loudness(x, block=0.4):
    if len(x) < SR * block * 1.5:
        block = 0.1
    v = pyloudnorm.Meter(SR, block_size=block).integrated_loudness(x)
    return v if np.isfinite(v) else -70.0


def db(v):
    return 10 ** (v / 20)


def room(seconds, wet_seed=7, bright=0.5, pre=0.018):
    """An impulse for a stone room: a few early echoes, then a tail whose top fades twice as fast."""
    rng = np.random.default_rng(wet_seed)
    n = int(SR * seconds * 1.15)
    t = np.arange(n) / SR
    out = np.zeros((n + int(pre * SR), 2))
    split = signal.butter(2, 2400, 'low', fs=SR, output='sos')
    for ch in (0, 1):
        noise = rng.normal(0, 1, n)
        low = signal.sosfilt(split, noise)
        tail = low * np.exp(-6.9 * t / seconds) + (noise - low) * np.exp(-6.9 * t / (seconds * bright)) * 0.8
        tail *= np.clip(t / 0.03, 0, 1)
        for _ in range(9):
            tail[int(rng.uniform(0.008, 0.07) * SR)] += rng.choice([-1, 1]) * rng.uniform(4, 11)
        out[int(pre * SR):, ch] = tail
    return out / np.sqrt((out ** 2).sum() / 2)


def convolve(x, ir):
    return np.stack([signal.fftconvolve(x[:, c], ir[:, c]) for c in (0, 1)], 1)


def stereo(x):
    return x if x.ndim == 2 else np.stack([x, x], 1)


def pan(x, p):
    a = (p + 1) * np.pi / 4
    return x * np.array([np.cos(a), np.sin(a)]) * np.sqrt(2)


def highpass(x, f, order=2):
    return signal.sosfilt(signal.butter(order, f, 'high', fs=SR, output='sos'), x, axis=0)


def lowpass(x, f, order=2):
    return signal.sosfilt(signal.butter(order, f, 'low', fs=SR, output='sos'), x, axis=0)


def squeeze(x, threshold=-22, ratio=1.8, attack=0.02, release=0.25):
    """Gentle compression, worked out on a 5 ms grid."""
    hop = int(SR * 0.005)
    n = len(x) // hop + 1
    level = np.array([np.sqrt((x[i * hop:(i + 1) * hop] ** 2).mean() + 1e-12) for i in range(n)])
    env, e = np.empty(n), 0.0
    up, down = np.exp(-0.005 / attack), np.exp(-0.005 / release)
    for i, v in enumerate(level):
        k = up if v > e else down
        e = k * e + (1 - k) * v
        env[i] = e
    over = np.maximum(0, 20 * np.log10(env + 1e-9) - threshold)
    gain = db(-over * (1 - 1 / ratio))
    return x * np.interp(np.arange(len(x)), np.arange(n) * hop, gain)[:, None]


def limit(x, ceiling=-1.5, ahead=0.005):
    top = db(ceiling)
    need = np.minimum(1, top / np.maximum(np.abs(x).max(1), 1e-9))
    w = int(SR * ahead) * 2 + 1
    g = ndimage.uniform_filter1d(ndimage.minimum_filter1d(need, w), w)
    return np.clip(x * g[:, None], -top, top)


def loudest(x):
    """The level of the loudest 150 ms."""
    w = int(0.15 * SR)
    p = np.convolve(x ** 2, np.ones(w) / w, 'same') if len(x) > w else np.array([(x ** 2).sum() / w])
    return np.sqrt(p.max())


def wander(x, cents, seed, rate=0.35):
    """Pitch that will not hold still, like tape or an old bellows. rate: how fast it strays, in Hz."""
    rng = np.random.default_rng(seed)
    n = int(len(x) / SR * rate * 4) + 8
    knots = signal.sosfiltfilt(signal.butter(2, 0.5, output='sos'), rng.normal(0, 1, n + 16))[8:-8]
    c = np.interp(np.arange(0, len(x), 64), np.linspace(0, len(x), n), knots / knots.std() * cents / 1.5)
    path = np.cumsum((2 ** (c / 1200) - 1) * 64)
    path -= np.linspace(path[0], path[-1], len(path))   # ends where it should
    at = np.arange(len(x)) + np.interp(np.arange(len(x)), np.arange(len(path)) * 64, path)
    return np.stack([ndimage.map_coordinates(x[:, side], at[None], order=3, mode='nearest') for side in range(x.shape[1])], 1)


def burn(x, amount):
    """Overdrive. It gives a low note the upper partials a phone speaker can play."""
    loud = np.sqrt((x[np.abs(x).max(1) > np.abs(x).max() * 0.02] ** 2).mean()) + 1e-9
    y = signal.resample_poly(x, 2, 1, axis=0) / loud * (0.25 + 2.2 * amount)
    y = signal.resample_poly(np.tanh(y + 0.35) - np.tanh(0.35), 1, 2, axis=0)[:len(x)]
    return highpass(y, 25)


def finish(x, seed, drift=0, grit=0, hp=None, lp=None, rate=0.35):
    """What can be done to a part once it is played: drift in cents, grit 0 to 1, and what to cut away below hp and above lp."""
    if grit:
        x = burn(x, grit)
    if hp:
        x = highpass(x, hp)
    if lp:
        x = lowpass(x, lp)
    return wander(x, drift, seed, rate) if drift else x


def perform(a, score, n, folder, shelf={}):
    """One part, played or cut, before it is balanced."""
    s, seed = score.stems[n], zlib.crc32(f'{score.name} {n}'.encode())
    if n in score.cuts:
        if not shelf:
            shelf.update({p.stem: p for d in a.foley for p in sorted(Path(d).rglob('*')) if p.suffix in ('.ogg', '.mp3')})
        parts = []
        for c in score.cuts[n]:
            if c['recording'] not in shelf:
                raise SystemExit(f"{score.name}: the recording {c['recording']} is not in --foley")
            y = highpass(load(a, shelf[c['recording']], start=c['start'], length=c['length']), c['hp'])
            y = lowpass(y, c['lp']) if c['lp'] else y
            y = signal.resample(y, int(len(y) / c['speed'])) if c['speed'] != 1 else y
            i, o = min(len(y) // 2, int(c['into'] * SR)), min(len(y) // 2, int(c['out'] * SR))
            y[:i] *= np.sin(np.linspace(0, np.pi / 2, i)) ** 2
            y[len(y) - o:] *= np.cos(np.linspace(0, np.pi / 2, o)) ** 2
            parts.append((int((c['at'] if 'at' in c else score.seconds(c['beat'])) * SR), (y[::-1] if c['back'] else y) / loudest(y) * db(c['level'] - 20)))
        x = np.zeros(max(at + len(y) for at, y in parts))
        for at, y in parts:
            x[at:at + len(y)] += y
        x = stereo(x)
    else:
        x = synth(a, folder / (n + '.mid'), folder / (n + '.wav'))
        if s['slow'] != 1:
            whole = Fraction(s['slow']).limit_denominator(8)
            x = signal.resample_poly(x, whole.numerator, whole.denominator, axis=0)
        if s['back']:
            size = int((score.seconds(score.end()) + RING) * SR)
            x = np.concatenate([x, np.zeros((max(0, size - len(x)), 2))])[:size][::-1]
    return finish(x, seed, **s['after'])


def mix(a, score, wet=0.28, rt=2.2, target=-18.0, tail=2.5, master=True, dark=0.5):
    """Render every stem by itself, balance by measured loudness, add the room, finish. dark: how soon the top of the room dies, less is sooner."""
    names = [n for n in score.stems if score.notes[n]]
    folder = a.work / score.name
    folder.mkdir(exist_ok=True)

    for n in names:   # one after another: how far each note strays comes from a single stream, and a rebuild has to play the same
        if n not in score.cuts:
            score.midi(n, folder / (n + '.mid'))
    with ThreadPoolExecutor(6) as ex:
        parts = dict(zip(names, ex.map(lambda n: perform(a, score, n, folder), names)))
    size = max(len(p) for p in parts.values())
    dry, send = np.zeros((size, 2)), np.zeros((size, 2))
    report = {}
    for n, x in parts.items():
        s, lufs = score.stems[n], loudness(x)
        x = pan(x * db(-22 + s['role'] - lufs), s['pan'])
        report[n] = lufs
        dry[:len(x)] += x
        send[:len(x)] += x * s['send']
    echo = convolve(send, room(rt, bright=dark))
    out = np.zeros((len(echo), 2))
    out[:size] = dry
    out += echo * wet * 2.2
    out = out[:int((score.seconds(score.end()) + tail) * SR)]
    if not master:
        return out, report
    out = squeeze(highpass(out, 34))
    out *= db(target - loudness(out))
    out = limit(out)
    fade = int(SR * min(1.2, tail / 2))
    out[-fade:] *= np.linspace(1, 0, fade)[:, None] ** 1.5
    return out, report


def encode(a, x, path, quality=5, mono=False):
    raw = (x.mean(1) if mono and x.ndim == 2 else x).astype(np.float32)
    path.parent.mkdir(parents=True, exist_ok=True)
    subprocess.run([a.ffmpeg, '-v', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', '1' if raw.ndim == 1 else '2', '-i', '-',
                    '-map_metadata', '-1', '-c:a', 'libmp3lame', '-q:a', str(quality), str(path)], input=raw.tobytes(), check=True)


def load(a, path, mono=True, start=0, length=None):
    part = ['-ss', str(start)] + (['-t', str(length)] if length else []) if start or length else []
    raw = subprocess.run([a.ffmpeg, '-v', 'error', *part, '-i', str(path), '-ac', '1' if mono else '2', '-ar', str(SR), '-f', 'f32le', '-'], capture_output=True, check=True).stdout
    x = np.frombuffer(raw, np.float32).astype(np.float64)
    return x if mono else x.reshape(-1, 2)
