#!/usr/bin/env python3
"""Release-Trailer Fassung 42 »Rift Armada – New on Google Play« (Englisch, 1920×1080, etwa 66 s).
Bild: Kinoszenen aus tools/promo/v-* (Kinotrailer), neue Funktionen aus tools/promo42_ui.js (u-codex, u-photo, u-card),
Kino-Look und Balken wie im Kinotrailer (tools/promo36.py), Funktionstitel im oberen Balken, Untertitel im unteren.
Ton: Trailermusik aus den Bausteinen des Kinotrailers, Spielgeräusche, Funksprüche des Spiels (src/vox/en), Sprecher
tools/promo/vo42 (tools/promo42_vo.py). Ausgabe store/promo/rift-armada-release.mp4.
python3 tools/promo42.py [cards|audio]   (ohne Argument: ganzer Film)"""
import os, sys, json, subprocess, importlib.util
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
_sp = importlib.util.spec_from_file_location('promo36', os.path.join(ROOT, 'tools', 'promo36.py')); P = importlib.util.module_from_spec(_sp); _sp.loader.exec_module(P)
m = P.m; PR, OUT, SR, FPS, W, H, BAR = P.PR, P.OUT, P.SR, P.FPS, P.W, P.H, P.BAR
P.VO = os.path.join(PR, 'vo42'); P.SRC = 'v-'
WORK = os.path.join(PR, 'work', 'rel42'); ENC = P.ENC; CYAN, WHITE, AMBER = P.CYAN, P.WHITE, P.AMBER
LINES = json.load(open(os.path.join(ROOT, 'tools', 'voice', 'lines.json'), encoding='utf-8'))
BARK = {'mars.attack.0': LINES['bark']['mars']['attack'][0]['en'], 'legion.attack.0': LINES['bark']['legion']['attack'][0]['en'], 'nexus.attack.1': LINES['bark']['nexus']['attack'][1]['en'], 'alliance.attack.1': LINES['bark']['alliance']['attack'][1]['en']}

# (Art, Name, Start in der Aufnahme, Dauer, Optionen) – vo: Sprecher (Einsatz in der Szene), bark: Funkspruch, cap: Titel oben
EDIT = [
    ('clip', 'c01gate', 0.3, 5.2, {'fin': 1.4, 'vo': [('vo1', 1.7)], 'static': 4.9}),
    ('clip', 'c02snatch', 0.3, 3.3, {'hook': 1, 'boom': 2.22, 'sfx': (['bite', 'bite', 'acid', 'hit'], 4.0)}),
    ('title', '', 0, 3.4, {}),
    ('clip', 'c04fleet', 0.3, 5.6, {'vo': [('vo2', 0.35)], 'fin': 0.3}),
    ('clip', 'c08mars', 0.5, 2.4, {'cap': 'VOICED RADIO CHATTER', 'bark': ('mars.attack.0', 0.25), 'braam': 1, 'sfx': (['cannon', 'cannon', 'auto', 'sboom', 'hit'], 6.0)}),
    ('clip', 'c09legion', 0.5, 2.4, {'cap': 'VOICED RADIO CHATTER', 'bark': ('legion.attack.0', 0.2), 'sfx': (['beam', 'beam', 'lance', 'shield'], 4.5)}),
    ('clip', 'c10nexus', 0.5, 2.4, {'cap': 'VOICED RADIO CHATTER', 'bark': ('nexus.attack.1', 0.25), 'braam': 1, 'sfx': (['beam', 'lance', 'shield', 'pd'], 4.5)}),
    ('clip', 'c06swarm', 0.3, 2.6, {'cap': 'FIVE FACTIONS', 'brood': 0.2, 'sfx': (['bite', 'acid', 'sboom', 'hit', 'bite'], 4.0)}),
    ('ui', 'codex', 0, 4.4, {'cap': 'NEW  ·  FLEET CODEX', 'vo': [('vo3', 0.4)], 'whoosh': 1}),
    ('ui', 'photo', 0, 4.0, {'cap': 'NEW  ·  PHOTO MODE', 'vo': [('vo4', 0.5)]}),
    ('ui', 'card', 0, 3.4, {'cap': 'NEW  ·  VICTORY CARDS & HIGHLIGHT VIDEOS', 'vo': [('vo5', 0.3)]}),
    ('clip', 'c11rail', 0.8, 1.4, {'cap': 'NEW  ·  AI RIVALS WITH PERSONALITY', 'whoosh': 1, 'vo': [('vo6', 0.2)], 'sfx': (['rail', 'rail', 'shdown', 'hit'], 4.0)}),
    ('clip', 'c12torp', 0.8, 1.4, {'cap': 'NEW  ·  AI RIVALS WITH PERSONALITY', 'whoosh': 1, 'sfx': (['torp', 'torp', 'sboom'], 5.0)}),
    ('clip', 'c13colossus', 0.3, 2.2, {'cap': 'NEW  ·  AI RIVALS WITH PERSONALITY', 'whoosh': 1, 'boom': 0.88, 'sfx': (['bite', 'acid', 'sboom'], 3.0)}),
    ('clip', 'c14fall', 0.6, 8.0, {'vo': [('vo7', 0.4)], 'braam': 1, 'boom': 3.18, 'fout': 0.9, 'white': 1, 'silence': 1, 'sfx': (['cannon', 'beam', 'rail', 'bite', 'sboom', 'lance', 'auto'], 6.0)}),
    ('clip', 'c15hero', 0.2, 6.2, {'fin': 1.1, 'white': 1, 'vo': [('vo8', 2.7)], 'sfx': (['sboom', 'boom'], 0.5, 0.8)}),
    ('end', '', 0, 9.2, {'vo': [('vo9', 0.7)], 'fout': 1.6}),
]
def timeline():
    t, out = 0.0, []
    for e in EDIT: out.append((t,) + e); t += e[3]
    return out, t
