#!/usr/bin/env python3
"""Allianz-Film Fassung 47 »Rift Armada – The Alliance« (Englisch, 1920×1080, etwa 75 s): die Geschichte der Allianz,
erzählt von Admiralin Ilya Voss – ruhig, fest, warm.
Bild: neun Kinoszenen tools/promo/v-a01…a09 (tools/promo47_scenes.js), stahlblauer Kino-Look mit warmen Lichtern,
Balken, Untertitel, Titel- und Schlusskarte. Ton: eigene Musik (Hymne in D-Dur: Harfe, Streicher, Horn, Chor, Pauken),
Spielgeräusche, Funksprüche der Allianz (src/vox/en), Sprecherin tools/promo/vo47 (tools/promo47_vo.py).
Ausgabe store/promo/rift-armada-alliance.mp4, store/promo/rift-armada-alliance.en.srt,
store/promo/thumbnail-alliance-1280x720.jpg.
python3 tools/promo47.py [cards|audio|srt|thumb]   (ohne Argument: ganzer Film)"""
import os, sys, json, subprocess, importlib.util
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
_sp = importlib.util.spec_from_file_location('promo36', os.path.join(ROOT, 'tools', 'promo36.py'))
P = importlib.util.module_from_spec(_sp); _sp.loader.exec_module(P)
m = P.m; PR, OUT, SR, FPS, W, H, BAR = P.PR, P.OUT, P.SR, P.FPS, P.W, P.H, P.BAR
VO = os.path.join(PR, 'vo47'); P.VO = VO; P.SRC = os.environ.get('SRCPREFIX', 'v-')
WORK = os.path.join(PR, 'work', 'alliance47')
ENC = ['-c:v', 'libx264', '-preset', 'veryfast', '-crf', '16', '-pix_fmt', 'yuv420p',
       '-r', str(FPS), '-video_track_timescale', '15360']
CYAN, WHITE = P.CYAN, P.WHITE
ALLY, ICE, PALE, GOLD = (95, 184, 255), (143, 227, 255), (226, 236, 246), (255, 214, 150)
NAME = 'alliance'
LINES = json.load(open(os.path.join(ROOT, 'tools', 'voice', 'lines.json'), encoding='utf-8'))
BARK = {'alliance.%s.%d' % (k, i): v[i]['en'] for k, v in LINES['bark']['alliance'].items()
        for i in range(len(v))}

# (Art, Name, Start in der Aufnahme, Dauer, Optionen); Zeiten der Optionen in Sekunden ab Clipbeginn.
# vo: Sprecherin, bark: Funkspruch der Allianz, dome: Schildkuppel, hold: Formation halten, wall: Schildwall,
# gateon: Tor flammt auf, launch: Jäger starten, exodus: Exodus-Sprung, kill/big: Explosionen
EDIT = [
    ('clip', 'a01dark',    0.3, 7.6, {'vo': [('vo1', 1.0), ('vo2', 4.4)], 'fin': 1.0, 'dim': (-1, 0.01, 0.45)}),
    ('clip', 'a02share',   0.3, 7.0, {'vo': [('vo3', 0.6), ('vo4', 3.8)], 'dome': [3.5], 'kill': [4.6, 5.3, 6.0, 6.6],
                                       'sfx': (['beam', 'pd', 'shield', 'beam'], 2.2)}),
    ('clip', 'a03voss',    0.3, 7.6, {'vo': [('vo5', 1.0), ('vo6', 4.6)]}),
    ('title', '', 0, 4.2, {}),
    ('clip', 'a04siege',   0.3, 7.6, {'vo': [('vo7', 1.0), ('vo8', 3.9)], 'gateon': 0.9, 'wall': 2.4,
                                       'kill': [4.4, 5.2, 6.0, 6.8],
                                       'sfx': (['beam', 'beam', 'acid', 'shield', 'hit', 'lance'], 6.5)}),
    ('clip', 'a05shields', 0.3, 7.0, {'vo': [('vo9', 0.8), ('vo10', 4.1)], 'bark': [('alliance.attack.0', 2.5)],
                                       'dome': [1.0], 'hold': 4.0, 'kill': [4.8, 5.6, 6.4],
                                       'sfx': (['rail', 'rail', 'shield', 'shield', 'beam', 'hit', 'cannon'], 7.5)}),
    ('clip', 'a06carrier', 0.3, 5.0, {'bark': [('alliance.attack.1', 0.5)], 'launch': 0.9, 'kill': [2.0, 2.8, 3.6, 4.4],
                                       'sfx': (['beam', 'pd', 'pd', 'hit', 'acid'], 6.5)}),
    ('clip', 'a07exodus',  0.3, 7.6, {'bark': [('alliance.move.0', 0.2)], 'vo': [('vo11', 2.4)], 'exodus': 1.3,
                                       'kill': [3.2, 4.0, 5.6, 6.4], 'big': [4.8],
                                       'sfx': (['beam', 'beam', 'acid', 'hit', 'pd', 'shield'], 6.5)}),
    ('clip', 'a08battle',  0.3, 4.6, {'kill': [1.2, 2.8, 4.3], 'big': [2.2, 3.6], 'dome': [0.3],
                                       'sfx': (['beam', 'beam', 'lance', 'acid', 'hit', 'shield'], 8.0)}),
    ('clip', 'a09fleet',   0.3, 7.6, {'vo': [('vo12', 1.6)], 'engines': 1}),
    ('end',  '', 0, 9.6, {'vo': [('vo13', 0.8)], 'fout': 1.6}),
]

