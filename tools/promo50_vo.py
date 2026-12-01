#!/usr/bin/env python3
"""Sprecher für den Update-Video »Chronicles« (Fassung 43), Kokoro bm_george wie im Kinotrailer. Schreibt tools/promo/vo50/<satz>.wav
und meta.json. python3 tools/promo50_vo.py <Ordner mit kokoro-v1.0.onnx und voices-v1.0.bin>"""
import sys, os, json, numpy as np, soundfile as sf
from kokoro_onnx import Kokoro
LINES = [
    ('vo1', 'bm_george', 0.80, "The gates burn again."),
    ('vo2', 'bm_george', 0.84, "Five factions. Five new chronicles."),
    ('vo3', 'bm_george', 0.84, "Learn how each of them fights."),
    ('vo4', 'bm_george', 0.84, "Find them in the new training menu."),
    ('vo5', 'bm_george', 0.84, "Your commander guides you, step by step."),
    ('vo6', 'bm_george', 0.84, "And every battle now begins above your homeworld."),
    ('vo7', 'bm_george', 0.84, "Five fleets. Five stories."),
    ('vo8', 'bm_george', 0.80, "Master them all."),
    ('vo9', 'bm_george', 0.76, "Command the armada."),
    ('vo10', 'bm_george', 0.82, "Rift Armada. The Chronicles update. Free on Google Play, and without ads."),
]
md = sys.argv[1]; out = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'promo', 'vo50'); os.makedirs(out, exist_ok=True)
k = Kokoro(os.path.join(md, 'kokoro-v1.0.onnx'), os.path.join(md, 'voices-v1.0.bin')); dur = {}; text = {}
for n, voice, speed, t in LINES:
    s, sr = k.create(t, voice=voice, speed=speed, lang='en-gb')
    a = np.abs(s); idx = np.where(a > 0.01 * a.max())[0]; s = s[max(0, idx[0] - int(0.02 * sr)):idx[-1] + int(0.1 * sr)]
    sf.write(os.path.join(out, n + '.wav'), s, sr, subtype='PCM_16'); dur[n] = round(len(s) / sr, 2); text[n] = t
json.dump({'sr': sr, 'dur': dur, 'text': text}, open(os.path.join(out, 'meta.json'), 'w'), indent=1); print(dur)
