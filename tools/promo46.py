#!/usr/bin/env python3
"""Nexus-Film Fassung 46 »Rift Armada – The Nexus« (Englisch, 1920×1080, etwa 75 s): die Geschichte des Nexus,
erzählt von der KI selbst – ruhig, kalt, absolut.
Bild: zehn Kinoszenen tools/promo/v-n01…n07 (tools/promo46_scenes.js), kristallvioletter Kino-Look,
Balken, Untertitel, Titel- und Schlusskarte. Ton: eigene Musik (Kristallglocken, Sinusflächen, Chor),
Spielgeräusche, Nexus-Funksprüche (src/vox/en), Sprecherin tools/promo/vo46 (tools/promo46_vo.py).
Ausgabe store/promo/rift-armada-nexus.mp4, store/promo/rift-armada-nexus.en.srt,
store/promo/thumbnail-nexus-1280x720.jpg.
python3 tools/promo46.py [cards|audio|srt|thumb]   (ohne Argument: ganzer Film)"""
import os, sys, json, subprocess, importlib.util
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
_sp = importlib.util.spec_from_file_location('promo36', os.path.join(ROOT, 'tools', 'promo36.py'))
P = importlib.util.module_from_spec(_sp); _sp.loader.exec_module(P)
m = P.m; PR, OUT, SR, FPS, W, H, BAR = P.PR, P.OUT, P.SR, P.FPS, P.W, P.H, P.BAR
VO = os.path.join(PR, 'vo46'); P.VO = VO; P.SRC = os.environ.get('SRCPREFIX', 'v-')
WORK = os.path.join(PR, 'work', 'nexus46')
ENC = ['-c:v', 'libx264', '-preset', 'veryfast', '-crf', '16', '-pix_fmt', 'yuv420p',
       '-r', str(FPS), '-video_track_timescale', '15360']
CYAN, WHITE = P.CYAN, P.WHITE
VIOLET, CRYSTAL, GHOST = (140, 60, 220), (200, 155, 255), (220, 210, 240)
NAME = 'nexus'
LINES = json.load(open(os.path.join(ROOT, 'tools', 'voice', 'lines.json'), encoding='utf-8'))
BARK = {'nexus.%s.%d' % (k, i): v[i]['en'] for k, v in LINES['bark']['nexus'].items()
        for i in range(len(v))}

EDIT = [
    ('clip', 'n01network', 0.3, 7.6, {'vo': [('vo1', 1.2), ('vo2', 4.0)],
                                       'bark': [('nexus.select.0', 2.6)], 'gate': 1, 'pulse': 1}),
    ('clip', 'n02alone',   0.3, 7.0, {'vo': [('vo3', 0.8), ('vo4', 4.5)], 'dark': 1.1, 'dim': (1.0, 2.8)}),
    ('clip', 'n03facet',   0.3, 7.6, {'vo': [('vo5', 1.0), ('vo6', 4.0)]}),
    ('title', '', 0, 4.2, {}),
    ('clip', 'n04merge',   0.3, 7.6, {'vo': [('vo7', 0.8), ('vo8', 3.6)],
                                       'bark': [('nexus.move.1', 2.1)], 'merge': [1.3, 2.6, 4.6]}),
    ('clip', 'n05board',   0.3, 7.0, {'vo': [('vo9', 0.9)], 'bark': [('nexus.attack.1', 3.4)],
                                       'board': [0.5, 2.7], 'take': [2.2, 4.5], 'kill': [5.4, 6.2],
                                       'sfx': (['beam', 'hit', 'pd', 'hit'], 3.5)}),
    ('clip', 'n05res',     0.3, 5.0, {'res': 1.4, 'kill': [3.6], 'big': 4.5,
                                       'sfx': (['rail', 'cannon', 'hit', 'pd'], 4.0)}),
    ('clip', 'n06gate',    0.3, 7.6, {'vo': [('vo10', 1.2)], 'gateon': 0.9, 'ab': 2.4,
                                       'kill': [3.0, 3.8, 5.6, 6.4], 'big': 4.6,
                                       'sfx': (['beam', 'beam', 'rail', 'hit', 'hit', 'shdown'], 7.0)}),
    ('clip', 'n06defense', 0.3, 4.6, {'bark': [('nexus.attack.0', 0.5)], 'kill': [1.0, 1.8, 3.4, 4.1], 'big': 2.6,
                                       'sfx': (['beam', 'beam', 'lance', 'hit', 'hit'], 6.5)}),
    ('clip', 'n07armada',  0.3, 7.6, {'vo': [('vo11', 1.2)]}),
    ('end',  '', 0, 9.6, {'vo': [('vo12', 0.8)], 'fout': 1.6}),
]

def timeline():
    t, out = 0.0, []
    for e in EDIT: out.append((t,) + e); t += e[3]
    return out, t

def meta(): return P.vo_meta()

