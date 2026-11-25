#!/usr/bin/env python3
"""Fassung 41: Unterlagen für Google Play Spiele – Symbole (512 × 512) für alle Erfolge und Ranglisten und eine Tabelle
   mit Namen, Beschreibungen (Englisch und Deutsch) und Punkten zum Anlegen in der Play Console. Ausgabe: store/pgs/."""
import json, os, subprocess, math
from PIL import Image, ImageDraw, ImageFont, ImageFilter
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); OUT = os.path.join(ROOT, 'store', 'pgs')
js = "const fs=require('fs');const vm=require('vm');const c={};vm.createContext(c);for(const f of ['src/i18n_en.js'])vm.runInContext(fs.readFileSync(f,'utf8').replace(/^const EN =/m,'this.EN ='),c);const s=fs.readFileSync('src/progress.js','utf8');const m=s.match(/const BADGES = (\\[[\\s\\S]*?\\n\\]);/);vm.runInContext('this.B='+m[1],c);process.stdout.write(JSON.stringify({en:c.EN,b:c.B}));"
d = json.loads(subprocess.run(['node', '-e', js], cwd=ROOT, capture_output=True, text=True, check=True).stdout)
EN, B = d['en'], d['b']
SYM = {'first': '★', 'f_alliance': 'A', 'f_mars': 'M', 'f_legion': 'L', 'f_nexus': 'N', 'f_brood': 'B', 'hard': '⚔', 'odds': '3', 'blitz': '⚡', 'fortress': '✪', 'ace': '50', 'flank': '↻', 'salvage': '⚙', 'super': '☄', 'keep': '⚑', 'team': '⚭', 'waves20': '20', 'daily': '☀', 'daily7': '7', 'all5': '5', 'sortie': '➤', 'streak3': '3×', 'streak7': '7×', 'stars': '✦'}
COL = {'f_alliance': '#5fb8ff', 'f_mars': '#ff7a4a', 'f_legion': '#f2c14e', 'f_nexus': '#c9a0ff', 'f_brood': '#8be04a'}
PTS = {'first': 10, 'f_alliance': 25, 'f_mars': 25, 'f_legion': 25, 'f_nexus': 25, 'f_brood': 25, 'hard': 60, 'odds': 50, 'blitz': 40, 'fortress': 40, 'ace': 50, 'flank': 30, 'salvage': 30, 'super': 30, 'keep': 40, 'team': 20, 'waves20': 60, 'daily': 15, 'daily7': 40, 'all5': 100, 'sortie': 15, 'streak3': 40, 'streak7': 80, 'stars': 100}
FS = '/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf'
BC = os.path.join(ROOT, 'tools', 'fonts', 'bc-latin-700.ttf')
def rgb(h): h = h.lstrip('#'); return tuple(int(h[i:i + 2], 16) for i in (0, 2, 4))
def icon(path, sym, col, ring='#ffd27a'):
    S = 512; im = Image.new('RGB', (S, S), (6, 10, 22)); px = im.load(); c = rgb(col)
    for y in range(S):
        for x in range(S):
            r = math.hypot(x - S / 2, y - S * 0.45) / (S * 0.7); k = max(0, 1 - r) ** 1.6
            px[x, y] = tuple(int(b + (cc - b) * 0.55 * k) for b, cc in zip((6, 10, 22), c))
    dr = ImageDraw.Draw(im)
    pts = [(S / 2 + 200 * math.cos(math.pi / 6 + i * math.pi / 3), S / 2 + 200 * math.sin(math.pi / 6 + i * math.pi / 3)) for i in range(6)]
    dr.polygon(pts, outline=rgb(ring), width=14)
    pts2 = [(S / 2 + 170 * math.cos(math.pi / 6 + i * math.pi / 3), S / 2 + 170 * math.sin(math.pi / 6 + i * math.pi / 3)) for i in range(6)]
    dr.polygon(pts2, outline=tuple(int(v * 0.6) for v in rgb(ring)), width=4)
    f = ImageFont.truetype(BC if sym.isalnum() else FS, 200 if len(sym) == 1 else 150)
    glow = Image.new('RGBA', (S, S), (0, 0, 0, 0)); gd = ImageDraw.Draw(glow); gd.text((S / 2, S / 2), sym, font=f, fill=c + (255,), anchor='mm'); glow = glow.filter(ImageFilter.GaussianBlur(14))
    im.paste(glow, (0, 0), glow); dr = ImageDraw.Draw(im); dr.text((S / 2, S / 2), sym, font=f, fill=(255, 246, 226), anchor='mm')
    im.save(path)
rows = ['key;name_en;description_en;name_de;description_de;points;icon']
for b in B:
    k = b['id']; icon(os.path.join(OUT, 'icons', 'ach_' + k + '.png'), SYM.get(k, '★'), COL.get(k, '#8fe3ff'))
    rows.append(';'.join([k, EN.get(b['name'], b['name']), EN.get(b['desc'], b['desc']), b['name'], b['desc'], str(PTS.get(k, 20)), 'icons/ach_' + k + '.png']))
open(os.path.join(OUT, 'achievements.csv'), 'w', encoding='utf-8').write('\n'.join(rows) + '\n')
LB = [('daily', '◷', 'Daily sortie – best time', 'Tageseinsatz – Bestzeit', 'Zeitformat, niedrigere Werte sind besser (Millisekunden)'), ('xp', '★', 'Experience', 'Erfahrung', 'Zahl, höhere Werte sind besser'), ('streak', '7×', 'Longest daily streak', 'Längste Serie', 'Zahl, höhere Werte sind besser')]
lrows = ['key;name_en;name_de;format;icon']
for k, s, en, de, fm in LB:
    icon(os.path.join(OUT, 'icons', 'lb_' + k + '.png'), s, '#8fe3ff', '#8fe3ff'); lrows.append(';'.join([k, en, de, fm, 'icons/lb_' + k + '.png']))
open(os.path.join(OUT, 'leaderboards.csv'), 'w', encoding='utf-8').write('\n'.join(lrows) + '\n')
print(len(B), 'Erfolge,', len(LB), 'Ranglisten, Punkte gesamt', sum(PTS.get(b['id'], 20) for b in B))