def meta(): return P.vo_meta()

# ---------------------------------------------------------------- Texte im Bild
def subs_for(tl, idx):
    """Untertitel einer Szene aus der Sprecherspur (auch Sätze, die in einer früheren Szene begonnen haben) und dem Funkspruch"""
    t0, kind, name, start, dur, o = tl[idx]; md = meta(); out = []
    for (u0, _, _, _, _, uo) in tl:
        for key, at in uo.get('vo', []):
            a = u0 + at - t0; d = md['dur'].get(key, 2.5)
            if a < dur - 0.3 and a + d + 0.3 > 0.35: out.append((md['text'].get(key, key), a, d, False))   # Reste unter 0,35 s nicht in die nächste Szene tragen
    if o.get('bark'): out.append((BARK[o['bark'][0]], o['bark'][1], 1.4, True))
    return out
def cap_png(path, txt):
    im = Image.new('RGBA', (W, H), (0, 0, 0, 0)); d = ImageDraw.Draw(im); f = m.font(m.FB, 50)
    m.spaced(d, (W / 2, (BAR - 50) / 2 - 2), txt, f, CYAN + (255,), 6, 'm', False); im.save(path); return path

def seg_clip(out, idx, tl):
    t0, kind, name, start, dur, o = tl[idx]
    src = os.path.join(PR, 'v-' + name); n = int(round(dur * FPS)); s0 = int(round(start * FPS))
    a = ['ffmpeg', '-loglevel', 'error', '-y', '-framerate', str(FPS), '-start_number', str(s0), '-i', os.path.join(src, '%04d.jpg')]
    fc = [P.look()]; cur = 'g'; k = 1
    for i, (txt, at, d, radio) in enumerate(subs_for(tl, idx)):
        p = P.sub_png(out + '.sub%d.png' % i, txt, radio); a += ['-i', p]; t1 = min(dur - 0.05, at + d + 0.3); fi = f",fade=t=in:st={at}:d=0.15:alpha=1" if at > 0.02 else ''
        fo = f",fade=t=out:st={max(0.0, at + 0.2, t1 - 0.2)}:d=0.2:alpha=1" if t1 < dur - 0.06 else ''
        fc.append(f"[{k}:v]format=rgba,loop=-1:1,trim=duration={dur}{fi}{fo}[s{k}];[{cur}][s{k}]overlay=shortest=1[o{k}]"); cur = 'o%d' % k; k += 1
    if o.get('cap'):
        p = cap_png(out + '.cap.png', o['cap']); a += ['-i', p]; prev = tl[idx - 1][5].get('cap') == o['cap']; nxt = idx + 1 < len(tl) and tl[idx + 1][5].get('cap') == o['cap']
        fi = '' if prev else ',fade=t=in:st=0.05:d=0.25:alpha=1'; fo = '' if nxt else f',fade=t=out:st={dur - 0.3}:d=0.25:alpha=1'
        fc.append(f"[{k}:v]format=rgba,loop=-1:1,trim=duration={dur}{fi}{fo}[c{k}];[{cur}][c{k}]overlay=shortest=1[o{k}]"); cur = 'o%d' % k; k += 1
    col = 'white' if o.get('white') else 'black'; f = f"[{cur}]format=yuv420p"
    if o.get('fin'): f += f",fade=t=in:st=0:d={o['fin']}:color={col}"
    if o.get('fout'): f += f",fade=t=out:st={dur - o['fout']}:d={o['fout']}:color={col}"
    fc.append(f + '[v]')
    P.run(a + ['-filter_complex', ';'.join(fc), '-map', '[v]', '-frames:v', str(n)] + ENC + [out + '.tmp.mp4']); os.replace(out + '.tmp.mp4', out)

