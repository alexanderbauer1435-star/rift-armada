#!/usr/bin/env python3
"""Brood-Film Fassung 44 »Rift Armada – The Brood« (Englisch, 1920×1080, etwa 72 s): die Geschichte der Brood aus Sicht des
Schwarms, der mit vielen Stimmen zugleich spricht.
Bild: Kinoszenen tools/promo/v-b01…b08 (tools/promo44_scenes.js) und v-c05rift, v-c07feed (Kinotrailer), giftgrün-violetter
Kino-Look mit Balken, Untertitel im unteren Balken, Titel- und Schlusskarte. Ton: eigene Musik (Herzschlag, Atem, Zirpen,
Trommeln, dissonanter Chor), Spielgeräusche, Schreie der Brood aus dem Spiel (src/vox/x), Sprecher tools/promo/vo44
(tools/promo44_vo.py, drei Stimmen übereinander).
Ausgabe store/promo/rift-armada-brood.mp4, store/promo/rift-armada-brood.en.srt, store/promo/thumbnail-brood-1280x720.jpg.
python3 tools/promo44.py [cards|audio|srt|thumb]   (ohne Argument: ganzer Film)"""
import os, sys, json, subprocess, importlib.util
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
_sp = importlib.util.spec_from_file_location('promo36', os.path.join(ROOT, 'tools', 'promo36.py')); P = importlib.util.module_from_spec(_sp); _sp.loader.exec_module(P)
m = P.m; PR, OUT, SR, FPS, W, H, BAR = P.PR, P.OUT, P.SR, P.FPS, P.W, P.H, P.BAR
VO = os.path.join(PR, 'vo44'); P.VO = VO; P.SRC = os.environ.get('SRCPREFIX', 'v-')
WORK = os.path.join(PR, 'work', 'brood44')
ENC = ['-c:v', 'libx264', '-preset', 'veryfast', '-crf', '16', '-pix_fmt', 'yuv420p', '-r', str(FPS), '-video_track_timescale', '15360']
CYAN, WHITE = P.CYAN, P.WHITE
TOX, VIO, PALE = (180, 255, 60), (176, 120, 240), (226, 240, 210)
NAME = 'brood'
f = lambda sec, frac, start: round(round(sec * FPS * frac) / FPS - start, 2)   # Ereignis der Aufnahme (Anteil) → Zeit im Schnitt

# (Art, Name, Start in der Aufnahme, Dauer, Optionen) – vo: Sprecher, cry: Schrei der Brood (Datei, Zeit, Lautstärke),
# gate/burst: Tor flackert/bricht auf, morph: Verwandlungen (Zeit, groß), kill/hatch: Ereignisse für Musik und Geräusche
EDIT = [
    ('clip', 'b01cage', 0.2, 7.4, {'fin': 2.2, 'vo': [('vo1', 0.9), ('vo2', 4.5)]}),
    ('clip', 'b02breach', 0.3, 8.0, {'vo': [('vo3', 0.1), ('vo4', 1.45), ('vo5', 4.3)], 'gate': f(8.4, 0.36, 0.3), 'burst': f(8.4, 0.66, 0.3),
                                     'cry': [('brood.attack.0', f(8.4, 0.66, 0.3) + 0.15, 0.9), ('brood.move.1', f(8.4, 0.66, 0.3) + 1.2, 0.6)]}),
    ('clip', 'c05rift', 2.0, 2.4, {'sfx': (['acid', 'bite', 'beam', 'beam', 'sboom'], 5.0), 'cry': [('brood.select.1', 0.3, 0.7)]}),
    ('title', '', 0, 4.2, {'cry': [('brood.attack.1', 0.25, 0.9)]}),
    ('clip', 'b03grow', 0.2, 6.4, {'vo': [('vo6', 0.9)], 'morph': [(f(6.8, x, 0.2), 0) for x in (0.3, 0.42, 0.53, 0.62, 0.68, 0.72)] + [(f(6.8, 0.78, 0.2), 1)]}),
    ('clip', 'b04acid', 0.3, 5.6, {'vo': [('vo7', 1.3)], 'kill': [f(6.4, 0.55, 0.3), f(6.4, 0.8, 0.3)], 'sfx': (['acid', 'acid', 'shield', 'shield', 'beam', 'bite', 'sizzle', 'hit'], 7.0), 'cry': [('brood.attack.1', 0.1, 0.6)]}),
    ('clip', 'b05melt', 0.3, 5.8, {'vo': [('vo8', 0.7)], 'big': f(6.4, 0.5, 0.3), 'sfx': (['acid', 'sizzle', 'rail', 'pd', 'bite', 'acid'], 6.0)}),
    ('clip', 'c07feed', 0.3, 2.8, {'vo': [('vo9', 0.35)], 'sfx': (['bite', 'acid', 'sizzle'], 4.0)}),
    ('clip', 'b06hatch', 0.3, 5.0, {'hatch': [f(5.6, x, 0.3) for x in (0.25, 0.36, 0.47, 0.56)], 'kill': [f(5.6, 0.66, 0.3)], 'sfx': (['bite', 'acid'], 3.0)}),
    ('clip', 'b07mother', 0.2, 7.4, {'vo': [('vo10', 2.3)], 'rumble': 1, 'cry': [('brood.select.0', 1.2, 0.8)]}),
    ('clip', 'b08tide', 0.3, 7.0, {'vo': [('vo11', 1.6)], 'rumble': 1, 'cry': [('brood.move.0', 0.4, 0.6), ('brood.attack.0', 4.6, 0.5)]}),
    ('end', '', 0, 9.6, {'vo': [('vo12', 0.9)], 'fout': 1.6, 'cry': [('brood.select.1', 7.2, 0.5)]}),
]
def timeline():
    t, out = 0.0, []
    for e in EDIT: out.append((t,) + e); t += e[3]
    return out, t
