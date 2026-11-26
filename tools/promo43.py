#!/usr/bin/env python3
"""Legion-Film Fassung 43 »Rift Armada – The Golden Legion« (Englisch, 1920×1080, etwa 70 s): die Geschichte der Goldenen
Legion aus ihrer eigenen Sicht, erzählt von Aurelian, der Seele im letzten Flaggschiff.
Bild: Kinoszenen tools/promo/v-l01…l08 (tools/promo43_scenes.js) und v-c09legion (Kinotrailer), goldener Kino-Look mit
Balken, Untertitel im unteren Balken, Titel- und Schlusskarte. Ton: eigene Musik (Glocken, Chor, Trommeln, Bläser),
Spielgeräusche, Funksprüche der Legion aus dem Spiel (src/vox/en), Sprecher tools/promo/vo43 (tools/promo43_vo.py).
Ausgabe store/promo/rift-armada-legion.mp4 und store/promo/rift-armada-legion.en.srt.
python3 tools/promo43.py [cards|audio|srt]   (ohne Argument: ganzer Film)"""
import os, sys, json, subprocess, importlib.util
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
_sp = importlib.util.spec_from_file_location('promo36', os.path.join(ROOT, 'tools', 'promo36.py')); P = importlib.util.module_from_spec(_sp); _sp.loader.exec_module(P)
m = P.m; PR, OUT, SR, FPS, W, H, BAR = P.PR, P.OUT, P.SR, P.FPS, P.W, P.H, P.BAR
VO = os.path.join(PR, 'vo43'); P.VO = VO; P.SRC = os.environ.get('SRCPREFIX', 'v-')
WORK = os.path.join(PR, 'work', 'legion43')
ENC = ['-c:v', 'libx264', '-preset', 'veryfast', '-crf', '16', '-pix_fmt', 'yuv420p', '-r', str(FPS), '-video_track_timescale', '15360']
CYAN, WHITE, AMBER = P.CYAN, P.WHITE, P.AMBER
GOLD, PALE = (242, 196, 92), (255, 238, 205)
LINES = json.load(open(os.path.join(ROOT, 'tools', 'voice', 'lines.json'), encoding='utf-8'))
BARK = {'legion.%s.%d' % (k, i): v[i]['en'] for k, v in LINES['bark']['legion'].items() for i in range(len(v))}
f = lambda sec, frac, start: round(round(sec * FPS * frac) / FPS - start, 2)   # Ereignis der Aufnahme (Anteil) → Zeit im Schnitt

# (Art, Name, Start in der Aufnahme, Dauer, Optionen) – vo: Sprecher, bark: Funkspruch der Legion, bell: Glocke,
# wake: Erwachen (Zeit, groß), gate: Tor flammt auf, fall/rise/blast: Ereignisse für Musik und Geräusche
EDIT = [
    ('clip', 'l01sleep', 0.2, 7.0, {'fin': 2.0, 'vo': [('vo1', 0.9), ('vo2', 4.55)], 'bell': [0.3, 3.1, 6.0], 'bark': ('legion.select.0', 6.65, 0.4)}),
    ('clip', 'l02wake', 0.3, 7.6, {'vo': [('vo3', 1.0), ('vo4', 4.7)], 'gate': f(8, 0.2, 0.3), 'wake': [(f(8, 0.3, 0.3), 1)] + [(f(8, 0.4 + k * 0.028, 0.3), 0) for k in range(12)],
                                   'bark': ('legion.select.1', 3.3), 'engines': f(8, 0.84, 0.3)}),
    ('clip', 'l03sovereign', 0.2, 7.6, {'vo': [('vo5', 2.55)], 'sfx': (['beam'], 0.0), 'rumble': 1}),
    ('title', '', 0, 4.4, {}),
    ('clip', 'l04rift', 0.2, 6.2, {'fin': 0.4, 'vo': [('vo6', 1.7)], 'brood': 3.4, 'sfx': (['acid', 'bite', 'warp'], 1.8, 1.4)}),
    ('clip', 'l05lances', 0.3, 5.0, {'bark': ('legion.attack.0', 0.25), 'braam': 1, 'sfx': (['beam', 'lance', 'lance', 'bite', 'acid', 'sboom', 'shield', 'hit'], 6.0)}),
    ('clip', 'c09legion', 0.5, 2.8, {'bark': ('legion.attack.1', 0.35), 'sfx': (['beam', 'beam', 'lance', 'sboom'], 5.0)}),
    ('clip', 'l06fall', 0.3, 6.0, {'vo': [('vo7a', 0.45), ('vo7b', 3.3)], 'fall': f(6.4, 0.4, 0.3), 'sfx': (['bite', 'acid', 'hit', 'bite'], 4.0)}),
    ('clip', 'l07rise', 0.3, 7.0, {'vo': [('vo8', 2.75)], 'rise': f(7.4, 0.3, 0.3), 'blast': f(7.4, 0.3, 0.3) + 4 / FPS, 'wake': [(f(7.4, 0.66, 0.3), 1)], 'sfx': (['bite', 'acid', 'bite'], 4.0)}),
    ('clip', 'l08armada', 0.3, 7.0, {'vo': [('vo9', 1.1)], 'rumble': 1}),
    ('end', '', 0, 9.6, {'vo': [('vo10', 0.9)], 'fout': 1.6}),
]
def timeline():
    t, out = 0.0, []
    for e in EDIT: out.append((t,) + e); t += e[3]
    return out, t
