#!/usr/bin/env python3
"""Writes tests/fixtures/room.wav: a synthetic room (quiet, knocks, a steady alarm tone, speech-like rhythm).
Used with Chromium's --use-file-for-fake-audio-capture so the browser test hears something repeatable."""
import numpy as np, wave, pathlib
sr = 48000
rng = np.random.default_rng(3)
def silence(s): return rng.normal(0, 0.0006, int(sr * s))
def knock():
    n = int(sr * 0.18); t = np.arange(n) / sr
    return (rng.normal(0, 1, n) * 0.5 + np.sin(2 * np.pi * 180 * t) * 0.5) * np.exp(-t * 40) * 0.8
def alarm(s):
    n = int(sr * s); t = np.arange(n) / sr
    return 0.3 * np.sin(2 * np.pi * 3100 * t)
def speech(s):
    n = int(sr * s); t = np.arange(n) / sr
    f0 = 140 + 15 * np.sin(2 * np.pi * 0.7 * t)
    ph = 2 * np.pi * np.cumsum(f0) / sr
    sig = sum(np.sin(k * ph) * (0.3 if k == 1 else 1.0) / (1 + 0.15 * k) for k in range(1, 30))
    env = 0.68 + 0.32 * np.sin(2 * np.pi * 4 * t - 1.5)
    return 0.12 * sig * env + rng.normal(0, 0.003, n)
parts = [silence(2.5), knock(), silence(1.5), alarm(2.2), silence(2.0), speech(3.0), silence(2.0)]
x = np.concatenate(parts)
x = np.clip(x, -1, 1)
out = pathlib.Path(__file__).parent / 'fixtures'
out.mkdir(exist_ok=True)
with wave.open(str(out / 'room.wav'), 'wb') as w:
    w.setnchannels(1); w.setsampwidth(2); w.setframerate(sr)
    w.writeframes((x * 32767).astype('<i2').tobytes())
print('wrote', out / 'room.wav', round(len(x) / sr, 1), 's')