# ---------------------------------------------------------------- neue Funktionen als Bildtafeln
def backdrop():
    im = P.last_frame('c04fleet', 60).filter(ImageFilter.GaussianBlur(16)); return Image.fromarray((np.asarray(im).astype(np.float32) * 0.42).astype(np.uint8))
def shadowed(im, r=22, blur=26, off=12, alpha=170):
    w, h = im.size; base = Image.new('RGBA', (w + blur * 4, h + blur * 4), (0, 0, 0, 0)); d = ImageDraw.Draw(base)
    d.rounded_rectangle([blur * 2, blur * 2 + off, blur * 2 + w, blur * 2 + h + off], radius=r, fill=(0, 0, 0, alpha)); base = base.filter(ImageFilter.GaussianBlur(blur))
    mk = Image.new('L', (w, h), 0); ImageDraw.Draw(mk).rounded_rectangle([0, 0, w - 1, h - 1], radius=r, fill=255); im = im.convert('RGBA'); im.putalpha(mk)
    base.alpha_composite(im, (blur * 2, blur * 2)); return base, blur * 2
def bars_and_text(im, subs, cap, t, dur, first_cap, last_cap):
    d = ImageDraw.Draw(im); d.rectangle([0, 0, W, BAR], fill=(0, 0, 0, 255)); d.rectangle([0, H - BAR, W, H], fill=(0, 0, 0, 255))
    if cap:
        a = (min(1, t / 0.25) if first_cap else 1) * (min(1, (dur - t) / 0.25) if last_cap else 1)
        L = Image.open(cap).convert('RGBA'); L.putalpha(Image.fromarray((np.asarray(L)[:, :, 3] * a).astype(np.uint8))); im.alpha_composite(L)
    for (txt, at, dd, radio, p) in subs:
        t1 = min(dur, at + dd + 0.3)
        if at - 0.01 <= t <= t1: a = min(1, (t - at) / 0.15 if at > 0.02 else 1, (t1 - t) / 0.2 if t1 < dur - 0.06 else 1); L = Image.open(p).convert('RGBA'); L.putalpha(Image.fromarray((np.asarray(L)[:, :, 3] * max(0, a)).astype(np.uint8))); im.alpha_composite(L)
    return im