def meta(): return P.vo_meta()

# ---------------------------------------------------------------- Bild
def look():
    """goldener Kino-Look: Glühen aus den hellen Stellen, warme anamorphe Lichtstreifen, Schatten kühl, Lichter golden,
    Vignette, Körnung, Breitbildbalken"""
    return (f"[0:v]setsar=1,format=gbrp,split=3[a][b][c];"
            f"[b]curves=all='0/0 0.55/0 0.85/0.6 1/1',gblur=sigma=26[bl];"
            f"[c]scale=480:270,curves=all='0/0 0.66/0 1/1',gblur=sigma=70:sigmaV=0.5,colorchannelmixer=rr=1.3:gg=0.95:bb=0.45,scale={W}:{H}[st];"
            f"[a][bl]blend=all_mode=screen:all_opacity=0.5[ab];[ab][st]blend=all_mode=screen:all_opacity=0.8[ac];"
            f"[ac]colorbalance=rs=-0.04:gs=-0.01:bs=0.06:rm=0.04:gm=0.01:bm=-0.04:rh=0.08:gh=0.03:bh=-0.08,eq=contrast=1.12:saturation=1.08:gamma=0.97,"
            f"vignette=PI/4.2,format=yuv420p,rgbashift=rh=-2:bh=2,noise=alls=5:allf=t,"
            f"drawbox=x=0:y=0:w={W}:h={BAR}:color=black:t=fill,drawbox=x=0:y={H - BAR}:w={W}:h={BAR}:color=black:t=fill[g]")

def barks_of(o):
    b = o.get('bark'); return [b] if b and isinstance(b[0], str) else (b or [])
def subs_for(tl, idx):
    """Untertitel einer Szene: Sprecher und Funksprüche (auch aus der Szene davor hereinragende); jeder endet spätestens
    kurz vor dem nächsten, damit nie zwei übereinander stehen"""
    t0, kind, name, start, dur, o = tl[idx]; md = meta(); allx = []
    for (u0, _, _, _, _, uo) in tl:
        for key, at in uo.get('vo', []): allx.append((u0 + at, md['dur'].get(key, 2.5), md['text'].get(key, key), False))
        for b in barks_of(uo): allx.append((u0 + b[1], 1.3, BARK[b[0]], True))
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
    col = 'white' if o.get('white') else 'black'; fl = f"[{cur}]format=yuv420p"
    if o.get('fin'): fl += f",fade=t=in:st=0:d={o['fin']}:color={col}"
    if o.get('fout'): fl += f",fade=t=out:st={dur - o['fout']}:d={o['fout']}:color={col}"
    fc.append(fl + '[v]')
    P.run(a + ['-filter_complex', ';'.join(fc), '-map', '[v]', '-frames:v', str(n)] + ENC + [out + '.tmp.mp4']); os.replace(out + '.tmp.mp4', out)

def dark(name, back, blur, k):
    im = P.last_frame(name, back).filter(ImageFilter.GaussianBlur(blur)); return Image.fromarray((np.asarray(im).astype(np.float32) * k).astype(np.uint8))
