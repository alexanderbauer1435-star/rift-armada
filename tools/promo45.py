#!/usr/bin/env python3
"""Mars-Film Fassung 45 »Rift Armada – The Martian Republic« (Englisch, 1920×1080, etwa 69 s): die Geschichte der Marsrepublik,
erzählt als Logbuch eines alten Admirals über Funk.
Bild: Kinoszenen tools/promo/v-m01…m08 (tools/promo45_scenes.js) und v-c08mars (Kinotrailer), rostrot-stählerner Kino-Look
mit Balken, Untertitel im unteren Balken, Titel- und Schlusskarte. Ton: eigene Musik (Marschtrommeln, Blech, Amboss, ein
einsames Horn), Spielgeräusche, Funksprüche des Mars aus dem Spiel (src/vox/en), Sprecher tools/promo/vo45 (tools/promo45_vo.py).
Ausgabe store/promo/rift-armada-mars.mp4, store/promo/rift-armada-mars.en.srt, store/promo/thumbnail-mars-1280x720.jpg.
python3 tools/promo45.py [cards|audio|srt|thumb]   (ohne Argument: ganzer Film)"""
import os, sys, json, subprocess, importlib.util
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
_sp = importlib.util.spec_from_file_location('promo36', os.path.join(ROOT, 'tools', 'promo36.py')); P = importlib.util.module_from_spec(_sp); _sp.loader.exec_module(P)
m = P.m; PR, OUT, SR, FPS, W, H, BAR = P.PR, P.OUT, P.SR, P.FPS, P.W, P.H, P.BAR
VO = os.path.join(PR, 'vo45'); P.VO = VO; P.SRC = os.environ.get('SRCPREFIX', 'v-')
WORK = os.path.join(PR, 'work', 'mars45')
ENC = ['-c:v', 'libx264', '-preset', 'veryfast', '-crf', '16', '-pix_fmt', 'yuv420p', '-r', str(FPS), '-video_track_timescale', '15360']
CYAN, WHITE = P.CYAN, P.WHITE
RUST, EMBER, STEEL, PALE = (255, 122, 74), (255, 176, 112), (176, 184, 196), (240, 226, 214)
NAME = 'mars'
LINES = json.load(open(os.path.join(ROOT, 'tools', 'voice', 'lines.json'), encoding='utf-8'))
BARK = {'mars.%s.%d' % (k, i): v[i]['en'] for k, v in LINES['bark']['mars'].items() for i in range(len(v))}
f = lambda sec, frac, start: round(round(sec * FPS * frac) / FPS - start, 2)   # Ereignis der Aufnahme (Anteil) → Zeit im Schnitt

# (Art, Name, Start in der Aufnahme, Dauer, Optionen) – vo: Sprecher, bark: Funkspruch des Mars (Schlüssel, Zeit),
# gate/dark/ignite/ab/kill/big: Ereignisse für Musik und Geräusche
EDIT = [
    ('clip', 'm01forge', 0.2, 7.0, {'fin': 2.0, 'vo': [('vo1', 1.2), ('vo2', 3.6)], 'yard': 1}),
    ('clip', 'm02silence', 0.3, 6.6, {'vo': [('vo3', 0.8)], 'gate': f(7.2, 0.28, 0.3), 'dark': f(7.2, 0.52, 0.3)}),
    ('clip', 'm03ignite', 0.3, 7.0, {'vo': [('vo4', 1.0)], 'ignite': f(7.6, 0.18, 0.3), 'bark': [('mars.move.0', 2.6)], 'engines': 1}),
    ('clip', 'm04voyage', 0.3, 6.6, {'vo': [('vo5', 1.4)], 'engines': 1}),
    ('title', '', 0, 4.2, {}),
    ('clip', 'm05armor', 0.3, 5.8, {'vo': [('vo6', 1.0)], 'sfx': (['beam', 'beam', 'hit', 'hit', 'shdown', 'pd'], 7.0)}),
    ('clip', 'm06rails', 0.3, 5.0, {'vo': [('vo7', 0.4)], 'bark': [('mars.attack.0', 1.5)], 'sfx': (['rail', 'rail', 'rail', 'hit', 'sboom'], 6.0)}),
    ('clip', 'c08mars', 0.3, 3.0, {'vo': [('vo8', 0.3)], 'sfx': (['cannon', 'rail', 'cannon', 'pd'], 6.0)}),
    ('clip', 'm07broadside', 0.3, 7.0, {'vo': [('vo9', 1.6)], 'ab': f(7.6, 0.22, 0.3), 'bark': [('mars.attack.1', 3.0)], 'kill': [f(7.6, 0.45, 0.3), f(7.6, 0.75, 0.3)], 'big': f(7.6, 0.6, 0.3),
                                        'sfx': (['rail', 'cannon', 'cannon', 'rail', 'beam', 'hit', 'sboom', 'pd'], 9.0)}),
    ('clip', 'm08line', 0.3, 7.0, {'vo': [('vo10', 1.8)], 'engines': 1}),
    ('end', '', 0, 9.6, {'vo': [('vo11', 0.8)], 'fout': 1.6}),
]
def timeline():
    t, out = 0.0, []
    for e in EDIT: out.append((t,) + e); t += e[3]
    return out, t