def timeline():
    t, out = 0.0, []
    for e in EDIT: out.append((t,) + e); t += e[3]
    return out, t

def meta(): return P.vo_meta()

# ---------------------------------------------------------------- Bild
def look(dim=None):
    """stahlblauer Kino-Look: Schatten kühl, Lichter warm, cyanfarbene anamorphe Lichtstreifen, Vignette, Körnung"""
    pre = ''
    if dim:   # (Beginn, Dauer[, Stärke])
        k = dim[2] if len(dim) > 2 else 1.0
        r = f"{k}*clip((t-{dim[0]})/{dim[1]},0,1)"
        pre = f"eq=eval=frame:brightness='-0.08*{r}':saturation='1-0.40*{r}':gamma='1-0.25*{r}',"
    return (f"[0:v]{pre}setsar=1,format=gbrp,split=3[a][b][c];"
            f"[b]curves=all='0/0 0.55/0 0.85/0.6 1/1',gblur=sigma=24[bl];"
            f"[c]scale=480:270,curves=all='0/0 0.64/0 1/1',gblur=sigma=72:sigmaV=0.5,"
            f"colorchannelmixer=rr=0.55:gg=0.95:bb=1.4,scale={W}:{H}[st];"
            f"[a][bl]blend=all_mode=screen:all_opacity=0.45[ab];[ab][st]blend=all_mode=screen:all_opacity=0.75[ac];"
            f"[ac]colorbalance=rs=-0.05:gs=0.0:bs=0.07:rm=0.0:gm=0.01:bm=0.02:rh=0.07:gh=0.03:bh=-0.04,"
            f"eq=contrast=1.12:saturation=1.0:gamma=1.0,"
            f"vignette=PI/4.4,format=yuv420p,rgbashift=rh=-2:bh=2,noise=alls=5:allf=t,"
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
    """'THE ALLIANCE' in Eisblau: ein Schildband fährt von links nach rechts darüber, dahinter leuchtet die Schrift auf"""
    bg0 = dark('a03voss', 30, 14, 0.24)
    T = P.text_layer('THE ALLIANCE', m.font(m.FB, 160), 18, WHITE)
    if T.width > 1700: T = T.resize((1700, int(T.height * 1700 / T.width)), Image.LANCZOS)
    tw, th = T.size; mask = np.asarray(T)[:, :, 3].astype(np.float32) / 255
    top = P.text_layer('RIFT ARMADA', m.font(m.FB, 50), 16, PALE)
    sub = P.text_layer('WE HOLD THE LINE', m.font(m.FS, 44), 10, ICE)
    xx = np.linspace(0, 1, tw)[None, :]; yy = np.ones((th, 1))
    def fr(i, n):
        t = i / FPS; dur = n / FPS; im = zoomed(bg0, i, n)
        a_glob = min(1, (dur - t) / 0.6)
        sweep = t * 0.95 - 0.12   # Position des Schildbands (0…1 über die Schrift)
        on = np.clip((sweep - xx) / 0.18, 0, 1)                          # was das Band schon passiert hat
        edge = np.exp(-((xx - sweep) / 0.035) ** 2)                      # das Band selbst
        r = 180 + 75 * edge; gch = 225 + 30 * edge; b = 255 * np.ones_like(xx)
        Lc = Image.fromarray(np.dstack([
            np.clip(r * yy, 0, 255).astype(np.uint8), np.clip(gch * yy, 0, 255).astype(np.uint8),
            np.clip(b * yy, 0, 255).astype(np.uint8),
            (mask * 255 * a_glob * np.clip(on + edge * 0.8, 0, 1)).astype(np.uint8)]), 'RGBA')
        Lp = Image.new('RGBA', (tw + 160, th + 160), (0, 0, 0, 0)); Lp.paste(Lc, (80, 80))
        glow = Lp.filter(ImageFilter.GaussianBlur(22))
        px, py = (W - tw) // 2, int(H * 0.46 - th / 2)
        im.alpha_composite(Image.fromarray((np.asarray(glow).astype(np.float32) * [0.4, 0.9, 1.3, 0.85]).clip(0, 255).astype(np.uint8), 'RGBA'),
                           (px - 80, py - 80))
        im.alpha_composite(Lc, (px, py))
        # das Schildband als senkrechte Lichtlinie über die ganze Höhe der Schrift
        if 0 <= sweep <= 1.05:
            d = ImageDraw.Draw(im); x = px + sweep * tw
            for k_, al in ((10, 40), (4, 90), (1.5, 220)):
                d.rectangle([x - k_, py - 30, x + k_, py + th + 30], fill=ICE + (int(al * a_glob),))
        b0 = max(0, min(1, (t - 0.4) / 0.5)) * min(1, (dur - t) / 0.6)
        if b0 > 0: im.alpha_composite(fade_layer(top, b0), ((W - top.width) // 2, int(H * 0.29)))
        b1 = max(0, min(1, (t - 1.5) / 0.6)) * min(1, (dur - t) / 0.6)
        if b1 > 0:
            d = ImageDraw.Draw(im); lw = int(300 * b1)
            d.rectangle([W / 2 - lw, H * 0.59, W / 2 + lw, H * 0.59 + 2], fill=ALLY + (int(220 * b1),))
            im.alpha_composite(fade_layer(sub, b1), ((W - sub.width) // 2, int(H * 0.62)))
        return P.grain(im.convert('RGB'), 7, i)
    return fr

def end_frames():
    bg0 = dark('a09fleet', 20, 10, 0.26)
    ic = m.icon(170); name_ = P.text_layer('RIFT ARMADA', m.font(m.FB, 64), 12)
    l0 = P.text_layer('COMMAND THE ALLIANCE', m.font(m.FB, 62), 10, ALLY)
    l1 = P.text_layer('NEW ON GOOGLE PLAY', m.font(m.FB, 124), 8, CYAN)
    l2 = P.text_layer('FREE  ·  NO ADS', m.font(m.FB, 98), 10)
    l3 = P.text_layer('NO IN-APP PURCHASES  ·  PLAYS OFFLINE', m.font(m.FS, 42), 6, (196, 214, 232))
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
                im.alpha_composite(fade_layer(L_, a), ((W - L_.width) // 2, y + int((1 - a) ** 2 * 30)))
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
            subs = [(md['text'][k], at, md['dur'][k], P.sub_png(out + '.sub%d.png' % j, md['text'][k]))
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
                    im.alpha_composite(Image.new('RGBA', (W, H), (0, 0, 0, int(255 * min(1, (t - dur + fo) / fo)))))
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
BEAT = P.BEAT

def pluck(note, dur=2.4, seed=0, bright=1.0):
    """Harfe: Saite mit hellem Anschlag, Obertöne klingen schneller ab"""
    t = np.arange(int(SR * dur)) / SR; f = MIDI(note)
    x = sum((0.55 ** k) * np.sin(2 * np.pi * f * (k + 1) * t + k) * np.exp(-t * (2.2 + 2.6 * k * bright)) for k in range(5))
    x = x * np.minimum(1, t / 0.004)
    return x / max(1e-6, np.abs(x).max())

def strings(chord, dur, cut=1300, att=1.0, rel=1.0):
    t = np.arange(int(SR * dur)) / SR
    x = sum(saw(MIDI(c) * (1 + dd), t, 0.005) for c in chord for dd in (-0.003, 0.0, 0.003)) / (3 * len(chord))
    return lp(x, cut) * np.minimum(1, t / att) * np.minimum(1, np.maximum(0, dur - t) / rel)

def brass(chord, dur, att=0.08, cut0=500, cut1=2400, rel=0.6):
    """Blechakkord: Filter öffnet sich beim Einsatz"""
    t = np.arange(int(SR * dur)) / SR
    x = sum(saw(MIDI(c) * (1 + dd), t, 0.004) for c in chord for dd in (-0.003, 0.002, 0.004)) / (3 * len(chord))
    env = np.minimum(1, t / att) * np.minimum(1, np.maximum(0, dur - t) / rel)
    cut = cut0 + (cut1 - cut0) * np.minimum(1, t / 0.25); out = np.zeros_like(x); seg = int(0.05 * SR)
    for i in range(0, len(x), seg):
        out[i:i + seg] = lp(x[max(0, i - 400):i + seg], float(cut[min(i, len(cut) - 1)]))[-len(x[i:i + seg]):]
    return out * env

def horn(notes, beat):
    """Horn: weicher Sägezahn mit Vibrato, gebunden – die Melodie der Allianz"""
    out = []
    for nt, k in notes:
        d = k * beat; t = np.arange(int(SR * d)) / SR
        f = MIDI(nt) * (1 + 0.004 * np.sin(2 * np.pi * 5.0 * t) * np.minimum(1, t / 0.4))
        x = lp(saw(f, t, 0.003) * 0.6 + np.sin(2 * np.pi * np.cumsum(f) / SR) * 0.6, 1500)
        out.append(x * np.minimum(1, t / 0.09) * np.minimum(1, np.maximum(0, d - t) / 0.12))
    return np.concatenate(out)

def shimmer(dur, f0=1760.0, seed=0):
    """Schild: helle, flirrende Fläche (Sinusbündel mit Tremolo)"""
    t = np.arange(int(SR * dur)) / SR; rs = np.random.RandomState(seed)
    x = sum(np.sin(2 * np.pi * f0 * r * t + rs.uniform(0, 6)) * (0.6 + 0.4 * np.sin(2 * np.pi * (6 + 3 * k) * t)) for k, r in enumerate((1, 1.5, 2.0, 2.52, 3.0)))
    return x / 5 * np.minimum(1, t / 0.05) * np.exp(-t * 1.2)

def toms(M, a0, a1, g=1.0, seed=0):
    """getragener Trommelrhythmus (nicht der Marsch des Mars): Pauke auf 1 und 3+, Toms dazwischen"""
    for b in range(int((a1 - a0) / P.BARL) + 1):
        for j, (x, big) in enumerate(((0, 1.0), (1.5, 0.55), (2, 0.8), (2.75, 0.45), (3, 0.6), (3.5, 0.5))):
            at = a0 + b * P.BARL + x * BEAT
            if at < a1 - 0.08: add(M, P.taiko(big, seed + j), at, g * (0.75 if big > 0.7 else 0.4), (j % 3 - 1) * 0.3)

THEME = [(69, 1), (74, 2), (73, 0.5), (71, 0.5), (69, 1.5), (66, 0.5), (67, 1), (69, 3)]                  # 10 Schläge
THEME2 = [(71, 1.5), (69, 0.5), (67, 1), (64, 1), (66, 1), (67, 1), (69, 1), (74, 3)]                   # Antwort, 10 Schläge
D, Bm, G_, A_, Fs = [50, 57, 62, 66], [47, 54, 59, 62], [43, 55, 59, 62], [45, 57, 61, 64], [42, 54, 57, 61]

def music(tl, total):
    n = int((total + 1) * SR); M = np.zeros((2, n)); T = {}
    for e in tl: T.setdefault(e[2] or e[1], e)
    t1, t2, t3, tt_, t4, t5, t6, t7, t8, t9, te = (T[k][0] for k in
        ('a01dark', 'a02share', 'a03voss', 'title', 'a04siege', 'a05shields', 'a06carrier', 'a07exodus', 'a08battle', 'a09fleet', 'end'))
    o2, o4, o5, o7, o8 = (T[k][5] for k in ('a02share', 'a04siege', 'a05shields', 'a07exodus', 'a08battle'))

    # I. Dunkelheit: tiefes Brummen, vereinzelte Harfentöne in d-Moll, die Kolonie: ein warmer Akkord
    add(M, P.drone(t2 - t1 + 0.6, 36.7), t1, 0.24)
    for k, (at, nt) in enumerate(zip(np.arange(t1 + 0.6, t2 - 0.3, 1.25), [62, 65, 69, 67, 65, 62])):
        add(M, pluck(nt, 3.0, k), at, 0.11, (k % 2 - 0.5) * 0.5)
    add(M, strings([50, 57, 62, 65], t2 - t1 - 4.0, 900, 1.5, 1.0), t1 + 4.3, 0.12)

    # II. Teilen: D-Dur öffnet sich, Harfen-Arpeggio, warme Streicher; die Kuppel: Schimmer und Schwellung
    for k, at in enumerate(np.arange(t2, t3 - 0.1, BEAT / 2)):
        ch = [D, Bm, G_, A_][int((at - t2) / P.BARL) % 4]
        add(M, pluck(ch[1 + k % 3] + 12, 1.6, k + 20, 1.3), at, 0.07, (k % 4 - 1.5) * 0.3)
    for j, ch in enumerate([D, Bm, G_, A_]):
        a = t2 + j * P.BARL
        if a < t3: add(M, strings(ch, min(P.BARL + 0.5, t3 - a + 0.4), 1200, 0.8, 0.6), a, 0.15)
    for at in o2.get('dome', []):
        add(M, shimmer(2.6, 1760, 3), t2 + at, 0.12); add(M, P.choir([62, 66, 69, 74], 2.8, 4), t2 + at, 0.16)

    # III. Die Admiralin: das Horn spielt das Thema über Streichern, Steigerung zum Titel
    for j, ch in enumerate([D, G_, Bm, A_]):
        a = t3 + j * P.BARL
        if a < tt_: add(M, strings(ch, min(P.BARL + 0.6, tt_ - a + 0.3), 1400, 0.9, 0.7), a, 0.17)
    add(M, horn(THEME, BEAT), t3 + 0.9, 0.24)
    add(M, m.riser(1.8), tt_ - 1.8, 0.45)
    for k, at in enumerate(np.arange(tt_ - 1.2, tt_ - 0.05, 1.2 / 10)): add(M, P.taiko(0.4 + 0.5 * k / 10, k), at, 0.1 + 0.25 * k / 10)

    # Titel: großer D-Dur-Schlag, Chor, Pauke
    add(M, brass([38, 50, 57, 62, 66, 69], 4.4, 0.04, 700, 2600, 1.6), tt_, 0.42)
    add(M, P.taiko(1.7), tt_, 1.0); add(M, P.sub_drop(2.6), tt_, 0.85)
    add(M, P.choir([62, 66, 69, 74], 4.2, 7), tt_ + 0.05, 0.3); add(M, pluck(74, 4.0, 9, 0.6), tt_, 0.2)

    # IV. Belagerung: dunkle Streicher-Ostinati in d-Moll, das Tor flammt auf, Trommeln setzen ein
    tg = t4 + o4['gateon']
    add(M, P.drone(o4['gateon'] + 0.4, 36.7), t4, 0.2)
    for k, at in enumerate(np.arange(t4, t5 - 0.1, BEAT / 2)):
        nt = [38, 38, 41, 38, 43, 38, 41, 40][k % 8]
        add(M, strings([nt, nt + 12], BEAT / 2 + 0.05, 900, 0.01, 0.06), at, 0.13 if at < tg else 0.2)
    add(M, P.braam2(MIDI(38), 3.4), tg, 0.9); add(M, P.sub_drop(2.2), tg, 0.7)
    toms(M, tg + BEAT, t5, 0.75, 30)
    add(M, strings([50, 53, 57, 62], t5 - tg, 1000, 1.2, 0.5), tg, 0.13)

    # V. Schilde: »Shields up« – Schimmer und Blechstoß; »Hold the line« – voller Akkord, Chor
    toms(M, t5, t6, 0.9, 50)
    for at in o5['dome']:
        add(M, shimmer(3.0, 1760, 5), t5 + at, 0.14); add(M, brass([38, 50, 57, 62, 66], 2.2, 0.03, 800, 2600, 1.0), t5 + at, 0.3)
    th = t5 + o5['hold']
    add(M, brass([38, 50, 57, 62, 66, 69], t6 - th + 0.4, 0.05, 700, 2600, 0.8), th, 0.4)
    add(M, P.choir([62, 66, 69, 74, 78], t6 - th + 0.5, 11), th, 0.3); add(M, P.taiko(1.6), th, 0.9); add(M, P.sub_drop(2.0), th, 0.7)
    add(M, strings([50, 57, 62, 66], th - t5, 1300, 0.6, 0.4), t5, 0.13)

    # VI. Träger: treibende Sechzehntel der Streicher, Trommeln, Blechstöße
    for k, at in enumerate(np.arange(t6, t7 - 0.05, BEAT / 4)):
        nt = [62, 66, 69, 66][k % 4] - (0 if int((at - t6) / P.BARL) % 2 == 0 else 2)
        add(M, strings([nt], BEAT / 4 + 0.04, 2400, 0.005, 0.05), at, 0.09, (k % 2 - 0.5) * 0.4)
    toms(M, t6, t7, 1.0, 70)
    for j, at in enumerate(np.arange(t6, t7 - 0.2, P.BARL / 2)):
        add(M, brass([D, G_, A_, D][j % 4], BEAT * 0.9, 0.02, 800, 2400, 0.15), at, 0.24)

    # VII. Exodus: Atem anhalten, Sog, dann das Thema groß – »No one fights alone«
    tx = t7 + o7['exodus']
    i0 = int((t7 - 0.05) * SR); i1 = int(tx * SR); M[:, i0:i1] *= np.linspace(1, 0.25, i1 - i0)
    add(M, m.riser(o7['exodus'] + 0.1), t7, 0.5); add(M, P.drone(o7['exodus'], 36.7), t7, 0.22)
    add(M, P.braam2(MIDI(38), 4.5), tx, 1.0); add(M, P.taiko(1.7), tx, 1.0); add(M, P.sub_drop(2.6), tx, 0.9)
    add(M, brass([38, 50, 57, 62, 66, 69], t8 - tx, 0.05, 700, 2600, 0.6), tx, 0.36)
    add(M, P.choir([62, 66, 69, 74], t8 - tx + 0.3, 13), tx, 0.28)
    add(M, horn(THEME, BEAT * 0.9), tx + 0.8, 0.3)
    toms(M, tx + P.BARL / 2, t8, 0.85, 90)

    # VIII. Schlacht: volles Orchester, Blech auf den Explosionen
    toms(M, t8, t9, 1.05, 110)
    for j, at in enumerate(np.arange(t8, t9 - 0.1, P.BARL / 2)):
        add(M, brass([D, Bm, G_, A_][j % 4], P.BARL / 2 + 0.1, 0.03, 800, 2600, 0.2), at, 0.3)
    for at in o8['big']: add(M, P.braam2(MIDI(38), 2.4), t8 + at, 0.85)
    add(M, horn(THEME2, BEAT * 0.8), t8 + 0.2, 0.26)

    # IX. Die Allianz: die Hymne – Thema im Horn, Streicher, Chor, Harfe; Steigerung zur Schlusskarte
    d9 = te - t9
    for j, ch in enumerate([D, G_, Bm, A_, D]):
        a = t9 + j * P.BARL
        if a < te: add(M, strings(ch, min(P.BARL + 0.6, te - a + 0.3), 1700, 0.6, 0.6), a, 0.2)
    add(M, P.choir([62, 66, 69, 74], d9 + 0.6, 17), t9, 0.26)
    add(M, horn(THEME, BEAT), t9 + 0.3, 0.3)
    for k, at in enumerate(np.arange(t9, te - 0.1, BEAT / 2)): add(M, pluck([62, 66, 69, 74][k % 4] + 12, 1.4, k + 200, 1.2), at, 0.06, (k % 2 - 0.5) * 0.6)
    for k, at in enumerate(np.arange(t9, te - 0.1, P.BARL)): add(M, P.taiko(0.9, k + 220), at, 0.45)
    add(M, m.riser(2.2), te - 2.2, 0.5)

    # Schluss: letzter D-Dur-Akkord mit Pauke, Blech und Chor klingen aus
    add(M, P.sub_drop(2.6), te, 0.9); add(M, P.taiko(1.7), te, 1.0)
    add(M, brass([38, 50, 57, 62, 66, 69, 74], total - te - 0.2, 0.08, 600, 2400, 3.0), te + 0.05, 0.38)
    add(M, P.choir([62, 66, 69, 74, 78], total - te + 0.5, 19), te, 0.3)
    for k, note in enumerate([62, 66, 69, 74]): add(M, pluck(note + 12, 6.0, k + 300, 0.5), te + k * 0.08, 0.14, (k % 2 - 0.5) * 0.4)
    return P.reverb(M, 2.8, 0.30)

def vo_voss(key):
    """Admiralin Voss: klare Erzählstimme, etwas Wärme unten, Präsenz oben, sanft verdichtet"""
    p = os.path.join(VO, key + '.wav')
    af = ('highpass=f=80,equalizer=f=220:t=q:w=1.0:g=2,equalizer=f=3200:t=q:w=1.2:g=2,lowpass=f=9000,'
          'acompressor=threshold=-22dB:ratio=3:attack=6:release=160:makeup=2')
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', p, '-af', af, '-ac', '1', '-ar', str(SR), '-f', 'f32le', '-'],
                         capture_output=True, check=True).stdout
    x = np.frombuffer(raw, np.float32).astype(np.float64)
    return x / max(1e-6, np.abs(x).max())

def rumble(dur, seed=2):
    t = np.arange(int(SR * dur)) / SR; nz = lp(np.random.RandomState(seed).randn(len(t)), 160); nz /= np.abs(nz).max()
    x = nz * 0.8 + 0.35 * np.sin(2 * np.pi * 38 * t) * (0.6 + 0.4 * np.sin(2 * np.pi * 0.7 * t))
    return x * np.minimum(1, t / 1.0) * np.minimum(1, np.maximum(0, dur - t) / 0.8)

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
        if o.get('engines'): add(FX, rumble(dur + 0.3), t0, 0.35)
        for at in o.get('dome', []):
            add(FX, B['shield'][0], t0 + at, 0.6); add(FX, B['ability'][0], t0 + at, 0.4); add(FX, shimmer(1.6, 2200, 9), t0 + at, 0.1)
        if o.get('hold') is not None:
            add(FX, B['upgrade'][0], t0 + o['hold'], 0.5); add(FX, B['ability'][0], t0 + o['hold'] + 0.05, 0.4)
        if o.get('wall') is not None:
            for k, at in enumerate(np.arange(o['wall'], dur - 0.2, 0.37)):
                add(FX, B['shield'][k % len(B['shield'])], t0 + at, 0.16, (k % 3 - 1) * 0.6)
        if o.get('gateon') is not None:
            add(FX, B['warp'][0], t0 + o['gateon'], 0.7); add(FX, B['alarm'][0], t0 + o['gateon'] + 0.3, 0.2)
        if o.get('launch') is not None:
            for k in range(10):
                add(FX, P.whoosh(0.6, k + 40), t0 + o['launch'] + k * 0.3, 0.16, (k % 2 - 0.5) * 0.9)
        if o.get('exodus') is not None:
            tx = t0 + o['exodus']
            add(FX, B['warp'][0], tx - 0.6, 0.35); add(FX, B['warp'][0], tx, 0.8); add(FX, P.whoosh(1.4, 77), tx - 0.2, 0.5)
            for k in range(8): add(FX, B['ready'][0], tx + 0.1 + k * 0.08, 0.14, (k % 2 - 0.5) * 0.8)
        for at in o.get('kill', []):
            add(FX, B['sboom'][0], t0 + at, 0.7); add(FX, B['hit'][0], t0 + at, 0.4)
        for at in o.get('big', []): P.boom(FX, B, t0 + at, 0.95)
        for key, at in barks_of(o):
            x = P.load_audio(os.path.join(ROOT, 'src', 'vox', 'en', key + '.mp3')); x /= max(1e-6, np.abs(x).max())
            add(V, x, t0 + at, 0.8, 0.15); ducking(t0 + at, t0 + at + len(x) / SR, 0.55)
        for key, at in o.get('vo', []):
            x = vo_voss(key); add(V, x, t0 + at, 0.95); ducking(t0 + at, t0 + at + md['dur'][key])
    FX = P.reverb(FX, 1.4, 0.18, 21); V = P.reverb(V, 1.1, 0.10, 31)
    buf = MU * 0.8 * duck + FX * (0.6 + 0.4 * duck) * 0.88 + V * 1.25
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
        for key, at in o.get('vo', []): items.append((t0 + at, t0 + at + md['dur'][key] + 0.3, md['text'][key]))
        for key, at in barks_of(o): items.append((t0 + at, t0 + at + 1.3, '[Radio] ' + BARK[key]))
    items.sort()
    ts = lambda s: '%02d:%02d:%02d,%03d' % (s // 3600, s % 3600 // 60, s % 60, round((s - int(s)) * 1000) % 1000)
    for i in range(len(items) - 1):
        if items[i][1] > items[i + 1][0] - 0.05: items[i] = (items[i][0], items[i + 1][0] - 0.05, items[i][2])
    p = os.path.join(OUT, 'rift-armada-%s.en.srt' % NAME)
    open(p, 'w', encoding='utf-8').write(''.join('%d\n%s --> %s\n%s\n\n' % (i + 1, ts(a), ts(b), t) for i, (a, b, t) in enumerate(items)))
    return p

def mux(total):
    os.makedirs(OUT, exist_ok=True); dst = os.path.join(OUT, 'rift-armada-%s.mp4' % NAME)
    P.run(['ffmpeg', '-loglevel', 'error', '-y', '-i', os.path.join(WORK, 'video.mp4'), '-i', os.path.join(WORK, 'audio.wav'),
           '-map', '0:v', '-map', '1:a', '-c:v', 'libx264', '-preset', 'slow', '-crf', '23', '-pix_fmt', 'yuv420p',
           '-af', 'loudnorm=I=-14:TP=-1.5:LRA=11', '-ar', '48000', '-c:a', 'aac', '-b:a', '224k',
           '-movflags', '+faststart', '-shortest', dst + '.tmp.mp4'])
    os.replace(dst + '.tmp.mp4', dst)
    print('fertig %.1f s, %.1f MB' % (total, os.path.getsize(dst) / 1e6)); return dst

def thumb():
    """YouTube-Vorschaubild 1280 × 720: Allianzflotte rechts, Schrift links auf abgedunkeltem Grund"""
    from PIL import ImageEnhance
    src = Image.open(os.path.join(PR, 'v-' + THUMB[0], '%04d.jpg' % THUMB[1])).convert('RGB'); x0 = THUMB[2]
    if THUMB[3]: src = src.transpose(Image.FLIP_LEFT_RIGHT)
    im = src.crop((x0, 135, x0 + 1440, 945)).resize((1280, 720), Image.LANCZOS)
    im = ImageEnhance.Contrast(im).enhance(1.1); im = ImageEnhance.Color(im).enhance(1.12)
    a = np.clip(1 - np.arange(1280)[None, :] / (1280 * 0.62), 0, 1) ** 0.9 * np.ones((720, 1))
    arr = np.asarray(im).astype(np.float32) * (1 - a[:, :, None] * 0.9) + a[:, :, None] * 0.9 * np.array([4, 8, 16])
    im = Image.fromarray(np.clip(arr, 0, 255).astype(np.uint8)).convert('RGBA')
    d = ImageDraw.Draw(im); ic = m.icon(96); im.alpha_composite(ic, (56, 52))
    m.spaced(d, (168, 70), 'RIFT ARMADA', m.font(m.FB, 54), WHITE + (255,), 5, 'l', True)
    for txt, y, sz in (('THE', 210, 88), ('ALLIANCE', 300, 132)):
        L_ = P.text_layer(txt, m.font(m.FB, sz), 6, ALLY)
        if L_.width > 600: L_ = L_.resize((600, int(L_.height * 600 / L_.width)), Image.LANCZOS)
        G = L_.filter(ImageFilter.GaussianBlur(16))
        im.alpha_composite(Image.fromarray((np.asarray(G).astype(np.float32) * [0.3, 0.8, 1.4, 0.75]).clip(0, 255).astype(np.uint8), 'RGBA'), (44, y))
        im.alpha_composite(L_, (44, y))
    f_ = m.font(m.FB, 44); s_ = 'FREE ON GOOGLE PLAY'
    w = int(m.twidth(s_, f_, 4)) + 64; d = ImageDraw.Draw(im)
    d.rounded_rectangle([60, 520, 60 + w, 520 + 72], radius=18, fill=CYAN + (255,))
    m.spaced(d, (60 + w / 2, 532), s_, f_, (6, 14, 26, 255), 4, 'm', False)
    p = os.path.join(OUT, 'thumbnail-%s-1280x720.jpg' % NAME)
    im.convert('RGB').save(p, quality=90); return p

THUMB = ('a05shields', 120, 480, True)   # gespiegelt: die Archipelago in ihrer Schildblase rechts, Schrift links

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
