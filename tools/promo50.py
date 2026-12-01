#!/usr/bin/env python3
"""Update-Video Fassung 43 »Rift Armada – The Chronicles Update« (Englisch, 1920×1080, etwa 73 s).
Aufbau, Kino-Look, Musik und Tonmischung des Release-Trailers (tools/promo42.py) – dessen Quelltext wird hier mit neuem
Schnittplan geladen. Neu: je Volk eine Kinoszene mit Titel der Chronik, drei Tafeln mit Aufnahmen aus dem Spiel
(tools/promo50_ui.js: Ausbildungsseite, Chroniken im Einsatz, Heimatwelten), Sprecher tools/promo/vo50
(tools/promo50_vo.py). Ausgabe store/promo/rift-armada-chronicles-update.mp4.
python3 tools/promo50.py [audio|mux|probe]   (ohne Argument: ganzer Film)"""
import os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); src = open(os.path.join(HERE, 'promo42.py'), encoding='utf-8').read()
def rep(a, b, n=1):
    global src
    assert src.count(a) == n, (a, src.count(a)); src = src.replace(a, b)
CAPF = 'FIVE FACTIONS  ·  FIVE STORIES'
EDIT = '''EDIT = [
    ('clip', 'c01gate', 0.3, 5.2, {'fin': 1.4, 'vo': [('vo1', 1.7)], 'static': 4.9}),
    ('clip', 'c02snatch', 0.3, 3.3, {'hook': 1, 'boom': 2.22, 'sfx': (['bite', 'bite', 'acid', 'hit'], 4.0)}),
    ('title', '', 0, 3.4, {}),
    ('clip', 'c04fleet', 0.3, 5.6, {'vo': [('vo2', 0.35)], 'fin': 0.3}),
    ('clip', 'a05shields', 1.0, 2.6, {'cap': 'NEW  ·  CHRONICLE OF THE ALLIANCE', 'vo': [('vo3', 0.3)], 'braam': 1, 'sfx': (['beam', 'beam', 'shield', 'pd'], 4.5)}),
    ('clip', 'm06rails', 0.6, 2.6, {'cap': 'NEW  ·  CHRONICLE OF MARS', 'sfx': (['rail', 'cannon', 'auto', 'hit'], 5.0)}),
    ('clip', 'l05lances', 0.6, 2.6, {'cap': 'NEW  ·  CHRONICLE OF THE LEGION', 'bark': ('legion.attack.0', 0.5), 'braam': 1, 'sfx': (['beam', 'lance', 'lance', 'shield'], 4.5)}),
    ('clip', 'n04merge', 1.4, 2.6, {'cap': 'NEW  ·  CHRONICLE OF THE NEXUS', 'sfx': (['beam', 'shield', 'pd'], 3.5)}),
    ('clip', 'b04acid', 1.0, 2.6, {'cap': 'NEW  ·  CHRONICLE OF THE BROOD', 'braam': 1, 'brood': 0.2, 'sfx': (['bite', 'acid', 'acid', 'hit'], 4.5)}),
    ('ui', 'train', 0, 4.6, {'cap': 'NEW  ·  TRAINING MENU', 'vo': [('vo4', 0.5)], 'whoosh': 1}),
    ('ui', 'chron', 0, 5.4, {'cap': 'NEW  ·  LEARN EVERY FACTION, STEP BY STEP', 'vo': [('vo5', 0.5)]}),
    ('ui', 'home', 0, 4.8, {'cap': 'NEW  ·  HOMEWORLDS', 'vo': [('vo6', 0.4)]}),
    ('clip', 'c11rail', 0.8, 1.4, {'cap': CAPF, 'whoosh': 1, 'vo': [('vo7', 0.2)], 'sfx': (['rail', 'rail', 'shdown', 'hit'], 4.0)}),
    ('clip', 'c12torp', 0.8, 1.4, {'cap': CAPF, 'whoosh': 1, 'sfx': (['torp', 'torp', 'sboom'], 5.0)}),
    ('clip', 'c13colossus', 0.3, 2.2, {'cap': CAPF, 'whoosh': 1, 'boom': 0.88, 'sfx': (['bite', 'acid', 'sboom'], 3.0)}),
    ('clip', 'c14fall', 0.6, 8.0, {'vo': [('vo8', 0.4)], 'braam': 1, 'boom': 3.18, 'fout': 0.9, 'white': 1, 'silence': 1, 'sfx': (['cannon', 'beam', 'rail', 'bite', 'sboom', 'lance', 'auto'], 6.0)}),
    ('clip', 'c15hero', 0.2, 6.2, {'fin': 1.1, 'white': 1, 'vo': [('vo9', 2.7)], 'sfx': (['sboom', 'boom'], 0.5, 0.8)}),
    ('end', '', 0, 9.2, {'vo': [('vo10', 0.7)], 'fout': 1.6}),
]
'''
a = src.index('EDIT = ['); b = src.index('def timeline():'); src = src[:a] + 'CAPF = %r\n' % CAPF + EDIT + src[b:]
src = src[:src.index("if __name__ == '__main__':")]
rep("'vo42'", "'vo50'"); rep("'rel42'", "'upd50'"); rep("'rift-armada-release.mp4'", "'rift-armada-chronicles-update.mp4'")
rep("trim=duration={dur}", "trim=duration={dur + 0.2}", 2); rep("overlay=shortest=1", "overlay=eof_action=pass", 2)   # sonst fehlt je Szene ein Bild
rep("sub = P.text_layer('NEW ON GOOGLE PLAY'", "sub = P.text_layer('THE CHRONICLES UPDATE'")
rep("l1 = P.text_layer('NEW ON GOOGLE PLAY'", "l1 = P.text_layer('THE CHRONICLES UPDATE'")
rep("if kind == 'ui' and name == 'photo':", "if kind == 'ui' and name == 'home':"); rep("if kind == 'ui' and name in ('codex', 'card'):", "if kind == 'ui' and name in ('train', 'chron'):")
rep("MU = music(tl, total)", "MU = music(alias(tl), total)")
G = {'__name__': 'promo50', '__file__': os.path.abspath(__file__)}; exec(compile(src, 'promo42.py (als promo50)', 'exec'), G)
P, m, W, H, BAR, FPS, PR, WORK = G['P'], G['m'], G['W'], G['H'], G['BAR'], G['FPS'], G['PR'], G['WORK']
import numpy as np
from PIL import Image

