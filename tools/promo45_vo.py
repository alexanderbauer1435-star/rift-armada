#!/usr/bin/env python3
"""Sprecher für den Mars-Film (Fassung 45): das Logbuch eines alten Admirals der Marsrepublik. Kokoro am_fenrir
(tools/promo45.py macht daraus eine raue Funkstimme). Schreibt tools/promo/vo45/<satz>.wav und meta.json.
python3 tools/promo45_vo.py <Ordner mit kokoro-v1.0.onnx und voices-v1.0.bin>"""
import sys, os, json, numpy as np, soundfile as sf
from kokoro_onnx import Kokoro
LINES = [
    ('vo1', 0.84, "Mars never trusted the gates."),
    ('vo2', 0.86, "So we built our own ships. Our own engines."),
    ('vo3', 0.86, "When the Silence came, every fleet in the sky went dark."),
    ('vo4', 0.80, "Except ours."),
    ('vo5', 0.84, "For forty years, we kept flying."),
    ('vo6', 0.84, "No shields. Just armor."),
    ('vo7', 0.82, "And rails."),
    ('vo8', 0.86, "Now the gates are open again. And everyone wants what we have."),
    ('vo9', 0.80, "Let them come."),
    ('vo10', 0.80, "Mars does not bend."),
    ('vo11', 0.86, "Rift Armada. Command the Martian Republic. New on Google Play. Free, and without ads."),
]
md = sys.argv[1]; out = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'promo', 'vo45'); os.makedirs(out, exist_ok=True)
k = Kokoro(os.path.join(md, 'kokoro-v1.0.onnx'), os.path.join(md, 'voices-v1.0.bin')); dur = {}; text = {}
for n, speed, t in LINES:
    s, sr = k.create(t, voice='am_fenrir', speed=speed, lang='en-us')
    a = np.abs(s); idx = np.where(a > 0.01 * a.max())[0]; s = s[max(0, idx[0] - int(0.02 * sr)):idx[-1] + int(0.1 * sr)]
    sf.write(os.path.join(out, n + '.wav'), s, sr, subtype='PCM_16'); dur[n] = round(len(s) / sr, 2); text[n] = t
json.dump({'sr': sr, 'dur': dur, 'text': text}, open(os.path.join(out, 'meta.json'), 'w'), indent=1); print(dur)
