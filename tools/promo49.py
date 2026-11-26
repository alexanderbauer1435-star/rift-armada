#!/usr/bin/env python3
"""Gemeinsamer Film aller fünf Völker (Fassung 49) »Rift Armada – Five Factions« (Englisch, 1920×1080, etwa 79 s).
Ein Erzähler (tools/promo/vo49, tools/promo49_vo.py) öffnet und schließt; dazwischen stellt sich jedes Volk zehn Sekunden
lang selbst vor – mit dem Look, den Aufnahmen, der Stimme und den Funksprüchen seines Films (Fassungen 43–47), dazu
eine Parade der fünf Flotten und eine Schlusskarte »Choose your side«.
Bild: vorhandene Kinoaufnahmen tools/promo/v-<szene> (Volksfilme und Kinotrailer 36), Look je Volk, Untertitel, Volkskarten.
Ton: eine durchgehende Musik in d-Moll (96 bpm) mit den Instrumenten der Volksfilme; Spielgeräusche als Geräuschspur der
jeweiligen Filme (ohne Musik und Stimmen neu gemischt, ausgeschnitten an derselben Stelle der Aufnahme, also bildgenau).
Ausgabe store/promo/rift-armada-five-factions.mp4, .en.srt, thumbnail-five-factions-1280x720.jpg.
python3 tools/promo49.py [cards|audio|mux|srt|thumb]   (ohne Argument: ganzer Film)"""
import os, sys, json, wave, subprocess, importlib.util
import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageEnhance

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
def load(mod):
    sp = importlib.util.spec_from_file_location(mod, os.path.join(ROOT, 'tools', mod + '.py'))
    M = importlib.util.module_from_spec(sp); sp.loader.exec_module(M); return M
C = load('promo36')   # Kinotrailer: Look, Untertitel, Karten-Helfer, Trommeln, Chor
m = C.m; PR, OUT, SR, FPS, W, H, BAR = C.PR, C.OUT, C.SR, C.FPS, C.W, C.H, C.BAR
MODS = {'cine': 'promo36', 'legion': 'promo43', 'brood': 'promo44', 'mars': 'promo45', 'nexus': 'promo46', 'alliance': 'promo47'}
FAC = {k: load(v) for k, v in MODS.items() if k != 'cine'}
VOFN = {'cine': 'vo_proc', 'legion': 'vo_leg', 'brood': 'vo_hive', 'mars': 'vo_admiral', 'nexus': 'vo_nexus', 'alliance': 'vo_voss'}
VO = os.path.join(PR, 'vo49'); WORK = os.path.join(PR, 'work', 'five49'); NAME = 'five-factions'
ENC = ['-c:v', 'libx264', '-preset', 'veryfast', '-crf', '16', '-pix_fmt', 'yuv420p', '-r', str(FPS), '-video_track_timescale', '15360']
CYAN, WHITE, PALE = C.CYAN, C.WHITE, (226, 233, 242)
INFO = {
    'legion':   dict(name='THE GOLDEN LEGION', tag='NO SOUL IS EVER LOST', short='GOLDEN LEGION', col=(242, 193, 78)),
    'brood':    dict(name='THE BROOD', tag='IT EATS YOUR FLEET ALIVE', short='BROOD', col=(139, 224, 74)),
    'mars':     dict(name='THE MARTIAN REPUBLIC', tag='HEAVY ARMOR. HEAVIER GUNS.', short='MARTIAN REPUBLIC', col=(255, 122, 74)),
    'nexus':    dict(name='THE NEXUS', tag='IT TURNS YOUR SHIPS AGAINST YOU', short='NEXUS', col=(201, 160, 255)),
    'alliance': dict(name='THE ALLIANCE', tag='WE HOLD THE LINE', short='ALLIANCE', col=(95, 184, 255)),
}
ORDER = ['legion', 'brood', 'mars', 'nexus', 'alliance']
BARKS = {}
for k in ORDER: BARKS.update(getattr(FAC[k], 'BARK', {}))
BEAT, BARL = C.BEAT, C.BARL

