"""How grim is the music? Nobody can listen here, so these numbers stand in for ears.

    python grim.py --ffmpeg FFMPEG ../../audio/music/*.mp3

sour    share of the time a semitone or a tritone sounds between two strong notes. The first, too friendly music had 0.11 to 0.34
sweet   share of the time the three strongest notes make a major chord. That one had up to 0.39
rough   how hard the partials beat against each other. A pure tone is 0, the first music was near 0.07
busy    notes that begin in a second. Fewer is heavier
middle  where the middle of the sound lies, in Hz. Lower is darker
phone   what a phone speaker loses, in LU. Past about -6 the piece falls apart there
"""
import argparse
import subprocess
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path

import numpy as np
from scipy import signal

from lib import SR, highpass, loudness


def measure(job):
    ffmpeg, path = job
    raw = subprocess.run([ffmpeg, '-v', 'error', '-i', path, '-ac', '2', '-ar', str(SR), '-f', 'f32le', '-'], capture_output=True, check=True).stdout
    x = np.frombuffer(raw, np.float32).astype(np.float64).reshape(-1, 2)
    m = x.mean(1)
    f, _, z = signal.stft(m, SR, nperseg=16384, noverlap=8192, window='blackmanharris')
    a = np.abs(z)
    loud = a.sum(0)
    sour, sweet, rough, n = 0, 0, [], 0
    for k in np.flatnonzero(loud > np.percentile(loud, 90) * 0.06):
        v = a[:, k]
        pk, _ = signal.find_peaks(v[:int(5000 / f[1])], height=v.max() * 0.03)
        if len(pk) < 2:
            continue
        pk = pk[np.argsort(v[pk])[::-1][:24]]
        hz, am, n = f[pk], v[pk] / v[pk].max(), n + 1
        i, j = np.triu_indices(len(hz), 1)   # Plomp and Levelt's curve, as fitted by Sethares
        low, apart = np.minimum(hz[i], hz[j]), np.abs(hz[i] - hz[j])
        s = 0.24 / (0.0207 * low + 18.96)
        rough.append((am[i] * am[j] * (np.exp(-3.5 * s * apart) - np.exp(-5.75 * s * apart))).sum() / (am ** 2).sum())
        notes = np.zeros(12)
        for h, w in zip(hz, am):
            if 60 < h < 1400:
                notes[int(round(12 * np.log2(h / 440))) % 12] += w
        on = [q for q in range(12) if notes[q] > notes.max() * 0.22]
        sour += any((p - q) % 12 in (1, 6, 11) for p in on for q in on if p != q)
        three = set(np.argsort(notes)[::-1][:3])
        sweet += any({r, (r + 4) % 12, (r + 7) % 12} == three for r in three)
    flux = np.maximum(0, np.diff(np.log1p(1000 * np.abs(signal.stft(m, SR, nperseg=2048, noverlap=1536)[2])), axis=1)).sum(0)
    starts, _ = signal.find_peaks(flux, height=np.median(flux) + 1.5 * flux.std(), distance=9)
    power = (a ** 2).sum(1)
    return Path(path).stem, len(m) / SR, sour / n, sweet / n, np.mean(rough), len(starts) / (len(m) / SR), (power * f).sum() / power.sum(), loudness(highpass(x, 350, 4)) - loudness(x)


if __name__ == '__main__':
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    p.add_argument('--ffmpeg', required=True)
    p.add_argument('files', nargs='+')
    args = p.parse_args()
    print('piece        sec   sour  sweet  rough   busy  middle  phone')
    with ProcessPoolExecutor(4) as pool:
        for name, sec, sour, sweet, rough, busy, middle, phone in pool.map(measure, [(args.ffmpeg, f) for f in args.files]):
            print(f'{name:10s} {sec:5.0f}  {sour:5.2f}  {sweet:5.2f}  {rough:5.3f}  {busy:5.2f}  {middle:6.0f}  {phone:5.1f}')