def ui_frames(name, idx, tl, out):
    t0, kind, _, start, dur, o = tl[idx]; bg0 = backdrop()
    subs = [(txt, at, d, radio, P.sub_png(out + '.sub%d.png' % i, txt, radio)) for i, (txt, at, d, radio) in enumerate(subs_for(tl, idx))]
    cap = cap_png(out + '.cap.png', o['cap']) if o.get('cap') else None
    def bgz(i, n):
        z = 1.0 + 0.05 * i / n; bw, bh = int(W * z), int(H * z); return bg0.resize((bw, bh), Image.BILINEAR).crop(((bw - W) // 2, (bh - H) // 2, (bw - W) // 2 + W, (bh - H) // 2 + H)).convert('RGBA')
    ez = lambda x: x * x * (3 - 2 * x)
    if name == 'codex':
        dd = os.path.join(PR, 'u-codex'); RJ = json.load(open(os.path.join(dd, 'rects.json'))); per = RJ['plan'][0][2]; BG = {}
        def shot(i, n):
            s = min(len(RJ['rects']) - 1, i * len(RJ['rects']) // n); k = min(per - 1, i - s * n // len(RJ['rects'])); r = RJ['rects'][s]
            if s not in BG: BG[s] = Image.open(os.path.join(dd, 'bg%d.jpg' % s)).convert('RGBA')
            im = BG[s].copy(); md = Image.open(os.path.join(dd, '%d_%03d.png' % (s, max(0, k)))).convert('RGBA')
            if md.size != (r['w'], r['h']): md = md.resize((r['w'], r['h']), Image.LANCZOS)
            im.alpha_composite(md, (r['x'], r['y'])); return im.convert('RGB').crop((176, 66, 1744, 1014))   # nur das Kodexfenster (1560 × 940 mittig)
        def fr(i, n):
            t = i / FPS; im = bgz(i, n); src = shot(i, n)
            s = (H - 2 * BAR - 30) / src.height * (0.95 + 0.05 * ez(min(1, t / 0.6))) * (1 + 0.012 * t / dur); S = src.resize((int(src.width * s), int(src.height * s)), Image.LANCZOS); L, pad = shadowed(S, 14)
            a = min(1, t / 0.35); y = int((H - S.height) / 2 + (1 - ez(min(1, t / 0.45))) * 40)
            if a < 1: L.putalpha(Image.fromarray((np.asarray(L)[:, :, 3] * a).astype(np.uint8)))
            im.alpha_composite(L, ((W - S.width) // 2 - pad, y - pad)); return P.grain(bars_and_text(im, subs, cap, t, dur, True, True).convert('RGB'), 5, i)
        return fr
    if name == 'photo':
        ph = [Image.open(os.path.join(PR, 'u-photo', '%d.jpg' % k)).convert('RGB') for k in (2, 1, 3)]
        lay = [(-6, -420, 0.0), (4, 0, 1.15), (-3, 420, 2.3)]   # Drehung, x-Versatz, Einsatz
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
            return P.grain(bars_and_text(im, subs, cap, t, dur, True, True).convert('RGB'), 5, i)
        return fr
    if name == 'card':
        cd = Image.open(os.path.join(PR, 'u-card', 'card.png')).convert('RGB')
        def fr(i, n):
            t = i / FPS; im = bgz(i, n); u = ez(min(1, t / 0.5)); h = int((H - 2 * BAR - 40) * (0.9 + 0.1 * u) * (1 + 0.02 * t / dur)); w = int(cd.width * h / cd.height)
            C = cd.resize((w, h), Image.LANCZOS); L, pad = shadowed(C, 16, 24, 10, 180)
            if u < 1: L.putalpha(Image.fromarray((np.asarray(L)[:, :, 3] * min(1, t / 0.3)).astype(np.uint8)))
            im.alpha_composite(L, ((W - w) // 2 - pad, (H - h) // 2 - pad)); return P.grain(bars_and_text(im, subs, cap, t, dur, True, True).convert('RGB'), 5, i)
        return fr

def title_frames():
    fr0 = P.title_frames()   # Titel des Kinotrailers, darunter »NEW ON GOOGLE PLAY« statt »REAL-TIME SPACE STRATEGY«
    sub = P.text_layer('NEW ON GOOGLE PLAY', m.font(m.FS, 54), 14, CYAN); cover = None
    def fr(i, n):
        im = fr0(i, n).convert('RGBA'); t = i / FPS
        # alten Untertitel abdecken (Bereich unter dem Strich) und neuen setzen
        b = max(0, min(1, (t - 1.0) / 0.5)) * min(1, (n / FPS - t) / 0.5)
        y0 = int(H * 0.585); patch = im.crop((0, y0, W, y0 + 120)).filter(ImageFilter.GaussianBlur(40)); im.paste(patch, (0, y0))
        if b > 0: S2 = sub.copy(); S2.putalpha(Image.fromarray((np.asarray(sub)[:, :, 3] * b).astype(np.uint8))); im.alpha_composite(S2, ((W - S2.width) // 2, int(H * 0.6)))
        return im.convert('RGB')
    return fr
def end_frames():
    bg0 = P.last_frame('c04fleet', 20).filter(ImageFilter.GaussianBlur(10)); bg0 = Image.fromarray((np.asarray(bg0).astype(np.float32) * 0.3).astype(np.uint8))
    ic = m.icon(180); name = P.text_layer('RIFT ARMADA', m.font(m.FB, 66), 12)
    l1 = P.text_layer('NEW ON GOOGLE PLAY', m.font(m.FB, 132), 8, CYAN); l2 = P.text_layer('FREE  ·  NO ADS', m.font(m.FB, 104), 10)
    l3 = P.text_layer('NO IN-APP PURCHASES  ·  PLAYS OFFLINE', m.font(m.FS, 44), 6, (200, 214, 230))
    pill_f = m.font(m.FB, 44); pt = 'DOWNLOAD NOW  –  LINK IN THE DESCRIPTION'; pw = int(m.twidth(pt, pill_f, 5)) + 90
    pill = Image.new('RGBA', (pw, 82), (0, 0, 0, 0)); dp = ImageDraw.Draw(pill); dp.rounded_rectangle([0, 0, pw - 1, 81], radius=18, fill=CYAN + (255,)); m.spaced(dp, (pw / 2, 14), pt, pill_f, (6, 14, 26, 255), 5, 'm', False)
    items = [(ic, 0.2, 120), (name, 0.4, 318), (l1, 0.7, 410), (l2, 1.0, 560), (l3, 1.35, 700), (pill, 1.8, 800)]
    def fr(i, n):
        t = i / FPS; z = 1.0 + 0.04 * i / n; bw, bh = int(W * z), int(H * z)
        im = bg0.resize((bw, bh), Image.BILINEAR).crop(((bw - W) // 2, (bh - H) // 2, (bw - W) // 2 + W, (bh - H) // 2 + H)).convert('RGBA')
        for L, t0, y in items:
            a = max(0, min(1, (t - t0) / 0.5))
            if a <= 0: continue
            dy = int((1 - a) ** 2 * 30); X = L.copy(); X.putalpha(Image.fromarray((np.asarray(L)[:, :, 3] * a).astype(np.uint8))); im.alpha_composite(X, ((W - L.width) // 2, y + dy))
        return P.grain(im.convert('RGB'), 6, i + 999)
    return fr

def build_video():
    os.makedirs(WORK, exist_ok=True); tl, total = timeline(); lst = []
    for i, (t0, kind, name, start, dur, o) in enumerate(tl):
        out = os.path.join(WORK, '%02d.mp4' % i)
        if os.path.exists(out) and not os.environ.get('FORCE') and os.path.getmtime(out) > os.path.getmtime(__file__): print('  (vorhanden) %s %s' % (kind, name)); lst.append(out); continue
        if kind == 'clip': seg_clip(out, i, tl)
        elif kind == 'ui': P.seg_frames(out, ui_frames(name, i, tl, out), dur)
        elif kind == 'title': P.seg_frames(out, title_frames(), dur)
        else:
            fr = end_frames(); md = meta(); subs = [(md['text'][k], at, md['dur'][k], False, P.sub_png(out + '.sub%d.png' % j, md['text'][k])) for j, (k, at) in enumerate(o.get('vo', []))]
            fo = o.get('fout', 0)
            def fe(i2, n, fr=fr, subs=subs, dur=dur, fo=fo):
                im = fr(i2, n).convert('RGBA'); t = i2 / FPS
                for (txt, at, dd, radio, p) in subs:
                    t1 = min(dur, at + dd + 0.3)
                    if at <= t <= t1: a = min(1, (t - at) / 0.15, (t1 - t) / 0.2); L = Image.open(p).convert('RGBA'); L.putalpha(Image.fromarray((np.asarray(L)[:, :, 3] * max(0, a)).astype(np.uint8))); im.alpha_composite(L)
                if fo and t > dur - fo: im.alpha_composite(Image.new('RGBA', (W, H), (0, 0, 0, int(255 * min(1, (t - dur + fo) / fo)))))
                return im.convert('RGB')
            P.seg_frames(out, fe, dur)
        lst.append(out); print('%5.1f %s %s' % (t0, kind, name), flush=True)
    lf = os.path.join(WORK, 'list.txt'); open(lf, 'w').write(''.join("file '%s'\n" % p for p in lst))
    P.run(['ffmpeg', '-loglevel', 'error', '-y', '-f', 'concat', '-safe', '0', '-i', lf, '-c', 'copy', os.path.join(WORK, 'video.mp4')]); return total

# ---------------------------------------------------------------- Ton
add, lp, bp, saw, MIDI, BEAT, BARL, CH = m.add, m.lp, m.bp, m.saw, P.MIDI, P.BEAT, P.BARL, P.CH
def music(tl, total):
    n = int((total + 1) * SR); M = np.zeros((2, n)); T = {}
    for e in tl: T.setdefault(e[2] or e[1], e)
    t_hook = T['c02snatch'][0]; t_title = T['title'][0]; t_drive = T['c04fleet'][0]; t_fac = T['c08mars'][0]; t_feat = T['codex'][0]; t_mont = T['c11rail'][0]
    t_fall = T['c14fall'][0]; t_boom = t_fall + T['c14fall'][5]['boom']; t_hero = T['c15hero'][0]; t_end = T['end'][0]
    # Kaltstart: Dröhnen und Herzschlag
    add(M, P.drone(t_hook + 0.3), 0, 0.34)
    kt = np.arange(int(SR * 0.45)) / SR; thump = np.sin(2 * np.pi * np.cumsum(40 + 35 * np.exp(-kt * 25)) / SR) * np.exp(-kt * 9)
    for at in np.arange(1.2, t_hook - 0.2, 0.92): add(M, thump, at, 0.45); add(M, thump, at + 0.26, 0.28)
    add(M, m.riser(1.6), t_hook - 1.6, 0.4)
    # Hook und Titel
    add(M, P.braam2(MIDI(26), 3.0), t_hook, 0.9); add(M, P.taiko(1.4), t_hook, 1.0); add(M, P.sub_drop(), t_hook, 0.6)
    add(M, P.braam2(MIDI(26), 4.0), t_title, 1.1); add(M, P.taiko(1.7), t_title, 1.0); add(M, P.sub_drop(2.4), t_title, 0.8)
    add(M, P.choir([62, 66, 69, 74], t_drive - t_title + 0.6), t_title + 0.2, 0.5); add(M, m.riser(1.4), t_drive - 1.4, 0.45)
    # Antrieb: Ostinato und Trommeln von der Flotte bis zum Höhepunkt, über den neuen Funktionen etwas leiser
    pat = [0, 0, 12, 0, 0, 3, 0, 10]; e16 = BEAT / 4; tb = np.arange(int(SR * e16 * 0.95)) / SR
    for k in range(int((t_fall - t_drive) / e16)):
        at = t_drive + k * e16; bar = int((at - t_drive) / BARL); r = CH[bar % 4][0]; feat = t_feat <= at < t_mont
        u = (at - t_drive) / (t_fall - t_drive); g = (0.14 if feat else 0.2 + 0.1 * u) * (1 if k % 4 == 0 else 0.7)
        x = lp(saw(MIDI(r + pat[k % 8] - 12), tb, 0.004), 900 + 900 * u) * P.env_ad(len(tb), 0.004, 0.09); add(M, x, at, g, 0.35 if k % 2 else -0.35)
    tk = [0, 1.5, 2, 3, 3.5]
    for b in range(int((t_fall - t_drive) / BARL) + 1):
        for j, x in enumerate(tk):
            at = t_drive + b * BARL + x * BEAT
            if at >= t_fall - 0.05: continue
            feat = t_feat <= at < t_mont
            if feat and j not in (0, 2): continue
            add(M, P.taiko(1.0 if j in (0, 2) else 0.7, j), at, (0.6 if feat else 0.9) if j in (0, 2) else 0.55, (j - 2) * 0.15)
        at = t_drive + b * BARL + 2 * BEAT
        if at < t_fall: add(M, P.snare(b), at, 0.18, 0.1)
    for e in tl:
        if e[5].get('braam') and e[2] != 'c14fall': add(M, P.braam2(MIDI(26 if e[2] != 'c08mars' else 29), 2.4), e[0], 0.7); add(M, P.taiko(1.3), e[0], 0.8)
    # Funktionen: helle Glocken über den Tafeln
    for k, at in enumerate(np.arange(t_feat, t_mont - 0.3, BEAT * 2)):
        tt = np.arange(int(SR * 1.8)) / SR; f = MIDI([74, 78, 81, 76][k % 4]); x = (np.sin(2 * np.pi * f * tt) + 0.3 * np.sin(2 * np.pi * 2.01 * f * tt)) * np.exp(-tt * 2.2) * np.minimum(1, tt / 0.003); add(M, x, at, 0.12, 0.3 if k % 2 else -0.3)
    # Steigerung vor dem Höhepunkt
    add(M, P.choir([62, 65, 69, 74], t_fall - t_mont + 0.5), t_mont, 0.5)
    for k, at in enumerate(np.arange(t_mont, t_fall - 0.05, BEAT / 2)): add(M, P.taiko(0.8, k), at, 0.4 + 0.3 * (at - t_mont) / (t_fall - t_mont), 0.3 if k % 2 else -0.3)
    add(M, m.riser(2.2), t_fall - 2.2, 0.5)
    # Höhepunkt
    add(M, P.braam2(MIDI(26), 4.0), t_fall, 1.0); add(M, P.taiko(1.5), t_fall, 1.0)
    add(M, P.choir([62, 65, 69, 74, 77], t_boom - t_fall + 3.6), t_fall, 0.75); add(M, P.choir([58, 62, 65, 70], 2.8), t_boom + 2.6, 0.6)
    for b in range(int((t_boom - t_fall) / BEAT)): add(M, P.taiko(1.1, b), t_fall + b * BEAT, 0.6)
    add(M, P.braam2(MIDI(24), 5.0), t_boom, 1.1); add(M, P.sub_drop(2.4), t_boom, 1.0); add(M, P.taiko(1.6), t_boom, 1.0)
    # Stille nach dem Weißblitz, dann der Held, dann die Schlusskarte
    cut = t_hero - 0.75; i0 = int(cut * SR); i1 = int((t_hero + 0.25) * SR); M[:, i0 - int(0.35 * SR):i0] *= np.linspace(1, 0, int(0.35 * SR)) ** 2; M[:, i0:i1] = 0
    d_h = t_end - t_hero + 0.3; tt = np.arange(int(SR * d_h)) / SR
    add(M, lp(saw(MIDI(26), tt, 0.004) + 0.6 * saw(MIDI(38), tt, 0.006), 520) * np.minimum(1, tt / 2.0), t_hero + 0.4, 0.28)
    add(M, P.choir([62, 66, 69, 74], d_h - 0.4), t_hero + 1.2, 0.6); add(M, m.riser(2.4), t_end - 2.4, 0.55)
    add(M, P.braam2(MIDI(26), 5.5), t_end, 1.1); add(M, P.taiko(1.7), t_end, 1.0); add(M, P.sub_drop(2.6), t_end, 0.9)
    d_t = total - t_end + 0.5; tt = np.arange(int(SR * d_t)) / SR; fin = np.minimum(1, tt / 1.5) * np.minimum(1, np.maximum(0, total - t_end - tt) / 3.0)
    pad = sum(saw(MIDI(c), tt, 0.005) for c in [50, 54, 57, 62, 66]) / 5; add(M, lp(pad, 1300) * fin, t_end + 0.2, 0.22)
    add(M, P.choir([62, 66, 69, 74, 78], d_t - 0.5), t_end + 0.3, 0.45)
    return P.reverb(M, 2.8, 0.3)
def shutter():
    n = int(SR * 0.16); t = np.arange(n) / SR; nz = np.random.RandomState(3).randn(n)
    a = bp(nz, 2500, 9000) * np.exp(-t * 60); b = bp(nz, 1200, 6000) * np.exp(-np.maximum(0, t - 0.07) * 70) * (t > 0.07); x = a + 0.8 * b; return x / np.abs(x).max()
def build_audio(total):
    tl, _ = timeline(); n = int((total + 1) * SR); B = P.bank(); md = meta()
    MU = music(tl, total); FX = np.zeros((2, n)); V = np.zeros((2, n)); duck = np.ones(n)
    def ducking(a, b, k=0.45):
        i0 = int((a - 0.15) * SR); i1 = min(n, int((b + 0.25) * SR)); r = int(0.2 * SR)
        duck[i0:i1] = np.minimum(duck[i0:i1], k); duck[i0 - r:i0] = np.minimum(duck[i0 - r:i0], np.linspace(1, k, r)); duck[i1:i1 + r] = np.minimum(duck[i1:i1 + r], np.linspace(k, 1, len(duck[i1:i1 + r])))
    for idx, (t0, kind, name, start, dur, o) in enumerate(tl):
        if o.get('sfx'): s = o['sfx']; P.scatter(FX, B, t0 + (s[2] if len(s) > 2 else 0), t0 + dur, s[0], s[1], 70 + idx, 0.42)
        if o.get('boom') is not None: P.boom(FX, B, t0 + o['boom'], 1.0 if name == 'c14fall' else 0.75)
        if o.get('whoosh'): add(FX, P.whoosh(0.6, idx), t0 - 0.45, 0.35)
        if o.get('static') is not None:
            st = bp(np.random.RandomState(6).randn(int(SR * 0.5)), 600, 7000) * np.exp(-np.arange(int(SR * 0.5)) / SR * 4); add(V, st / np.abs(st).max(), t0 + o['static'], 0.4)
        if name == 'c01gate': add(FX, B['alarm'][0][:int(SR * 2.4)] * np.linspace(1, 0, int(SR * 2.4)) ** 0.5, t0 + 3.0, 0.16, 0.4)
        if o.get('silence'): add(FX, P.ringing(1.8), t0 + dur - 0.6, 0.6)
        if kind == 'ui' and name == 'photo':
            for at in (0.0, 1.15, 2.3): add(FX, shutter(), t0 + at, 0.55, 0.2)
        if kind == 'ui' and name in ('codex', 'card'): add(FX, B['click'][0] if 'click' in B else shutter(), t0 + 0.1, 0.4)
        if o.get('bark'):
            k, at = o['bark']; x = P.load_audio(os.path.join(ROOT, 'src', 'vox', 'en', k + '.mp3')); x /= max(1e-6, np.abs(x).max()); add(V, x, t0 + at, 0.85, 0.15); ducking(t0 + at, t0 + at + len(x) / SR, 0.5)
        if o.get('brood') is not None:
            x = P.load_audio(os.path.join(ROOT, 'src', 'vox', 'x', 'brood.attack.0.mp3')); x /= max(1e-6, np.abs(x).max()); add(FX, x, t0 + o['brood'], 0.7, -0.2)
        for key, at in o.get('vo', []):
            x = P.vo_proc(key); add(V, x, t0 + at, 0.95); ducking(t0 + at, t0 + at + md['dur'][key])
    FX = P.reverb(FX, 1.4, 0.18, 21); hero = [e for e in tl if e[2] == 'c15hero'][0][0]; i0 = int((hero - 0.75) * SR); FX[:, i0 - int(0.3 * SR):i0] *= np.linspace(1, 0, int(0.3 * SR)); FX[:, i0:int((hero + 0.25) * SR)] = 0
    add(FX, P.ringing(2.2), hero - 0.75, 0.5)
    V = P.reverb(V, 1.2, 0.12, 31)
    buf = MU * 0.8 * duck + FX * (0.6 + 0.4 * duck) * 0.9 + V * 1.25
    buf = buf[:, :int(total * SR)]; k = int(1.8 * SR); buf[:, -k:] *= np.linspace(1, 0, k) ** 1.5
    pk = np.abs(buf).max(); buf = np.tanh(buf / pk * 1.4) / np.tanh(1.4) * 0.92
    p = os.path.join(WORK, 'audio.wav'); os.makedirs(WORK, exist_ok=True); import wave
    w = wave.open(p, 'wb'); w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes((buf.T * 32767).astype(np.int16).tobytes()); w.close(); return p
def mux(total):
    os.makedirs(OUT, exist_ok=True); dst = os.path.join(OUT, 'rift-armada-release.mp4')
    P.run(['ffmpeg', '-loglevel', 'error', '-y', '-i', os.path.join(WORK, 'video.mp4'), '-i', os.path.join(WORK, 'audio.wav'), '-map', '0:v', '-map', '1:a', '-c:v', 'copy',
           '-af', 'loudnorm=I=-14:TP=-1.5:LRA=11', '-ar', '48000', '-c:a', 'aac', '-b:a', '256k', '-movflags', '+faststart', '-shortest', dst + '.tmp.mp4']); os.replace(dst + '.tmp.mp4', dst)
    print('fertig %.1f s, %.1f MB' % (total, os.path.getsize(dst) / 1e6)); return dst

if __name__ == '__main__':
    arg = sys.argv[1] if len(sys.argv) > 1 else ''
    tl, total = timeline()
    if arg == 'audio': print(build_audio(total))
    elif arg == 'cards':
        os.makedirs(WORK, exist_ok=True); title_frames()(70, 102).save(os.path.join(WORK, 'card-title.jpg'), quality=90); end_frames()(250, 276).save(os.path.join(WORK, 'card-end.jpg'), quality=90)
        for nm, at in (('codex', 2.0), ('photo', 3.4), ('card', 2.0)):
            i = [k for k, e in enumerate(tl) if e[2] == nm][0]; f = ui_frames(nm, i, tl, os.path.join(WORK, 'probe-' + nm)); n = int(round(tl[i][4] * FPS)); f(int(at * FPS), n).save(os.path.join(WORK, 'card-' + nm + '.jpg'), quality=90)
    else:
        build_video(); build_audio(total); mux(total)