def meta(): return P.vo_meta()

# ---------------------------------------------------------------- Bild
def look():
    """rostroter Kino-Look: Glühen aus den hellen Stellen, orange anamorphe Lichtstreifen, Schatten stahlblau, Lichter
    glutorange, etwas weniger Farbe, Vignette, Körnung, Breitbildbalken"""
    return (f"[0:v]setsar=1,format=gbrp,split=3[a][b][c];"
            f"[b]curves=all='0/0 0.55/0 0.85/0.6 1/1',gblur=sigma=26[bl];"
            f"[c]scale=480:270,curves=all='0/0 0.66/0 1/1',gblur=sigma=70:sigmaV=0.5,colorchannelmixer=rr=1.35:gg=0.8:bb=0.45,scale={W}:{H}[st];"
            f"[a][bl]blend=all_mode=screen:all_opacity=0.5[ab];[ab][st]blend=all_mode=screen:all_opacity=0.8[ac];"
            f"[ac]colorbalance=rs=-0.04:gs=0.0:bs=0.06:rm=0.03:gm=0.0:bm=-0.03:rh=0.09:gh=0.02:bh=-0.08,eq=contrast=1.15:saturation=0.98:gamma=0.97,"
            f"vignette=PI/4.2,format=yuv420p,rgbashift=rh=-2:bh=2,noise=alls=6:allf=t,"
            f"drawbox=x=0:y=0:w={W}:h={BAR}:color=black:t=fill,drawbox=x=0:y={H - BAR}:w={W}:h={BAR}:color=black:t=fill[g]")

