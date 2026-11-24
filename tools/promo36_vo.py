#!/usr/bin/env python3
"""Sprecher für den Kinotrailer (Fassung 36): Erzähler (bm_george, tief und ruhig) und Funkspruch (bf_emma).
Kokoro-Sprachmodell wie in tools/promo_vo.py. Schreibt tools/promo/vo36/<satz>.wav und meta.json.
python3 tools/promo36_vo.py <Ordner mit kokoro-v1.0.onnx und voices-v1.0.bin>"""
import sys, os, json, numpy as np, soundfile as sf
from kokoro_onnx import Kokoro
LINES = [
    ('radio', 'bf_emma', 0.98, "Gate Control to all ships. The gate is not responding. Something is coming through."),
    ('vo1', 'bm_george', 0.80, "For a hundred years, the gates carried us between the stars."),
    ('vo2', 'bm_george', 0.80, "We built fleets. We built empires."),
    ('vo3', 'bm_george', 0.80, "We never asked what was waiting on the other side."),
    ('vo4', 'bm_george', 0.84, "Now the Brood is hungry."),
    ('vo5', 'bm_george', 0.86, "Mars answers with steel."),
    ('vo6', 'bm_george', 0.86, "The Legion answers with faith."),
    ('vo7', 'bm_george', 0.82, "And the Nexus only watches."),
    ('vo8', 'bm_george', 0.80, "Five fleets. One Rift."),
    ('vo9', 'bm_george', 0.76, "Command the armada."),
    ('vo10', 'bm_george', 0.82, "Rift Armada. Available now on Google Play."),
]
md = sys.argv[1]; out = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'promo', 'vo36'); os.makedirs(out, exist_ok=True)
k = Kokoro(os.path.join(md, 'kokoro-v1.0.onnx'), os.path.join(md, 'voices-v1.0.bin')); dur = {}; text = {}
for n, voice, speed, t in LINES:
    s, sr = k.create(t, voice=voice, speed=speed, lang='en-gb' if voice.startswith('b') else 'en-us')
    a = np.abs(s); idx = np.where(a > 0.01 * a.max())[0]; s = s[max(0, idx[0] - int(0.02 * sr)):idx[-1] + int(0.1 * sr)]
    sf.write(os.path.join(out, n + '.wav'), s, sr, subtype='PCM_16'); dur[n] = round(len(s) / sr, 2); text[n] = t
json.dump({'sr': sr, 'dur': dur, 'text': text}, open(os.path.join(out, 'meta.json'), 'w'), indent=1); print(dur)
