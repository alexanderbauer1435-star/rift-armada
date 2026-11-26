#!/usr/bin/env python3
"""Erzähler für den gemeinsamen Film aller fünf Völker (Fassung 49): eine eigene, neutrale Trailerstimme (am_michael),
die keinem Volk gehört – die Völker sprechen mit den Stimmen ihrer Filme (vo43…vo47).
Schreibt tools/promo/vo49/<satz>.wav und meta.json.
python3 tools/promo49_vo.py <Ordner mit kokoro-v1.0.onnx und voices-v1.0.bin>"""
import sys, os, json, numpy as np, soundfile as sf
from kokoro_onnx import Kokoro

LINES = [
    ('n1', 0.84, "Forty years ago, the gates went silent."),
    ('n2', 0.84, "Now they are open again."),
    ('n3', 0.84, "And five fleets are coming through."),
    ('n4', 0.82, "Five fleets. Five ways to win."),
    ('n5', 0.78, "Choose your side."),
    ('n6', 0.86, "Rift Armada. New on Google Play. Free, and without ads."),
]

md = sys.argv[1]
out = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'promo', 'vo49')
os.makedirs(out, exist_ok=True)
k = Kokoro(os.path.join(md, 'kokoro-v1.0.onnx'), os.path.join(md, 'voices-v1.0.bin'))
dur = {}; text = {}
for n, speed, t in LINES:
    s, sr = k.create(t, voice='am_michael', speed=speed, lang='en-us')
    a = np.abs(s); idx = np.where(a > 0.01 * a.max())[0]
    s = s[max(0, idx[0] - int(0.02 * sr)):idx[-1] + int(0.12 * sr)]
    sf.write(os.path.join(out, n + '.wav'), s, sr, subtype='PCM_16')
    dur[n] = round(len(s) / sr, 2); text[n] = t
json.dump({'sr': sr, 'dur': dur, 'text': text}, open(os.path.join(out, 'meta.json'), 'w'), indent=1)
print(dur)