def barks_of(o): return o.get('bark', [])
def subs_for(tl, idx):
    """Untertitel einer Szene (auch aus der Szene davor hereinragende Sätze); jeder endet spätestens kurz vor dem nächsten"""
    t0, kind, name, start, dur, o = tl[idx]; md = meta(); allx = []
    for (u0, _, _, _, _, uo) in tl:
        for key, at in uo.get('vo', []): allx.append((u0 + at, md['dur'].get(key, 2.5), md['text'].get(key, key), False))
        for key, at in barks_of(uo): allx.append((u0 + at, 1.2, BARK[key], True))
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
    """»THE MARTIAN REPUBLIC« in Rost und Glut, wie heißes Metall von links nach rechts aufglühend, darüber klein der Name
    des Spiels, darunter die Zeile zur Flotte"""
    bg0 = dark('m01forge', 1, 14, 0.3)
    T = P.text_layer('THE MARTIAN REPUBLIC', m.font(m.FB, 140), 16, WHITE)
    if T.width > 1640: T = T.resize((1640, int(T.height * 1640 / T.width)), Image.LANCZOS)
    tw, th = T.size; mask = np.asarray(T)[:, :, 3].astype(np.float32) / 255
    top = P.text_layer('RIFT ARMADA', m.font(m.FB, 50), 16, PALE); sub = P.text_layer('THE FLEET THAT NEVER STOPPED', m.font(m.FS, 44), 10, (226, 214, 204))
    xx = np.linspace(0, 1, tw)[None, :]; yy = np.linspace(0, 1, th)[:, None]
    def fr(i, n):
        t = i / FPS; dur = n / FPS; im = zoomed(bg0, i, n); a = min(1, t / 0.5) * min(1, (dur - t) / 0.6)
        heat = np.clip((t * 0.9 - xx) / 0.25, 0, 1); cool = np.clip((t - 1.2 - xx * 0.8) / 1.2, 0, 1)   # glüht auf, kühlt zu Rost ab
        r = 255 * heat * (1 - cool) + RUST[0] * cool; g = (210 * heat * (1 - cool) + RUST[1] * cool) * (1.08 - 0.25 * yy); b = (120 * heat * (1 - cool) + RUST[2] * cool) * (1.05 - 0.3 * yy)
        Lr = Image.fromarray(np.dstack([np.clip(r * np.ones_like(yy), 0, 255), np.clip(g, 0, 255), np.clip(b, 0, 255), mask * 255 * a * np.clip(heat + cool, 0, 1)]).astype(np.uint8), 'RGBA')
        Lp = Image.new('RGBA', (tw + 160, th + 160), (0, 0, 0, 0)); Lp.paste(Lr, (80, 80)); glow = Lp.filter(ImageFilter.GaussianBlur(24))
        px, py = (W - tw) // 2, int(H * 0.45 - th / 2); gk = 0.6 + 0.4 * max(0, 1 - cool.mean())
        im.alpha_composite(Image.fromarray((np.asarray(glow).astype(np.float32) * [1.0, 0.6, 0.3, gk]).astype(np.uint8), 'RGBA'), (px - 80, py - 80)); im.alpha_composite(Lr, (px, py))
        b0 = max(0, min(1, (t - 0.5) / 0.6)) * min(1, (dur - t) / 0.6)
        if b0 > 0: im.alpha_composite(fade_layer(top, b0), ((W - top.width) // 2, int(H * 0.29)))
        b1 = max(0, min(1, (t - 1.4) / 0.6)) * min(1, (dur - t) / 0.6)
        if b1 > 0:
            d = ImageDraw.Draw(im); lw = int(300 * b1); d.rectangle([W / 2 - lw, H * 0.585, W / 2 + lw, H * 0.585 + 3], fill=RUST + (int(255 * b1),))
            im.alpha_composite(fade_layer(sub, b1), ((W - sub.width) // 2, int(H * 0.615)))
        return P.grain(im.convert('RGB'), 8, i)
    return fr
def end_frames():
    bg0 = dark('m08line', 20, 10, 0.3)
    ic = m.icon(170); name = P.text_layer('RIFT ARMADA', m.font(m.FB, 64), 12)
    l0 = P.text_layer('COMMAND THE MARTIAN REPUBLIC', m.font(m.FB, 58), 10, RUST)
    l1 = P.text_layer('NEW ON GOOGLE PLAY', m.font(m.FB, 124), 8, CYAN); l2 = P.text_layer('FREE  ·  NO ADS', m.font(m.FB, 98), 10)
    l3 = P.text_layer('NO IN-APP PURCHASES  ·  PLAYS OFFLINE', m.font(m.FS, 42), 6, (200, 214, 230))
    pill_f = m.font(m.FB, 42); pt = 'DOWNLOAD NOW  –  LINK IN THE DESCRIPTION'; pw = int(m.twidth(pt, pill_f, 5)) + 90
    pill = Image.new('RGBA', (pw, 80), (0, 0, 0, 0)); dp = ImageDraw.Draw(pill); dp.rounded_rectangle([0, 0, pw - 1, 79], radius=18, fill=CYAN + (255,)); m.spaced(dp, (pw / 2, 14), pt, pill_f, (6, 14, 26, 255), 5, 'm', False)
    items = [(ic, 0.2, 64), (name, 0.4, 250), (l0, 0.65, 336), (l1, 0.95, 420), (l2, 1.25, 566), (l3, 1.6, 692), (pill, 2.0, 790)]
    def fr(i, n):
        t = i / FPS; im = zoomed(bg0, i, n, 0.04)
        for L_, t0, y in items:
            a = max(0, min(1, (t - t0) / 0.5))
            if a > 0: im.alpha_composite(fade_layer(L_, a), ((W - L_.width) // 2, y + int((1 - a) ** 2 * 30)))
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
def anvil(seed=0, f0=420.0, dur=1.6):
    """Amboss/Stahlschlag: unharmonische, helle Teiltöne, schnelles Abklingen, harter Anschlag"""
    t = np.arange(int(SR * dur)) / SR; rs = np.random.RandomState(seed)
    x = sum(a * np.sin(2 * np.pi * f0 * r * t + rs.uniform(0, 6)) * np.exp(-t * d) for r, a, d in ((1, 1, 3.5), (2.76, 0.7, 5), (5.4, 0.5, 8), (8.93, 0.3, 12), (13.3, 0.2, 18)))
    x = x + bp(rs.randn(len(t)), 2000, 9000) * np.exp(-t * 60) * 0.8; return x / np.abs(x).max()
def brass(chord, dur, att=0.08, cut0=500, cut1=2400, rel=0.6):
    """Blechbläser-Akkord: Sägezähne leicht verstimmt, Filter öffnet sich beim Einsatz"""
    t = np.arange(int(SR * dur)) / SR; x = sum(saw(MIDI(c) * (1 + dd), t, 0.004) for c in chord for dd in (-0.003, 0.002, 0.004)) / (3 * len(chord))
    env = np.minimum(1, t / att) * np.minimum(1, np.maximum(0, dur - t) / rel); cut = cut0 + (cut1 - cut0) * np.minimum(1, t / 0.25)
    out = np.zeros_like(x); seg = int(0.05 * SR)
    for i in range(0, len(x), seg): out[i:i + seg] = lp(x[max(0, i - 400):i + seg], float(cut[min(i, len(cut) - 1)]))[-len(x[i:i + seg]):]
    return out * env
def horn(notes, beat, seed=0):
    """einsames Horn: weicher Sägezahn mit Vibrato, Töne gebunden"""
    out = []
    for nt, k in notes:
        d = k * beat; t = np.arange(int(SR * d)) / SR; f = MIDI(nt) * (1 + 0.004 * np.sin(2 * np.pi * 5.2 * t) * np.minimum(1, t / 0.4))
        x = lp(saw(f, t, 0.003) * 0.7 + np.sin(2 * np.pi * np.cumsum(f) / SR) * 0.5, 1300) * np.minimum(1, t / 0.12) * np.minimum(1, np.maximum(0, d - t) / 0.15); out.append(x)
    return np.concatenate(out)
def strings(chord, dur, cut=1100):
    t = np.arange(int(SR * dur)) / SR; x = sum(saw(MIDI(c) * (1 + dd), t, 0.005) for c in chord for dd in (-0.003, 0.003)) / (2 * len(chord))
    return lp(x, cut) * np.minimum(1, t / 1.2) * np.minimum(1, np.maximum(0, dur - t) / 1.0)
def powerdown(dur=1.6, f0=320.0):
    t = np.arange(int(SR * dur)) / SR; f = f0 * np.exp(-t * 2.2) + 30; return lp(saw(f, t, 0.004), 1200) * np.exp(-t * 1.5)
def march(M, a0, a1, g=1.0, snare=True, pat=(0, 1, 2, 2.5, 3)):
    for b in range(int((a1 - a0) / P.BARL) + 1):
        for j, x in enumerate(pat):
            at = a0 + b * P.BARL + x * P.BEAT
            if at < a1 - 0.08: add(M, P.taiko(1.0 if j in (0, 2) else 0.65, j), at, g * (0.85 if j in (0, 2) else 0.45), (j - 2) * 0.15)
        if snare:
            for x in (1, 3, 3.5):
                at = a0 + b * P.BARL + x * P.BEAT
                if at < a1 - 0.08: add(M, P.snare(b * 3 + int(x * 2)), at, g * (0.24 if x != 3.5 else 0.14), 0.15)
def music(tl, total):
    n = int((total + 1) * SR); M = np.zeros((2, n)); T = {}
    for e in tl: T.setdefault(e[2] or e[1], e)
    t1, t2, t3, t4, tt_, t5, t6, t9, t7, t8, te = (T[k][0] for k in ('m01forge', 'm02silence', 'm03ignite', 'm04voyage', 'title', 'm05armor', 'm06rails', 'c08mars', 'm07broadside', 'm08line', 'end'))
    o2, o3, o7 = T['m02silence'][5], T['m03ignite'][5], T['m07broadside'][5]
    t_flk = t2 + o2['gate']; t_dark = t2 + o2['dark']; t_ign = t3 + o3['ignite']; t_ours = t3 + o3['vo'][0][1]; t_ab = t7 + o7['ab']; t_big = t7 + o7['big']
    t_let = t7 + o7['vo'][0][1]
    # I Die Werft: Blechfläche in d-Moll, fernes Hämmern der Werft, leise Trommelwirbel
    add(M, brass([38, 50, 53, 57], t2 - 0.2, 1.5, 300, 900, 1.2), 0.3, 0.22); add(M, P.drone(t2 + 0.5, 36.7), 0, 0.22)
    for k, at in enumerate(np.arange(0.8, t2 - 0.3, 1.2)): add(M, anvil(k, 300 + 40 * (k % 3)), at, 0.12, (k % 2 - 0.5) * 0.8)
    for k, at in enumerate(np.arange(t2 - 1.6, t2 - 0.05, 1.6 / 14)): add(M, P.snare(k), at, 0.04 + 0.12 * k / 14, 0.1)
    # II Die Stille: das Tor stottert, beim Erlöschen fallen die Töne ab, dann fast nichts mehr
    add(M, strings([50, 53, 57], t_dark - t2, 900), t2, 0.14)
    for k, at in enumerate(np.arange(t_flk, t_dark, 0.21)):
        if k % 3 != 1: add(M, anvil(40 + k, 900, 0.3), at, 0.05, (k % 2 - 0.5))
    add(M, powerdown(2.4), t_dark, 0.35); add(M, P.sub_drop(2.2), t_dark, 0.6); add(M, P.drone(t_ours - t_dark + 0.3, 32.7), t_dark, 0.3)
    # III Nur der Mars: »Except ours.« – großer Schlag, Triebwerke, dann beginnt der Marsch
    add(M, m.riser(1.2), t_ours - 1.2, 0.3); add(M, P.braam2(MIDI(26), 4.0), t_ours + 0.9, 1.1); add(M, P.taiko(1.7), t_ours + 0.9, 1.0); add(M, anvil(3, 380), t_ours + 0.9, 0.35)
    add(M, P.sub_drop(2.0), t_ours + 0.9, 0.8); add(M, brass([38, 50, 57, 62, 65], t4 - t_ours - 0.5, 0.06, 500, 2200, 0.8), t_ours + 0.9, 0.38)
    march(M, t_ours + 0.9 + P.BARL, t4 + 0.1, 0.85)
    # IV Vierzig Jahre: das einsame Horn über Streichern, leiser Marsch, Steigerung zum Titel
    d4 = tt_ - t4; add(M, strings([50, 53, 57, 62], d4 + 0.3, 1300), t4, 0.18)
    hn = horn([(62, 1.5), (65, 0.5), (69, 2), (67, 1), (65, 1), (64, 1.5), (62, 2.5)], P.BEAT, 1); add(M, hn, t4 + 0.4, 0.22)
    march(M, t4, tt_ - 0.2, 0.5, snare=False, pat=(0, 2)); add(M, m.riser(2.2), tt_ - 2.2, 0.55)
    for k, at in enumerate(np.arange(tt_ - 1.4, tt_ - 0.05, 1.4 / 12)): add(M, P.snare(k), at, 0.08 + 0.2 * k / 12, 0.2 if k % 2 else -0.2)
    # Titel: Blechschlag, Amboss, Trommel
    add(M, P.braam2(MIDI(26), 5.0), tt_, 1.1); add(M, P.taiko(1.7), tt_, 1.0); add(M, P.sub_drop(2.6), tt_, 0.9); add(M, anvil(7, 360), tt_, 0.4)
    add(M, brass([38, 50, 57, 62, 65, 69], t5 - tt_ + 0.3, 0.05, 600, 2600, 1.2), tt_ + 0.05, 0.42)
    # V–VI Panzer und Railguns: schwerer Marsch, Blech-Ostinato, Amboss auf den Treffern
    d56 = t7 - t5; march(M, t5, t7, 1.0)
    for k, at in enumerate(np.arange(t5, t7 - 0.2, P.BEAT)):
        ch = [[38, 50, 57], [41, 53, 57], [36, 48, 55], [38, 50, 57]][int((at - t5) / P.BARL) % 4]
        add(M, brass(ch, P.BEAT * 0.8, 0.02, 700, 2000, 0.15), at, 0.2 if k % 4 else 0.3, (k % 2 - 0.5) * 0.3)
    add(M, P.braam2(MIDI(26), 2.6), t5, 0.8); add(M, P.braam2(MIDI(29), 2.4), t6, 0.8); add(M, P.braam2(MIDI(24), 2.4), t9, 0.8)
    add(M, strings([50, 53, 57, 62, 65], d56, 1600), t5, 0.12)
    # VII Breitseite: »Let them come.« – Atempause, dann der größte Schlag; der Koloss bricht
    march(M, t7, t_let - 0.1, 0.8); i0 = int((t_let - 0.1) * SR); i1 = int((t_let + 1.25) * SR); M[:, i0:i1] *= np.linspace(1, 0.15, i1 - i0)
    tb = t_let + 1.3; add(M, P.braam2(MIDI(26), 5.0), tb, 1.2); add(M, P.taiko(1.7), tb, 1.0); add(M, P.sub_drop(2.6), tb, 0.9); add(M, anvil(11, 340), tb, 0.4)
    march(M, tb, t8, 1.05); add(M, brass([38, 50, 57, 62, 65], t8 - tb, 0.04, 700, 2600, 0.6), tb, 0.36)
    add(M, P.braam2(MIDI(24), 3.5), t_big, 1.0); add(M, P.sub_drop(2.0), t_big, 0.8)
    # VIII Die Linie: Blechchoral in D-Dur, Marsch, Steigerung zur Schlusskarte
    d8 = te - t8; chorale = [([38, 50, 57, 62, 66], 2), ([43, 55, 59, 62, 67], 2), ([45, 57, 61, 64, 69], 2), ([38, 50, 57, 62, 66], 2)]; at = t8
    for ch, k in chorale:
        dd = k * P.BARL / 2 if at + k * P.BARL / 2 < te else te - at
        if dd > 0.2: add(M, brass(ch, dd + 0.15, 0.1, 600, 2400, 0.5), at, 0.4)
        at += k * P.BARL / 2
    march(M, t8, te - 0.1, 0.95); add(M, P.braam2(MIDI(26), 3.0), t8, 0.7); add(M, m.riser(2.4), te - 2.4, 0.55)
    # Schluss: letzter Akkord mit Amboss und Trommel, Blech klingt aus
    add(M, P.braam2(MIDI(26), 5.5), te, 1.1); add(M, P.taiko(1.7), te, 1.0); add(M, P.sub_drop(2.6), te, 0.9); add(M, anvil(17, 360), te, 0.45)
    add(M, brass([38, 50, 57, 62, 66, 69], total - te - 0.2, 0.08, 600, 2200, 3.0), te + 0.05, 0.38)
    return P.reverb(M, 2.6, 0.28)

def vo_admiral(key):
    """der Admiral über Funk: etwas tiefer, Band begrenzt wie ein Funkgerät, leicht angezerrt, kurzer Raum"""
    p = os.path.join(VO, key + '.wav'); sr0 = json.load(open(os.path.join(VO, 'meta.json')))['sr']; r0 = 0.93
    af = (f'asetrate={int(sr0 * r0)},aresample={SR},atempo={1 / r0:.4f},highpass=f=170,lowpass=f=5200,equalizer=f=1800:t=q:w=1.0:g=4,equalizer=f=220:t=q:w=1.0:g=2,'
          'acompressor=threshold=-22dB:ratio=4:attack=5:release=120:makeup=3')
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', p, '-af', af, '-ac', '1', '-ar', str(SR), '-f', 'f32le', '-'], capture_output=True, check=True).stdout
    x = np.frombuffer(raw, np.float32).astype(np.float64); x /= max(1e-6, np.abs(x).max()); x = np.tanh(x * 1.6) / np.tanh(1.6)
    y = x.copy(); k = int(0.045 * SR); y[k:] += lp(x, 2400)[:-k] * 0.12
    return y / max(1e-6, np.abs(y).max())
def rumble(dur, seed=2):
    t = np.arange(int(SR * dur)) / SR; nz = lp(np.random.RandomState(seed).randn(len(t)), 160); nz /= np.abs(nz).max()
    x = nz * 0.8 + 0.35 * np.sin(2 * np.pi * 38 * t) * (0.6 + 0.4 * np.sin(2 * np.pi * 0.7 * t)); return x * np.minimum(1, t / 1.0) * np.minimum(1, np.maximum(0, dur - t) / 0.8)
def ignition(dur, seed=5):
    """Triebwerke zünden: Fauchen, das zu einem tiefen Dröhnen wird"""
    t = np.arange(int(SR * dur)) / SR; rs = np.random.RandomState(seed); nz = rs.randn(len(t))
    x = bp(nz, 300, 3000) * np.exp(-t * 2.5) * 0.7 + lp(nz, 140) * np.minimum(1, t / 0.8) * 1.2 + 0.4 * np.sin(2 * np.pi * np.cumsum(30 + 18 * np.minimum(1, t / 1.5)) / SR)
    return x / np.abs(x).max() * np.minimum(1, t / 0.05) * np.minimum(1, np.maximum(0, dur - t) / 0.8)

def build_audio(total):
    tl, _ = timeline(); n = int((total + 1) * SR); B = P.bank(); md = meta()
    MU = music(tl, total); FX = np.zeros((2, n)); V = np.zeros((2, n)); duck = np.ones(n)
    def ducking(a, b, k=0.42):
        i0 = int((a - 0.15) * SR); i1 = min(n, int((b + 0.25) * SR)); r = int(0.2 * SR)
        duck[i0:i1] = np.minimum(duck[i0:i1], k); duck[max(0, i0 - r):i0] = np.minimum(duck[max(0, i0 - r):i0], np.linspace(1, k, len(duck[max(0, i0 - r):i0]))); duck[i1:i1 + r] = np.minimum(duck[i1:i1 + r], np.linspace(k, 1, len(duck[i1:i1 + r])))
    for idx, (t0, kind, name, start, dur, o) in enumerate(tl):
        s = o.get('sfx')
        if s: P.scatter(FX, B, t0 + 0.1, t0 + dur, s[0], s[1], 70 + idx, 0.42)
        if o.get('yard'): 
            for k, at in enumerate(np.arange(0.5, dur, 0.9)): add(FX, B['hit'][k % len(B['hit'])], t0 + at, 0.08, (k % 2 - 0.5))
        if o.get('gate') is not None: add(FX, B['warp'][0], t0 + o['gate'], 0.4)
        if o.get('dark') is not None:
            for k in range(6): add(FX, B['shdown'][0], t0 + o['dark'] + k * 0.25, 0.3 - 0.03 * k, (k % 2 - 0.5) * 0.8)
        if o.get('ignite') is not None: add(FX, ignition(dur - o['ignite'] + 0.5), t0 + o['ignite'], 0.75)
        elif o.get('engines'): add(FX, rumble(dur + 0.3), t0, 0.4)
        if o.get('ab') is not None: add(FX, B['upgrade'][0], t0 + o['ab'], 0.5); add(FX, B['alarm'][0], t0 + o['ab'] + 0.1, 0.25)
        for at in o.get('kill', []): add(FX, B['sboom'][0], t0 + at, 0.7); add(FX, B['hit'][0], t0 + at, 0.4)
        if o.get('big') is not None: P.boom(FX, B, t0 + o['big'], 0.95)
        for key, at in barks_of(o):
            x = P.load_audio(os.path.join(ROOT, 'src', 'vox', 'en', key + '.mp3')); x /= max(1e-6, np.abs(x).max())
            add(V, x, t0 + at, 0.8, 0.15); ducking(t0 + at, t0 + at + len(x) / SR, 0.55)
        for key, at in o.get('vo', []):
            x = vo_admiral(key); add(V, x, t0 + at, 0.95); ducking(t0 + at, t0 + at + md['dur'][key])
    FX = P.reverb(FX, 1.4, 0.18, 21); V = P.reverb(V, 1.2, 0.12, 31)
    buf = MU * 0.8 * duck + FX * (0.6 + 0.4 * duck) * 0.9 + V * 1.25
    buf = buf[:, :int(total * SR)]; k = int(1.8 * SR); buf[:, -k:] *= np.linspace(1, 0, k) ** 1.5
    pk = np.abs(buf).max(); buf = np.tanh(buf / pk * 1.4) / np.tanh(1.4) * 0.92
    p = os.path.join(WORK, 'audio.wav'); os.makedirs(WORK, exist_ok=True); import wave
    w = wave.open(p, 'wb'); w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes((buf.T * 32767).astype(np.int16).tobytes()); w.close(); return p

def srt(tl):
    md = meta(); items = []
    for (t0, kind, name, start, dur, o) in tl:
        for key, at in o.get('vo', []): items.append((t0 + at, t0 + at + md['dur'][key] + 0.3, md['text'][key]))
        for key, at in barks_of(o): items.append((t0 + at, t0 + at + 1.3, '[Radio] ' + BARK[key]))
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
    """YouTube-Vorschaubild 1280 × 720: Marsschiffe rechts vor dem roten Planeten, Schrift links (auf dem Handy lesbar)"""
    from PIL import ImageEnhance
    src = Image.open(os.path.join(PR, 'v-' + THUMB[0], '%04d.jpg' % THUMB[1])).convert('RGB'); x0 = THUMB[2]
    if THUMB[3]: src = src.transpose(Image.FLIP_LEFT_RIGHT)   # gespiegelt: das Schiff rechts, Platz für die Schrift links
    im = src.crop((x0, 135, x0 + 1440, 945)).resize((1280, 720), Image.LANCZOS); im = ImageEnhance.Contrast(im).enhance(1.1); im = ImageEnhance.Color(im).enhance(1.1)
    a = np.clip(1 - np.arange(1280)[None, :] / (1280 * 0.6), 0, 1) ** 1.3 * np.ones((720, 1))
    arr = np.asarray(im).astype(np.float32) * (1 - a[:, :, None] * 0.82) + a[:, :, None] * 0.82 * np.array([8, 5, 4]); im = Image.fromarray(np.clip(arr, 0, 255).astype(np.uint8)).convert('RGBA')
    d = ImageDraw.Draw(im); ic = m.icon(96); im.alpha_composite(ic, (56, 52))
    m.spaced(d, (168, 70), 'RIFT ARMADA', m.font(m.FB, 54), WHITE + (255,), 5, 'l', True)
    for txt, y, sz in (('THE MARTIAN', 214, 96), ('REPUBLIC', 314, 112)):
        L_ = P.text_layer(txt, m.font(m.FB, sz), 6, RUST); G = L_.filter(ImageFilter.GaussianBlur(14))
        im.alpha_composite(Image.fromarray((np.asarray(G).astype(np.float32) * [1, 0.6, 0.3, 0.8]).astype(np.uint8), 'RGBA'), (44, y)); im.alpha_composite(L_, (44, y))
    f_ = m.font(m.FB, 44); s_ = 'FREE ON GOOGLE PLAY'; w = int(m.twidth(s_, f_, 4)) + 64; d = ImageDraw.Draw(im)
    d.rounded_rectangle([60, 520, 60 + w, 520 + 72], radius=18, fill=CYAN + (255,)); m.spaced(d, (60 + w / 2, 532), s_, f_, (6, 14, 26, 255), 4, 'm', False)
    p = os.path.join(OUT, 'thumbnail-%s-1280x720.jpg' % NAME); im.convert('RGB').save(p, quality=90); return p
THUMB = ('m01forge', 40, 480, True)   # Aufnahme, Bild, linker Rand des Ausschnitts, gespiegelt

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
