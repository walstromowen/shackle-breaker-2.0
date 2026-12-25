"""The Fulgurite Construct's glass (frontend/src/assets/audio/sfx/abilities/): glass_shatter.mp3, a plate of it bursting, and glass_reform.mp3, the same
thing backwards, the pieces drawn in and closing. Made of sums of ringing shards and a crack of noise, no recording: the same files every time.

    python3 tools/voice/makeGlassSfx.py        (needs ffmpeg)
"""
import subprocess
from pathlib import Path
import numpy as np
from scipy.signal import butter, sosfilt

OUT = Path(__file__).resolve().parents[2] / 'frontend/src/assets/audio/sfx/abilities'
SR = 48000


def shatter(seconds, seed):
    rng = np.random.default_rng(seed)
    n = int(seconds * SR)
    out = np.zeros((n, 2))

    def add(at, sound, pan, gain):
        i = int(at * SR)
        s = sound[:n - i] * gain
        out[i:i + len(s), 0] += s * np.sqrt(1 - pan)
        out[i:i + len(s), 1] += s * np.sqrt(pan)

    t = np.arange(int(0.35 * SR)) / SR
    noise = rng.standard_normal(len(t))
    add(0, sosfilt(butter(2, [1800, 11000], 'band', fs=SR, output='sos'), noise) * np.exp(-t * 26), 0.5, 1.0)     # the crack
    add(0, np.sin(2 * np.pi * (150 * t - 90 * t * t)) * np.exp(-t * 30), 0.5, 0.9)                                    # the weight behind it
    for _ in range(95):                                                                                            # and the pieces, fewer and quieter
        at = min(rng.exponential(0.19), seconds - 0.1)
        f, ring = rng.uniform(1700, 7600), rng.uniform(14, 60)
        t = np.arange(int(0.3 * SR)) / SR
        s = sum(a * np.sin(2 * np.pi * f * r * t + rng.uniform(0, 6)) * np.exp(-t * ring * (1 + k)) for k, (r, a) in enumerate(((1, 1), (2.32, .5), (3.87, .25))) if f * r < 20000)
        add(at, s, rng.uniform(0.15, 0.85), 0.24 * np.exp(-at * 2.4) * rng.uniform(0.3, 1))
    out *= np.minimum(1, np.linspace(seconds, 0, n) / 0.08)[:, None]
    return out / np.abs(out).max() * 0.89


def save(name, audio):
    subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-f', 'f32le', '-ar', str(SR), '-ac', '2', '-i', '-', '-map_metadata', '-1', '-b:a', '64k', str(OUT / name)],
                   input=audio.astype('<f4').tobytes(), check=True)


if __name__ == '__main__':
    save('glass_shatter.mp3', shatter(1.1, 5))
    save('glass_reform.mp3', shatter(0.9, 8)[::-1])