# (Art, Szene, Start in der Aufnahme, Dauer, Optionen). src: Film, aus dessen Geräuschspur der Ton kommt (die Aufnahme
# muss dort im selben Zeitfenster benutzt sein); look: Look des Volks oder 'cine'; vo: (Sprecher, Satz, Einsatz);
# bark: (Funkspruch, Einsatz); card: Volkskarte; tag: Name des Volks in der Parade. Dauern in Schlägen (BEAT = 0,625 s).
b = lambda k: round(k * BEAT, 4)
EDIT = [
    ('clip', 'm02silence',   0.3, 4.6,   {'src': 'mars', 'look': 'cine', 'fin': 1.2, 'vo': [('narr', 'n1', 0.5)]}),
    ('clip', 'l02wake',      1.0, 3.0,   {'src': 'legion', 'look': 'cine', 'vo': [('narr', 'n2', 0.7)], 'gate': 0.6}),
    ('clip', 'c05rift',      2.0, 2.4,   {'src': 'cine', 'look': 'cine', 'vo': [('narr', 'n3', 0.12)]}),
    ('title', '', 0, b(6), {}),
    ('clip', 'l03sovereign', 2.2, b(7),  {'src': 'legion', 'look': 'legion', 'card': 'legion', 'vo': [('legion', 'vo5', 0.7)]}),
    ('clip', 'l05lances',    0.3, b(4),  {'src': 'legion', 'look': 'legion', 'bark': [('legion.attack.0', 1.45)]}),
    ('clip', 'l07rise',      1.6, b(5),  {'src': 'legion', 'look': 'legion', 'rise': 0.63}),
    ('clip', 'b07mother',    0.2, b(7),  {'src': 'brood', 'look': 'brood', 'card': 'brood', 'vo': [('brood', 'vo6', 0.8)]}),
    ('clip', 'b06hatch',     1.0, b(5),  {'src': 'brood', 'look': 'brood', 'vo': [('brood', 'vo9', 0.5)]}),
    ('clip', 'c07feed',      0.3, b(4),  {'src': 'brood', 'look': 'brood'}),
    ('clip', 'm05armor',     0.3, b(6),  {'src': 'mars', 'look': 'mars', 'card': 'mars', 'vo': [('mars', 'vo6', 0.7)]}),
    ('clip', 'm06rails',     0.3, b(5),  {'src': 'mars', 'look': 'mars', 'vo': [('mars', 'vo7', 0.25)], 'bark': [('mars.attack.0', 1.3)]}),
    ('clip', 'm07broadside', 2.3, b(5),  {'src': 'mars', 'look': 'mars', 'vo': [('mars', 'vo10', 1.3)], 'big': 2.27}),
    ('clip', 'n04merge',     1.0, b(5),  {'src': 'nexus', 'look': 'nexus', 'card': 'nexus', 'vo': [('nexus', 'vo8', 0.7)]}),
    ('clip', 'n05board',     1.9, b(6),  {'src': 'nexus', 'look': 'nexus', 'vo': [('nexus', 'vo9', 0.6)], 'bark': [('nexus.attack.1', 3.0)], 'take': [0.6, 2.9]}),
    ('clip', 'n05res',       1.3, b(5),  {'src': 'nexus', 'look': 'nexus', 'res': 0.4}),
    ('clip', 'a05shields',   0.3, b(7),  {'src': 'alliance', 'look': 'alliance', 'card': 'alliance', 'vo': [('alliance', 'vo4', 0.9)]}),
    ('clip', 'a07exodus',    0.3, b(5),  {'src': 'alliance', 'look': 'alliance', 'vo': [('alliance', 'vo11', 1.5)], 'exodus': 1.3}),
    ('clip', 'a08battle',    0.3, b(4),  {'src': 'alliance', 'look': 'alliance', 'bark': [('alliance.attack.1', 0.6)]}),
    ('clip', 'l08armada',    3.0, b(2),  {'src': 'legion', 'look': 'legion', 'tag': 'legion', 'vo': [('narr', 'n4', 0.3)]}),
    ('clip', 'b08tide',      3.0, b(2),  {'src': 'brood', 'look': 'brood', 'tag': 'brood'}),
    ('clip', 'm08line',      3.0, b(2),  {'src': 'mars', 'look': 'mars', 'tag': 'mars'}),
    ('clip', 'n07armada',    3.0, b(2),  {'src': 'nexus', 'look': 'nexus', 'tag': 'nexus', 'vo': [('narr', 'n5', 0.15)]}),
    ('clip', 'a09fleet',     3.0, b(2),  {'src': 'alliance', 'look': 'alliance', 'tag': 'alliance'}),
    ('end', '', 0, 9.0, {'vo': [('narr', 'n6', 0.8)], 'fout': 1.6}),
]

def timeline():
    t, out = 0.0, []
    for e in EDIT: out.append((round(t, 4),) + e); t += e[3]
    return out, round(t, 4)

def narr_meta():
    return json.load(open(os.path.join(VO, 'meta.json')))

def line(speaker, key):
    """(Text, Dauer) eines Satzes"""
    md = narr_meta() if speaker == 'narr' else FAC[speaker].meta()
    return md['text'][key], md['dur'][key]

def all_lines(tl):
    """alle Sätze und Funksprüche: (Filmzeit, Dauer, Text, Funk)"""
    out = []
    for (t0, kind, name, start, dur, o) in tl:
        for sp, key, at in o.get('vo', []):
            txt, d = line(sp, key); out.append((t0 + at, d, txt, False))
        for key, at in o.get('bark', []): out.append((t0 + at, 1.2, BARKS[key], True))
    out.sort(); return out

# ---------------------------------------------------------------- Bild
def look(key):
    return C.look() if key == 'cine' else FAC[key].look()

def fit_font(txt, face, size, maxw, sp=0):
    f = m.font(face, size)
    while m.twidth(txt, f, sp) > maxw and size > 20: size -= 2; f = m.font(face, size)
    return f

def glow_layer(L, mul):
    G = L.filter(ImageFilter.GaussianBlur(16))
    return Image.fromarray((np.asarray(G).astype(np.float32) * mul).clip(0, 255).astype(np.uint8), 'RGBA')