def meta(): return P.vo_meta()

# ---------------------------------------------------------------- Bild
def look():
    """giftiger Kino-Look: Glühen aus den hellen Stellen, grünliche anamorphe Lichtstreifen, Schatten violett, Lichter
    giftgrün-gelb, Vignette, Körnung, Breitbildbalken"""
    return (f"[0:v]setsar=1,format=gbrp,split=3[a][b][c];"
            f"[b]curves=all='0/0 0.55/0 0.85/0.6 1/1',gblur=sigma=26[bl];"
            f"[c]scale=480:270,curves=all='0/0 0.66/0 1/1',gblur=sigma=70:sigmaV=0.5,colorchannelmixer=rr=0.7:gg=1.25:bb=0.55,scale={W}:{H}[st];"
            f"[a][bl]blend=all_mode=screen:all_opacity=0.5[ab];[ab][st]blend=all_mode=screen:all_opacity=0.7[ac];"
            f"[ac]colorbalance=rs=0.04:gs=-0.03:bs=0.07:rm=-0.01:gm=0.03:bm=0.0:rh=-0.02:gh=0.06:bh=-0.06,eq=contrast=1.14:saturation=1.12:gamma=0.95,"
            f"vignette=PI/4,format=yuv420p,rgbashift=rh=-2:bh=2,noise=alls=5:allf=t,"
            f"drawbox=x=0:y=0:w={W}:h={BAR}:color=black:t=fill,drawbox=x=0:y={H - BAR}:w={W}:h={BAR}:color=black:t=fill[g]")

def subs_for(tl, idx):
    """Untertitel einer Szene (auch aus der Szene davor hereinragende Sätze); jeder endet spätestens kurz vor dem nächsten"""
    t0, kind, name, start, dur, o = tl[idx]; md = meta(); allx = []
    for (u0, _, _, _, _, uo) in tl:
        for key, at in uo.get('vo', []): allx.append((u0 + at, md['dur'].get(key, 2.5), md['text'].get(key, key), False))
    allx.sort(); out = []
    for i, (a, d, txt, radio) in enumerate(allx):
        if i + 1 < len(allx): d = min(d, allx[i + 1][0] - a - 0.35)
        a -= t0
        if a < dur - 0.3 and a + d + 0.3 > 0.35: out.append((txt, a, d, radio))
    return out

def seg_clip(out, idx, tl):
    t0, kind, name, start, dur, o = tl[idx]
    src = os.path.join(PR, 'v-' + name); n = int(round(dur * FPS)); s0 = int(round(start * FPS))
    have = len([x for x in os.listdir(src) if x.endswith('.jpg')]); assert s0 + n <= have, (name, s0, n, have)
    a = ['ffmpeg', '-loglevel', 'error', '-y', '-framerate', str(FPS), '-start_number', str(s0), '-i', os.path.join(src, '%04d.jpg')]
    fc = [look()]; cur = 'g'; k = 1
    for i, (txt, at, d, radio) in enumerate(subs_for(tl, idx)):
        p = P.sub_png(out + '.sub%d.png' % i, txt, radio); a += ['-i', p]; t1 = min(dur - 0.05, at + d + 0.3); fi = f",fade=t=in:st={at}:d=0.15:alpha=1" if at > 0.02 else ''
        fo = f",fade=t=out:st={max(0.0, at + 0.2, t1 - 0.2)}:d=0.2:alpha=1" if t1 < dur - 0.06 else ''
        fc.append(f"[{k}:v]format=rgba,loop=-1:1,trim=duration={dur + 0.2:.3f}{fi}{fo}[s{k}];[{cur}][s{k}]overlay=eof_action=pass[o{k}]"); cur = 'o%d' % k; k += 1
    fl = f"[{cur}]format=yuv420p"
    if o.get('fin'): fl += f",fade=t=in:st=0:d={o['fin']}:color=black"
    if o.get('fout'): fl += f",fade=t=out:st={dur - o['fout']}:d={o['fout']}:color=black"
    fc.append(fl + '[v]')
    P.run(a + ['-filter_complex', ';'.join(fc), '-map', '[v]', '-frames:v', str(n)] + ENC + [out + '.tmp.mp4']); os.replace(out + '.tmp.mp4', out)

def dark(name, back, blur, k):
    im = P.last_frame(name, back).filter(ImageFilter.GaussianBlur(blur)); return Image.fromarray((np.asarray(im).astype(np.float32) * k).astype(np.uint8))