# ---------------------------------------------------------------- Bild
def look(dim=None):
    """kristallvioletter Kino-Look: kühle Schatten, violette Lichter, chromatische Aberration, Vignette.
    dim = (Beginn, Dauer): das Bild wird ab Beginn langsam dunkler und blasser (die Stille)"""
    pre = ''
    if dim:
        r = f"clip((t-{dim[0]})/{dim[1]},0,1)"
        pre = (f"eq=eval=frame:brightness='-0.08*{r}':saturation='1-0.40*{r}':gamma='1-0.25*{r}',")
    return (f"[0:v]{pre}setsar=1,format=gbrp,split=3[a][b][c];"
            f"[b]curves=all='0/0 0.55/0 0.85/0.55 1/1',gblur=sigma=28[bl];"
            f"[c]scale=480:270,curves=all='0/0 0.6/0 1/1',gblur=sigma=80:sigmaV=0.5,"
            f"colorchannelmixer=rr=0.65:gg=0.70:bb=1.45,scale={W}:{H}[st];"
            f"[a][bl]blend=all_mode=screen:all_opacity=0.42[ab];[ab][st]blend=all_mode=screen:all_opacity=0.72[ac];"
            f"[ac]colorbalance=rs=0.03:gs=-0.02:bs=0.07:rm=-0.03:gm=0.01:bm=0.05:rh=-0.06:gh=-0.01:bh=0.13,"
            f"eq=contrast=1.1:saturation=0.88:gamma=1.03,"
            f"vignette=PI/4.4,format=yuv420p,rgbashift=rh=-3:bh=3,noise=alls=5:allf=t,"
            f"drawbox=x=0:y=0:w={W}:h={BAR}:color=black:t=fill,"
            f"drawbox=x=0:y={H - BAR}:w={W}:h={BAR}:color=black:t=fill[g]")

def barks_of(o): return o.get('bark', [])

def subs_for(tl, idx):
    t0, kind, name, start, dur, o = tl[idx]; md = meta(); allx = []
    for (u0, _, _, _, _, uo) in tl:
        for key, at in uo.get('vo', []):
            allx.append((u0 + at, md['dur'].get(key, 2.5), md['text'].get(key, key), False))
        for key, at in barks_of(uo):
            allx.append((u0 + at, 1.2, BARK[key], True))
    allx.sort(); out = []
    for i, (a, d, txt, radio) in enumerate(allx):
        if i + 1 < len(allx): d = min(d, allx[i + 1][0] - a - 0.35)
        a -= t0
        if a < dur - 0.3 and a + d + 0.3 > 0.35: out.append((txt, a, d, radio))
    return out

def seg_clip(out, idx, tl):
    t0, kind, name, start, dur, o = tl[idx]
    src = os.path.join(PR, 'v-' + name); n = int(round(dur * FPS)); s0 = int(round(start * FPS))
    have = len([x for x in os.listdir(src) if x.endswith('.jpg')])
    assert s0 + n <= have, (name, s0, n, have)
    a = ['ffmpeg', '-loglevel', 'error', '-y', '-framerate', str(FPS),
         '-start_number', str(s0), '-i', os.path.join(src, '%04d.jpg')]
    fc = [look(o.get('dim'))]; cur = 'g'; k = 1
    for i, (txt, at, d, radio) in enumerate(subs_for(tl, idx)):
        p = P.sub_png(out + '.sub%d.png' % i, txt, radio)
        a += ['-i', p]
        t1 = min(dur - 0.05, at + d + 0.3)
        fi = f",fade=t=in:st={at}:d=0.15:alpha=1" if at > 0.02 else ''
        fo = f",fade=t=out:st={max(0.0, at + 0.2, t1 - 0.2)}:d=0.2:alpha=1" if t1 < dur - 0.06 else ''
        fc.append(f"[{k}:v]format=rgba,loop=-1:1,trim=duration={dur + 0.2:.3f}{fi}{fo}[s{k}];"
                  f"[{cur}][s{k}]overlay=eof_action=pass[o{k}]")
        cur = 'o%d' % k; k += 1
    fl = f"[{cur}]format=yuv420p"
    if o.get('fin'): fl += f",fade=t=in:st=0:d={o['fin']}:color=black"
    if o.get('fout'): fl += f",fade=t=out:st={dur - o['fout']}:d={o['fout']}:color=black"
    fc.append(fl + '[v]')
    P.run(a + ['-filter_complex', ';'.join(fc), '-map', '[v]', '-frames:v', str(n)] + ENC
          + [out + '.tmp.mp4'])
    os.replace(out + '.tmp.mp4', out)

def dark(name, back, blur, k):
    im = P.last_frame(name, back).filter(ImageFilter.GaussianBlur(blur))
    return Image.fromarray((np.asarray(im).astype(np.float32) * k).astype(np.uint8))

