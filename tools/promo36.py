#!/usr/bin/env python3
"""Kinotrailer Fassung 36 »Rift Armada – Cinematic Trailer«: setzt die Aufnahmen von tools/promo29.js mit
tools/promo36_scenes.js (tools/promo/v-<szene>/, 1920×1080) zu store/promo/rift-armada-cinematic.mp4 zusammen.
Bild: Kino-Look je Szene (Glühen, anamorphe Lichtstreifen, Farbabstimmung, Körnung, Breitbild 2,39:1), Untertitel,
animierte Titel- und Schlusskarte. Ton: erzeugte Trailermusik (Flächen, Streicher-Ostinato, Trommeln, Bläserschläge,
Chor), Spielgeräusche aus src/snd, Sprecher aus tools/promo/vo36 (tools/promo36_vo.py), Funkspruch, Stille nach der Explosion.
python3 tools/promo36.py [look|cards|audio]   (ohne Argument: ganzer Film)"""
import os, sys, json, subprocess, importlib.util
import numpy as np
from scipy import signal
from PIL import Image, ImageDraw, ImageFilter

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
_sp = importlib.util.spec_from_file_location('promo28', os.path.join(ROOT, 'tools', 'promo28.py')); m = importlib.util.module_from_spec(_sp); _sp.loader.exec_module(m)
PR, OUT, SR, FPS = m.PR, m.OUT, 48000, 30
WORK = os.path.join(PR, 'work', 'cine36'); VO = os.path.join(PR, 'vo36'); SRC = os.environ.get('SRCPREFIX', 'v-')
W, H, BAR = 1920, 1080, 138
ENC = ['-c:v', 'libx264', '-preset', 'slow', '-crf', '18', '-pix_fmt', 'yuv420p', '-r', str(FPS), '-video_track_timescale', '15360']
CYAN, WHITE, AMBER = (120, 210, 255), (255, 255, 255), (255, 196, 120)
STORE = 'https://play.google.com/store/apps/details?id=com.riftarmada.game'

# ---------------------------------------------------------------- Schnittplan
# (Art, Szene, Start in der Aufnahme in s, Dauer in s, Optionen)
# vo: [(Satz, Einsatz in der Szene)], boom: Explosion in der Szene (s), braam/drive/whoosh: Musik, fin/fout: Blenden, white: Blende über Weiß
EDIT = [
    ('clip', 'c01gate', 0.2, 6.6, {'fin': 1.6, 'radio': 0.9, 'static': 6.25}),
    ('clip', 'c02snatch', 0.3, 3.3, {'hook': 1, 'boom': 2.22, 'sfx': (['bite', 'bite', 'acid', 'hit'], 4.0)}),
    ('black', '', 0, 1.1, {}),
    ('clip', 'c03pass', 0.2, 5.4, {'vo': [('vo1', 0.6)], 'snd': 'pass', 'fin': 0.5}),
    ('clip', 'c04fleet', 0.3, 5.6, {'vo': [('vo2', 0.8)]}),
    ('clip', 'c05rift', 0.2, 6.0, {'vo': [('vo3', 0.4)], 'sfx': (['acid', 'bite', 'warp'], 1.6, 1.5)}),
    ('clip', 'c06swarm', 0.3, 3.8, {'vo': [('vo4', 0.45)], 'drive': 1, 'braam': 1, 'sfx': (['bite', 'acid', 'sboom', 'hit', 'bite'], 4.0)}),
    ('clip', 'c07feed', 0.3, 2.8, {'sfx': (['bite', 'bite', 'acid', 'hit'], 5.0)}),
    ('clip', 'c08mars', 0.5, 3.0, {'vo': [('vo5', 0.2)], 'braam': 1, 'sfx': (['cannon', 'cannon', 'auto', 'sboom', 'hit'], 6.0)}),
    ('clip', 'c09legion', 0.5, 3.0, {'vo': [('vo6', 0.2)], 'sfx': (['beam', 'beam', 'lance', 'shield'], 4.5)}),
    ('clip', 'c10nexus', 0.5, 3.0, {'vo': [('vo7', 0.2)], 'braam': 1, 'sfx': (['beam', 'lance', 'shield', 'pd'], 4.5)}),
    ('clip', 'c11rail', 0.8, 1.4, {'whoosh': 1, 'sfx': (['rail', 'rail', 'shdown', 'hit'], 4.0)}),
    ('clip', 'c12torp', 0.8, 1.4, {'whoosh': 1, 'sfx': (['torp', 'torp', 'sboom'], 5.0)}),
    ('clip', 'c13colossus', 0.3, 2.2, {'whoosh': 1, 'boom': 0.88, 'sfx': (['bite', 'acid', 'sboom'], 3.0)}),
    ('clip', 'c14fall', 0.6, 8.4, {'vo': [('vo8', 0.4)], 'braam': 1, 'boom': 3.18, 'fout': 0.9, 'white': 1, 'silence': 1, 'sfx': (['cannon', 'beam', 'rail', 'bite', 'sboom', 'lance', 'auto'], 6.0)}),
    ('clip', 'c15hero', 0.2, 6.2, {'fin': 1.1, 'white': 1, 'vo': [('vo9', 2.7)], 'hero': 1, 'sfx': (['sboom', 'boom'], 0.5, 0.8)}),
    ('card', 'title', 0, 5.0, {'title': 1}),
    ('card', 'end', 0, 8.8, {'vo': [('vo10', 0.6)], 'fout': 1.6}),
]