def zoomed(bg0, i, n, z0=0.05):
    z = 1.0 + z0 * i / n; bw, bh = int(W * z), int(H * z); return bg0.resize((bw, bh), Image.BILINEAR).crop(((bw - W) // 2, (bh - H) // 2, (bw - W) // 2 + W, (bh - H) // 2 + H)).convert('RGBA')
def fade_layer(L, a): X = L.copy(); X.putalpha(Image.fromarray((np.asarray(L)[:, :, 3] * a).astype(np.uint8))); return X
def title_frames():
    """»THE BROOD« giftgrün, von unten nach oben durchsickernd und pulsierend, darüber klein der Name des Spiels, darunter die Zeile"""
    bg0 = dark('b07mother', 1, 14, 0.3)
    T = P.text_layer('THE BROOD', m.font(m.FB, 190), 26, WHITE); tw, th = T.size; mask = np.asarray(T)[:, :, 3].astype(np.float32) / 255
    top = P.text_layer('RIFT ARMADA', m.font(m.FB, 50), 16, PALE); sub = P.text_layer('THE HUNGER BEYOND THE GATES', m.font(m.FS, 44), 10, (214, 226, 200))
    yy = np.linspace(0, 1, th)[:, None]; xx = np.linspace(0, 1, tw)[None, :]
    def fr(i, n):
        t = i / FPS; dur = n / FPS; im = zoomed(bg0, i, n)
        a = min(1, (dur - t) / 0.6); fill = 1.15 - t / 1.1   # von unten nach oben gefüllt
        wob = 0.03 * np.sin(xx * 18 + t * 5); reveal = np.clip((yy - fill + wob) / 0.06, 0, 1)
        pulse = 0.85 + 0.15 * np.sin(t * 6.0 + xx * 4)
        rgb = np.dstack([np.full((th, tw), 170.0) * pulse, np.full((th, tw), 250.0) * pulse, np.full((th, tw), 70.0) * pulse]) * (0.75 + 0.35 * yy)[:, :, None]
        L = Image.fromarray(np.dstack([np.clip(rgb, 0, 255), mask * reveal * 255 * a]).astype(np.uint8), 'RGBA')
        Lp = Image.new('RGBA', (tw + 160, th + 160), (0, 0, 0, 0)); Lp.paste(L, (80, 80)); glow = Lp.filter(ImageFilter.GaussianBlur(26)); px, py = (W - tw) // 2, int(H * 0.45 - th / 2)
        im.alpha_composite(Image.fromarray((np.asarray(glow).astype(np.float32) * [0.7, 1.0, 0.35, 0.85]).astype(np.uint8), 'RGBA'), (px - 80, py - 80)); im.alpha_composite(L, (px, py))
        b0 = max(0, min(1, (t - 0.5) / 0.6)) * a
        if b0 > 0: im.alpha_composite(fade_layer(top, b0), ((W - top.width) // 2, int(H * 0.27)))
        b = max(0, min(1, (t - 1.4) / 0.6)) * a
        if b > 0:
            d = ImageDraw.Draw(im); lw = int(280 * b); d.rectangle([W / 2 - lw, H * 0.6, W / 2 + lw, H * 0.6 + 3], fill=VIO + (int(255 * b),))
            im.alpha_composite(fade_layer(sub, b), ((W - sub.width) // 2, int(H * 0.63)))
        return P.grain(im.convert('RGB'), 7, i)
    return fr
def end_frames():
    bg0 = dark('b08tide', 20, 10, 0.3)
    ic = m.icon(170); name = P.text_layer('RIFT ARMADA', m.font(m.FB, 64), 12)
    l0 = P.text_layer('COMMAND THE BROOD', m.font(m.FB, 58), 10, TOX)
    l1 = P.text_layer('NEW ON GOOGLE PLAY', m.font(m.FB, 124), 8, CYAN); l2 = P.text_layer('FREE  ·  NO ADS', m.font(m.FB, 98), 10)
    l3 = P.text_layer('NO IN-APP PURCHASES  ·  PLAYS OFFLINE', m.font(m.FS, 42), 6, (200, 214, 230))
    pill_f = m.font(m.FB, 42); pt = 'DOWNLOAD NOW  –  LINK IN THE DESCRIPTION'; pw = int(m.twidth(pt, pill_f, 5)) + 90
    pill = Image.new('RGBA', (pw, 80), (0, 0, 0, 0)); dp = ImageDraw.Draw(pill); dp.rounded_rectangle([0, 0, pw - 1, 79], radius=18, fill=CYAN + (255,)); m.spaced(dp, (pw / 2, 14), pt, pill_f, (6, 14, 26, 255), 5, 'm', False)
    items = [(ic, 0.2, 64), (name, 0.4, 250), (l0, 0.65, 336), (l1, 0.95, 420), (l2, 1.25, 566), (l3, 1.6, 692), (pill, 2.0, 790)]
    def fr(i, n):
        t = i / FPS; im = zoomed(bg0, i, n, 0.04)
        for L, t0, y in items:
            a = max(0, min(1, (t - t0) / 0.5))
            if a > 0: im.alpha_composite(fade_layer(L, a), ((W - L.width) // 2, y + int((1 - a) ** 2 * 30)))
        return P.grain(im.convert('RGB'), 6, i + 999)
    return fr

def build_video():
    os.makedirs(WORK, exist_ok=True); tl, total = timeline(); lst = []
    for i, (t0, kind, name, start, dur, o) in enumerate(tl):
        out = os.path.join(WORK, '%02d-%s.mp4' % (i, name or kind))
        src = os.path.join(PR, 'v-' + name) if kind == 'clip' else None
        fresh = os.path.exists(out) and not os.environ.get('FORCE') and os.path.getmtime(out) > os.path.getmtime(__file__) and (not src or os.path.getmtime(out) > os.path.getmtime(src))
        if fresh: print('  (vorhanden) %s %s' % (kind, name)); lst.append(out); continue
        if kind == 'clip': seg_clip(out, i, tl)
        elif kind == 'title': P.seg_frames(out, title_frames(), dur)
        else:
            fr = end_frames(); md = meta(); subs = [(md['text'][k], at, md['dur'][k], P.sub_png(out + '.sub%d.png' % j, md['text'][k])) for j, (k, at) in enumerate(o.get('vo', []))]
            fo = o.get('fout', 0)
            def fe(i2, n, fr=fr, subs=subs, dur=dur, fo=fo):
                im = fr(i2, n).convert('RGBA'); t = i2 / FPS
                for (txt, at, dd, p) in subs:
                    t1 = min(dur, at + dd + 0.3)
                    if at <= t <= t1: a = min(1, (t - at) / 0.15, (t1 - t) / 0.2); im.alpha_composite(fade_layer(Image.open(p).convert('RGBA'), max(0, a)))
                if fo and t > dur - fo: im.alpha_composite(Image.new('RGBA', (W, H), (0, 0, 0, int(255 * min(1, (t - dur + fo) / fo)))))
                return im.convert('RGB')
            P.seg_frames(out, fe, dur)
        lst.append(out); print('%5.1f %s %s' % (t0, kind, name), flush=True)
    lf = os.path.join(WORK, 'list.txt'); open(lf, 'w').write(''.join("file '%s'\n" % p for p in lst))
    P.run(['ffmpeg', '-loglevel', 'error', '-y', '-f', 'concat', '-safe', '0', '-i', lf, '-c', 'copy', os.path.join(WORK, 'video.mp4')]); return total

# ---------------------------------------------------------------- Ton
add, lp, hp, bp, saw, MIDI = m.add, m.lp, m.hp, m.bp, m.saw, P.MIDI
def heartbeat(f0=40):
    kt = np.arange(int(SR * 0.45)) / SR; return np.sin(2 * np.pi * np.cumsum(f0 + 35 * np.exp(-kt * 25)) / SR) * np.exp(-kt * 9)
def cluster(notes, dur, cut=900, seed=0):
    """dissonante Streicherfläche (kleine Sekunden), langsam schwellend"""
    t = np.arange(int(SR * dur)) / SR; rs = np.random.RandomState(seed)
    x = sum(saw(MIDI(c) * (1 + dd + 0.002 * np.sin(2 * np.pi * rs.uniform(0.1, 0.3) * t)), t, 0.005) for c in notes for dd in (-0.004, 0.004)) / (2 * len(notes))
    return lp(x, cut) * np.minimum(1, t / 1.5) * np.minimum(1, np.maximum(0, dur - t) / 1.2)
def breath(dur, seed=0):
    """Atmen des Schwarms: gefiltertes Rauschen, das langsam an- und abschwillt"""
    t = np.arange(int(SR * dur)) / SR; rs = np.random.RandomState(seed); nz = bp(rs.randn(len(t)), 180, 900)
    env = (0.5 - 0.5 * np.cos(2 * np.pi * t / 3.2)) ** 2; return nz / np.abs(nz).max() * env * np.minimum(1, t / 1.0) * np.minimum(1, np.maximum(0, dur - t) / 1.0)
def chitter(dur, seed=0, rate=9.0):
    """Zirpen und Klicken: kurze, hohe Rauschimpulse in unregelmäßigen Gruppen"""
    n = int(SR * dur); x = np.zeros(n); rs = np.random.RandomState(seed); t = 0.0
    while t < dur - 0.1:
        k = rs.randint(3, 9); f = rs.uniform(2500, 6000)
        for j in range(k):
            i0 = int((t + j * rs.uniform(0.012, 0.03)) * SR); L = int(0.008 * SR)
            if i0 + L < n: x[i0:i0 + L] += bp(rs.randn(L), f * 0.7, f * 1.3) * np.exp(-np.arange(L) / (0.002 * SR)) * rs.uniform(0.4, 1)
        t += rs.exponential(1 / rate) + 0.05
    return x / max(1e-6, np.abs(x).max())
def squelch(seed=0, dur=0.7):
    """organisches Schmatzen beim Verwandeln: tief gleitender, gefilterter Ton mit Rauschen"""
    t = np.arange(int(SR * dur)) / SR; rs = np.random.RandomState(seed); f = 180 * np.exp(-t * 3) + 50
    x = np.sin(2 * np.pi * np.cumsum(f) / SR) * 0.6 + bp(rs.randn(len(t)), 200, 1400) * 0.6 * np.exp(-t * 5)
    return x * np.minimum(1, t / 0.01) * np.exp(-t * 3.5)
def grit_bass(dur, root, seed=0):
    """verzerrter Bass-Puls im 7/8: das Ostinato des Schwarms"""
    e = P.BEAT / 2; n = int(SR * dur); x = np.zeros(n); pat = [1, 0, 1, 1, 0, 1, 0]; k = 0; t0 = 0.0
    tb = np.arange(int(SR * e * 0.9)) / SR
    while t0 < dur - e:
        if pat[k % 7]:
            s = np.tanh(3 * saw(MIDI(root - 12 + (3 if k % 14 == 5 else 0)), tb, 0.006)) * P.env_ad(len(tb), 0.004, 0.12); i0 = int(t0 * SR); x[i0:i0 + len(s)] += s[:max(0, n - i0)]
        t0 += e; k += 1
    return lp(x, 700)

def music(tl, total):
    n = int((total + 1) * SR); M = np.zeros((2, n)); T = {}
    for e in tl: T.setdefault(e[2] or e[1], e)
    t1, t2, t9, tt_, t3, t4, t5, t7, t6, tm, t8, te = (T[k][0] for k in ('b01cage', 'b02breach', 'c05rift', 'title', 'b03grow', 'b04acid', 'b05melt', 'c07feed', 'b06hatch', 'b07mother', 'b08tide', 'end'))
    o2 = T['b02breach'][5]; t_flk = t2 + o2['gate']; t_burst = t2 + o2['burst']
    # I Der Käfig: tiefes Dröhnen, langsamer Herzschlag, Atmen, fernes Zirpen, dissonante Fläche
    add(M, P.drone(t_burst + 0.3, 32.7), 0, 0.34); add(M, cluster([36, 37, 43, 44], t_burst - 0.4, 500), 0.6, 0.18)
    for at in np.arange(1.2, t_burst - 0.3, 1.25): add(M, heartbeat(), at, 0.5); add(M, heartbeat(), at + 0.24, 0.3)
    add(M, breath(t_burst - 0.5, 3), 0.5, 0.22, -0.3); add(M, chitter(t_burst - 1.0, 5, 4.0), 1.0, 0.07, 0.5)
    # II Ausbruch: das Flackern stottert, Steigerung, beim Aufbrechen großer Schlag, dann treibt es los
    for k, at in enumerate(np.arange(t_flk, t_burst - 0.05, 0.19)):
        if k % 3 != 2: add(M, P.snare(k), at, 0.08 + 0.2 * (at - t_flk) / (t_burst - t_flk), 0.3 if k % 2 else -0.3)
    add(M, m.riser(t_burst - t_flk), t_flk, 0.5); add(M, cluster([48, 49, 55, 56, 61], t_burst - t_flk + 0.2, 1400, 2), t_flk, 0.14)
    add(M, P.braam2(MIDI(24), 4.0), t_burst, 1.15); add(M, P.sub_drop(2.4), t_burst, 1.0); add(M, P.taiko(1.7), t_burst, 1.0); add(M, P.whoosh(1.0, 3), t_burst - 0.6, 0.5)
    add(M, grit_bass(tt_ - t_burst - 0.6, 36, 1), t_burst + 0.4, 0.3); add(M, chitter(tt_ - t_burst, 9, 12.0), t_burst + 0.2, 0.12, -0.4)
    for b in range(int((tt_ - t_burst) / P.BARL) + 1):
        for j, x in enumerate([0, 0.5, 1.5, 2, 3, 3.25]):
            at = t_burst + 0.4 + b * P.BARL + x * P.BEAT
            if at < tt_ - 0.15: add(M, P.taiko(1.0 if j in (0, 3) else 0.6, j), at, 0.85 if j in (0, 3) else 0.45, (j - 2.5) * 0.15)
    add(M, m.riser(2.0), tt_ - 2.0, 0.55)
    # Titel
    add(M, P.braam2(MIDI(24), 5.0), tt_, 1.2); add(M, P.taiko(1.7), tt_, 1.0); add(M, P.sub_drop(2.6), tt_, 0.9); add(M, P.choir([48, 49, 55, 60], t3 - tt_ + 0.5), tt_ + 0.1, 0.5)
    add(M, cluster([36, 37, 43], t3 - tt_ + 0.6, 600, 4), tt_ + 0.3, 0.16)
    # III Wachstum: pulsierender Bass, Herzschlag schneller, Zirpen; jede Verwandlung ein Schmatzen, der Leviathan ein Schlag
    o3 = T['b03grow'][5]; d3 = t4 - t3
    add(M, grit_bass(d3, 36, 2), t3, 0.22); add(M, cluster([48, 51, 54, 55], d3, 900, 6), t3, 0.14)
    for at in np.arange(t3 + 0.3, t4 - 0.2, 0.8): add(M, heartbeat(46), at, 0.42); add(M, heartbeat(46), at + 0.22, 0.26)
    for k, (at, big) in enumerate(o3['morph']):
        if big: add(M, P.braam2(MIDI(24), 3.0), t3 + at, 0.95); add(M, P.sub_drop(2.0), t3 + at, 0.8); add(M, P.taiko(1.5), t3 + at, 0.9)
        else: add(M, P.taiko(0.7, k), t3 + at, 0.4, (k % 2 - 0.5) * 0.6)
    # IV–V Säure und Panzer: voller Antrieb – Trommeln, Ostinato, dissonanter Chor; Schläge bei jedem Opfer
    o5 = T['b05melt'][5]; t_big = t5 + o5['big']; d45 = t7 - t4
    add(M, grit_bass(d45, 36, 3), t4, 0.32); add(M, P.choir([48, 49, 55, 60], d45), t4, 0.45); add(M, chitter(d45, 11, 10.0), t4, 0.1, 0.4)
    for b in range(int(d45 / P.BARL) + 1):
        for j, x in enumerate([0, 0.5, 1.5, 2, 2.75, 3, 3.5]):
            at = t4 + b * P.BARL + x * P.BEAT
            if at < t7 - 0.1: add(M, P.taiko(1.0 if j in (0, 3) else 0.6, j), at, 0.92 if j in (0, 3) else 0.5, (j - 3) * 0.12)
        at = t4 + b * P.BARL + 2 * P.BEAT
        if at < t7 - 0.1: add(M, P.snare(b), at, 0.2, 0.1)
    add(M, P.braam2(MIDI(24), 2.4), t4, 0.8)
    for kt in T['b04acid'][5]['kill']: add(M, P.taiko(1.4), t4 + kt, 0.7)
    add(M, P.braam2(MIDI(23), 4.0), t_big, 1.1); add(M, P.sub_drop(2.4), t_big, 0.9)
    # VI Fressen und Schlüpfen: Antrieb bricht weg, nur Herzschlag, Atmen und das Schlüpfen; der Wirt stirbt mit einem Schlag
    o6 = T['b06hatch'][5]; d6 = tm - t7
    add(M, cluster([36, 37, 42], d6 + 0.4, 700, 8), t7, 0.18); add(M, breath(d6, 9), t7, 0.25, 0.3)
    for at in np.arange(t7 + 0.2, tm - 0.2, 0.7): add(M, heartbeat(50), at, 0.5); add(M, heartbeat(50), at + 0.2, 0.3)
    for k, at in enumerate(o6['hatch']): add(M, P.taiko(0.8, k), t6 + at, 0.45)
    add(M, P.braam2(MIDI(24), 2.6), t6 + o6['kill'][0], 0.8); add(M, m.riser(tm - t6 - o6['kill'][0] - 0.1), t6 + o6['kill'][0] + 0.1, 0.4)
    # VII Die Mutter: schwer und langsam – tiefe Schläge auf jede zweite Zählzeit, der Chor schwillt dissonant
    d7 = t8 - tm; add(M, P.choir([36, 43, 48, 49, 55], d7 + 0.3), tm, 0.7); add(M, cluster([24, 25, 31, 36], d7, 400, 10), tm, 0.3)
    for k, at in enumerate(np.arange(tm, t8 - 0.2, P.BEAT * 2)): add(M, P.braam2(MIDI(24), 1.6), at, 0.55 if k else 1.1); add(M, P.taiko(1.5, k), at, 0.85)
    # VIII Die Flut: alles zusammen, Steigerung zur Schlusskarte
    d8 = te - t8; add(M, grit_bass(d8, 36, 5), t8, 0.32); add(M, P.choir([48, 49, 55, 60, 61], d8 + 0.2), t8, 0.6); add(M, chitter(d8, 13, 14.0), t8, 0.12, -0.3)
    for b in range(int(d8 / P.BARL) + 1):
        for j, x in enumerate([0, 0.5, 1.5, 2, 2.75, 3, 3.5]):
            at = t8 + b * P.BARL + x * P.BEAT
            if at < te - 0.1: add(M, P.taiko(1.0 if j in (0, 3) else 0.6, j), at, 0.92 if j in (0, 3) else 0.5, (j - 3) * 0.12)
    add(M, P.braam2(MIDI(24), 3.0), t8, 0.8); add(M, m.riser(2.4), te - 2.4, 0.6)
    # Schluss: letzter Schlag, dann nur noch Herzschlag und Atmen, die verklingen
    add(M, P.braam2(MIDI(24), 5.5), te, 1.15); add(M, P.taiko(1.7), te, 1.0); add(M, P.sub_drop(2.6), te, 0.9)
    d_t = total - te; add(M, cluster([36, 37, 43, 48], d_t, 600, 12), te + 0.3, 0.2); add(M, breath(d_t, 14), te + 0.5, 0.25)
    for at in np.arange(te + 1.5, total - 1.0, 1.3): add(M, heartbeat(), at, 0.4 * max(0, (total - at) / (total - te))); add(M, heartbeat(), at + 0.24, 0.24 * max(0, (total - at) / (total - te)))
    return P.reverb(M, 3.0, 0.3)

def _ff(p, af):
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', p, '-af', af, '-ac', '1', '-ar', str(SR), '-f', 'f32le', '-'], capture_output=True, check=True).stdout
    x = np.frombuffer(raw, np.float32).astype(np.float64); return x / max(1e-6, np.abs(x).max())
def vo_hive(key):
    """der Schwarm: tiefe Hauptstimme, darüber ein Flüstern mit Insekten-Flattern und eine zweite, noch tiefere Stimme –
    alle auf die Länge der Hauptstimme gebracht, leicht versetzt"""
    md = json.load(open(os.path.join(VO, 'meta.json'))); sr0 = md['sr']; p = lambda lay: os.path.join(VO, '%s.%s.wav' % (key, lay))
    solo = key in md.get('solo', []); r0 = 0.9 if solo else 0.84
    main = _ff(p('main'), f'asetrate={int(sr0 * r0)},aresample={SR},atempo={1 / r0:.4f},highpass=f=60,equalizer=f=150:t=q:w=1.2:g=3,equalizer=f=2800:t=q:w=1.0:g=3,'
                          'acompressor=threshold=-20dB:ratio=3.5:attack=8:release=150:makeup=2')
    if solo: return main
    L = len(main) / SR; y = main.copy()
    for lay, rate, gain, dl, filt in (('whisper', 1.0, 0.42, 0.035, 'highpass=f=1200,'), ('second', 0.72, 0.36, 0.07, 'lowpass=f=2600,')):
        d0 = sf_len(p(lay)); tempo = max(0.5, min(2.0, d0 / L))
        x = _ff(p(lay), f'asetrate={int(sr0 * rate)},aresample={SR},atempo={tempo / rate:.4f},{filt}acompressor=threshold=-22dB:ratio=3:makeup=2')
        if lay == 'whisper': x = x * (1 - 0.55 * (0.5 + 0.5 * np.sin(2 * np.pi * 23 * np.arange(len(x)) / SR)))
        k = int(dl * SR); x = np.concatenate([np.zeros(k), x])[:len(y)]; y[:len(x)] += x * gain
    return y / max(1e-6, np.abs(y).max())
def sf_len(path):
    import soundfile as sf; i = sf.info(path); return i.frames / i.samplerate
def rumble(dur, seed=2):
    t = np.arange(int(SR * dur)) / SR; nz = lp(np.random.RandomState(seed).randn(len(t)), 160); nz /= np.abs(nz).max()
    x = nz * 0.8 + 0.35 * np.sin(2 * np.pi * 38 * t) * (0.6 + 0.4 * np.sin(2 * np.pi * 0.7 * t)); return x * np.minimum(1, t / 1.0) * np.minimum(1, np.maximum(0, dur - t) / 0.8)
def build_audio(total):
    tl, _ = timeline(); n = int((total + 1) * SR); B = P.bank(); md = meta()
    MU = music(tl, total); FX = np.zeros((2, n)); V = np.zeros((2, n)); duck = np.ones(n)
    def ducking(a, b, k=0.42):
        i0 = int((a - 0.15) * SR); i1 = min(n, int((b + 0.25) * SR)); r = int(0.2 * SR)
        duck[i0:i1] = np.minimum(duck[i0:i1], k); duck[max(0, i0 - r):i0] = np.minimum(duck[max(0, i0 - r):i0], np.linspace(1, k, len(duck[max(0, i0 - r):i0]))); duck[i1:i1 + r] = np.minimum(duck[i1:i1 + r], np.linspace(k, 1, len(duck[i1:i1 + r])))
    for idx, (t0, kind, name, start, dur, o) in enumerate(tl):
        s = o.get('sfx')
        if s: P.scatter(FX, B, t0 + 0.1, t0 + dur, s[0], s[1], 70 + idx, 0.42)
        if o.get('gate') is not None: add(FX, P.whoosh(1.2, idx), t0 + o['gate'], 0.25)
        if o.get('burst') is not None: add(FX, B['warp'][0], t0 + o['burst'], 0.8); add(FX, rumble(dur - o['burst'] + 0.5, 4), t0 + o['burst'], 0.55)
        for k, (at, big) in enumerate(o.get('morph', [])): add(FX, squelch(k + (9 if big else 0), 1.0 if big else 0.7), t0 + at, 0.8 if big else 0.5, (k % 2 - 0.5) * 0.5)
        for at in o.get('hatch', []): add(FX, squelch(int(at * 10)), t0 + at, 0.6); add(FX, B['bite'][0], t0 + at + 0.05, 0.5)
        for at in o.get('kill', []): add(FX, B['sboom'][0], t0 + at, 0.7); add(FX, B['hit'][0], t0 + at, 0.4)
        if o.get('big') is not None: P.boom(FX, B, t0 + o['big'], 0.9)
        if o.get('rumble'): add(FX, rumble(dur + 0.3), t0, 0.4)
        for key, at, g in o.get('cry', []):
            x = P.load_audio(os.path.join(ROOT, 'src', 'vox', 'x', key + '.mp3')); x /= max(1e-6, np.abs(x).max()); add(FX, x, t0 + at, g, 0.2 if 'move' in key else -0.2)
        for key, at in o.get('vo', []):
            x = vo_hive(key); add(V, x, t0 + at, 0.95); ducking(t0 + at, t0 + at + md['dur'][key])
    FX = P.reverb(FX, 1.4, 0.18, 21); V = P.reverb(V, 2.8, 0.24, 31)
    buf = MU * 0.8 * duck + FX * (0.6 + 0.4 * duck) * 0.9 + V * 1.25
    buf = buf[:, :int(total * SR)]; k = int(1.8 * SR); buf[:, -k:] *= np.linspace(1, 0, k) ** 1.5
    pk = np.abs(buf).max(); buf = np.tanh(buf / pk * 1.4) / np.tanh(1.4) * 0.92
    p = os.path.join(WORK, 'audio.wav'); os.makedirs(WORK, exist_ok=True); import wave
    w = wave.open(p, 'wb'); w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes((buf.T * 32767).astype(np.int16).tobytes()); w.close(); return p

def srt(tl):
    md = meta(); items = []
    for (t0, kind, name, start, dur, o) in tl:
        for key, at in o.get('vo', []): items.append((t0 + at, t0 + at + md['dur'][key] + 0.3, md['text'][key]))
    items.sort(); ts = lambda s: '%02d:%02d:%02d,%03d' % (s // 3600, s % 3600 // 60, s % 60, round((s - int(s)) * 1000) % 1000)
    for i in range(len(items) - 1):
        if items[i][1] > items[i + 1][0] - 0.05: items[i] = (items[i][0], items[i + 1][0] - 0.05, items[i][2])
    p = os.path.join(OUT, 'rift-armada-%s.en.srt' % NAME); open(p, 'w', encoding='utf-8').write(''.join('%d\n%s --> %s\n%s\n\n' % (i + 1, ts(a), ts(b), t) for i, (a, b, t) in enumerate(items))); return p
def mux(total):
    os.makedirs(OUT, exist_ok=True); dst = os.path.join(OUT, 'rift-armada-%s.mp4' % NAME)
    P.run(['ffmpeg', '-loglevel', 'error', '-y', '-i', os.path.join(WORK, 'video.mp4'), '-i', os.path.join(WORK, 'audio.wav'), '-map', '0:v', '-map', '1:a',
           '-c:v', 'libx264', '-preset', 'slow', '-crf', '23', '-pix_fmt', 'yuv420p', '-af', 'loudnorm=I=-14:TP=-1.5:LRA=11', '-ar', '48000', '-c:a', 'aac', '-b:a', '224k',
           '-movflags', '+faststart', '-shortest', dst + '.tmp.mp4']); os.replace(dst + '.tmp.mp4', dst)
    print('fertig %.1f s, %.1f MB' % (total, os.path.getsize(dst) / 1e6)); return dst

def thumb():
    """YouTube-Vorschaubild 1280 × 720: die Matriarchin rechts vor dem violetten Planeten, Schrift links (auf dem Handy lesbar)"""
    from PIL import ImageEnhance
    src = Image.open(os.path.join(PR, 'v-b07mother', '%04d.jpg' % 160)).convert('RGB')
    im = src.crop((0, 135, 1440, 945)).resize((1280, 720), Image.LANCZOS); im = ImageEnhance.Contrast(im).enhance(1.1); im = ImageEnhance.Color(im).enhance(1.15)
    a = np.clip(1 - np.arange(1280)[None, :] / (1280 * 0.6), 0, 1) ** 1.3 * np.ones((720, 1))
    arr = np.asarray(im).astype(np.float32) * (1 - a[:, :, None] * 0.82) + a[:, :, None] * 0.82 * np.array([6, 4, 10]); im = Image.fromarray(np.clip(arr, 0, 255).astype(np.uint8)).convert('RGBA')
    d = ImageDraw.Draw(im); ic = m.icon(96); im.alpha_composite(ic, (56, 52))
    m.spaced(d, (168, 70), 'RIFT ARMADA', m.font(m.FB, 54), WHITE + (255,), 5, 'l', True)
    for txt, y in (('THE', 204), ('BROOD', 292)):
        L = P.text_layer(txt, m.font(m.FB, 120 if txt == 'BROOD' else 84), 8, TOX); G = L.filter(ImageFilter.GaussianBlur(14))
        im.alpha_composite(Image.fromarray((np.asarray(G).astype(np.float32) * [0.7, 1, 0.35, 0.8]).astype(np.uint8), 'RGBA'), (44, y)); im.alpha_composite(L, (44, y))
    f = m.font(m.FB, 44); s = 'FREE ON GOOGLE PLAY'; w = int(m.twidth(s, f, 4)) + 64; d = ImageDraw.Draw(im)
    d.rounded_rectangle([60, 520, 60 + w, 520 + 72], radius=18, fill=CYAN + (255,)); m.spaced(d, (60 + w / 2, 532), s, f, (6, 14, 26, 255), 4, 'm', False)
    p = os.path.join(OUT, 'thumbnail-%s-1280x720.jpg' % NAME); im.convert('RGB').save(p, quality=90); return p

if __name__ == '__main__':
    arg = sys.argv[1] if len(sys.argv) > 1 else ''
    tl, total = timeline()
    if arg == 'thumb': print(thumb())
    elif arg == 'audio': print(build_audio(total))
    elif arg == 'srt': print(srt(tl))
    elif arg == 'cards':
        os.makedirs(WORK, exist_ok=True); title_frames()(80, 126).save(os.path.join(WORK, 'card-title.jpg'), quality=90); end_frames()(260, 288).save(os.path.join(WORK, 'card-end.jpg'), quality=90)
    else:
        build_video(); build_audio(total); mux(total); print(srt(tl)); print(thumb())