def card_png(path, fac):
    """Volkskarte über den ersten Sekunden eines Abschnitts: Name in der Farbe des Volks, Linie, ein Satz darunter"""
    I = INFO[fac]; col = I['col']; cy = int(H * 0.31)
    yy = np.arange(H)[:, None].astype(np.float32); xx = np.arange(W)[None, :].astype(np.float32)
    band = np.exp(-((yy - cy) / 165.0) ** 2) * np.exp(-((xx - W / 2) / 820.0) ** 2) * 0.62
    im = Image.fromarray(np.dstack([np.zeros((H, W, 3), np.uint8), (band * 255).astype(np.uint8)]), 'RGBA')
    T = C.text_layer(I['name'], fit_font(I['name'], m.FB, 124, 1560, 10), 10, col)
    px, py = (W - T.width) // 2, cy - T.height + 6
    im.alpha_composite(glow_layer(T, [1, 1, 1, 0.75]), (px, py)); im.alpha_composite(T, (px, py))
    d = ImageDraw.Draw(im); d.rectangle([W / 2 - 200, cy + 22, W / 2 + 200, cy + 25], fill=col + (235,))
    S = C.text_layer(I['tag'], m.font(m.FS, 42), 9, PALE); im.alpha_composite(S, ((W - S.width) // 2, cy + 44))
    im.save(path); return path

def tag_png(path, fac):
    """Name des Volks unten links in der Parade"""
    I = INFO[fac]; col = I['col']; im = Image.new('RGBA', (W, H), (0, 0, 0, 0))
    T = C.text_layer(I['name'], m.font(m.FB, 56), 8, col); x, y = 120, H - BAR - 128
    sh = Image.new('RGBA', (W, H), (0, 0, 0, 0)); ImageDraw.Draw(sh).rectangle([x - 40, y - 10, x + T.width + 40, y + T.height + 6], fill=(0, 0, 0, 120))
    im.alpha_composite(sh.filter(ImageFilter.GaussianBlur(28)))
    im.alpha_composite(glow_layer(T, [1, 1, 1, 0.6]), (x - 20, y)); im.alpha_composite(T, (x - 20, y))
    ImageDraw.Draw(im).rectangle([x, y - 8, x + 120, y - 3], fill=col + (255,))
    im.save(path); return path

def seg_clip(out, idx, tl, subs):
    t0, kind, name, start, dur, o = tl[idx]
    src = os.path.join(PR, 'v-' + name); n = int(round(dur * FPS)); s0 = int(round(start * FPS))
    have = len([x for x in os.listdir(src) if x.endswith('.jpg')]); assert s0 + n <= have, (name, s0, n, have)
    a = ['ffmpeg', '-loglevel', 'error', '-y', '-framerate', str(FPS), '-start_number', str(s0), '-i', os.path.join(src, '%04d.jpg')]
    fc = [look(o['look'])]; cur = 'g'; k = 1; ov = []
    if o.get('card'): ov.append((card_png(out + '.card.png', o['card']), 0.12, min(dur, 2.9), 0.35, 0.4))
    if o.get('tag'): ov.append((tag_png(out + '.tag.png', o['tag']), 0.05, dur + 1, 0.12, 0.2))
    for i, (at, d, txt, radio) in enumerate(subs):
        a0 = at - t0; a1 = min(at + d + 0.3, subs[i + 1][0] - 0.05 if i + 1 < len(subs) else 1e9) - t0
        if a1 <= 0.03 or a0 >= dur - 0.03: continue
        ov.append((C.sub_png(out + '.sub%d.png' % i, txt, radio), a0, a1, 0.15, 0.2))
    # Overlay länger als der Clip und ohne shortest=1: das Ende des Overlays darf den Clip nicht um ein Bild kürzen
    # (die Bildzahl begrenzt -frames:v; sonst verschiebt sich das Bild gegen den durchgehenden Ton)
    for (png, a0, a1, fin, fout) in ov:
        a += ['-i', png]
        fi = f",fade=t=in:st={a0:.3f}:d={fin}:alpha=1" if a0 > 0.02 else ''
        fo = f",fade=t=out:st={max(0.0, a0 + fin, a1 - fout):.3f}:d={fout}:alpha=1" if a1 < dur - 0.05 else ''
        fc.append(f"[{k}:v]format=rgba,loop=-1:1,trim=duration={dur + 0.2:.3f}{fi}{fo}[s{k}];[{cur}][s{k}]overlay=eof_action=pass[o{k}]")
        cur = 'o%d' % k; k += 1
    fl = f"[{cur}]format=yuv420p"
    if o.get('fin'): fl += f",fade=t=in:st=0:d={o['fin']}:color=black"
    fc.append(fl + '[v]')
    C.run(a + ['-filter_complex', ';'.join(fc), '-map', '[v]', '-frames:v', str(n)] + ENC + [out + '.tmp.mp4'])
    os.replace(out + '.tmp.mp4', out)

def dark(name, back, blur, k):
    im = C.last_frame(name, back).filter(ImageFilter.GaussianBlur(blur))
    return Image.fromarray((np.asarray(im).astype(np.float32) * k).astype(np.uint8))

def zoomed(bg0, i, n, z0=0.05):
    z = 1.0 + z0 * i / n; bw, bh = int(W * z), int(H * z)
    return bg0.resize((bw, bh), Image.BILINEAR).crop(((bw - W) // 2, (bh - H) // 2, (bw - W) // 2 + W, (bh - H) // 2 + H)).convert('RGBA')

def fade_layer(L, a):
    X = L.copy(); X.putalpha(Image.fromarray((np.asarray(L)[:, :, 3] * a).astype(np.uint8))); return X

def title_frames():
    """RIFT ARMADA mit Lichtstreif, darunter »Five factions · one rift« und fünf Farbbalken, die nacheinander aufleuchten"""
    bg0 = dark('c05rift', 1, 14, 0.30)
    T = C.text_layer('RIFT ARMADA', m.font(m.FB, 220), 28); tw, th = T.size; mask = np.asarray(T)[:, :, 3].astype(np.float32) / 255
    sub = C.text_layer('FIVE FACTIONS  ·  ONE RIFT', m.font(m.FS, 50), 14, PALE)
    def fr(i, n):
        t = i / FPS; dur = n / FPS; im = zoomed(bg0, i, n)
        a = min(1, t / 0.5) * min(1, (dur - t) / 0.5); s = 1.05 - 0.05 * min(1, t / 1.0) ** 0.5 + 0.012 * t / dur
        x = np.arange(tw)[None, :] - np.arange(th)[:, None] * 0.35; c = (t - 0.4) / 1.3 * (tw + 400) - 200
        shine = np.exp(-((x - c) / 60) ** 2) * (0.4 < t < 2.0)
        rgb = np.dstack([np.full((th, tw), 235.0), np.full((th, tw), 240.0), np.full((th, tw), 248.0)]) + shine[:, :, None] * 60
        L = Image.fromarray(np.dstack([np.clip(rgb, 0, 255), mask * 255 * a]).astype(np.uint8), 'RGBA').resize((int(tw * s), int(th * s)), Image.BICUBIC)
        px, py = (W - L.width) // 2, int(H * 0.40 - L.height / 2)
        im.alpha_composite(glow_layer(L, [0.5, 0.8, 1.0, 0.6]), (px, py)); im.alpha_composite(L, (px, py))
        b_ = max(0, min(1, (t - 0.9) / 0.5)) * min(1, (dur - t) / 0.5)
        if b_ > 0: im.alpha_composite(fade_layer(sub, b_), ((W - sub.width) // 2, int(H * 0.57)))
        d = ImageDraw.Draw(im); sw, gap = 150, 16; x0 = W / 2 - (5 * sw + 4 * gap) / 2
        for k, fac in enumerate(ORDER):
            q = max(0, min(1, (t - 1.35 - 0.14 * k) / 0.3)) * min(1, (dur - t) / 0.5)
            if q > 0:
                xa = x0 + k * (sw + gap); col = INFO[fac]['col']
                d.rectangle([xa, H * 0.68, xa + sw * q, H * 0.68 + 5], fill=col + (int(255 * q),))
        return C.grain(im.convert('RGB'), 7, i)
    return fr

def faction_row(size=40):
    """die fünf Völker in ihren Farben, durch Punkte getrennt"""
    f = m.font(m.FB, size); parts = []
    for k, fac in enumerate(ORDER):
        if k: parts.append(('  ·  ', (150, 160, 176)))
        parts.append((INFO[fac]['short'], INFO[fac]['col']))
    ws = [m.twidth(p, f, 5) for p, _ in parts]; im = Image.new('RGBA', (int(sum(ws)) + 40, int(size * 1.5)), (0, 0, 0, 0)); d = ImageDraw.Draw(im); x = 20
    for (p, col), w in zip(parts, ws): m.spaced(d, (x, 0), p, f, col + (255,), 5, 'l', False); x += w
    return im

def end_frames():
    bg0 = dark('a09fleet', 20, 10, 0.26)
    ic = m.icon(150); name_ = C.text_layer('RIFT ARMADA', m.font(m.FB, 60), 12)
    l0 = C.text_layer('CHOOSE YOUR SIDE', m.font(m.FB, 104), 10, WHITE); row = faction_row(40)
    l1 = C.text_layer('NEW ON GOOGLE PLAY', m.font(m.FB, 116), 8, CYAN)
    l2 = C.text_layer('FREE  ·  NO ADS  ·  NO IN-APP PURCHASES', m.font(m.FS, 44), 6, (200, 214, 230))
    pill_f = m.font(m.FB, 42); pt = 'DOWNLOAD NOW  –  LINK IN THE DESCRIPTION'; pw = int(m.twidth(pt, pill_f, 5)) + 90
    pill = Image.new('RGBA', (pw, 80), (0, 0, 0, 0)); dp = ImageDraw.Draw(pill)
    dp.rounded_rectangle([0, 0, pw - 1, 79], radius=18, fill=CYAN + (255,)); m.spaced(dp, (pw / 2, 14), pt, pill_f, (6, 14, 26, 255), 5, 'm', False)
    items = [(ic, 0.2, 58), (name_, 0.4, 218), (l0, 0.65, 296), (row, 1.0, 438), (l1, 1.3, 506), (l2, 1.6, 664), (pill, 2.0, 756)]
    def fr(i, n):
        t = i / FPS; im = zoomed(bg0, i, n, 0.04)
        for L_, t0, y in items:
            a = max(0, min(1, (t - t0) / 0.5))
            if a > 0: im.alpha_composite(fade_layer(L_, a), ((W - L_.width) // 2, y + int((1 - a) ** 2 * 30)))
        return C.grain(im.convert('RGB'), 6, i + 999)
    return fr

def build_video():
    os.makedirs(WORK, exist_ok=True); tl, total = timeline(); subs = all_lines(tl); lst = []
    me = max(os.path.getmtime(__file__), os.path.getmtime(os.path.join(VO, 'meta.json')))
    for i, (t0, kind, name, start, dur, o) in enumerate(tl):
        out = os.path.join(WORK, '%02d-%s.mp4' % (i, name or kind))
        src = os.path.join(PR, 'v-' + name) if kind == 'clip' else None
        fresh = (os.path.exists(out) and not os.environ.get('FORCE') and os.path.getmtime(out) > me
                 and (not src or os.path.getmtime(out) > os.path.getmtime(src)))
        if fresh: print('  (vorhanden) %s %s' % (kind, name)); lst.append(out); continue
        if kind == 'clip': seg_clip(out, i, tl, subs)
        elif kind == 'title': C.seg_frames(out, title_frames(), dur)
        else:
            fr = end_frames(); fo = o.get('fout', 0); es = []
            for j, (sp, key, at) in enumerate(o.get('vo', [])):
                txt, dd = line(sp, key); es.append((at, min(dur, at + dd + 0.3), Image.open(C.sub_png(out + '.sub%d.png' % j, txt)).convert('RGBA')))
            def fe(i2, n, fr=fr, es=es, dur=dur, fo=fo):
                im = fr(i2, n).convert('RGBA'); t = i2 / FPS
                for (a0, a1, L) in es:
                    if a0 <= t <= a1: im.alpha_composite(fade_layer(L, max(0, min(1, (t - a0) / 0.15, (a1 - t) / 0.2))))
                if fo and t > dur - fo: im.alpha_composite(Image.new('RGBA', (W, H), (0, 0, 0, int(255 * min(1, (t - dur + fo) / fo)))))
                return im.convert('RGB')
            C.seg_frames(out, fe, dur)
        lst.append(out); print('%5.1f %s %s' % (t0, kind, name), flush=True)
    lf = os.path.join(WORK, 'list.txt'); open(lf, 'w').write(''.join("file '%s'\n" % p for p in lst))
    C.run(['ffmpeg', '-loglevel', 'error', '-y', '-f', 'concat', '-safe', '0', '-i', lf, '-c', 'copy', os.path.join(WORK, 'video.mp4')])
    return total

# ---------------------------------------------------------------- Ton
add, lp, hp, bp, saw, MIDI = m.add, m.lp, m.hp, m.bp, m.saw, C.MIDI
L43, L44, L45, L46, L47 = (FAC[k] for k in ORDER)

def read_wav(p):
    w = wave.open(p, 'rb'); n = w.getnframes(); ch = w.getnchannels(); sr = w.getframerate()
    x = np.frombuffer(w.readframes(n), np.int16).astype(np.float64).reshape(-1, ch).T / 32767; w.close(); assert sr == SR; return x

def stem(key):
    """Geräuschspur eines Films: seine eigene Tonmischung ohne Musik, Sprecher und Funksprüche (Schreie der Brood bleiben)"""
    p = os.path.join(WORK, 'stem-%s.wav' % key); srcf = os.path.join(ROOT, 'tools', MODS[key] + '.py')
    if os.path.exists(p) and os.path.getmtime(p) > max(os.path.getmtime(srcf), os.path.getmtime(os.path.join(ROOT, 'tools', 'promo36.py'))): return read_wav(p)
    F = load(MODS[key]); Pm = F if key == 'cine' else F.P   # eigene Instanz: die Eingriffe bleiben hier
    tl, total = F.timeline()
    F.music = lambda tl_, total_: np.zeros((2, int((total_ + 1) * SR)))
    setattr(F, VOFN[key], lambda *a, **k: np.zeros(64))
    la = Pm.load_audio; vox = os.sep + 'vox' + os.sep + 'en' + os.sep
    Pm.load_audio = lambda path, *a, **k: np.zeros(64) if vox in path else la(path, *a, **k)
    F.WORK = os.path.join(WORK, 'stem-' + key); os.makedirs(F.WORK, exist_ok=True)
    os.replace(F.build_audio(total), p); print('  Geräuschspur', key, flush=True); return read_wav(p)

def film_pos(key, scene, start, dur):
    tl, _ = (C if key == 'cine' else FAC[key]).timeline()
    for (t0, kind, name, s0, d0, o) in tl:
        if kind == 'clip' and name == scene and s0 - 1e-6 <= start and start + dur <= s0 + d0 + 1e-6: return t0 + start - s0
    raise ValueError('Aufnahme %s %.2f–%.2f nicht im Film %s' % (scene, start, start + dur, key))

def vo_narr(key):
    """Erzähler: etwas tiefer gestimmt, Wärme und Präsenz, verdichtet"""
    p = os.path.join(VO, key + '.wav'); sr0 = narr_meta()['sr']; k = 0.94
    af = (f'asetrate={int(sr0 * k)},aresample={SR},atempo={1 / k:.4f},highpass=f=60,equalizer=f=140:t=q:w=1.2:g=3,'
          'equalizer=f=3200:t=q:w=1.0:g=2.5,acompressor=threshold=-20dB:ratio=3.5:attack=8:release=150:makeup=2')
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', p, '-af', af, '-ac', '1', '-ar', str(SR), '-f', 'f32le', '-'], capture_output=True, check=True).stdout
    x = np.frombuffer(raw, np.float32).astype(np.float64); return x / max(1e-6, np.abs(x).max())

def voice(sp, key):
    if sp == 'narr': return vo_narr(key)
    return getattr(FAC[sp], VOFN[sp])(key)

Dm, Bb, F_, Cm, A_ = [38, 50, 53, 57, 62], [34, 46, 50, 53, 58], [41, 48, 53, 57, 60], [36, 48, 52, 55, 60], [33, 45, 52, 57, 61]
D_, G_, Bm = [38, 50, 54, 57, 62, 66], [43, 55, 59, 62], [47, 54, 59, 62]
MARS_THEME = [(62, 1.5), (69, 0.5), (69, 1), (67, 1), (65, 1.5), (64, 0.5), (62, 2), (60, 1), (62, 1), (65, 1.5), (64, 0.5), (62, 4)]   # 16 Schläge

def music(tl, total):
    n = int((total + 1) * SR); M = np.zeros((2, n)); T = {e[2] or e[1]: e for e in tl}
    S = {e[5]['card']: e[0] for e in tl if e[5].get('card')}
    tt_, tp, te = T['title'][0], T['l08armada'][0], T['end'][0]
    sec_end = dict(zip(ORDER, [S[k] for k in ORDER[1:]] + [tp]))

    # I Kalter Einstieg: tiefes Dröhnen, ferne Glocke; das Tor erlischt; ein Tor flammt auf; der Riss – Steigerung zum Titel
    add(M, C.drone(tt_ + 0.6, 36.7), 0, 0.26)
    add(M, L43.bell(38, 7.0, 1), 0.4, 0.26, -0.15)
    add(M, L43.strings([50, 57, 62, 65], 4.2, 700), 0.6, 0.12)
    t_dark = T['m02silence'][0] + 3.43
    add(M, L45.powerdown(1.8, 300), t_dark, 0.22)
    t_gate = T['l02wake'][0] + T['l02wake'][5]['gate']
    add(M, C.braam2(MIDI(26), 3.2), t_gate, 0.55); add(M, C.sub_drop(1.8), t_gate, 0.5); add(M, L43.bell(50, 5.0, 3), t_gate, 0.25)
    add(M, L43.strings([50, 53, 57, 62], tt_ - t_gate + 0.3, 900), t_gate, 0.13)
    add(M, m.riser(2.4), tt_ - 2.4, 0.45)
    for k, at in enumerate(np.arange(tt_ - 1.25, tt_ - 0.05, 1.25 / 10)): add(M, C.taiko(0.4 + 0.5 * k / 10, k), at, 0.1 + 0.25 * k / 10)

    # Titel: großer Schlag in d-Moll, Chor, Blech
    add(M, C.braam2(MIDI(26), 4.2), tt_, 0.75); add(M, C.taiko(1.7), tt_, 0.9); add(M, C.sub_drop(2.6), tt_, 0.75)
    add(M, C.choir([62, 65, 69, 74], b(6) + 0.3, 3), tt_ + 0.05, 0.28)
    add(M, L47.brass([38, 50, 57, 62, 65, 69], b(6) + 0.2, 0.04, 700, 2600, 1.4), tt_, 0.28)

    # durchgehender Puls: Streicher-Achtel auf D vom ersten Volk bis zur Parade, langsam stärker
    for k, at in enumerate(np.arange(S['legion'], tp - 0.05, BEAT / 2)):
        maj = at >= S['alliance']
        nt = ([38, 38, 42, 38, 45, 38, 42, 40] if maj else [38, 38, 41, 38, 43, 38, 41, 40])[k % 8]
        add(M, L47.strings([nt, nt + 12], BEAT / 2 + 0.05, 900, 0.01, 0.06), at, 0.07 + 0.05 * (at - S['legion']) / (tp - S['legion']))

    # Übergang in jedes Volk: Sog vor dem Schnitt, Schlag auf dem Schnitt
    for fac in ORDER:
        a = S[fac]; add(M, C.whoosh(0.7, 3 + ORDER.index(fac)), a - 0.55, 0.22)
        add(M, C.taiko(1.5, 40 + ORDER.index(fac)), a, 0.85); add(M, C.sub_drop(2.0), a, 0.6)

    # II Legion: Chor und Glocken in d-Moll, Prozessionstrommeln, die Auferstehung im großen Blechakkord
    a0, a1 = S['legion'], sec_end['legion']
    add(M, L43.bell(50, 6.0, 3), a0, 0.38)
    for j, ch in enumerate([Dm, Bb, F_, A_]):
        at = a0 + j * BARL; add(M, C.choir(ch[1:], BARL + 0.4, 5 + j), at, 0.3); add(M, L43.strings(ch, BARL + 0.5, 1200), at, 0.12)
        add(M, L43.chime(ch[-1] + 12, j), at, 0.12, (j % 2 - 0.5) * 0.6)
    for bb in range(4):
        for j, x in enumerate([0, 2, 3, 3.5]):
            at = a0 + bb * BARL + x * BEAT; add(M, C.taiko(0.8 if j < 2 else 0.55, j + bb), at, 0.5 if j < 2 else 0.3, 0.2 if j % 2 else -0.2)
    tr = T['l07rise'][0] + T['l07rise'][5]['rise']
    add(M, C.braam2(MIDI(38), 2.6), tr, 0.55); add(M, L47.brass([38, 50, 57, 62, 66, 69], a1 - tr + 0.3, 0.04, 700, 2600, 0.8), tr, 0.34)
    add(M, L43.bell(62, 4.0, 9), tr, 0.22)

    # III Brood: dissonante Fläche, verzerrter Bass im 7/8, Herzschlag, Zirpen, Atmen
    a0, a1 = S['brood'], sec_end['brood']; d = a1 - a0
    add(M, L44.cluster([50, 51, 57, 58], d + 0.4, 800, 2), a0, 0.15); add(M, L44.grit_bass(d, 38, 3), a0, 0.24)
    add(M, L44.breath(d, 4), a0, 0.1); add(M, L44.chitter(d, 5, 7.0), a0, 0.05, 0.4)
    for k, at in enumerate(np.arange(a0, a1 - 0.1, BEAT)):
        add(M, L44.heartbeat(40), at, 0.32); add(M, L44.heartbeat(44), at + 0.18, 0.18)
    add(M, C.choir([62, 63, 69, 70], d, 7), a0 + BARL, 0.14)
    L47.toms(M, a0 + BARL, a1, 0.7, 120)

    # IV Mars: Marsch mit Trommel und Snare, Amboss auf der Eins, Blechstöße, das Horn
    a0, a1 = S['mars'], sec_end['mars']
    L45.march(M, a0, a1, 0.9, True)
    for bb in range(4):
        at = a0 + bb * BARL; add(M, L45.anvil(bb, 420 if bb % 2 == 0 else 560), at, 0.17, 0.3)
        add(M, L45.brass([Dm, Bb, F_, A_][bb], BEAT * 0.9, 0.02, 800, 2400, 0.15), at, 0.24)
        add(M, L45.brass([Dm, Bb, F_, A_][bb], BEAT * 0.9, 0.02, 800, 2400, 0.15), at + 2.5 * BEAT, 0.18)
    add(M, L45.horn(MARS_THEME, BEAT), a0 + 0.05, 0.2)
    add(M, C.braam2(MIDI(38), 2.4), T['m07broadside'][0] + T['m07broadside'][5]['big'], 0.6)

    # V Nexus: Kristallpuls in Achteln, Glockenarpeggio, ruhige Fläche und Kristallchor; Übernahme und Resonanz leuchten auf
    a0, a1 = S['nexus'], sec_end['nexus']; d = a1 - a0
    add(M, L46.crystal_pulse(MIDI(74), d, BEAT / 2), a0, 0.09)
    for k, at in enumerate(np.arange(a0, a1 - 0.1, BEAT / 2)):
        add(M, L46.bell(MIDI([62, 65, 69, 74, 77, 74, 69, 65][k % 8] + 12), 1.4, k), at, 0.05, (k % 2 - 0.5) * 0.7)
    add(M, L46.pad([38, 50, 57, 62, 65], d + 0.4, 1.5, 1.5, 700), a0, 0.22); add(M, L46.choir([62, 69, 74, 77], d, 1.5, 1400), a0, 0.13)
    for bb in range(4):
        for x in (0, 2): add(M, C.taiko(0.7, bb * 2 + x), a0 + bb * BARL + x * BEAT, 0.42)
    for at in T['n05board'][5]['take']:
        tk = T['n05board'][0] + at; add(M, L46.bell(MIDI(86), 2.5, 7), tk, 0.12); add(M, L46.bell(MIDI(93), 2.0, 8), tk + 0.08, 0.08)
    trs = T['n05res'][0] + T['n05res'][5]['res']
    add(M, C.braam2(MIDI(38), 3.0), trs, 0.7); add(M, C.sub_drop(2.0), trs, 0.6); add(M, L46.choir([62, 69, 74, 81], a1 - trs + 0.4, 0.3, 2000), trs, 0.2)

    # VI Allianz: D-Dur – das Horn spielt das Thema, Streicher, Harfe, Trommeln; der Exodus-Sprung
    a0, a1 = S['alliance'], sec_end['alliance']
    add(M, L47.shimmer(3.0, 1760, 5), a0, 0.13); add(M, L47.brass([38, 50, 57, 62, 66], 2.2, 0.03, 800, 2600, 1.0), a0, 0.28)
    for j, ch in enumerate([D_, G_, Bm, [45, 57, 61, 64]]):
        at = a0 + j * BARL; add(M, L47.strings(ch, BARL + 0.5, 1400, 0.6, 0.6), at, 0.16)
    add(M, L47.horn(L47.THEME, BEAT), a0 + 0.6, 0.26)
    for k, at in enumerate(np.arange(a0, a1 - 0.1, BEAT / 2)): add(M, L47.pluck([62, 66, 69, 74][k % 4] + 12, 1.4, k + 20, 1.2), at, 0.05, (k % 2 - 0.5) * 0.6)
    L47.toms(M, a0, a1, 0.9, 50)
    tx = T['a07exodus'][0] + T['a07exodus'][5]['exodus']
    add(M, C.braam2(MIDI(38), 3.0), tx, 0.75); add(M, C.sub_drop(2.2), tx, 0.7); add(M, C.choir([62, 66, 69, 74], a1 - tx + 0.5, 13), tx, 0.24)

    # VII Parade: auf jedem Schnitt Trommel und Blechakkord, Chor, Streicher in Sechzehnteln, Steigerung zur Schlusskarte
    chords = [Dm, Bb, F_, Cm, A_]
    for j, fac in enumerate(ORDER):
        at = tp + j * b(2); ch = chords[j]
        add(M, C.taiko(1.6, 60 + j), at, 0.9); add(M, L47.brass(ch, b(2) + 0.1, 0.03, 800, 2600, 0.3), at, 0.32)
        add(M, C.choir(ch[1:], b(2) + 0.3, 20 + j), at, 0.26)
        for x in (1, 1.5): add(M, C.taiko(0.7, 70 + j), at + x * BEAT, 0.42)
    for k, at in enumerate(np.arange(tp, te - 0.05, BEAT / 4)):
        nt = [62, 65, 69, 65][k % 4] + [0, -4, 3, -2, -1][min(4, int((at - tp) / b(2)))]
        add(M, L47.strings([nt], BEAT / 4 + 0.04, 2400, 0.005, 0.05), at, 0.08, (k % 2 - 0.5) * 0.4)
    add(M, m.riser(2.4), te - 2.4, 0.5)

    # Schluss: D-Dur mit Pauke, Blech, Chor, Glocke; das Horn erinnert an das Thema
    add(M, C.sub_drop(2.6), te, 0.9); add(M, C.taiko(1.7), te, 1.0); add(M, C.braam2(MIDI(26), 4.5), te, 0.7)
    add(M, L47.brass([38, 50, 57, 62, 66, 69, 74], total - te - 0.2, 0.08, 600, 2400, 3.0), te + 0.05, 0.36)
    add(M, C.choir([62, 66, 69, 74, 78], total - te + 0.5, 19), te, 0.28); add(M, L43.bell(50, 7.0, 11), te, 0.3)
    add(M, L47.horn(L47.THEME[:4], BEAT), te + 1.2, 0.2)
    for k, note in enumerate([62, 66, 69, 74]): add(M, L47.pluck(note + 12, 6.0, k + 300, 0.5), te + k * 0.08, 0.13, (k % 2 - 0.5) * 0.4)
    return C.reverb(M, 2.8, 0.30)

G_MU, G_FX = 0.68, 1.0   # Anteile von Musik und Geräuschspur in der Mischung

def build_audio(total):
    tl, _ = timeline(); n = int((total + 1) * SR)
    MU = music(tl, total); FX = np.zeros((2, n)); V = np.zeros((2, n)); duck = np.ones(n)
    def ducking(a, b_, k=0.42):
        i0 = max(0, int((a - 0.15) * SR)); i1 = min(n, int((b_ + 0.25) * SR)); r = int(0.2 * SR)
        duck[i0:i1] = np.minimum(duck[i0:i1], k)
        duck[max(0, i0 - r):i0] = np.minimum(duck[max(0, i0 - r):i0], np.linspace(1, k, len(duck[max(0, i0 - r):i0])))
        duck[i1:i1 + r] = np.minimum(duck[i1:i1 + r], np.linspace(k, 1, len(duck[i1:i1 + r])))
    stems = {}; f = int(0.012 * SR)
    for (t0, kind, name, start, dur, o) in tl:
        if kind == 'clip':
            key = o['src']; st = stems.get(key)
            if st is None: st = stems[key] = stem(key)
            a = int(round(t0 * SR)); L = int(round(dur * SR)); s0 = int(round(film_pos(key, name, start, dur) * SR))
            seg = st[:, s0:s0 + L].copy(); seg[:, :f] *= np.linspace(0, 1, f); seg[:, -f:] *= np.linspace(1, 0, f)
            FX[:, a:a + seg.shape[1]] += seg
        for sp, key, at in o.get('vo', []):
            x = voice(sp, key); add(V, x, t0 + at, 0.95); ducking(t0 + at, t0 + at + len(x) / SR)
        for key, at in o.get('bark', []):
            x = C.load_audio(os.path.join(ROOT, 'src', 'vox', 'en', key + '.mp3')); x /= max(1e-6, np.abs(x).max())
            add(V, x, t0 + at, 0.8, 0.15); ducking(t0 + at, t0 + at + len(x) / SR, 0.55)
    i0 = int(T_fin(tl) * SR); FX[:, :i0] *= np.linspace(0, 1, i0) ** 0.7   # mit dem Bild aus dem Schwarz
    V = C.reverb(V, 1.1, 0.10, 31)
    mu, fx, vv = MU * G_MU * duck, FX * (0.6 + 0.4 * duck) * G_FX, V * 1.25
    db = lambda x: 20 * np.log10(max(1e-9, float(np.sqrt((x ** 2).mean()))))
    marks = [(e[0], e[5].get('card') or e[5].get('tag') or e[1]) for e in tl if e[1] != 'clip' or e[5].get('card')] + [(total, '')]
    for (a0, nm), (a1, _) in zip(marks, marks[1:]):
        i0, i1 = int(a0 * SR), int(a1 * SR)
        print('  %5.1f–%5.1f %-9s Musik %6.1f dB  Geräusche %6.1f dB  Stimmen %6.1f dB' % (a0, a1, nm, db(mu[:, i0:i1]), db(fx[:, i0:i1]), db(vv[:, i0:i1])))
    buf = mu + fx + vv
    buf = buf[:, :int(total * SR)]; k = int(1.8 * SR); buf[:, -k:] *= np.linspace(1, 0, k) ** 1.5
    pk = np.abs(buf).max(); buf = np.tanh(buf / pk * 1.4) / np.tanh(1.4) * 0.92
    p = os.path.join(WORK, 'audio.wav'); os.makedirs(WORK, exist_ok=True)
    w = wave.open(p, 'wb'); w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR)
    w.writeframes((buf.T * 32767).astype(np.int16).tobytes()); w.close(); return p

def T_fin(tl):
    return tl[0][5].get('fin', 0.0)

def srt(tl):
    items = [(a, a + d + 0.3, ('[Radio] ' if r else '') + txt) for (a, d, txt, r) in all_lines(tl)]
    ts = lambda s: '%02d:%02d:%02d,%03d' % (s // 3600, s % 3600 // 60, s % 60, round((s - int(s)) * 1000) % 1000)
    for i in range(len(items) - 1):
        if items[i][1] > items[i + 1][0] - 0.05: items[i] = (items[i][0], items[i + 1][0] - 0.05, items[i][2])
    p = os.path.join(OUT, 'rift-armada-%s.en.srt' % NAME)
    open(p, 'w', encoding='utf-8').write(''.join('%d\n%s --> %s\n%s\n\n' % (i + 1, ts(a), ts(b_), t) for i, (a, b_, t) in enumerate(items)))
    return p

def mux(total):
    os.makedirs(OUT, exist_ok=True); dst = os.path.join(OUT, 'rift-armada-%s.mp4' % NAME)
    C.run(['ffmpeg', '-loglevel', 'error', '-y', '-i', os.path.join(WORK, 'video.mp4'), '-i', os.path.join(WORK, 'audio.wav'),
           '-map', '0:v', '-map', '1:a', '-c:v', 'libx264', '-preset', 'slow', '-crf', '23', '-pix_fmt', 'yuv420p',
           '-af', 'loudnorm=I=-14:TP=-1.5:LRA=11', '-ar', '48000', '-c:a', 'aac', '-b:a', '224k',
           '-movflags', '+faststart', '-shortest', dst + '.tmp.mp4'])
    os.replace(dst + '.tmp.mp4', dst); print('fertig %.1f s, %.1f MB' % (total, os.path.getsize(dst) / 1e6)); return dst

# Vorschaubild: fünf schräge Streifen, je ein Schiff im Look seines Volks – aus den Hochformat-Aufnahmen der Shorts
# (tools/promo48_scenes.js), die das Motiv schon senkrecht ins Bild setzen. (Ordner, Bild, Mitte x, y, Ausschnitthöhe)
THUMB = {
    'legion':   ('v-yc09legion', 30, 380, 760, 1400),
    'brood':    ('v-yb07mother', 60, 540, 1060, 1300),
    'mars':     ('v-ym08line', 150, 600, 900, 1400),
    'nexus':    ('v-yn06gate', 80, 560, 1240, 1200),
    'alliance': ('v-ya05shields', 60, 520, 980, 1400),
}
TINT = {'legion': (1.10, 0.98, 0.82), 'brood': (0.92, 1.05, 0.95), 'mars': (1.12, 0.94, 0.86), 'nexus': (1.0, 0.92, 1.12), 'alliance': (0.88, 1.0, 1.12)}

def thumb():
    TW, TH = 1280, 720; im = Image.new('RGB', (TW, TH)); sw = TW / 5; sk = 70   # Streifenbreite, Schräge
    for k, fac in enumerate(ORDER):
        sd, fr, cx, cy, ch = THUMB[fac]
        src = Image.open(os.path.join(PR, sd, '%04d.jpg' % fr)).convert('RGB')
        cw = ch * (sw + 2 * sk) / TH   # Ausschnitt um das Motiv im Seitenverhältnis des Streifens
        box = (int(cx - cw / 2), int(cy - ch / 2), int(cx + cw / 2), int(cy + ch / 2))
        piece = src.crop(box).resize((int(sw + 2 * sk), TH), Image.LANCZOS)
        piece = ImageEnhance.Contrast(piece).enhance(1.12); piece = ImageEnhance.Color(piece).enhance(1.15)
        piece = Image.fromarray(np.clip(np.asarray(piece).astype(np.float32) * TINT[fac], 0, 255).astype(np.uint8))
        x0 = k * sw - sk; mask = Image.new('L', (TW, TH), 0)
        xl0, xl1 = (0, 0) if k == 0 else (k * sw + sk, k * sw - sk)              # linke Kante oben/unten (außen bis zum Rand)
        xr0, xr1 = (TW, TW) if k == 4 else ((k + 1) * sw + sk, (k + 1) * sw - sk)
        ImageDraw.Draw(mask).polygon([(xl0, 0), (xr0, 0), (xr1, TH), (xl1, TH)], fill=255)
        layer = Image.new('RGB', (TW, TH)); layer.paste(piece, (int(x0), 0)); im.paste(layer, (0, 0), mask)
    a = np.asarray(im).astype(np.float32)
    yy = np.arange(TH)[:, None] / TH; shade = 0.42 * np.exp(-((yy - 0.0) / 0.22) ** 2) + 0.62 * np.exp(-((yy - 1.0) / 0.30) ** 2)
    a = a * (1 - shade[:, :, None]) + shade[:, :, None] * np.array([4, 8, 16])
    im = Image.fromarray(np.clip(a, 0, 255).astype(np.uint8)).convert('RGBA'); d = ImageDraw.Draw(im)
    for k in range(1, 5):   # helle Trennlinien
        d.line([(k * sw + sk, 0), (k * sw - sk, TH)], fill=(255, 255, 255, 200), width=3)
    T = C.text_layer('RIFT ARMADA', m.font(m.FB, 92), 12); px = (TW - T.width) // 2
    im.alpha_composite(glow_layer(T, [0.5, 0.8, 1.0, 0.7]), (px, 26)); im.alpha_composite(T, (px, 26))
    L = C.text_layer('CHOOSE YOUR SIDE', m.font(m.FB, 84), 8, WHITE); px = (TW - L.width) // 2
    im.alpha_composite(glow_layer(L, [0.4, 0.6, 1.0, 0.8]), (px, 520)); im.alpha_composite(L, (px, 520))
    f_ = m.font(m.FB, 34); s_ = 'FREE ON GOOGLE PLAY'; w = int(m.twidth(s_, f_, 4)) + 56; d = ImageDraw.Draw(im)
    d.rounded_rectangle([(TW - w) / 2, 632, (TW + w) / 2, 632 + 58], radius=16, fill=CYAN + (255,))
    m.spaced(d, (TW / 2, 641), s_, f_, (6, 14, 26, 255), 4, 'm', False)
    p = os.path.join(OUT, 'thumbnail-%s-1280x720.jpg' % NAME); im.convert('RGB').save(p, quality=90); return p

if __name__ == '__main__':
    arg = sys.argv[1] if len(sys.argv) > 1 else ''
    tl, total = timeline()
    if arg == 'thumb': print(thumb())
    elif arg == 'audio': print(build_audio(total))
    elif arg == 'srt': print(srt(tl))
    elif arg == 'mux': print(mux(total))
    elif arg == 'cards':
        os.makedirs(WORK, exist_ok=True)
        title_frames()(75, 112).save(os.path.join(WORK, 'card-title.jpg'), quality=90)
        end_frames()(240, 270).save(os.path.join(WORK, 'card-end.jpg'), quality=90)
        for fac in ORDER: card_png(os.path.join(WORK, 'card-%s.png' % fac), fac); tag_png(os.path.join(WORK, 'tag-%s.png' % fac), fac)
    else:
        build_video(); build_audio(total); mux(total); print(srt(tl)); print(thumb())
