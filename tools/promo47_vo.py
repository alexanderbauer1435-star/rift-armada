#!/usr/bin/env python3
"""Sprecherin für den Allianz-Film (Fassung 47): Admiralin Ilya Voss, ruhig und fest – af_heart.
Schreibt tools/promo/vo47/<satz>.wav und meta.json.
python3 tools/promo47_vo.py <Ordner mit kokoro-v1.0.onnx und voices-v1.0.bin>"""
import sys, os, json, numpy as np, soundfile as sf
from kokoro_onnx import Kokoro

LINES = [
    ('vo1',  0.88, "When the gates went silent, the Empire fell."),
    ('vo2',  0.88, "Twelve colonies were left alone in the dark."),
    ('vo3',  0.88, "We survived, because we shared everything."),
    ('vo4',  0.86, "Every ship shields the next."),
    ('vo5',  0.86, "I am Ilya Voss. Admiral of the Alliance."),
    ('vo6',  0.84, "Forty years. Not one colony lost."),
    ('vo7',  0.88, "Now the gates are open again."),
    ('vo8',  0.88, "And everyone wants what we built."),
    ('vo9',  0.90, "Shields up."),
    ('vo10', 0.86, "Hold the line."),
    ('vo11', 0.86, "No one fights alone."),
    ('vo12', 0.84, "We are the Alliance."),
    ('vo13', 0.88, "Rift Armada. Command the Alliance. New on Google Play. Free, and without ads."),
]

md = sys.argv[1]
out = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'promo', 'vo47')
os.makedirs(out, exist_ok=True)
k = Kokoro(os.path.join(md, 'kokoro-v1.0.onnx'), os.path.join(md, 'voices-v1.0.bin'))
dur = {}; text = {}
for n, speed, t in LINES:
    s, sr = k.create(t, voice='af_heart', speed=speed, lang='en-us')
    a = np.abs(s); idx = np.where(a > 0.01 * a.max())[0]
    s = s[max(0, idx[0] - int(0.02 * sr)):idx[-1] + int(0.12 * sr)]
    sf.write(os.path.join(out, n + '.wav'), s, sr, subtype='PCM_16')
    dur[n] = round(len(s) / sr, 2); text[n] = t
json.dump({'sr': sr, 'dur': dur, 'text': text},
          open(os.path.join(out, 'meta.json'), 'w'), indent=1)
print(dur)
