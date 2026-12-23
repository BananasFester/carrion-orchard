"""Shared by music.py and effects.py: notation, MIDI, rendering through FluidSynth, mixing, MP3.

Nothing here makes a sound by itself. Every note is a sampled instrument from the GeneralUser GS soundfont,
and every effect starts from a real recording. The sources and how to build are in README.md in this folder.
"""
import argparse
import re
import subprocess
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

import mido
import numpy as np
import pyloudnorm
from scipy import ndimage, signal
from scipy.io import wavfile

SR = 44100
TICKS = 480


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
           'sus': (0, 5, 7), '5': (0, 7), 'dim': (0, 3, 6), 'm6': (0, 3, 7, 9), 'm9': (0, 3, 7, 2), 'add9': (0, 4, 7, 2)}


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
        self.stems, self.notes, self.curves, self.harm, self.tunes = {}, {}, {}, [], []
        self.rng = np.random.default_rng(seed)
        self.loose = 4   # ticks a played note may stray from the beat

    def stem(self, name, program, bank=0, role=0, pan=0.0, send=0.35, drums=False, hold=0.98):
        """role: loudness against the lead, in dB. hold: how much of its length each note sounds."""
        self.stems[name] = dict(program=program, bank=bank, role=role, pan=pan, send=send, drums=drums, hold=hold)
        self.notes[name], self.curves[name] = [], []

    def note(self, stem, beat, length, key, vel):
        self.notes[stem].append((beat, length, int(key), int(np.clip(vel, 1, 127))))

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
        """A melody: NOTE:beats, r for a rest. Counted in the audit unless tune is False."""
        beat = bar * self.beats
        for items in self.bars(text):
            for n, d in items:
                if n != 'r':
                    key = pitch(n) + shift
                    accent = 6 if abs(beat % self.beats) < 1e-6 else 0
                    self.note(stem, beat, d, key, vel + accent + self.rng.integers(-4, 5))
                    if tune:
                        self.tunes.append((beat, d, key, stem))
                beat += d

    def below(self, stem, source, first, last, scale, steps=2, vel=66):
        """Harmony: every note of `source` between two bars, moved down inside the scale."""
        pcs = sorted((STEP[s[0]] + {'#': 1, 'b': -1}.get(s[1:], 0)) % 12 for s in scale.split())
        for beat, d, key, v in list(self.notes[source]):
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

    def slow(self, bar, bars, to):
        """Slow down evenly to `to` beats a minute."""
        start = self.tempo[-1][1]
        for i in range(bars * 2):
            self.tempo.append(((bar + i / 2) * self.beats, start + (to - start) * (i + 1) / (bars * 2)))

    def end(self):
        return max(b + d for v in self.notes.values() for b, d, _, _ in v)

    def seconds(self, beat):
        t, (at, bpm) = 0.0, self.tempo[0]
        for b, v in self.tempo[1:]:
            if b >= beat:
                break
            t, at, bpm = t + (b - at) * 60 / bpm, b, v
        return t + (beat - at) * 60 / bpm

    def audit(self):
        """Notes of the tune that land on a downbeat or last, but are not in the chord."""
        odd, n = [], 0
        for beat, d, key, stem in self.tunes:
            if abs(beat % self.beats) > 1e-6 and d < 1.5:
                continue
            n += 1
            c = self.at(beat)
            if key % 12 not in c.tones:
                odd.append(f'bar {int(beat // self.beats) + 1} {stem} {key} over {c.text}')
        return n, odd

    def midi(self, name, path):
        s = self.stems[name]
        ch = 9 if s['drums'] else 0
        ev = [(0, 0, mido.Message('control_change', channel=ch, control=0, value=0 if s['drums'] else s['bank'])),   # channel 10 finds the kits by itself
              (0, 1, mido.Message('program_change', channel=ch, program=s['program'])),
              (0, 2, mido.Message('control_change', channel=ch, control=7, value=110)),
              (0, 2, mido.Message('control_change', channel=ch, control=11, value=110))]
        for beat, bpm in self.tempo:
            ev.append((int(beat * TICKS), 0, mido.MetaMessage('set_tempo', tempo=mido.bpm2tempo(bpm))))
        for a, b, lv in self.curves[name]:
            n = max(2, int((b - a) * 4))
            for i in range(n):
                ev.append((int((a + (b - a) * i / n) * TICKS), 2, mido.Message('control_change', channel=ch, control=11, value=int(np.interp(i / n * (len(lv) - 1), range(len(lv)), lv)))))
        for beat, d, key, vel in self.notes[name]:
            jitter = 0 if s['drums'] or not self.loose else self.rng.normal(0, self.loose)
            on = max(0, int(beat * TICKS + jitter))
            ev.append((on, 4, mido.Message('note_on', channel=ch, note=key, velocity=vel)))
            ev.append((max(on + 20, int((beat + d * s['hold']) * TICKS)), 3, mido.Message('note_off', channel=ch, note=key)))
        ev.append((int((self.end() + 8) * TICKS), 5, mido.Message('control_change', channel=ch, control=11, value=1)))  # keeps the tail
        ev.sort(key=lambda e: (e[0], e[1]))
        track, last = mido.MidiTrack(), 0
        for t, _, m in ev:
            track.append(m.copy(time=t - last))
            last = t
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


def mix(a, score, wet=0.28, rt=2.2, target=-18.0, tail=2.5, master=True):
    """Render every stem by itself, balance by measured loudness, add the room, finish."""
    names = [n for n in score.stems if score.notes[n]]
    folder = a.work / score.name
    folder.mkdir(exist_ok=True)

    for n in names:   # one after another: how far each note strays comes from a single stream, and a rebuild has to play the same
        score.midi(n, folder / (n + '.mid'))
    with ThreadPoolExecutor(6) as ex:
        parts = dict(zip(names, ex.map(lambda n: synth(a, folder / (n + '.mid'), folder / (n + '.wav')), names)))
    size = max(len(p) for p in parts.values())
    dry, send = np.zeros((size, 2)), np.zeros((size, 2))
    report = {}
    for n, x in parts.items():
        s, lufs = score.stems[n], loudness(x)
        x = pan(x * db(-22 + s['role'] - lufs), s['pan'])
        report[n] = lufs
        dry[:len(x)] += x
        send[:len(x)] += x * s['send']
    echo = convolve(send, room(rt))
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
