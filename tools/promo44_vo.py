#!/usr/bin/env python3
"""Sprecher für den Brood-Film (Fassung 44): der Schwarm spricht mit vielen Stimmen zugleich. Jeder Satz in drei Kokoro-Stimmen
(tief: am_onyx, Flüstern: af_nicole, zweite Stimme: bf_isabella); tools/promo44.py legt sie übereinander, verschiebt die
Tonhöhen und bringt sie auf die Länge der Hauptstimme. Schreibt tools/promo/vo44/<satz>.<stimme>.wav und meta.json.
python3 tools/promo44_vo.py <Ordner mit kokoro-v1.0.onnx und voices-v1.0.bin>"""
import sys, os, json, numpy as np, soundfile as sf
from kokoro_onnx import Kokoro
LINES = [
    ('vo1', 0.80, "They closed the gates. They called it the Silence."),
    ('vo2', 0.78, "It was a quarantine."),
    ('vo3', 0.72, "Against us."),
    ('vo4', 0.80, "Forty years, we waited in the dark."),
    ('vo5', 0.80, "Then the gates flickered."),
    ('vo6', 0.80, "We do not build. We grow."),
    ('vo7', 0.80, "Their shields break."),
    ('vo8', 0.80, "Their armor melts."),
    ('vo9', 0.80, "And everything they lose becomes ours."),
    ('vo10', 0.76, "The Mother is awake."),
    ('vo11', 0.74, "Everything is biomass."),
    ('vo12', 0.84, "Rift Armada. Command the Brood. New on Google Play. Free, and without ads."),
]
VOICES = [('main', 'am_onyx', 'en-us'), ('whisper', 'af_nicole', 'en-us'), ('second', 'bf_isabella', 'en-gb')]
md = sys.argv[1]; out = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'promo', 'vo44'); os.makedirs(out, exist_ok=True)
k = Kokoro(os.path.join(md, 'kokoro-v1.0.onnx'), os.path.join(md, 'voices-v1.0.bin')); dur = {}; text = {}
for n, speed, t in LINES:
    for lay, voice, lang in VOICES:
        s, sr = k.create(t, voice=voice, speed=speed, lang=lang)
        a = np.abs(s); idx = np.where(a > 0.01 * a.max())[0]; s = s[max(0, idx[0] - int(0.02 * sr)):idx[-1] + int(0.1 * sr)]
        sf.write(os.path.join(out, '%s.%s.wav' % (n, lay)), s, sr, subtype='PCM_16')
        if lay == 'main': dur[n] = round(len(s) / sr, 2)
    text[n] = t
# die Endkarte spricht nur die Hauptstimme (Name und Store müssen klar verständlich sein)
json.dump({'sr': sr, 'dur': dur, 'text': text, 'solo': ['vo12']}, open(os.path.join(out, 'meta.json'), 'w'), indent=1); print(dur)