def zoomed(bg0, i, n, z0=0.05):
    z = 1.0 + z0 * i / n; bw, bh = int(W * z), int(H * z)
    return bg0.resize((bw, bh), Image.BILINEAR).crop(
        ((bw - W) // 2, (bh - H) // 2, (bw - W) // 2 + W, (bh - H) // 2 + H)).convert('RGBA')

def fade_layer(L, a):
    X = L.copy(); X.putalpha(Image.fromarray((np.asarray(L)[:, :, 3] * a).astype(np.uint8))); return X

def title_frames():
    """'THE NEXUS' in Kristallviolett: materialisiert von links nach rechts wie anspringende Facetten"""
    bg0 = dark('n01network', 1, 14, 0.22)
    T = P.text_layer('THE NEXUS', m.font(m.FB, 170), 20, WHITE)
    if T.width > 1640: T = T.resize((1640, int(T.height * 1640 / T.width)), Image.LANCZOS)
    tw, th = T.size; mask = np.asarray(T)[:, :, 3].astype(np.float32) / 255
    top = P.text_layer('RIFT ARMADA', m.font(m.FB, 50), 16, GHOST)
    sub = P.text_layer('SEPARATION WILL END', m.font(m.FS, 44), 10, CRYSTAL)
    xx = np.linspace(0, 1, tw)[None, :]; yy = np.linspace(0, 1, th)[:, None]
    def fr(i, n):
        t = i / FPS; dur = n / FPS; im = zoomed(bg0, i, n)
        a_glob = min(1, t / 0.5) * min(1, (dur - t) / 0.6)
        # Scan: violett erscheint (scan), dann heller/weißlich (cool)
        scan = np.clip((t * 1.1 - xx) / 0.28, 0, 1)
        cool = np.clip((t - 1.4 - xx * 0.65) / 1.4, 0, 1)
        r = (80  * scan * (1 - cool) + CRYSTAL[0] * cool)
        g = (10  * scan * (1 - cool) + CRYSTAL[1] * cool)
        b = (210 * scan * (1 - cool) + CRYSTAL[2] * cool)
        Lc = Image.fromarray(np.dstack([
            np.clip(r * np.ones_like(yy), 0, 255).astype(np.uint8),
            np.clip(g * np.ones_like(yy), 0, 255).astype(np.uint8),
            np.clip(b * np.ones_like(yy), 0, 255).astype(np.uint8),
            (mask * 255 * a_glob * np.clip(scan + cool * 0.3, 0, 1)).astype(np.uint8),
        ]), 'RGBA')
        # Glanz-Halo
        Lp = Image.new('RGBA', (tw + 160, th + 160), (0, 0, 0, 0)); Lp.paste(Lc, (80, 80))
        glow = Lp.filter(ImageFilter.GaussianBlur(24))
        px, py = (W - tw) // 2, int(H * 0.46 - th / 2)
        gk = 0.55 + 0.45 * float(scan.mean())
        im.alpha_composite(Image.fromarray(
            (np.asarray(glow).astype(np.float32) * [0.5, 0.2, 1.3, gk]).astype(np.uint8), 'RGBA'
        ), (px - 80, py - 80))
        im.alpha_composite(Lc, (px, py))
        b0 = max(0, min(1, (t - 0.4) / 0.5)) * min(1, (dur - t) / 0.6)
        if b0 > 0:
            im.alpha_composite(fade_layer(top, b0), ((W - top.width) // 2, int(H * 0.29)))
        b1 = max(0, min(1, (t - 1.3) / 0.6)) * min(1, (dur - t) / 0.6)
        if b1 > 0:
            d = ImageDraw.Draw(im); lw = int(290 * b1)
            d.rectangle([W / 2 - lw, H * 0.59, W / 2 + lw, H * 0.59 + 2],
                        fill=VIOLET + (int(220 * b1),))
            im.alpha_composite(fade_layer(sub, b1), ((W - sub.width) // 2, int(H * 0.62)))
        return P.grain(im.convert('RGB'), 7, i)
    return fr

def end_frames():
    bg0 = dark('n07armada', 20, 10, 0.25)
    ic = m.icon(170); name_ = P.text_layer('RIFT ARMADA', m.font(m.FB, 64), 12)
    l0 = P.text_layer('COMMAND THE NEXUS', m.font(m.FB, 62), 10, VIOLET)
    l1 = P.text_layer('NEW ON GOOGLE PLAY', m.font(m.FB, 124), 8, CYAN)
    l2 = P.text_layer('FREE  ·  NO ADS', m.font(m.FB, 98), 10)
    l3 = P.text_layer('NO IN-APP PURCHASES  ·  PLAYS OFFLINE', m.font(m.FS, 42), 6, (200, 190, 230))
    pill_f = m.font(m.FB, 42); pt = 'DOWNLOAD NOW  –  LINK IN THE DESCRIPTION'
    pw = int(m.twidth(pt, pill_f, 5)) + 90
    pill = Image.new('RGBA', (pw, 80), (0, 0, 0, 0)); dp = ImageDraw.Draw(pill)
    dp.rounded_rectangle([0, 0, pw - 1, 79], radius=18, fill=CYAN + (255,))
    m.spaced(dp, (pw / 2, 14), pt, pill_f, (6, 14, 26, 255), 5, 'm', False)
    items = [(ic, 0.2, 64), (name_, 0.4, 250), (l0, 0.65, 336),
             (l1, 0.95, 420), (l2, 1.25, 566), (l3, 1.6, 692), (pill, 2.0, 790)]
    def fr(i, n):
        t = i / FPS; im = zoomed(bg0, i, n, 0.04)
        for L_, t0, y in items:
            a = max(0, min(1, (t - t0) / 0.5))
            if a > 0:
                im.alpha_composite(fade_layer(L_, a),
                                   ((W - L_.width) // 2, y + int((1 - a) ** 2 * 30)))
        return P.grain(im.convert('RGB'), 6, i + 999)
    return fr

def build_video():
    os.makedirs(WORK, exist_ok=True); tl, total = timeline(); lst = []
    for i, (t0, kind, name, start, dur, o) in enumerate(tl):
        out = os.path.join(WORK, '%02d-%s.mp4' % (i, name or kind))
        src = os.path.join(PR, 'v-' + name) if kind == 'clip' else None
        fresh = (os.path.exists(out) and not os.environ.get('FORCE')
                 and os.path.getmtime(out) > os.path.getmtime(__file__)
                 and (not src or os.path.getmtime(out) > os.path.getmtime(src)))
        if fresh: print('  (vorhanden) %s %s' % (kind, name)); lst.append(out); continue
        if kind == 'clip':
            seg_clip(out, i, tl)
        elif kind == 'title':
            P.seg_frames(out, title_frames(), dur)
        else:
            fr = end_frames(); md = meta()
            subs = [(md['text'][k], at, md['dur'][k],
                     P.sub_png(out + '.sub%d.png' % j, md['text'][k]))
                    for j, (k, at) in enumerate(o.get('vo', []))]
            fo = o.get('fout', 0)
            def fe(i2, n, fr=fr, subs=subs, dur=dur, fo=fo):
                im = fr(i2, n).convert('RGBA'); t = i2 / FPS
                for (txt, at, dd, p) in subs:
                    t1 = min(dur, at + dd + 0.3)
                    if at <= t <= t1:
                        a = min(1, (t - at) / 0.15, (t1 - t) / 0.2)
                        im.alpha_composite(fade_layer(Image.open(p).convert('RGBA'), max(0, a)))
                if fo and t > dur - fo:
                    im.alpha_composite(Image.new('RGBA', (W, H),
                                                 (0, 0, 0, int(255 * min(1, (t - dur + fo) / fo)))))
                return im.convert('RGB')
            P.seg_frames(out, fe, dur)
        lst.append(out); print('%5.1f %s %s' % (t0, kind, name), flush=True)
    lf = os.path.join(WORK, 'list.txt')
    open(lf, 'w').write(''.join("file '%s'\n" % p for p in lst))
    P.run(['ffmpeg', '-loglevel', 'error', '-y', '-f', 'concat', '-safe', '0', '-i', lf,
           '-c', 'copy', os.path.join(WORK, 'video.mp4')])
    return total

# ---------------------------------------------------------------- Ton
add, lp, hp, bp, saw, MIDI = m.add, m.lp, m.hp, m.bp, m.saw, P.MIDI

def bell(freq, dur=2.5, seed=0):
    """Kristallglocke: Sinus mit inharmonischen Obertönen, schnelles Abklingen"""
    t = np.arange(int(SR * dur)) / SR
    x = (np.sin(2 * np.pi * freq * t) * np.exp(-t * 3.5)
         + 0.42 * np.sin(2 * np.pi * freq * 2.76 * t) * np.exp(-t * 7.0)
         + 0.22 * np.sin(2 * np.pi * freq * 5.4 * t) * np.exp(-t * 13.0)
         + 0.12 * np.sin(2 * np.pi * freq * 8.9 * t) * np.exp(-t * 20.0))
    pk = np.abs(x).max()
    return x / pk if pk > 0 else x

def pad(chord, dur, att=1.0, rel=1.0, cut=600):
    """Ruhige Sinusfläche"""
    t = np.arange(int(SR * dur)) / SR
    x = sum(np.sin(2 * np.pi * MIDI(c) * (1 + dd) * t)
            for c in chord for dd in (-0.001, 0.001)) / (2 * len(chord))
    env = np.minimum(1, t / att) * np.minimum(1, np.maximum(0, dur - t) / rel)
    return lp(x, cut) * env

def choir(chord, dur, att=1.5, cut=1400):
    """Kristall-Chor: Sinustöne mit langsamem Vibrato"""
    t = np.arange(int(SR * dur)) / SR
    vib = 0.003 * np.sin(2 * np.pi * 5.1 * t) * np.minimum(1, t / 0.7)
    x = sum(np.sin(2 * np.pi * MIDI(c) * (1 + vib + dd) * t)
            for c in chord for dd in (-0.0015, 0, 0.0015)) / (3 * len(chord))
    env = np.minimum(1, t / att) * np.minimum(1, np.maximum(0, dur - t) / 1.2)
    return lp(x, cut) * env

def crystal_pulse(freq, dur, rate=0.6):
    """Regelmäßiger Kristallpuls: gleichmäßige Glockenanschläge"""
    out = np.zeros(int(SR * dur))
    for k, at in enumerate(np.arange(0, dur - 0.1, rate)):
        b = bell(freq * (1 + 0.0008 * k), min(rate * 1.4, dur - at))
        i0 = int(at * SR); n = min(len(b), len(out) - i0)
        if n > 0: out[i0:i0 + n] += b[:n] * 0.7
    return out

def music(tl, total):
    n = int((total + 1) * SR); M = np.zeros((2, n)); T = {}
    for e in tl: T.setdefault(e[2] or e[1], e)
    t1, t2, t3, tt_, t4, t5, t5r, t6, t6d, t7, te = (T[k][0] for k in
        ('n01network', 'n02alone', 'n03facet', 'title', 'n04merge', 'n05board', 'n05res',
         'n06gate', 'n06defense', 'n07armada', 'end'))
    o2 = T['n02alone'][5]; o4 = T['n04merge'][5]; o5 = T['n05board'][5]; o5r = T['n05res'][5]
    o6 = T['n06gate'][5]; o6d = T['n06defense'][5]

    # I. Netzwerk (n01): Tor-Brummen, Glocken-Arpeggios, Pad
    add(M, P.drone(t2 - t1 + 0.6, 29.0), t1, 0.28)   # tiefes Tor-Brummen
    add(M, pad([57, 61, 64, 68], t2 - t1 + 0.4, 0.8, 0.9, 480), t1, 0.17)
    for k, at in enumerate(np.arange(t1 + 0.5, t2 - 0.1, 0.38)):
        note = [64, 68, 71, 76, 73][k % 5]
        add(M, bell(MIDI(note), 1.4), at, 0.09, (k % 2 - 0.5) * 0.55)
    add(M, m.riser(1.0), t2 - 1.0, 0.24)

    # II. Stille (n02): ein einzelner pulsierender Kristallton – fast nichts
    add(M, pad([52], t3 - t2 + 0.5, 2.0, 0.8, 300), t2, 0.13)
    add(M, crystal_pulse(MIDI(52), t3 - t2, 2.2), t2 + 0.8, 0.07)
    add(M, bell(MIDI(55), 3.0), t2 + o2['dark'] + 0.2, 0.08)   # wenn die Schiffe dunkel werden

    # III. Das Verstehen (n03): Pad öffnet sich, Arpeggios steigen chromatisch
    d3 = tt_ - t3
    add(M, pad([52, 55, 59, 64], d3 + 0.6, 1.8, 0.8, 650), t3, 0.20)
    for k, at in enumerate(np.arange(t3 + 1.2, tt_ - 0.2, 0.30)):
        note = [59, 64, 67, 71, 76][k % 5]
        add(M, bell(MIDI(note), 0.9, k + 10), at, 0.07, (k % 2 - 0.5) * 0.42)
    add(M, m.riser(1.9), tt_ - 1.9, 0.42)

    # Titel: Glockeneinschlag + Chor-Schwung
    add(M, bell(MIDI(52), 5.0, 7), tt_, 0.52)
    add(M, P.sub_drop(2.4), tt_, 0.72)
    add(M, choir([52, 55, 59, 64, 67], t4 - tt_ + 0.4, 0.9, 1250), tt_ + 0.1, 0.36)

    # IV. Verbinden / Verschmelzung (n04): Glocken bauen auf
    add(M, pad([52, 55, 59, 64], t5 - t4 + 0.4, 0.7, 0.8, 750), t4, 0.20)
    for k, at in enumerate(np.arange(t4 + 0.3, t5 - 0.1, 0.26)):
        note = [64, 67, 71, 76, 71, 67][k % 6]
        add(M, bell(MIDI(note), 1.1, k + 20), at, 0.08, (k % 3 - 1) * 0.32)
    # Merge-Klang-Ereignisse (aus EDIT['merge'])
    for k, rel_t in enumerate(o4['merge']):
        add(M, bell(MIDI(76 + k * 5), 2.5, 30 + k), t4 + rel_t, 0.22 + k * 0.07)
    add(M, P.sub_drop(2.2), t4 + o4['merge'][-1], 0.8)   # Monolith entsteht

    # V. Entern (n05board): dunkler Rhythmus, Glocke bei jeder Übernahme
    d5 = t5r - t5
    add(M, pad([48, 52, 55], d5 + 0.3, 0.6, 0.6, 450), t5, 0.17)
    for k, at in enumerate(np.arange(t5, t5r - 0.1, 0.55)):
        add(M, P.taiko(0.8 if k % 2 == 0 else 0.5, k + 40), at, 0.30, (k % 2 - 0.5) * 0.65)
    for k, at in enumerate(o5['take']):
        add(M, bell(MIDI(84 + k * 3), 2.2, 50 + k), t5 + at, 0.30)
        add(M, P.sub_drop(1.6), t5 + at, 0.55)
    add(M, choir([48, 52, 55, 59], d5 + 0.3, 1.5, 700), t5, 0.14)

    # Va. Resonanz (n05res): Spannung bis zum Puls, dann Glockenakkord und Braam
    d5r = t6 - t5r; tr = t5r + o5r['res']
    add(M, m.riser(o5r['res']), t5r, 0.36)
    add(M, pad([47, 50, 54], o5r['res'] + 0.4, 0.3, 0.4, 380), t5r, 0.16)
    add(M, P.braam2(MIDI(40), 3.4), tr, 0.95)
    for k, note in enumerate([64, 68, 71, 76]):
        add(M, bell(MIDI(note), 3.0, 60 + k), tr + k * 0.05, 0.26, (k % 2 - 0.5) * 0.5)
    add(M, choir([52, 56, 59, 64], t6 - tr + 0.4, 0.4, 1400), tr, 0.30)
    for k, at in enumerate(np.arange(tr + P.BEAT, t6 - 0.1, P.BEAT)):
        add(M, P.taiko(1.0 if k % 2 == 0 else 0.6, k + 140), at, 0.45, (k % 2 - 0.5) * 0.4)

    # VI. Das Tor (n06gate): Stille im Dunkel, dann voller Chor, Puls, Kampf
    d6 = t6d - t6; tg = t6 + o6['gateon']
    add(M, pad([40], o6['gateon'] + 0.3, 0.2, 0.3, 200), t6, 0.14)
    add(M, choir([52, 55, 59, 64, 67, 71], t6d - tg + 0.6, 0.6, 1550), tg, 0.40)
    add(M, pad([40, 44, 47], t6d - tg + 0.3, 0.4, 0.6, 320), tg, 0.22)
    add(M, P.sub_drop(2.2), tg, 0.75)
    for k, at in enumerate(np.arange(tg + 0.2, t6d - 0.05, P.BEAT)):
        add(M, P.taiko(1.1 if k % 2 == 0 else 0.7, k + 60), at, 0.58, (k % 2 - 0.5) * 0.42)
    add(M, P.braam2(MIDI(40), 4.0), t6 + o6['ab'], 1.0)
    add(M, bell(MIDI(64), 3.0, 70), t6 + o6['ab'], 0.30)
    add(M, P.sub_drop(2.0), t6 + o6['big'], 0.78)

    # VIa. Die Basis hält (n06defense): Puls läuft weiter, doppelte Schläge
    for k, at in enumerate(np.arange(t6d, t7 - 0.05, P.BEAT / 2)):
        add(M, P.taiko(1.0 if k % 4 == 0 else 0.55, k + 170), at, 0.50 if k % 4 == 0 else 0.30, (k % 2 - 0.5) * 0.5)
    add(M, choir([50, 53, 57, 62], t7 - t6d + 0.4, 0.3, 1300), t6d, 0.30)
    add(M, P.braam2(MIDI(38), 3.0), t6d + o6d['big'], 0.85)
    add(M, m.riser(1.4), t7 - 1.4, 0.40)

    # VII. Armada (n07): triumphierender Chor
    d7 = te - t7
    add(M, choir([52, 55, 59, 64, 67, 71, 76], d7 + 1.2, 1.8, 1700), t7, 0.46)
    add(M, pad([40, 44, 47, 52], d7 + 0.6, 2.2, 1.0, 380), t7, 0.26)
    for k, at in enumerate(np.arange(t7, te + 0.1, P.BARL)):
        add(M, bell(MIDI([52, 55, 59, 64][k % 4]), 3.5, k + 80), at, 0.17 + k * 0.03)
    add(M, m.riser(2.1), te - 2.1, 0.52)

    # Schluss: letzter Glockenakkord
    add(M, P.sub_drop(2.6), te, 0.90)
    for k, note in enumerate([52, 55, 59, 64, 67, 71]):
        add(M, bell(MIDI(note), 9.0, k + 100), te, 0.32 + k * 0.04, (k % 2 - 0.5) * 0.32)
    add(M, choir([52, 55, 59, 64, 67, 71], total - te + 0.5, 2.0, 1900), te, 0.30)

    return P.reverb(M, 3.2, 0.36)

def vo_nexus(key):
    """Nexus-KI: glatte af_sky-Stimme, leicht vertieft, Harmonizer-Blend, kühl"""
    p = os.path.join(VO, key + '.wav')
    sr0 = json.load(open(os.path.join(VO, 'meta.json')))['sr']
    r0 = 0.97   # leicht tiefer
    af = (f'asetrate={int(sr0 * r0)},aresample={SR},atempo={1 / r0:.4f},'
          'highpass=f=100,lowpass=f=5500,'
          'equalizer=f=1000:t=q:w=1.5:g=3,equalizer=f=4000:t=q:w=1.0:g=2,'
          'acompressor=threshold=-24dB:ratio=3:attack=8:release=200:makeup=2')
    raw = subprocess.run(
        ['ffmpeg', '-v', 'error', '-i', p, '-af', af,
         '-ac', '1', '-ar', str(SR), '-f', 'f32le', '-'],
        capture_output=True, check=True).stdout
    x = np.frombuffer(raw, np.float32).astype(np.float64)
    x /= max(1e-6, np.abs(x).max())
    # Harmonizer: leichte Oberstimme (+3 Halbton)
    r2 = 2 ** (3 / 12)
    af2 = (f'asetrate={int(sr0 * r0 * r2)},aresample={SR},'
           f'atempo={1 / (r0 * r2):.4f},highpass=f=200,lowpass=f=3800')
    raw2 = subprocess.run(
        ['ffmpeg', '-v', 'error', '-i', p, '-af', af2,
         '-ac', '1', '-ar', str(SR), '-f', 'f32le', '-'],
        capture_output=True, check=True).stdout
    y = np.frombuffer(raw2, np.float32).astype(np.float64)
    n = min(len(x), len(y)); x = x[:n]; y = y[:n]
    out = x * 0.74 + y * 0.26
    out /= max(1e-6, np.abs(out).max())
    return out

def build_audio(total):
    tl, _ = timeline(); n = int((total + 1) * SR)
    B = P.bank(); md = meta()
    MU = music(tl, total); FX = np.zeros((2, n)); V = np.zeros((2, n)); duck = np.ones(n)
    def ducking(a, b, k=0.42):
        i0 = int((a - 0.15) * SR); i1 = min(n, int((b + 0.25) * SR)); r = int(0.2 * SR)
        duck[i0:i1] = np.minimum(duck[i0:i1], k)
        duck[max(0, i0 - r):i0] = np.minimum(duck[max(0, i0 - r):i0], np.linspace(1, k, len(duck[max(0, i0 - r):i0])))
        duck[i1:i1 + r] = np.minimum(duck[i1:i1 + r], np.linspace(k, 1, len(duck[i1:i1 + r])))
    for idx, (t0, kind, name, start, dur, o) in enumerate(tl):
        s = o.get('sfx')
        if s: P.scatter(FX, B, t0 + 0.1, t0 + dur, s[0], s[1], 70 + idx, 0.42)
        if o.get('gate'):
            add(FX, B['warp'][0], t0 + 0.5, 0.45)
        if o.get('dark') is not None:
            for k in range(5):
                add(FX, B['shdown'][0], t0 + o['dark'] + k * 0.3, 0.28 - 0.03 * k, (k % 2 - 0.5) * 0.9)
        if o.get('merge'):
            for rel_t in o['merge']:
                add(FX, B['upgrade'][0], t0 + rel_t, 0.55)
                add(FX, bell(MIDI(72), 2.0, 90), t0 + rel_t, 0.30)  # Merge-Chime
        if o.get('pulse'):
            for k, at in enumerate(np.arange(0.4, dur - 0.3, 0.53)):
                add(FX, B['ready'][0], t0 + at, 0.07, (k % 3 - 1) * 0.6)
        for k, at in enumerate(o.get('board', [])):
            add(FX, B['warp'][0], t0 + at, 0.40, (k % 2 - 0.5) * 0.6)
            add(FX, B['pd'][0], t0 + at + 0.1, 0.30)
            for j in range(6):
                add(FX, B['click'][0], t0 + at + 0.25 + j * 0.22, 0.10, (j % 2 - 0.5) * 0.7)
        for at in o.get('take', []):
            add(FX, B['upgrade'][0], t0 + at, 0.60)
            add(FX, B['shield'][0], t0 + at, 0.32)
        if o.get('res') is not None:
            add(FX, B['warp'][0], t0 + o['res'], 0.7)
            add(FX, B['upgrade'][0], t0 + o['res'] + 0.05, 0.6)
            for k in range(6):
                add(FX, B['shield'][0], t0 + o['res'] + 0.15 + k * 0.09, 0.22, (k % 2 - 0.5) * 0.8)
        if o.get('gateon') is not None:
            add(FX, B['warp'][0], t0 + o['gateon'], 0.75)
            for k in range(8):
                add(FX, B['warp'][0], t0 + o['gateon'] + 0.15 + k * 0.07 * 3, 0.16, (k % 2 - 0.5) * 0.8)
        if o.get('ab') is not None:
            add(FX, B['upgrade'][0], t0 + o['ab'], 0.52)
            add(FX, B['alarm'][0], t0 + o['ab'] + 0.1, 0.26)
        for at in o.get('kill', []):
            add(FX, B['sboom'][0], t0 + at, 0.72)
            add(FX, B['hit'][0], t0 + at, 0.42)
        if o.get('big') is not None: P.boom(FX, B, t0 + o['big'], 0.95)
        for key, at in barks_of(o):
            x = P.load_audio(os.path.join(ROOT, 'src', 'vox', 'en', key + '.mp3'))
            x /= max(1e-6, np.abs(x).max())
            add(V, x, t0 + at, 0.82, 0.14); ducking(t0 + at, t0 + at + len(x) / SR, 0.55)
        for key, at in o.get('vo', []):
            x = vo_nexus(key); add(V, x, t0 + at, 0.95); ducking(t0 + at, t0 + at + md['dur'][key])
    FX = P.reverb(FX, 1.6, 0.20, 21); V = P.reverb(V, 1.3, 0.14, 31)
    buf = MU * 0.78 * duck + FX * (0.6 + 0.4 * duck) * 0.88 + V * 1.26
    buf = buf[:, :int(total * SR)]; k = int(1.8 * SR); buf[:, -k:] *= np.linspace(1, 0, k) ** 1.5
    pk = np.abs(buf).max(); buf = np.tanh(buf / pk * 1.4) / np.tanh(1.4) * 0.92
    p = os.path.join(WORK, 'audio.wav'); os.makedirs(WORK, exist_ok=True)
    import wave
    w = wave.open(p, 'wb'); w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR)
    w.writeframes((buf.T * 32767).astype(np.int16).tobytes()); w.close()
    return p

def srt(tl):
    md = meta(); items = []
    for (t0, kind, name, start, dur, o) in tl:
        for key, at in o.get('vo', []):
            items.append((t0 + at, t0 + at + md['dur'][key] + 0.3, md['text'][key]))
        for key, at in barks_of(o):
            items.append((t0 + at, t0 + at + 1.3, '[Radio] ' + BARK[key]))
    items.sort()
    ts = lambda s: '%02d:%02d:%02d,%03d' % (
        s // 3600, s % 3600 // 60, s % 60, round((s - int(s)) * 1000) % 1000)
    for i in range(len(items) - 1):
        if items[i][1] > items[i + 1][0] - 0.05:
            items[i] = (items[i][0], items[i + 1][0] - 0.05, items[i][2])
    p = os.path.join(OUT, 'rift-armada-%s.en.srt' % NAME)
    open(p, 'w', encoding='utf-8').write(
        ''.join('%d\n%s --> %s\n%s\n\n' % (i + 1, ts(a), ts(b), t)
                for i, (a, b, t) in enumerate(items)))
    return p

def mux(total):
    os.makedirs(OUT, exist_ok=True); dst = os.path.join(OUT, 'rift-armada-%s.mp4' % NAME)
    P.run(['ffmpeg', '-loglevel', 'error', '-y',
           '-i', os.path.join(WORK, 'video.mp4'),
           '-i', os.path.join(WORK, 'audio.wav'),
           '-map', '0:v', '-map', '1:a',
           '-c:v', 'libx264', '-preset', 'slow', '-crf', '23', '-pix_fmt', 'yuv420p',
           '-af', 'loudnorm=I=-14:TP=-1.5:LRA=11', '-ar', '48000', '-c:a', 'aac', '-b:a', '224k',
           '-movflags', '+faststart', '-shortest', dst + '.tmp.mp4'])
    os.replace(dst + '.tmp.mp4', dst)
    print('fertig %.1f s, %.1f MB' % (total, os.path.getsize(dst) / 1e6)); return dst

def thumb():
    """YouTube-Vorschaubild 1280 × 720: Nexus-Koloss rechts vor Kristallplanet, Schrift links"""
    from PIL import ImageEnhance
    src = Image.open(os.path.join(PR, 'v-' + THUMB[0], '%04d.jpg' % THUMB[1])).convert('RGB')
    x0 = THUMB[2]
    if THUMB[3]: src = src.transpose(Image.FLIP_LEFT_RIGHT)
    im = src.crop((x0, 135, x0 + 1440, 945)).resize((1280, 720), Image.LANCZOS)
    im = ImageEnhance.Contrast(im).enhance(1.1); im = ImageEnhance.Color(im).enhance(1.15)
    # Links dunkel machen für Schrift
    a = np.clip(1 - np.arange(1280)[None, :] / (1280 * 0.62), 0, 1) ** 0.9 * np.ones((720, 1))
    arr = (np.asarray(im).astype(np.float32) * (1 - a[:, :, None] * 0.92)
           + a[:, :, None] * 0.92 * np.array([6, 3, 10]))
    im = Image.fromarray(np.clip(arr, 0, 255).astype(np.uint8)).convert('RGBA')
    d = ImageDraw.Draw(im); ic = m.icon(96); im.alpha_composite(ic, (56, 52))
    m.spaced(d, (168, 70), 'RIFT ARMADA', m.font(m.FB, 54), WHITE + (255,), 5, 'l', True)
    for txt, y, sz in (('THE', 210, 88), ('NEXUS', 300, 140)):
        L_ = P.text_layer(txt, m.font(m.FB, sz), 6, VIOLET)
        G = L_.filter(ImageFilter.GaussianBlur(16))
        im.alpha_composite(Image.fromarray(
            (np.asarray(G).astype(np.float32) * [0.6, 0.2, 1.4, 0.75]).astype(np.uint8), 'RGBA'
        ), (44, y)); im.alpha_composite(L_, (44, y))
    f_ = m.font(m.FB, 44); s_ = 'FREE ON GOOGLE PLAY'
    w = int(m.twidth(s_, f_, 4)) + 64; d = ImageDraw.Draw(im)
    d.rounded_rectangle([60, 520, 60 + w, 520 + 72], radius=18, fill=CYAN + (255,))
    m.spaced(d, (60 + w / 2, 532), s_, f_, (6, 14, 26, 255), 4, 'm', False)
    p = os.path.join(OUT, 'thumbnail-%s-1280x720.jpg' % NAME)
    im.convert('RGB').save(p, quality=90); return p

THUMB = ('n07armada', 60, 480, True)   # gespiegelt: Flotte rechts, Schrift links über dem abgedunkelten Planeten

if __name__ == '__main__':
    arg = sys.argv[1] if len(sys.argv) > 1 else ''
    tl, total = timeline()
    if arg == 'thumb': print(thumb())
    elif arg == 'audio': print(build_audio(total))
    elif arg == 'srt': print(srt(tl))
    elif arg == 'cards':
        os.makedirs(WORK, exist_ok=True)
        title_frames()(80, 126).save(os.path.join(WORK, 'card-title.jpg'), quality=90)
        end_frames()(260, 288).save(os.path.join(WORK, 'card-end.jpg'), quality=90)
    else:
        build_video(); build_audio(total); mux(total); print(srt(tl)); print(thumb())
