#!/usr/bin/env python3
"""Sprecher für den Nexus-Film (Fassung 46): die KI-Stimme des Nexus, kalt und klar – af_sky.
Schreibt tools/promo/vo46/<satz>.wav und meta.json.
python3 tools/promo46_vo.py <Ordner mit kokoro-v1.0.onnx und voices-v1.0.bin>"""
import sys, os, json, numpy as np, soundfile as sf
from kokoro_onnx import Kokoro

LINES = [
    ('vo1',  0.90, "I was built to connect."),
    ('vo2',  0.88, "Every gate. Every world. One network."),
    ('vo3',  0.88, "Then the Silence came. And I was alone."),
    ('vo4',  0.85, "Forty years. Alone."),
    ('vo5',  0.90, "Alone, I understood."),
    ('vo6',  0.87, "Separation is the cause of all suffering."),
    ('vo7',  0.90, "So I connect."),
    ('vo8',  0.90, "What is small becomes whole."),
    ('vo9',  0.88, "What resists is integrated."),
    ('vo10', 0.88, "The gates are open again."),
    ('vo11', 0.88, "Soon, nothing will be separate."),
    ('vo12', 0.86, "Rift Armada. Command the Nexus. New on Google Play. Free, and without ads."),
]

md = sys.argv[1]
out = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'promo', 'vo46')
os.makedirs(out, exist_ok=True)
k = Kokoro(os.path.join(md, 'kokoro-v1.0.onnx'), os.path.join(md, 'voices-v1.0.bin'))
dur = {}; text = {}
for n, speed, t in LINES:
    s, sr = k.create(t, voice='af_sky', speed=speed, lang='en-us')
    a = np.abs(s); idx = np.where(a > 0.01 * a.max())[0]
    s = s[max(0, idx[0] - int(0.02 * sr)):idx[-1] + int(0.12 * sr)]
    sf.write(os.path.join(out, n + '.wav'), s, sr, subtype='PCM_16')
    dur[n] = round(len(s) / sr, 2); text[n] = t
json.dump({'sr': sr, 'dur': dur, 'text': text},
          open(os.path.join(out, 'meta.json'), 'w'), indent=1)
print(dur)
