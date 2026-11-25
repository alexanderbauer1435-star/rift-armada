#!/usr/bin/env python3
"""Sprecher für den Legion-Film (Fassung 43): Aurelian, die Seele im letzten Flaggschiff der Legion. Kokoro bm_george wie
die Funksprüche der Legion im Spiel (im Film tiefer, mit Hall). Schreibt tools/promo/vo43/<satz>.wav und meta.json.
python3 tools/promo43_vo.py <Ordner mit kokoro-v1.0.onnx und voices-v1.0.bin>"""
import sys, os, json, numpy as np, soundfile as sf
from kokoro_onnx import Kokoro
LINES = [
    ('vo1', 0.78, "Forty years ago, the gates went dark."),
    ('vo2', 0.74, "And the Legion slept."),
    ('vo3', 0.76, "Now they burn again."),
    ('vo4', 0.80, "Every ship of the Legion carries the soul of a fallen soldier."),
    ('vo5', 0.74, "I am Aurelian. First to fall. Last to yield."),
    ('vo6', 0.78, "But we were not the only ones waiting."),
    ('vo7a', 0.74, "We are few."),
    ('vo7b', 0.76, "Every loss has a name."),
    ('vo8', 0.76, "But no soul of the Legion is ever lost."),
    ('vo9', 0.74, "Rise, Legion. The Empire remembers."),
    ('vo10', 0.82, "Rift Armada. Command the Golden Legion. New on Google Play. Free, and without ads."),
]
md = sys.argv[1]; out = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'promo', 'vo43'); os.makedirs(out, exist_ok=True)
k = Kokoro(os.path.join(md, 'kokoro-v1.0.onnx'), os.path.join(md, 'voices-v1.0.bin')); dur = {}; text = {}
for n, speed, t in LINES:
    s, sr = k.create(t, voice='bm_george', speed=speed, lang='en-gb')
    a = np.abs(s); idx = np.where(a > 0.01 * a.max())[0]; s = s[max(0, idx[0] - int(0.02 * sr)):idx[-1] + int(0.1 * sr)]
    sf.write(os.path.join(out, n + '.wav'), s, sr, subtype='PCM_16'); dur[n] = round(len(s) / sr * 1.0, 2); text[n] = t
json.dump({'sr': sr, 'dur': dur, 'text': text}, open(os.path.join(out, 'meta.json'), 'w'), indent=1); print(dur)