def zoomed(bg0, i, n, z0=0.05):
    z = 1.0 + z0 * i / n; bw, bh = int(W * z), int(H * z); return bg0.resize((bw, bh), Image.BILINEAR).crop(((bw - W) // 2, (bh - H) // 2, (bw - W) // 2 + W, (bh - H) // 2 + H)).convert('RGBA')
def fit_layer(txt, fnt, sp, fill, maxw):
    L = P.text_layer(txt, fnt, sp, fill)
    if L.width > maxw: L = L.resize((maxw, int(L.height * maxw / L.width)), Image.LANCZOS)
    return L
def title_frames():
    """»THE GOLDEN LEGION« in Gold mit Lichtstreif, darüber klein der Name des Spiels, darunter die Zeile zur Legion"""
    bg0 = dark('l03sovereign', 1, 14, 0.3)
    T = fit_layer('THE GOLDEN LEGION', m.font(m.FB, 150), 18, WHITE, 1640); tw, th = T.size; mask = np.asarray(T)[:, :, 3].astype(np.float32) / 255
    top = P.text_layer('RIFT ARMADA', m.font(m.FB, 50), 16, PALE); sub = P.text_layer('THE LAST GUARD OF A FALLEN EMPIRE', m.font(m.FS, 44), 10, (225, 214, 190))
    def fr(i, n):
        t = i / FPS; dur = n / FPS; im = zoomed(bg0, i, n)
        a = min(1, t / 0.8) * min(1, (dur - t) / 0.6); s = 1.05 - 0.05 * min(1, t / 1.3) ** 0.5 + 0.012 * t / dur
        x = np.arange(tw)[None, :] - np.arange(th)[:, None] * 0.35; c = (t - 0.7) / 1.5 * (tw + 400) - 200
        shine = np.exp(-((x - c) / 70) ** 2) * (0.7 < t < 2.6); gy = np.linspace(1.08, 0.82, th)[:, None]
        rgb = np.dstack([np.full((th, tw), 246.0) * gy, np.full((th, tw), 200.0) * gy, np.full((th, tw), 104.0) * gy]) + shine[:, :, None] * np.array([40, 60, 110])
        L = Image.fromarray(np.dstack([np.clip(rgb, 0, 255), mask * 255 * a]).astype(np.uint8), 'RGBA'); L = L.resize((int(tw * s), int(th * s)), Image.BICUBIC)
        glow = L.filter(ImageFilter.GaussianBlur(22)); px, py = (W - L.width) // 2, int(H * 0.45 - L.height / 2)
        im.alpha_composite(Image.fromarray((np.asarray(glow).astype(np.float32) * [1.0, 0.75, 0.35, 0.7]).astype(np.uint8), 'RGBA'), (px, py)); im.alpha_composite(L, (px, py))
        b0 = max(0, min(1, (t - 0.4) / 0.6)) * min(1, (dur - t) / 0.6)
        if b0 > 0: X = top.copy(); X.putalpha(Image.fromarray((np.asarray(top)[:, :, 3] * b0).astype(np.uint8))); im.alpha_composite(X, ((W - top.width) // 2, int(H * 0.29)))
        b = max(0, min(1, (t - 1.4) / 0.6)) * min(1, (dur - t) / 0.6)
        if b > 0:
            d = ImageDraw.Draw(im); lw = int(300 * b); d.rectangle([W / 2 - lw, H * 0.585, W / 2 + lw, H * 0.585 + 3], fill=GOLD + (int(255 * b),))
            S2 = sub.copy(); S2.putalpha(Image.fromarray((np.asarray(sub)[:, :, 3] * b).astype(np.uint8))); im.alpha_composite(S2, ((W - S2.width) // 2, int(H * 0.615)))
        return P.grain(im.convert('RGB'), 7, i)
    return fr
def end_frames():
    bg0 = dark('l08armada', 20, 10, 0.3)
    ic = m.icon(170); name = P.text_layer('RIFT ARMADA', m.font(m.FB, 64), 12)
    l0 = P.text_layer('COMMAND THE GOLDEN LEGION', m.font(m.FB, 58), 10, GOLD)
    l1 = P.text_layer('NEW ON GOOGLE PLAY', m.font(m.FB, 124), 8, CYAN); l2 = P.text_layer('FREE  ·  NO ADS', m.font(m.FB, 98), 10)
    l3 = P.text_layer('NO IN-APP PURCHASES  ·  PLAYS OFFLINE', m.font(m.FS, 42), 6, (200, 214, 230))
    pill_f = m.font(m.FB, 42); pt = 'DOWNLOAD NOW  –  LINK IN THE DESCRIPTION'; pw = int(m.twidth(pt, pill_f, 5)) + 90
    pill = Image.new('RGBA', (pw, 80), (0, 0, 0, 0)); dp = ImageDraw.Draw(pill); dp.rounded_rectangle([0, 0, pw - 1, 79], radius=18, fill=CYAN + (255,)); m.spaced(dp, (pw / 2, 14), pt, pill_f, (6, 14, 26, 255), 5, 'm', False)
    items = [(ic, 0.2, 64), (name, 0.4, 250), (l0, 0.65, 336), (l1, 0.95, 420), (l2, 1.25, 566), (l3, 1.6, 692), (pill, 2.0, 790)]
    def fr(i, n):
        t = i / FPS; im = zoomed(bg0, i, n, 0.04)
        for L, t0, y in items:
            a = max(0, min(1, (t - t0) / 0.5))
            if a <= 0: continue
            dy = int((1 - a) ** 2 * 30); X = L.copy(); X.putalpha(Image.fromarray((np.asarray(L)[:, :, 3] * a).astype(np.uint8))); im.alpha_composite(X, ((W - L.width) // 2, y + dy))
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
                    if at <= t <= t1: a = min(1, (t - at) / 0.15, (t1 - t) / 0.2); L = Image.open(p).convert('RGBA'); L.putalpha(Image.fromarray((np.asarray(L)[:, :, 3] * max(0, a)).astype(np.uint8))); im.alpha_composite(L)
                if fo and t > dur - fo: im.alpha_composite(Image.new('RGBA', (W, H), (0, 0, 0, int(255 * min(1, (t - dur + fo) / fo)))))
                return im.convert('RGB')
            P.seg_frames(out, fe, dur)
        lst.append(out); print('%5.1f %s %s' % (t0, kind, name), flush=True)
    lf = os.path.join(WORK, 'list.txt'); open(lf, 'w').write(''.join("file '%s'\n" % p for p in lst))
    P.run(['ffmpeg', '-loglevel', 'error', '-y', '-f', 'concat', '-safe', '0', '-i', lf, '-c', 'copy', os.path.join(WORK, 'video.mp4')]); return total

# ---------------------------------------------------------------- Ton
add, lp, hp, bp, saw, MIDI = m.add, m.lp, m.hp, m.bp, m.saw, P.MIDI
def bell(note, dur=6.0, seed=0, bright=1.0):
    """Kirchenglocke: unharmonische Teiltöne (Hum, Grundton, Terz, Quinte, Oktave …) mit eigenem Abklingen, Anschlag"""
    t = np.arange(int(SR * dur)) / SR; f0 = MIDI(note); rs = np.random.RandomState(seed)
    parts = [(0.5, 0.9, 0.35), (1.0, 1.0, 0.7), (1.19, 0.55, 1.0), (1.5, 0.4, 1.3), (2.0, 0.5 * bright, 1.6), (2.51, 0.3 * bright, 2.2), (2.66, 0.22 * bright, 2.6), (3.01, 0.2 * bright, 3.2), (4.17, 0.12 * bright, 4.5), (5.43, 0.07 * bright, 6.0)]
    x = sum(a * np.sin(2 * np.pi * f0 * r * t + rs.uniform(0, 6)) * np.exp(-t * d) * (1 + 0.003 * np.sin(2 * np.pi * 0.7 * t * r)) for r, a, d in parts)
    hit = bp(rs.randn(len(t)), 1500, 7000) * np.exp(-t * 70) * 0.5; x = (x + hit) * np.minimum(1, t / 0.002); return x / np.abs(x).max()
def chime(note, seed=0): return bell(note, 2.6, seed, 1.4)
def strings(chord, dur, cut=1100):
    t = np.arange(int(SR * dur)) / SR; x = sum(saw(MIDI(c) * (1 + dd), t, 0.005) for c in chord for dd in (-0.003, 0.003)) / (2 * len(chord))
    return lp(x, cut) * np.minimum(1, t / 1.2) * np.minimum(1, np.maximum(0, dur - t) / 1.0)
def heartbeat():
    kt = np.arange(int(SR * 0.45)) / SR; return np.sin(2 * np.pi * np.cumsum(40 + 35 * np.exp(-kt * 25)) / SR) * np.exp(-kt * 9)

def music(tl, total):
    n = int((total + 1) * SR); M = np.zeros((2, n)); T = {}
    for e in tl: T.setdefault(e[2] or e[1], e)
    t1, t2, t3, tt_, t4, t5, t9, t6, t7, t8, te = (T[k][0] for k in ('l01sleep', 'l02wake', 'l03sovereign', 'title', 'l04rift', 'l05lances', 'c09legion', 'l06fall', 'l07rise', 'l08armada', 'end'))
    o2, o6, o7 = T['l02wake'][5], T['l06fall'][5], T['l07rise'][5]
    t_gate = t2 + o2['gate']; t_sov = t2 + o2['wake'][0][0]; t_eng = t2 + o2['engines']; t_fall = t6 + o6['fall']; t_rise = t7 + o7['rise']; t_res = t7 + o7['wake'][0][0]
    # I Wachschlaf: tiefes Dröhnen, ferne Glocke, kalte Fläche in d-Moll
    add(M, P.drone(t_gate + 0.5, 36.7), 0, 0.3)
    add(M, strings([50, 57, 62, 65], t_gate - 0.5, 700), 0.8, 0.16, -0.2); add(M, strings([45, 53, 57, 64], t_gate - 1.2, 600), 1.4, 0.1, 0.25)
    for at in T['l01sleep'][5]['bell']: add(M, bell(38, 7.0, int(at * 10)), t1 + at, 0.34, -0.15)
    # II Erwachen: Tor flammt auf → Schlag; das Flaggschiff erwacht → großer Schlag; jedes Schiff ein Glockenton aufwärts
    add(M, m.riser(1.6), t_gate - 1.6, 0.4); add(M, P.braam2(MIDI(26), 3.0), t_gate, 0.6); add(M, P.sub_drop(1.6), t_gate, 0.5)
    add(M, P.braam2(MIDI(26), 4.2), t_sov, 1.0); add(M, P.taiko(1.6), t_sov, 1.0); add(M, P.sub_drop(2.2), t_sov, 0.8); add(M, bell(50, 6.0, 3), t_sov, 0.45)
    scale = [62, 64, 65, 67, 69, 70, 72, 74, 76, 77, 79, 81]
    for k, (at, big) in enumerate(o2['wake'][1:]): add(M, chime(scale[k % len(scale)], k), t2 + at, 0.12 + 0.02 * (k % 3), (k % 2 - 0.5) * 0.7)
    add(M, P.choir([62, 65, 69, 74], t3 - t_sov + 0.6), t_sov + 0.3, 0.5)
    for k, at in enumerate(np.arange(t_sov + 1.2, t3, P.BEAT * 2)): add(M, P.taiko(0.8, k), at, 0.35 + 0.2 * (at - t_sov) / (t3 - t_sov), 0.2 if k % 2 else -0.2)
    # III Das Flaggschiff: Prozession – Trommelschritt, Celli, Chor in D-Dur wächst, Steigerung zum Titel
    d3 = tt_ - t3 + 0.2; tt = np.arange(int(SR * d3)) / SR
    add(M, lp(saw(MIDI(38), tt, 0.004) + 0.6 * saw(MIDI(50), tt, 0.006), 600) * np.minimum(1, tt / 1.5), t3, 0.26)
    add(M, P.choir([62, 66, 69, 74], d3), t3, 0.55); add(M, strings([50, 54, 57, 62, 66], d3, 1400), t3, 0.14)
    for b in range(int(d3 / P.BARL) + 1):
        for j, x in enumerate([0, 2, 3, 3.5]):
            at = t3 + b * P.BARL + x * P.BEAT
            if at < tt_ - 0.1: add(M, P.taiko(1.0 if j in (0, 1) else 0.7, j), at, 0.8 if j in (0, 1) else 0.45, (j - 1.5) * 0.15)
    add(M, m.riser(2.4), tt_ - 2.4, 0.55)
    # Titel
    add(M, P.braam2(MIDI(26), 5.0), tt_, 1.15); add(M, P.taiko(1.7), tt_, 1.0); add(M, P.sub_drop(2.6), tt_, 0.9); add(M, bell(50, 6.0, 7), tt_, 0.4)
    add(M, P.choir([62, 66, 69, 74, 78], t4 - tt_ + 0.4), tt_ + 0.1, 0.55)
    # IV Der Riss: dunkel, dissonant, Herzschlag, Ostinato beginnt leise
    d4 = t5 - t4; add(M, P.drone(d4 + 0.3, 34.6), t4, 0.32); add(M, strings([50, 51, 57, 63], d4, 800), t4, 0.13)
    for at in np.arange(t4 + 0.4, t5 - 0.2, 0.86): add(M, heartbeat(), at, 0.5); add(M, heartbeat(), at + 0.25, 0.3)
    pat = [0, 0, 12, 0, 0, 3, 0, 10]; e16 = P.BEAT / 4; tb = np.arange(int(SR * e16 * 0.95)) / SR
    def ostinato(a0, a1, g0, g1):
        for k in range(int((a1 - a0) / e16)):
            at = a0 + k * e16; u = (at - a0) / max(0.01, a1 - a0); r = P.CH[int((at - a0) / P.BARL) % 4][0]
            x = lp(saw(MIDI(r + pat[k % 8] - 12), tb, 0.004), 900 + 900 * u) * P.env_ad(len(tb), 0.004, 0.09); add(M, x, at, (g0 + (g1 - g0) * u) * (1 if k % 4 == 0 else 0.7), 0.35 if k % 2 else -0.35)
    ostinato(t4 + 2.5, t5, 0.04, 0.15); add(M, m.riser(2.0), t5 - 2.0, 0.5)
    for k, at in enumerate(np.arange(t5 - 1.4, t5 - 0.05, 1.4 / 12)): add(M, P.snare(k), at, 0.08 + 0.18 * k / 12, 0.2 if k % 2 else -0.2)
    # V Lichtlanzen: voller Antrieb bis zum Fall des Helden
    ostinato(t5, t_fall - 0.1, 0.22, 0.3); add(M, P.choir([62, 65, 69, 74], t_fall - t5), t5, 0.45)
    for b in range(int((t_fall - t5) / P.BARL) + 1):
        for j, x in enumerate([0, 1.5, 2, 3, 3.5]):
            at = t5 + b * P.BARL + x * P.BEAT
            if at < t_fall - 0.1: add(M, P.taiko(1.0 if j in (0, 2) else 0.7, j), at, 0.92 if j in (0, 2) else 0.55, (j - 2) * 0.15)
        at = t5 + b * P.BARL + 2 * P.BEAT
        if at < t_fall - 0.1: add(M, P.snare(b), at, 0.2, 0.1)
    add(M, P.braam2(MIDI(26), 2.6), t5, 0.8); add(M, P.taiko(1.4), t5, 0.9); add(M, P.braam2(MIDI(29), 2.4), t9, 0.7)
    # VI Der Held fällt: Schlag, dann bricht alles ab – Klingeln, einsame Glocke, Klage in Moll
    add(M, P.braam2(MIDI(24), 3.5), t_fall, 0.9); add(M, P.sub_drop(2.0), t_fall, 0.7)
    i0 = int((t_fall + 0.25) * SR); M[:, i0:i0 + int(0.6 * SR)] *= np.linspace(1, 0, int(0.6 * SR)) ** 2; i1 = int(t_rise * SR); M[:, i0 + int(0.6 * SR):i1] = 0
    add(M, P.ringing(2.0), t_fall + 0.2, 0.45); add(M, bell(38, 7.0, 11), t_fall + 0.9, 0.35)
    add(M, strings([50, 53, 57, 62], t_rise - t_fall - 0.6, 700), t_fall + 1.0, 0.15); add(M, P.choir([62, 65, 69], t_rise - t_fall - 1.0), t_fall + 1.6, 0.3)
    for at in np.arange(t7 + 0.2, t_rise - 0.1, 0.9): add(M, heartbeat(), at, 0.45); add(M, heartbeat(), at + 0.25, 0.28)
    add(M, m.riser(1.2), t_rise - 1.2, 0.35)
    # VII Wiederauferstehung: goldener Blitz – größter Schlag, Chor in D-Dur, Glocke; der Paladin erwacht mit
    add(M, P.braam2(MIDI(26), 5.5), t_rise, 1.2); add(M, P.taiko(1.7), t_rise, 1.0); add(M, P.sub_drop(2.8), t_rise, 1.0); add(M, bell(50, 7.0, 13), t_rise + 0.05, 0.5)
    add(M, P.choir([62, 66, 69, 74, 78], t8 - t_rise + 0.8), t_rise + 0.15, 0.7); add(M, strings([50, 54, 57, 62, 66, 69], t8 - t_rise + 0.5, 1600), t_rise + 0.2, 0.16)
    add(M, P.taiko(1.3), t_res, 0.8); add(M, chime(74, 21), t_res, 0.3); add(M, chime(81, 22), t_res + 0.12, 0.22)
    # VIII Die Armada: Marsch, Chor und Blech in D-Dur, Steigerung zur Schlusskarte
    d8 = te - t8; add(M, P.choir([62, 66, 69, 74], d8 + 0.2), t8, 0.55); add(M, strings([50, 54, 57, 62, 66], d8, 1500), t8, 0.16)
    for b in range(int(d8 / P.BARL) + 1):
        for j, x in enumerate([0, 1, 2, 2.5, 3]):
            at = t8 + b * P.BARL + x * P.BEAT
            if at < te - 0.1: add(M, P.taiko(1.0 if j in (0, 2) else 0.65, j), at, 0.85 if j in (0, 2) else 0.45, (j - 2) * 0.15)
    add(M, P.braam2(MIDI(26), 3.0), t8, 0.7); add(M, m.riser(2.4), te - 2.4, 0.55)
    # Schluss
    add(M, P.braam2(MIDI(26), 5.5), te, 1.1); add(M, P.taiko(1.7), te, 1.0); add(M, P.sub_drop(2.6), te, 0.9); add(M, bell(50, 7.0, 17), te, 0.45)
    d_t = total - te + 0.5; tt = np.arange(int(SR * d_t)) / SR; fin = np.minimum(1, tt / 1.5) * np.minimum(1, np.maximum(0, total - te - tt) / 3.0)
    pad = sum(saw(MIDI(c), tt, 0.005) for c in [50, 54, 57, 62, 66]) / 5; add(M, lp(pad, 1300) * fin, te + 0.2, 0.22)
    add(M, P.choir([62, 66, 69, 74, 78], d_t - 0.5), te + 0.3, 0.45)
    return P.reverb(M, 3.2, 0.34)

def vo_leg(key):
    """Aurelian: tiefer, warm, mit kurzem Nachhall wie im Kirchenschiff (die Funksprüche der Legion im Spiel haben dasselbe Echo)"""
    p = os.path.join(VO, key + '.wav'); sr0 = json.load(open(os.path.join(VO, 'meta.json')))['sr']
    af = (f'asetrate={int(sr0 * 0.87)},aresample={SR},atempo={1 / 0.87:.4f},highpass=f=55,equalizer=f=130:t=q:w=1.2:g=4,equalizer=f=3000:t=q:w=1.0:g=2.5,'
          'acompressor=threshold=-20dB:ratio=3.5:attack=8:release=150:makeup=2')
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', p, '-af', af, '-ac', '1', '-ar', str(SR), '-f', 'f32le', '-'], capture_output=True, check=True).stdout
    x = np.frombuffer(raw, np.float32).astype(np.float64); x /= max(1e-6, np.abs(x).max())
    y = x.copy()
    for dl, g in ((0.075, 0.22), (0.15, 0.12)): k = int(dl * SR); y[k:] += lp(x, 2600)[:-k] * g
    return y / max(1e-6, np.abs(y).max())
def engines(dur):
    t = np.arange(int(SR * dur)) / SR; nz = lp(np.random.RandomState(2).randn(len(t)), 180); nz /= np.abs(nz).max(); f0 = 42 + 10 * np.minimum(1, t / 2)
    x = nz * 0.8 + 0.4 * np.sin(2 * np.pi * np.cumsum(f0) / SR); return x * np.minimum(1, t / 1.2) * np.minimum(1, np.maximum(0, dur - t) / 0.8)
def build_audio(total):
    tl, _ = timeline(); n = int((total + 1) * SR); B = P.bank(); md = meta()
    MU = music(tl, total); FX = np.zeros((2, n)); V = np.zeros((2, n)); duck = np.ones(n)
    def ducking(a, b, k=0.42):
        i0 = int((a - 0.15) * SR); i1 = min(n, int((b + 0.25) * SR)); r = int(0.2 * SR)
        duck[i0:i1] = np.minimum(duck[i0:i1], k); duck[max(0, i0 - r):i0] = np.minimum(duck[max(0, i0 - r):i0], np.linspace(1, k, len(duck[max(0, i0 - r):i0]))); duck[i1:i1 + r] = np.minimum(duck[i1:i1 + r], np.linspace(k, 1, len(duck[i1:i1 + r])))
    for idx, (t0, kind, name, start, dur, o) in enumerate(tl):
        s = o.get('sfx')
        if s and len(s[0]) > 1: P.scatter(FX, B, t0 + (s[2] if len(s) > 2 else 0), t0 + dur, s[0], s[1], 70 + idx, 0.42)
        if o.get('gate') is not None: add(FX, B['warp'][0], t0 + o['gate'], 0.7); add(FX, P.whoosh(1.0, idx), t0 + o['gate'] - 0.5, 0.4)
        for at, big in o.get('wake', []):
            if big: add(FX, B['shield'][0], t0 + at, 0.6); add(FX, P.whoosh(0.8, idx + 5), t0 + at - 0.4, 0.35)
            else: add(FX, B['ability'][0] if 'ability' in B else B['shield'][0], t0 + at, 0.18, (at % 1 - 0.5))
        if o.get('engines') is not None: add(FX, engines(dur - o['engines'] + 0.6), t0 + o['engines'], 0.5)
        if o.get('rumble'): add(FX, engines(dur + 0.3), t0, 0.35)
        if o.get('fall') is not None: add(FX, B['sboom'][0], t0 + o['fall'], 0.8); add(FX, B['hit'][0], t0 + o['fall'], 0.6)
        if o.get('rise') is not None: P.boom(FX, B, t0 + o['rise'], 0.8)
        if o.get('blast') is not None:
            for j in range(4): add(FX, B['sboom'][j % len(B['sboom'])], t0 + o['blast'] + j * 0.09, 0.5, (j - 1.5) * 0.4)
        for k, at, *g in barks_of(o):
            x = P.load_audio(os.path.join(ROOT, 'src', 'vox', 'en', k + '.mp3')); x /= max(1e-6, np.abs(x).max()); gg = g[0] if g else 0.85
            add(V, x, t0 + at, gg, 0.15); ducking(t0 + at, t0 + at + len(x) / SR, 0.55)
        if o.get('brood') is not None:
            x = P.load_audio(os.path.join(ROOT, 'src', 'vox', 'x', 'brood.attack.0.mp3')); x /= max(1e-6, np.abs(x).max()); add(FX, x, t0 + o['brood'], 0.7, -0.2)
        for key, at in o.get('vo', []):
            x = vo_leg(key); add(V, x, t0 + at, 0.95); ducking(t0 + at, t0 + at + md['dur'][key])
    # Stille nach dem Fall des Helden auch bei den Geräuschen (bis zur Wiederauferstehung nur Herzschlag und Glocke)
    T = {e[2]: e for e in tl}; tf = T['l06fall'][0] + T['l06fall'][5]['fall']; tr = T['l07rise'][0] + T['l07rise'][5]['rise']
    i0 = int((tf + 0.3) * SR); i1 = int((tr - 0.05) * SR); FX[:, i0:i0 + int(0.8 * SR)] *= np.linspace(1, 0.15, int(0.8 * SR)); FX[:, i0 + int(0.8 * SR):i1] *= 0.15
    FX = P.reverb(FX, 1.4, 0.18, 21); V = P.reverb(V, 2.4, 0.2, 31)
    buf = MU * 0.8 * duck + FX * (0.6 + 0.4 * duck) * 0.9 + V * 1.25
    buf = buf[:, :int(total * SR)]; k = int(1.8 * SR); buf[:, -k:] *= np.linspace(1, 0, k) ** 1.5
    pk = np.abs(buf).max(); buf = np.tanh(buf / pk * 1.4) / np.tanh(1.4) * 0.92
    p = os.path.join(WORK, 'audio.wav'); os.makedirs(WORK, exist_ok=True); import wave
    w = wave.open(p, 'wb'); w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes((buf.T * 32767).astype(np.int16).tobytes()); w.close(); return p

def srt(tl):
    md = meta(); items = []
    for (t0, kind, name, start, dur, o) in tl:
        for key, at in o.get('vo', []): items.append((t0 + at, t0 + at + md['dur'][key] + 0.3, md['text'][key]))
        for b in barks_of(o): items.append((t0 + b[1], t0 + b[1] + 1.4, '[Radio] ' + BARK[b[0]]))
    items.sort(); ts = lambda s: '%02d:%02d:%02d,%03d' % (s // 3600, s % 3600 // 60, s % 60, round((s - int(s)) * 1000) % 1000)
    for i in range(len(items) - 1):   # nicht überlappen lassen
        if items[i][1] > items[i + 1][0] - 0.05: items[i] = (items[i][0], items[i + 1][0] - 0.05, items[i][2])
    p = os.path.join(OUT, 'rift-armada-legion.en.srt'); open(p, 'w', encoding='utf-8').write(''.join('%d\n%s --> %s\n%s\n\n' % (i + 1, ts(a), ts(b), t) for i, (a, b, t) in enumerate(items))); return p
def mux(total):
    os.makedirs(OUT, exist_ok=True); dst = os.path.join(OUT, 'rift-armada-legion.mp4')
    P.run(['ffmpeg', '-loglevel', 'error', '-y', '-i', os.path.join(WORK, 'video.mp4'), '-i', os.path.join(WORK, 'audio.wav'), '-map', '0:v', '-map', '1:a',
           '-c:v', 'libx264', '-preset', 'slow', '-crf', '23', '-pix_fmt', 'yuv420p', '-af', 'loudnorm=I=-14:TP=-1.5:LRA=11', '-ar', '48000', '-c:a', 'aac', '-b:a', '224k',
           '-movflags', '+faststart', '-shortest', dst + '.tmp.mp4']); os.replace(dst + '.tmp.mp4', dst)
    print('fertig %.1f s, %.1f MB' % (total, os.path.getsize(dst) / 1e6)); return dst

def thumb():
    """YouTube-Vorschaubild 1280 × 720: das Kathedralenschiff rechts vor dem goldenen Planeten, Schrift links (auf dem Handy lesbar)"""
    from PIL import ImageEnhance
    src = Image.open(os.path.join(PR, 'v-l03sovereign', '%04d.jpg' % 150)).convert('RGB')
    im = src.crop((0, 135, 1440, 945)).resize((1280, 720), Image.LANCZOS); im = ImageEnhance.Contrast(im).enhance(1.08); im = ImageEnhance.Color(im).enhance(1.1)
    a = np.clip(1 - np.arange(1280)[None, :] / (1280 * 0.6), 0, 1) ** 1.3 * np.ones((720, 1))
    arr = np.asarray(im).astype(np.float32) * (1 - a[:, :, None] * 0.82) + a[:, :, None] * 0.82 * np.array([8, 6, 4]); im = Image.fromarray(np.clip(arr, 0, 255).astype(np.uint8)).convert('RGBA')
    d = ImageDraw.Draw(im); ic = m.icon(96); im.alpha_composite(ic, (56, 52))
    m.spaced(d, (168, 70), 'RIFT ARMADA', m.font(m.FB, 54), WHITE + (255,), 5, 'l', True)
    for k, (txt, y) in enumerate((('THE GOLDEN', 214), ('LEGION', 318))):
        L = P.text_layer(txt, m.font(m.FB, 112), 6, GOLD); G = L.filter(ImageFilter.GaussianBlur(14)); im.alpha_composite(Image.fromarray((np.asarray(G).astype(np.float32) * [1, 0.8, 0.4, 0.8]).astype(np.uint8), 'RGBA'), (40, y)); im.alpha_composite(L, (40, y))
    f = m.font(m.FB, 44); s = 'FREE ON GOOGLE PLAY'; w = int(m.twidth(s, f, 4)) + 64; d = ImageDraw.Draw(im)
    d.rounded_rectangle([60, 520, 60 + w, 520 + 72], radius=18, fill=CYAN + (255,)); m.spaced(d, (60 + w / 2, 532), s, f, (6, 14, 26, 255), 4, 'm', False)
    p = os.path.join(OUT, 'thumbnail-legion-1280x720.jpg'); im.convert('RGB').save(p, quality=90); return p

if __name__ == '__main__':
    arg = sys.argv[1] if len(sys.argv) > 1 else ''
    tl, total = timeline()
    if arg == 'thumb': print(thumb())
    elif arg == 'audio': print(build_audio(total))
    elif arg == 'srt': print(srt(tl))
    elif arg == 'cards':
        os.makedirs(WORK, exist_ok=True); title_frames()(80, 132).save(os.path.join(WORK, 'card-title.jpg'), quality=90); end_frames()(260, 288).save(os.path.join(WORK, 'card-end.jpg'), quality=90)
    else:
        build_video(); build_audio(total); mux(total); print(srt(tl)); print(thumb())