def alias(tl):
    """die Musik des Release-Trailers hängt an dessen Szenennamen: Volksszenen = Fraktionsblock, Tafeln = Funktionen"""
    A = {'a05shields': 'c08mars', 'train': 'codex'}; return [(e[0], e[1], A.get(e[2], e[2])) + tuple(e[3:]) for e in tl]
G['alias'] = alias

def ui_frames(name, idx, tl, out):
    t0, kind, _, start, dur, o = tl[idx]; bg0 = G['backdrop'](); shadowed, bars = G['shadowed'], G['bars_and_text']
    subs = [(txt, at, d, radio, P.sub_png(out + '.sub%d.png' % i, txt, radio)) for i, (txt, at, d, radio) in enumerate(G['subs_for'](tl, idx))]
    cap = G['cap_png'](out + '.cap.png', o['cap']) if o.get('cap') else None
    def bgz(i, n):
        z = 1.0 + 0.05 * i / n; bw, bh = int(W * z), int(H * z); return bg0.resize((bw, bh), Image.BILINEAR).crop(((bw - W) // 2, (bh - H) // 2, (bw - W) // 2 + W, (bh - H) // 2 + H)).convert('RGBA')
    ez = lambda x: x * x * (3 - 2 * x)
    load = lambda d, ks: [Image.open(os.path.join(PR, d, '%d.jpg' % k)).convert('RGB') for k in ks]
    if name in ('train', 'chron'):
        ims = load('u-train', (1, 2)) if name == 'train' else load('u-chron', (1, 2, 3)); per = dur / len(ims); h0 = H - 2 * BAR - 30
        def fr(i, n):
            t = i / FPS; im = bgz(i, n); k = min(len(ims) - 1, int(t / per)); tk = t - k * per
            src_ = ims[k] if k == 0 or tk >= 0.3 else Image.blend(ims[k - 1], ims[k], ez(tk / 0.3))
            s = h0 / src_.height * (0.95 + 0.05 * ez(min(1, t / 0.6))) * (1 + 0.015 * t / dur); S = src_.resize((int(src_.width * s), int(src_.height * s)), Image.LANCZOS); L, pad = shadowed(S, 14)
            a = min(1, t / 0.35); y = int((H - S.height) / 2 + (1 - ez(min(1, t / 0.45))) * 40)
            if a < 1: L.putalpha(Image.fromarray((np.asarray(L)[:, :, 3] * a).astype(np.uint8)))
            im.alpha_composite(L, ((W - S.width) // 2 - pad, y - pad)); return P.grain(bars(im, subs, cap, t, dur, True, True).convert('RGB'), 5, i)
        return fr
    ph = load('u-home', (1, 2, 3)); lay = [(-6, -420, 0.0), (4, 0, 1.15), (-3, 420, 2.3)]   # Drehung, x-Versatz, Einsatz
    def card(p, sc):
        w, h = int(W * sc), int(H * sc); c = Image.new('RGB', (w + 24, h + 24), (245, 245, 240)); c.paste(p.resize((w, h), Image.LANCZOS), (12, 12)); return c
    def fr(i, n):
        t = i / FPS; im = bgz(i, n); flash = 0
        for k, (rot, dx, at) in enumerate(lay):
            if t < at: continue
            u = ez(min(1, (t - at) / 0.4)); sc = 0.41 + 0.06 * (1 - u); C = card(ph[k], sc).convert('RGBA'); C = C.rotate(rot * u, resample=Image.BICUBIC, expand=True)
            L, pad = shadowed(C, 4, 18, 8, 150); x = int(W / 2 + dx * u - C.width / 2); y = int(H / 2 - C.height / 2 + (1 - u) * 60); im.alpha_composite(L, (x - pad, y - pad))
            flash = max(flash, max(0, 1 - (t - at) / 0.18))
        if flash > 0: im.alpha_composite(Image.new('RGBA', (W, H), (255, 255, 255, int(200 * flash))))
        return P.grain(bars(im, subs, cap, t, dur, True, True).convert('RGB'), 5, i)
    return fr
G['ui_frames'] = ui_frames

if __name__ == '__main__':
    arg = sys.argv[1] if len(sys.argv) > 1 else ''; tl, total = G['timeline']()
    if arg == 'audio': print(G['build_audio'](total))
    elif arg == 'mux': print(G['mux'](total))
    elif arg == 'probe':
        os.makedirs(WORK, exist_ok=True)
        for nm, at in (('train', 1.5), ('train', 3.6), ('chron', 1.0), ('home', 3.6)):
            i = [k for k, e in enumerate(tl) if e[2] == nm][0]; n = int(round(tl[i][4] * FPS)); ui_frames(nm, i, tl, os.path.join(WORK, 'probe-' + nm))(int(at * FPS), n).save(os.path.join(WORK, 'probe-%s-%s.jpg' % (nm, at)), quality=88)
        G['title_frames']()(70, 102).save(os.path.join(WORK, 'probe-title.jpg'), quality=88); G['end_frames']()(250, 276).save(os.path.join(WORK, 'probe-end.jpg'), quality=88)
        print('gesamt %.1f s' % total)
    else: G['build_video'](); G['build_audio'](total); G['mux'](total)
