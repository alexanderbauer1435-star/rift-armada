#!/usr/bin/env python3
"""Fassung 43: Stimmen der Volksfilme für die Chroniken. Nimmt einzelne Sätze der Filme (tools/promo/vo43…vo47, mit der
Stimmbearbeitung des jeweiligen Films aus tools/promo43…47.py) und legt sie als kleine MP3 nach src/vox/x/film_<satz>.mp3;
trägt sie in src/vox/map.json unter "film" → "x" ein (sprachneutral: die Stimmen sprechen Englisch, der Funktext
darunter steht in der Sprache des Spielers). python3 tools/chronvo.py"""
import os, json, subprocess, importlib.util
import numpy as np
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
def load(mod):
    sp = importlib.util.spec_from_file_location(mod, os.path.join(ROOT, 'tools', mod + '.py')); M = importlib.util.module_from_spec(sp); sp.loader.exec_module(M); return M
SETS = {'a': ('promo47', 'vo_voss', ['vo4', 'vo9', 'vo10', 'vo11', 'vo12']), 'm': ('promo45', 'vo_admiral', ['vo6', 'vo7', 'vo9', 'vo10']),
        'l': ('promo43', 'vo_leg', ['vo5', 'vo8', 'vo9']), 'n': ('promo46', 'vo_nexus', ['vo7', 'vo8', 'vo9', 'vo11']), 'b': ('promo44', 'vo_hive', ['vo6', 'vo7', 'vo9', 'vo10', 'vo11'])}
out = os.path.join(ROOT, 'src', 'vox', 'x'); mp = os.path.join(ROOT, 'src', 'vox', 'map.json'); m = json.load(open(mp)); film = {}
for fac, (mod, fn, keys) in SETS.items():
    F = load(mod); SR = F.SR
    for k in keys:
        x = np.asarray(getattr(F, fn)(k), dtype=np.float64); x = x / max(1e-6, np.abs(x).max()) * 0.89
        name = 'film_%s_%s.mp3' % (fac, k)
        subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', '1', '-i', '-', '-ar', '32000', '-b:a', '56k', os.path.join(out, name)], input=x.astype(np.float32).tobytes(), check=True)
        film[fac + '_' + k] = 'x/' + name
m['film'] = {'x': film}
json.dump(m, open(mp, 'w'), indent=1, ensure_ascii=False)
print(len(film), 'Sätze,', sum(os.path.getsize(os.path.join(out, os.path.basename(f))) for f in film.values()) // 1024, 'KB')