def timeline():
    t, out = 0.0, []
    for e in EDIT: out.append((t,) + e); t += e[3]
    return out, t

# ---------------------------------------------------------------- Bild
def look():
    """Kino-Look: Glühen aus den hellen Stellen, anamorphe Lichtstreifen (waagrecht, bläulich), Farbabstimmung
    (Schatten kühl, Lichter warm), Vignette, leichte Farbsäume, Filmkorn, Breitbildbalken"""
    return (f"[0:v]setsar=1,format=gbrp,split=3[a][b][c];"
            f"[b]curves=all='0/0 0.55/0 0.85/0.6 1/1',gblur=sigma=26[bl];"
            f"[c]scale=480:270,curves=all='0/0 0.66/0 1/1',gblur=sigma=70:sigmaV=0.5,colorchannelmixer=rr=0.45:gg=0.72:bb=1.3,scale={W}:{H}[st];"
            f"[a][bl]blend=all_mode=screen:all_opacity=0.5[ab];[ab][st]blend=all_mode=screen:all_opacity=0.85[ac];"
            f"[ac]colorbalance=rs=-0.05:gs=-0.01:bs=0.07:rm=0.01:bm=-0.01:rh=0.07:gh=0.02:bh=-0.05,eq=contrast=1.12:saturation=1.1:gamma=0.97,"
            f"vignette=PI/4.3,format=yuv420p,rgbashift=rh=-2:bh=2,noise=alls=5:allf=t,"
            f"drawbox=x=0:y=0:w={W}:h={BAR}:color=black:t=fill,drawbox=x=0:y={H - BAR}:w={W}:h={BAR}:color=black:t=fill[g]")

def sub_png(path, txt, radio=False):
    im = Image.new('RGBA', (W, H), (0, 0, 0, 0)); d = ImageDraw.Draw(im); sz = 36 if radio else 42; f = m.font(m.FS, sz)
    while m.twidth(txt, f, 2) > W * 0.9 and sz > 26: sz -= 2; f = m.font(m.FS, sz)
    y = H - BAR + (BAR - sz) / 2 - 4
    m.spaced(d, (W / 2, y), txt, f, (AMBER if radio else (226, 233, 242)) + (255,), 2, 'm', False); im.save(path); return path

def vo_meta():
    p = os.path.join(VO, 'meta.json'); return json.load(open(p)) if os.path.exists(p) else {'dur': {}, 'text': {}}

def run(a): subprocess.run(a, check=True)

def seg_clip(out, name, start, dur, o, meta):
    src = os.path.join(PR, SRC + name); n = int(round(dur * FPS)); s0 = int(round(start * FPS))
    have = len([f for f in os.listdir(src) if f.endswith('.jpg')]); assert s0 + n <= have, (name, s0, n, have)
    a = ['ffmpeg', '-loglevel', 'error', '-y', '-framerate', str(FPS), '-start_number', str(s0), '-i', os.path.join(src, '%04d.jpg')]
    fc = [look()]; cur = 'g'; k = 1
    subs = []
    if o.get('radio') is not None: subs.append((meta['text'].get('radio', ''), o['radio'], meta['dur'].get('radio', 4.5), True))
    for key, at in o.get('vo', []): subs.append((meta['text'].get(key, key), at, meta['dur'].get(key, 2.5), False))
    for i, (txt, at, d, radio) in enumerate(subs):
        p = sub_png(out + '.sub%d.png' % i, txt, radio); a += ['-i', p]; t1 = min(dur - 0.05, at + d + 0.3)
        fc.append(f"[{k}:v]format=rgba,loop=-1:1,trim=duration={dur},fade=t=in:st={at}:d=0.15:alpha=1,fade=t=out:st={max(at + 0.2, t1 - 0.2)}:d=0.2:alpha=1[s{k}];[{cur}][s{k}]overlay=shortest=1[o{k}]"); cur = 'o%d' % k; k += 1
    col = 'white' if o.get('white') else 'black'; f = f"[{cur}]format=yuv420p"
    if o.get('fin'): f += f",fade=t=in:st=0:d={o['fin']}:color={col}"
    if o.get('fout'): f += f",fade=t=out:st={dur - o['fout']}:d={o['fout']}:color={col}"
    fc.append(f + '[v]')
    run(a + ['-filter_complex', ';'.join(fc), '-map', '[v]', '-frames:v', str(n)] + ENC + [out + '.tmp.mp4']); os.replace(out + '.tmp.mp4', out)

def seg_frames(out, frames_fn, dur):
    """Bilder einer Karte Bild für Bild erzeugen und direkt an ffmpeg geben"""
    n = int(round(dur * FPS)); pr = subprocess.Popen(['ffmpeg', '-loglevel', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', f'{W}x{H}', '-r', str(FPS), '-i', '-'] + ENC + [out + '.tmp.mp4'], stdin=subprocess.PIPE)
    for i in range(n): pr.stdin.write(np.asarray(frames_fn(i, n).convert('RGB'), np.uint8).tobytes())
    pr.stdin.close(); assert pr.wait() == 0; os.replace(out + '.tmp.mp4', out)

def last_frame(name, back=1):
    d = os.path.join(PR, SRC + name); fs = sorted(f for f in os.listdir(d) if f.endswith('.jpg')); return Image.open(os.path.join(d, fs[-back])).convert('RGB')

def grain(im, amt=9, seed=0):
    a = np.asarray(im).astype(np.int16); r = np.random.RandomState(seed).randint(-amt, amt + 1, a.shape[:2])[:, :, None]; return Image.fromarray(np.clip(a + r, 0, 255).astype(np.uint8))

def text_layer(txt, fnt, sp, fill=WHITE):
    w = int(m.twidth(txt, fnt, sp)) + 40; h = int(fnt.size * 1.4); im = Image.new('RGBA', (w, h), (0, 0, 0, 0)); m.spaced(ImageDraw.Draw(im), (20, 0), txt, fnt, fill + (255,), sp, 'l', False); return im

def title_frames():
    bg0 = last_frame('c15hero').filter(ImageFilter.GaussianBlur(14)); bg0 = Image.fromarray((np.asarray(bg0).astype(np.float32) * 0.32).astype(np.uint8))
    big = m.font(m.FB, 230); T = text_layer('RIFT ARMADA', big, 30); tw, th = T.size
    sub = text_layer('REAL-TIME SPACE STRATEGY', m.font(m.FS, 50), 14, CYAN); mask = np.asarray(T)[:, :, 3].astype(np.float32) / 255
    def fr(i, n):
        t = i / FPS; z = 1.0 + 0.05 * i / n; bw, bh = int(W * z), int(H * z); bg = bg0.resize((bw, bh), Image.BILINEAR).crop(((bw - W) // 2, (bh - H) // 2, (bw - W) // 2 + W, (bh - H) // 2 + H)).convert('RGBA')
        a = min(1, t / 0.7) * min(1, (n / FPS - t) / 0.6); s = 1.06 - 0.06 * min(1, t / 1.2) ** 0.5 + 0.015 * t / (n / FPS)
        # Lichtstreif läuft über die Schrift
        x = np.arange(tw)[None, :] - np.arange(th)[:, None] * 0.35; c = (t - 0.6) / 1.4 * (tw + 400) - 200
        shine = np.exp(-((x - c) / 60) ** 2) * (0.6 < t < 2.4)
        rgb = np.dstack([np.full((th, tw), 235.0), np.full((th, tw), 240.0), np.full((th, tw), 248.0)]) + shine[:, :, None] * 60
        L = Image.fromarray(np.dstack([np.clip(rgb, 0, 255), mask * 255 * a]).astype(np.uint8), 'RGBA'); L = L.resize((int(tw * s), int(th * s)), Image.BICUBIC)
        glow = L.filter(ImageFilter.GaussianBlur(18)); im = bg.copy(); px, py = (W - L.width) // 2, int(H * 0.40 - L.height / 2)
        im.alpha_composite(Image.fromarray((np.asarray(glow).astype(np.float32) * [0.5, 0.8, 1.0, 0.6]).astype(np.uint8), 'RGBA'), (px, py)); im.alpha_composite(L, (px, py))
        b = max(0, min(1, (t - 1.3) / 0.6)) * min(1, (n / FPS - t) / 0.6)
        if b > 0:
            d = ImageDraw.Draw(im); lw = int(260 * b); d.rectangle([W / 2 - lw, H * 0.57, W / 2 + lw, H * 0.57 + 3], fill=CYAN + (int(255 * b),))
            S2 = sub.copy(); S2.putalpha(Image.fromarray((np.asarray(sub)[:, :, 3] * b).astype(np.uint8))); im.alpha_composite(S2, ((W - S2.width) // 2, int(H * 0.6)))
        return grain(im.convert('RGB'), 7, i)
    return fr

def end_frames():
    bg0 = last_frame('c04fleet', 20).filter(ImageFilter.GaussianBlur(10)); bg0 = Image.fromarray((np.asarray(bg0).astype(np.float32) * 0.3).astype(np.uint8))
    ic = m.icon(190); name = text_layer('RIFT ARMADA', m.font(m.FB, 70), 12)
    l1 = text_layer('AVAILABLE NOW', m.font(m.FB, 150), 10, CYAN); l2 = text_layer('ON GOOGLE PLAY', m.font(m.FB, 96), 10)
    l3 = text_layer('FREE  ·  NO ADS  ·  PLAYS OFFLINE', m.font(m.FS, 46), 6, (200, 214, 230))
    pill_f = m.font(m.FB, 46); pt = 'DOWNLOAD  –  LINK IN THE DESCRIPTION'; pw = int(m.twidth(pt, pill_f, 5)) + 90
    pill = Image.new('RGBA', (pw, 84), (0, 0, 0, 0)); dp = ImageDraw.Draw(pill); dp.rounded_rectangle([0, 0, pw - 1, 83], radius=18, fill=CYAN + (255,)); m.spaced(dp, (pw / 2, 14), pt, pill_f, (6, 14, 26, 255), 5, 'm', False)
    items = [(ic, 0.2, 140), (name, 0.4, 350), (l1, 0.7, 450), (l2, 0.95, 610), (l3, 1.3, 735), (pill, 1.7, 830)]
    def fr(i, n):
        t = i / FPS; z = 1.0 + 0.04 * i / n; bw, bh = int(W * z), int(H * z)
        im = bg0.resize((bw, bh), Image.BILINEAR).crop(((bw - W) // 2, (bh - H) // 2, (bw - W) // 2 + W, (bh - H) // 2 + H)).convert('RGBA')
        for L, t0, y in items:
            a = max(0, min(1, (t - t0) / 0.5))
            if a <= 0: continue
            dy = int((1 - a) ** 2 * 30); X = L.copy(); X.putalpha(Image.fromarray((np.asarray(L)[:, :, 3] * a).astype(np.uint8))); im.alpha_composite(X, ((W - L.width) // 2, y + dy))
        return grain(im.convert('RGB'), 6, i + 999)
    return fr

def build_video():
    os.makedirs(WORK, exist_ok=True); tl, total = timeline(); meta = vo_meta(); lst = []
    for i, (t0, kind, name, start, dur, o) in enumerate(tl):
        out = os.path.join(WORK, '%02d.mp4' % i)
        if kind == 'clip':
            src = os.path.join(PR, SRC + name)   # schon geschnittene Szene behalten, solange ihre Bilder älter sind (FORCE=1 baut alles neu)
            if not (os.environ.get('FORCE') or not os.path.exists(out) or os.path.getmtime(out) < os.path.getmtime(src)): print('  (vorhanden) %s' % name)
            else: seg_clip(out, name, start, dur, o, meta)
        elif kind == 'black': seg_frames(out, lambda i, n: Image.new('RGB', (W, H)), dur)
        else: seg_frames(out, title_frames() if name == 'title' else end_frames(), dur)
        lst.append(out); print('%5.1f %s' % (t0, name or kind), flush=True)
    lf = os.path.join(WORK, 'list.txt'); open(lf, 'w').write(''.join("file '%s'\n" % p for p in lst))
    run(['ffmpeg', '-loglevel', 'error', '-y', '-f', 'concat', '-safe', '0', '-i', lf, '-c', 'copy', os.path.join(WORK, 'video.mp4')]); return total

# ---------------------------------------------------------------- Ton
lp, hp, bp, saw, add = m.lp, m.hp, m.bp, m.saw, m.add
MIDI = lambda n: 440 * 2 ** ((n - 69) / 12)
BEAT = 60 / 96; BARL = BEAT * 4
CH = [[38, 50, 53, 57, 62], [34, 46, 50, 53, 58], [41, 48, 53, 57, 60], [36, 48, 52, 55, 60]]   # d-Moll, B, F, C

def env_ad(n, a, d):
    t = np.arange(n) / SR; return np.minimum(1, t / max(a, 1e-4)) * np.exp(-t / max(d, 1e-4))
def taiko(big=1.0, seed=2):
    n = int(SR * 1.3); t = np.arange(n) / SR; f = 46 + 62 * np.exp(-t * 20); body = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * 4.2)
    skin = lp(np.random.RandomState(seed).randn(n), 1500) * np.exp(-t * 28) * 0.6; x = np.tanh((body + skin) * 1.9 * big); return x / np.abs(x).max()
def snare(seed=3):
    n = int(SR * 0.35); t = np.arange(n) / SR; x = bp(np.random.RandomState(seed).randn(n), 1200, 6500) * np.exp(-t * 16) + np.sin(2 * np.pi * 190 * t) * np.exp(-t * 30) * 0.5; return x / np.abs(x).max()
def braam2(f0, dur):
    t = np.arange(int(SR * dur)) / SR
    x = saw(f0, t, 0.006) + 0.85 * saw(f0 * 2, t, 0.009) + 0.5 * saw(f0 * 1.5, t, 0.007) + 0.3 * saw(f0 * 3, t, 0.011)
    e = np.exp(-t * 2.2); y = lp(x, 420) * (1 - e) + lp(x, 2200) * e; y = np.tanh(y * 3.2)
    env = np.minimum(1, t / 0.04) * np.exp(-np.maximum(0, t - dur * 0.45) * 2.4); sub = np.sin(2 * np.pi * f0 / 2 * t) * 0.6
    return (y + sub) * env / 1.6
def choir(chord, dur, seed=0):
    t = np.arange(int(SR * dur)) / SR; vib = 1 + 0.004 * np.sin(2 * np.pi * 5.2 * t + seed)
    x = sum(signal.sawtooth(2 * np.pi * np.cumsum(MIDI(c) * vib * (1 + dd)) / SR) for c in chord for dd in (-0.004, 0.0035))
    y = bp(x, 620, 980) + 0.75 * bp(x, 1000, 1350) + 0.25 * bp(x, 2500, 3100)
    env = np.minimum(1, t / 1.0) * np.minimum(1, np.maximum(0, dur - t) / 0.9); return y * env / (len(chord) * 1.2)
def sub_drop(dur=1.8):
    t = np.arange(int(SR * dur)) / SR; f = 75 * np.exp(-t * 1.3) + 26; return np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * 1.2) * np.minimum(1, t / 0.01)
def whoosh(dur=0.7, seed=5):
    n = int(SR * dur); t = np.arange(n) / SR; nz = np.random.RandomState(seed).randn(n); out = np.zeros(n); k = 10; seg = n // k
    for i in range(k):
        a, b = i * seg, (i + 1) * seg if i < k - 1 else n; u = i / (k - 1); fc = 300 * 2 ** (5 * (u if u < 0.7 else 0.7 - (u - 0.7) * 2))
        out[a:b] = bp(nz, fc * 0.6, min(fc * 1.6, 20000))[a:b]
    return out / np.abs(out).max() * np.sin(np.pi * t / dur) ** 1.5
def ringing(dur=1.6):
    t = np.arange(int(SR * dur)) / SR; return np.sin(2 * np.pi * 5600 * t) * 0.15 * np.exp(-t * 1.6) * np.minimum(1, t / 0.05)
def drone(dur, f=36.7):
    t = np.arange(int(SR * dur)) / SR; x = np.sin(2 * np.pi * f * t) + 0.35 * np.sin(2 * np.pi * f * 2.003 * t) + 0.2 * saw(f * 3, t, 0.004) * 0.3
    air = lp(hp(np.random.RandomState(9).randn(len(t)), 200), 1200) * 0.25 * (0.6 + 0.4 * np.sin(2 * np.pi * 0.11 * t)); return (x * 0.5 + air) * np.minimum(1, t / 1.5)
def pass_rumble(dur):
    t = np.arange(int(SR * dur)) / SR; k = t / dur; env = np.exp(-((k - 0.35) / 0.25) ** 2)
    low = lp(np.random.RandomState(4).randn(len(t)), 110); low /= np.abs(low).max(); f = 55 - 18 * k
    tone = np.sin(2 * np.pi * np.cumsum(f) / SR) + 0.5 * np.sin(2 * np.pi * np.cumsum(f * 1.5) / SR); return (low + tone * 0.4) * env

def reverb(buf, sec=2.6, wet=0.32, seed=11):
    n = int(SR * sec); t = np.arange(n) / SR; out = buf.copy()
    for c in range(2):
        ir = lp(np.random.RandomState(seed + c).randn(n), 5200) * np.exp(-t * 6.9 / sec); ir[:int(0.02 * SR)] *= np.linspace(0, 1, int(0.02 * SR)); ir /= np.sqrt((ir ** 2).sum())
        out[c] += signal.fftconvolve(buf[c], ir)[:buf.shape[1]] * wet
    return out

def music(tl, total):
    n = int((total + 1) * SR); M = np.zeros((2, n)); marks = {e[2]: e for e in tl}
    t_hook = marks['c02snatch'][0]; t_story = marks['c03pass'][0]; t_rift = marks['c05rift'][0]; t_drive = marks['c06swarm'][0]
    t_mont = marks['c11rail'][0]; t_fall = marks['c14fall'][0]; t_boom = t_fall + marks['c14fall'][5]['boom']; t_hero = marks['c15hero'][0]; t_title = marks['title'][0]; t_end = marks['end'][0]
    # Kaltstart: Dröhnen, Herzschlag
    add(M, drone(t_hook + 0.3), 0, 0.34)
    kt = np.arange(int(SR * 0.45)) / SR; thump = np.sin(2 * np.pi * np.cumsum(40 + 35 * np.exp(-kt * 25)) / SR) * np.exp(-kt * 9)
    for at in np.arange(1.8, t_hook - 0.2, 0.92): add(M, thump, at, 0.45); add(M, thump, at + 0.26, 0.28)
    # Hook
    add(M, braam2(MIDI(26), 3.0), t_hook, 0.9); add(M, taiko(1.4), t_hook, 1.0); add(M, sub_drop(), t_hook, 0.6)
    # Erzählteil: Flächen und einzelne Klaviertöne
    for b in range(int((t_drive - t_story) / BARL) + 1):
        at = t_story + b * BARL; ch = CH[b % 4]; d = min(BARL + 0.6, t_drive + 0.3 - at)
        if d <= 0.2: break
        tt = np.arange(int(SR * d)) / SR; x = sum(saw(MIDI(c), tt, 0.005) for c in ch[:4]) / 4; e = np.minimum(1, tt / 0.9) * np.minimum(1, (d - tt) / 0.5 + 0.001)
        gain = 0.16 + 0.1 * (at - t_story) / (t_drive - t_story); add(M, lp(x, 1000 + 600 * (at - t_story) / (t_drive - t_story)) * e, at, gain, -0.2); add(M, lp(x, 900) * e, at + 0.013, gain * 0.8, 0.3)
    for k, (at, note) in enumerate([(0.0, 74), (1.25, 69), (2.5, 72), (3.75, 65), (5.0, 74), (6.25, 76), (7.5, 77), (8.75, 69), (10.0, 74), (11.25, 72), (12.5, 70), (13.75, 69)]):
        tt = np.arange(int(SR * 2.4)) / SR; f = MIDI(note); x = (np.sin(2 * np.pi * f * tt) + 0.3 * np.sin(2 * np.pi * 2 * f * tt) + 0.1 * np.sin(2 * np.pi * 3 * f * tt)) * np.exp(-tt * 1.8) * np.minimum(1, tt / 0.004)
        if t_story + 0.5 + at < t_rift + 3: add(M, x, t_story + 0.5 + at, 0.11, 0.25 if k % 2 else -0.25)
    # Aufbau ab dem Riss: Streicher-Ostinato wird lauter, Wirbel, Steigerung
    pat = [0, 0, 12, 0, 0, 3, 0, 10]
    def ostinato(t0, t1, g0, g1, root=38):
        e16 = BEAT / 4; k0 = 0; tb = np.arange(int(SR * e16 * 0.95)) / SR
        for k in range(int((t1 - t0) / e16)):
            at = t0 + k * e16; u = (at - t0) / max(0.01, t1 - t0); bar = int((at - t_story) / BARL); r = CH[bar % 4][0]
            x = lp(saw(MIDI(r + pat[k % 8] - 12 if root < 40 else r + pat[k % 8]), tb, 0.004), 900 + 900 * u) * env_ad(len(tb), 0.004, 0.09)
            add(M, x, at, (g0 + (g1 - g0) * u) * (1 if k % 4 == 0 else 0.7), 0.35 if k % 2 else -0.35)
    ostinato(t_rift + 1.0, t_drive, 0.05, 0.16)
    add(M, m.riser(3.0), t_drive - 3.0, 0.5)
    for k, at in enumerate(np.arange(t_drive - 1.6, t_drive - 0.05, 1.6 / 14)): add(M, snare(k), at, 0.08 + 0.2 * k / 14, 0.2 if k % 2 else -0.2)
    # Antrieb: Trommeln, Ostinato, Bläserschläge, Chor
    ostinato(t_drive, t_fall, 0.21, 0.3)
    tk = [0, 1.5, 2, 3, 3.5]
    for b in range(int((t_fall - t_drive) / BARL) + 1):
        for j, x in enumerate(tk):
            at = t_drive + b * BARL + x * BEAT
            if at < t_fall - 0.05: add(M, taiko(1.0 if j in (0, 2) else 0.7, j), at, 0.92 if j in (0, 2) else 0.55, (j - 2) * 0.15)
        at = t_drive + b * BARL + 2 * BEAT
        if at < t_fall: add(M, snare(b), at, 0.2, 0.1)
    for e in tl:
        if e[5].get('braam') and e[2] != 'c14fall': add(M, braam2(MIDI(26 if e[2] != 'c08mars' else 29), 2.6), e[0], 0.75); add(M, taiko(1.3), e[0], 0.8)
    add(M, choir([62, 65, 69, 74], t_fall - (t_mont - 3.0) + 0.5), t_mont - 3.0, 0.55)
    for k, at in enumerate(np.arange(t_mont, t_fall - 0.05, BEAT / 2)): add(M, taiko(0.8, k), at, 0.35 + 0.35 * (at - t_mont) / (t_fall - t_mont), 0.3 if k % 2 else -0.3)
    add(M, m.riser(2.2), t_fall - 2.2, 0.5)
    # Höhepunkt
    add(M, braam2(MIDI(26), 4.0), t_fall, 1.0); add(M, taiko(1.5), t_fall, 1.0)
    add(M, choir([62, 65, 69, 74, 77], t_boom - t_fall + 3.6), t_fall, 0.75); add(M, choir([58, 62, 65, 70], 2.8), t_boom + 2.6, 0.6)
    for b in range(int((t_boom - t_fall) / BEAT)): add(M, taiko(1.1, b), t_fall + b * BEAT, 0.6)
    add(M, braam2(MIDI(24), 5.0), t_boom, 1.1); add(M, sub_drop(2.4), t_boom, 1.0); add(M, taiko(1.6), t_boom, 1.0)
    # Stille nach dem Weißblitz, dann der Held: tiefe Fläche, Chor schwillt an, Steigerung zum Titel
    cut = t_hero - 0.75; i0 = int(cut * SR); i1 = int((t_hero + 0.25) * SR); M[:, i0 - int(0.35 * SR):i0] *= np.linspace(1, 0, int(0.35 * SR)) ** 2; M[:, i0:i1] = 0
    d_h = t_title - t_hero + 0.3; tt = np.arange(int(SR * d_h)) / SR
    cello = lp(saw(MIDI(26), tt, 0.004) + 0.6 * saw(MIDI(38), tt, 0.006), 520) * np.minimum(1, tt / 2.0); add(M, cello, t_hero + 0.4, 0.28)
    add(M, choir([62, 66, 69, 74], d_h - 0.4), t_hero + 1.2, 0.6); add(M, m.riser(2.4), t_title - 2.4, 0.55)
    # Titel: der größte Schlag, Akkord in D-Dur klingt aus
    add(M, braam2(MIDI(26), 5.5), t_title, 1.2); add(M, taiko(1.7), t_title, 1.0); add(M, sub_drop(2.6), t_title, 0.9)
    d_t = total - t_title + 0.5; tt = np.arange(int(SR * d_t)) / SR; fin = np.minimum(1, tt / 1.5) * np.minimum(1, np.maximum(0, total - t_title - tt) / 3.0)
    pad = sum(saw(MIDI(c), tt, 0.005) for c in [50, 54, 57, 62, 66]) / 5; add(M, lp(pad, 1300) * fin, t_title + 0.2, 0.22)
    add(M, choir([62, 66, 69, 74, 78], d_t - 0.5), t_title + 0.3, 0.45); add(M, taiko(1.2), t_end, 0.6); add(M, braam2(MIDI(26), 3.0), t_end, 0.4)
    return reverb(M, 2.8, 0.3)

def load_audio(path, sr=SR, mono=True):
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', path, '-ac', '1' if mono else '2', '-ar', str(sr), '-f', 'f32le', '-'], capture_output=True, check=True).stdout
    return np.frombuffer(raw, np.float32).astype(np.float64)
def bank():
    mp = json.load(open(os.path.join(ROOT, 'src', 'snd', 'map.json'))); B = {}
    for k, v in mp.items():
        B[k] = [x / max(1e-6, np.abs(x).max()) for x in (load_audio(os.path.join(ROOT, 'src', 'snd', f)) for f in v['f'])]
    return B
def scatter(buf, B, t0, t1, kinds, rate, seed, g=0.5):
    rs = np.random.RandomState(seed); t = t0 + 0.1
    while t < t1 - 0.15:
        nm = kinds[rs.randint(len(kinds))]; x = B[nm][rs.randint(len(B[nm]))]; L = min(len(x), int((t1 - t + 0.4) * SR)); y = x[:L].copy(); k = min(L, int(0.3 * SR)); y[-k:] *= np.linspace(1, 0, k)
        add(buf, y, t, g * rs.uniform(0.45, 1.0), rs.uniform(-0.6, 0.6)); t += rs.exponential(1 / rate)
def boom(buf, B, at, g=1.0):
    for nm, gg, dl in (('bigboom', 1.0, 0), ('bboom', 0.9, 0.05), ('boom', 0.6, 0.35), ('sboom', 0.5, 0.7), ('sboom', 0.4, 1.1)): add(buf, B[nm][0 if nm != 'sboom' else int(dl * 3) % len(B[nm])], at + dl, g * gg, (dl - 0.5) * 0.8)
    deb = lp(np.random.RandomState(8).randn(int(SR * 3)), 400) * np.exp(-np.arange(int(SR * 3)) / SR * 1.2); add(buf, deb / np.abs(deb).max(), at + 0.1, g * 0.5)

def vo_proc(key, radio=False):
    """Erzähler: etwas tiefer, Wärme und Präsenz, verdichtet; Funk: schmal, verzerrt, Knistern"""
    p = os.path.join(VO, key + '.wav'); sr0 = json.load(open(os.path.join(VO, 'meta.json')))['sr']
    if radio: af = 'highpass=f=380,lowpass=f=3100,acompressor=threshold=-22dB:ratio=6:attack=3:release=60,volume=2.0'
    else: af = f'asetrate={int(sr0 * 0.9)},aresample={SR},atempo=1.1111,highpass=f=60,equalizer=f=140:t=q:w=1.2:g=3.5,equalizer=f=3200:t=q:w=1.0:g=2.5,acompressor=threshold=-20dB:ratio=3.5:attack=8:release=150:makeup=2'
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', p, '-af', af, '-ac', '1', '-ar', str(SR), '-f', 'f32le', '-'], capture_output=True, check=True).stdout
    x = np.frombuffer(raw, np.float32).astype(np.float64); x /= max(1e-6, np.abs(x).max())
    if radio:
        x = np.tanh(x * 2.2); rs = np.random.RandomState(4); n = len(x)
        crack = np.zeros(n); idx = rs.randint(0, n, 120); crack[idx] = rs.uniform(-1, 1, 120); crack = bp(crack, 1500, 6000) * 3
        hiss = bp(rs.randn(n), 800, 5000) * 0.06; gate = np.ones(n)
        for at in (0.62, 0.85):   # zwei kurze Aussetzer
            i = int(at * n); gate[i:i + int(0.07 * SR)] = 0.08
        x = x * gate + crack * 0.35 + hiss
    return x / max(1e-6, np.abs(x).max())

def build_audio(total):
    tl, _ = timeline(); n = int((total + 1) * SR); B = bank(); meta = vo_meta()
    MU = music(tl, total); FX = np.zeros((2, n)); V = np.zeros((2, n)); duck = np.ones(n)
    for idx, (t0, kind, name, start, dur, o) in enumerate(tl):
        if o.get('sfx'): s = o['sfx']; scatter(FX, B, t0 + (s[2] if len(s) > 2 else 0), t0 + dur, s[0], s[1], 70 + idx, 0.42)
        if o.get('boom') is not None: boom(FX, B, t0 + o['boom'], 1.0 if name == 'c14fall' else 0.75)
        if o.get('whoosh'): add(FX, whoosh(0.6, idx), t0 - 0.45, 0.35)
        if o.get('snd') == 'pass': add(FX, pass_rumble(dur), t0, 0.6)
        if o.get('radio') is not None:
            x = vo_proc('radio', True); add(V, x, t0 + o['radio'], 0.55)
            st = bp(np.random.RandomState(6).randn(int(SR * 0.5)), 600, 7000) * np.exp(-np.arange(int(SR * 0.5)) / SR * 4); add(V, st / np.abs(st).max(), t0 + o['static'], 0.6)
        if name == 'c01gate':
            add(FX, B['alarm'][0][:int(SR * 2.4)] * np.linspace(1, 0, int(SR * 2.4)) ** 0.5, t0 + 3.4, 0.18, 0.4)
        if o.get('silence'): add(FX, ringing(1.8), t0 + dur - 0.6, 0.6)
        for key, at in o.get('vo', []):
            if not os.path.exists(os.path.join(VO, key + '.wav')): continue
            x = vo_proc(key); add(V, x, t0 + at, 0.95); i0 = int((t0 + at - 0.15) * SR); i1 = min(n, int((t0 + at + meta['dur'][key] + 0.25) * SR)); r = int(0.2 * SR)
            duck[i0:i1] = np.minimum(duck[i0:i1], 0.45); duck[i0 - r:i0] = np.minimum(duck[i0 - r:i0], np.linspace(1, 0.45, r)); duck[i1:i1 + r] = np.minimum(duck[i1:i1 + r], np.linspace(0.45, 1, len(duck[i1:i1 + r])))
    # Geräusche bekommen etwas Raum; vor dem Weißblitz-Schnitt Stille auch für die Geräusche
    FX = reverb(FX, 1.4, 0.18, 21); hero = [e for e in tl if e[2] == 'c15hero'][0][0]; i0 = int((hero - 0.75) * SR); FX[:, i0 - int(0.3 * SR):i0] *= np.linspace(1, 0, int(0.3 * SR)); FX[:, i0:int((hero + 0.25) * SR)] = 0
    add(FX, ringing(2.2), hero - 0.75, 0.5)
    V = reverb(V, 1.2, 0.12, 31)
    buf = MU * 0.8 * duck + FX * (0.6 + 0.4 * duck) * 0.9 + V * 1.25
    buf = buf[:, :int(total * SR)]; k = int(1.8 * SR); buf[:, -k:] *= np.linspace(1, 0, k) ** 1.5
    pk = np.abs(buf).max(); buf = np.tanh(buf / pk * 1.4) / np.tanh(1.4) * 0.92
    p = os.path.join(WORK, 'audio.wav'); os.makedirs(WORK, exist_ok=True)
    pcm = (buf.T * 32767).astype(np.int16); import wave
    w = wave.open(p, 'wb'); w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes(pcm.tobytes()); w.close(); return p

def mux(total):
    os.makedirs(OUT, exist_ok=True); dst = os.path.join(OUT, 'rift-armada-cinematic.mp4')
    run(['ffmpeg', '-loglevel', 'error', '-y', '-i', os.path.join(WORK, 'video.mp4'), '-i', os.path.join(WORK, 'audio.wav'), '-map', '0:v', '-map', '1:a', '-c:v', 'copy',
         '-af', 'loudnorm=I=-14:TP=-1.5:LRA=11', '-ar', '48000', '-c:a', 'aac', '-b:a', '256k', '-movflags', '+faststart', '-shortest', dst + '.tmp.mp4']); os.replace(dst + '.tmp.mp4', dst)
    print('fertig %.1f s, %.1f MB' % (total, os.path.getsize(dst) / 1e6)); return dst

if __name__ == '__main__':
    arg = sys.argv[1] if len(sys.argv) > 1 else ''
    tl, total = timeline()
    if arg == 'audio': print(build_audio(total))
    elif arg == 'cards':
        os.makedirs(WORK, exist_ok=True); f = title_frames(); f(60, 150).save(os.path.join(WORK, 'card-title.jpg'), quality=90); f(25, 150).save(os.path.join(WORK, 'card-title-shine.jpg'), quality=90)
        e = end_frames(); e(200, 264).save(os.path.join(WORK, 'card-end.jpg'), quality=90)
    else:
        build_video(); build_audio(total); mux(total)
