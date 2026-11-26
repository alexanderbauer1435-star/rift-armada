#!/usr/bin/env python3
"""YouTube Shorts (Fassung 48): fünf Shorts im Hochformat 1080×1920, je ein zusammenhängender Abschnitt aus einem Volksfilm
(43 Legion, 44 Brood, 45 Mars, 46 Nexus, 47 Allianz) und dessen Schlusskarte.
Bild: dieselben Szenen im Hochformat neu aufgenommen (tools/promo48_scenes.js → tools/promo/v-y<szene>), Look des Films ohne
Breitbildbalken. Ton: unverändert aus der Mischung des Films (Musik, Sprecher, Funk, Geräusche liegen so genau richtig).
Dazu ein Hook-Titel in den ersten Sekunden, große Untertitel für stummes Abspielen, der Name des Spiels oben und eine
Schlusskarte im Hochformat. Ausgabe store/promo/rift-armada-short-<volk>.mp4.
python3 tools/promo48.py [mux] [legion|brood|mars|nexus|alliance ...]   (ohne Volk: alle fünf; mux: nur neu zusammenführen)"""
import os, sys, re, json, wave, subprocess, importlib.util
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
def load(mod):
    sp = importlib.util.spec_from_file_location(mod, os.path.join(ROOT, 'tools', mod + '.py'))
    M = importlib.util.module_from_spec(sp); sp.loader.exec_module(M); return M
P = load('promo36'); m = P.m
PR, OUT, SR, FPS = P.PR, P.OUT, P.SR, P.FPS
VW, VH = 1080, 1920
ENC = ['-c:v', 'libx264', '-preset', 'veryfast', '-crf', '16', '-pix_fmt', 'yuv420p', '-r', str(FPS), '-video_track_timescale', '15360']
WHITE, CYAN, AMBER = (255, 255, 255), P.CYAN, (255, 196, 110)
WORK = os.path.join(PR, 'work', 'shorts48')

# first: erste Szene des Abschnitts im Film; stop: erste Szene danach, die nicht mehr dazugehört ('end' = bis zur Schlusskarte)
SHORT = {
    'legion':   dict(mod='promo43', first='l05lances', stop='end', title='THE GOLDEN LEGION', hook='FALLEN HEROES RISE AGAIN',
                     col=(242, 193, 78), cmd='COMMAND THE GOLDEN LEGION'),
    'brood':    dict(mod='promo44', first='b05melt', stop='end', title='THE BROOD', hook='IT EATS YOUR FLEET ALIVE',
                     col=(139, 224, 74), cmd='COMMAND THE BROOD'),
    'mars':     dict(mod='promo45', first='m05armor', stop='end', title='THE MARTIAN REPUBLIC', hook='THE FLEET WITHOUT SHIELDS',
                     col=(255, 122, 74), cmd='COMMAND THE MARTIAN REPUBLIC'),
    'nexus':    dict(mod='promo46', first='n05board', stop='n07armada', title='THE NEXUS', hook='IT TURNS YOUR SHIPS AGAINST YOU',
                     col=(201, 160, 255), cmd='COMMAND THE NEXUS'),
    'alliance': dict(mod='promo47', first='a05shields', stop='a09fleet', title='THE ALLIANCE', hook='EVERY SHIP SHIELDS THE NEXT',
                     col=(95, 184, 255), cmd='COMMAND THE ALLIANCE'),
}
HOOK = (0.0, 2.9)   # Hook-Titel sichtbar (Sekunden ab Beginn des Shorts)

def plan(fac):
    """Abschnitt aus dem Schnitt des Films: Clips (Filmzeit, Szene, Start, Dauer, Optionen) und die Schlusskarte"""
    S = SHORT[fac]; F = load(S['mod']); tl, total = F.timeline(); md = F.meta()
    i0 = next(i for i, e in enumerate(tl) if e[2] == S['first'])
    i1 = next(i for i, e in enumerate(tl) if (e[1] == 'end' if S['stop'] == 'end' else e[2] == S['stop']))
    clips = [e for e in tl[i0:i1] if e[1] == 'clip']
    assert all(e[1] == 'clip' for e in tl[i0:i1]), 'Titelkarte im Abschnitt'
    endseg = next(e for e in tl if e[1] == 'end')
    ek, eat = endseg[5]['vo'][0]
    end_dur = round(eat + md['dur'][ek] + 0.9, 1)
    return F, md, clips, endseg, end_dur

# ---------------------------------------------------------------- Bild
def vlook(F):
    """Look des Films fürs Hochformat: Streifen-Zweig 270×480, Streifen schmaler, keine Breitbildbalken"""
    s = F.look()
    s = s.replace('scale=480:270', 'scale=270:480').replace('scale=1920:1080', f'scale={VW}:{VH}')
    s = re.sub(r'(scale=270:480,curves=all=\'[^\']*\',gblur=sigma=)(\d+)', lambda q: q.group(1) + str(int(int(q.group(2)) * 0.56)), s)
    s = re.sub(r',drawbox=x=0:y=\d+:w=\d+:h=\d+:color=black:t=fill', '', s)
    assert 'drawbox' not in s and '1920:1080' not in s
    return s

def fit_font(txt, face, size, maxw, sp=0):
    f = m.font(face, size)
    while m.twidth(txt, f, sp) > maxw and size > 20: size -= 2; f = m.font(face, size)
    return f

def wrap(txt, f, maxw):
    words, lines, cur = txt.split(), [], ''
    for w in words:
        t = (cur + ' ' + w).strip()
        if m.twidth(t, f, 0) <= maxw or not cur: cur = t
        else: lines.append(cur); cur = w
    if cur: lines.append(cur)
    return lines

def caption_png(path, txt, radio):
    """große Untertitel: weiß mit dunkler Kontur (Funk: bernsteinfarben), Mitte unten, frei von den Bedienknöpfen der App"""
    im = Image.new('RGBA', (VW, VH), (0, 0, 0, 0)); d = ImageDraw.Draw(im)
    f = m.font(m.FB, 54 if radio else 62); lines = wrap(txt, f, 820); lh = int(f.size * 1.22)
    y0 = 1250 - (len(lines) * lh) // 2
    for k, ln in enumerate(lines):
        w = m.twidth(ln, f, 0); x = (VW - w) / 2; y = y0 + k * lh
        d.text((x + 3, y + 5), ln, font=f, fill=(0, 0, 0, 150))
        d.text((x, y), ln, font=f, fill=(AMBER if radio else WHITE) + (255,), stroke_width=6, stroke_fill=(0, 0, 0, 235))
    im.save(path); return path

def hook_png(path, S):
    """Hook oben: Name des Spiels, Name des Volks in seiner Farbe mit Schein, ein Satz, der neugierig macht"""
    im = Image.new('RGBA', (VW, VH), (0, 0, 0, 0))
    g = np.zeros((VH, VW), np.float32); g[:700] = np.linspace(0.62, 0, 700)[:, None]
    im.putalpha(Image.fromarray((g * 255).astype(np.uint8)))   # dunkler Verlauf oben für die Lesbarkeit
    top = P.text_layer('RIFT ARMADA', m.font(m.FB, 40), 12, (232, 236, 244))
    im.alpha_composite(top, ((VW - top.width) // 2, 236))
    ft = fit_font(S['title'], m.FB, 112, 960, 4); T = P.text_layer(S['title'], ft, 4, S['col'])
    G = T.filter(ImageFilter.GaussianBlur(14)); ga = (np.asarray(G).astype(np.float32) * [1, 1, 1, 0.8]).clip(0, 255).astype(np.uint8)
    x = (VW - T.width) // 2; im.alpha_composite(Image.fromarray(ga, 'RGBA'), (x, 300)); im.alpha_composite(T, (x, 300))
    fh = fit_font(S['hook'], m.FB, 60, 960, 2); Hk = P.text_layer(S['hook'], fh, 2, WHITE)
    d = ImageDraw.Draw(im); yl = 300 + T.height + 8
    d.rectangle([VW / 2 - 140, yl, VW / 2 + 140, yl + 3], fill=S['col'] + (230,))
    im.alpha_composite(Hk, ((VW - Hk.width) // 2, yl + 22))
    im.save(path); return path

def brand_png(path, S):
    """kleiner Name des Spiels oben, solange der Hook nicht zu sehen ist"""
    im = Image.new('RGBA', (VW, VH), (0, 0, 0, 0)); L = P.text_layer('RIFT ARMADA', m.font(m.FB, 36), 10, (236, 240, 248))
    a = np.asarray(L).astype(np.float32); a[:, :, 3] *= 0.85; L = Image.fromarray(a.astype(np.uint8), 'RGBA')
    im.alpha_composite(L, ((VW - L.width) // 2, 200)); d = ImageDraw.Draw(im)
    d.rectangle([VW / 2 - 60, 200 + L.height + 2, VW / 2 + 60, 200 + L.height + 5], fill=S['col'] + (210,))
    im.save(path); return path

def seg_clip(out, F, scene, start, dur, overlays):
    """eine Szene: Bilder der Hochformat-Aufnahme, Look, Overlays (Bild, von, bis)"""
    src = os.path.join(PR, 'v-y' + scene); n = int(round(dur * FPS)); s0 = int(round(start * FPS))
    have = len([x for x in os.listdir(src) if x.endswith('.jpg')]); assert s0 + n <= have, (scene, s0, n, have)
    a = ['ffmpeg', '-loglevel', 'error', '-y', '-framerate', str(FPS), '-start_number', str(s0), '-i', os.path.join(src, '%04d.jpg')]
    fc = [vlook(F)]; cur = 'g'; k = 1
    # Overlay länger als der Clip und ohne shortest=1: das Ende des Overlays darf den Clip nicht um ein Bild kürzen
    # (die Bildzahl begrenzt -frames:v; sonst verschiebt sich das Bild gegen den durchgehenden Ton)
    for (png, t0, t1) in overlays:
        if t1 <= 0.02 or t0 >= dur - 0.02: continue
        a += ['-i', png]
        fi = f",fade=t=in:st={max(0.0, t0)}:d=0.15:alpha=1" if t0 > 0.02 else ''
        fo = f",fade=t=out:st={max(0.0, t0 + 0.15, t1 - 0.25)}:d=0.25:alpha=1" if t1 < dur - 0.05 else ''
        fc.append(f"[{k}:v]format=rgba,loop=-1:1,trim=duration={dur + 0.2:.3f}{fi}{fo}[s{k}];[{cur}][s{k}]overlay=eof_action=pass[o{k}]")
        cur = 'o%d' % k; k += 1
    fc.append(f"[{cur}]format=yuv420p[v]")
    P.run(a + ['-filter_complex', ';'.join(fc), '-map', '[v]', '-frames:v', str(n)] + ENC + [out + '.tmp.mp4'])
    os.replace(out + '.tmp.mp4', out)

def seg_frames(out, frames_fn, dur):
    n = int(round(dur * FPS))
    pr = subprocess.Popen(['ffmpeg', '-loglevel', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', f'{VW}x{VH}', '-r', str(FPS), '-i', '-'] + ENC + [out + '.tmp.mp4'], stdin=subprocess.PIPE)
    for i in range(n): pr.stdin.write(np.asarray(frames_fn(i, n).convert('RGB'), np.uint8).tobytes())
    pr.stdin.close(); assert pr.wait() == 0; os.replace(out + '.tmp.mp4', out)

def fade_layer(L, a):
    X = L.copy(); X.putalpha(Image.fromarray((np.asarray(L)[:, :, 3] * a).astype(np.uint8))); return X

def end_frames(S, last_scene, last_frame):
    """Schlusskarte im Hochformat über dem letzten Bild des Abschnitts (unscharf, dunkel)"""
    bg = Image.open(os.path.join(PR, 'v-y' + last_scene, '%04d.jpg' % last_frame)).convert('RGB').filter(ImageFilter.GaussianBlur(12))
    bg = Image.fromarray((np.asarray(bg).astype(np.float32) * 0.26).astype(np.uint8))
    ic = m.icon(210)
    name_ = P.text_layer('RIFT ARMADA', m.font(m.FB, 84), 14)
    l0 = P.text_layer(S['cmd'], fit_font(S['cmd'], m.FB, 56, 960, 6), 6, S['col'])
    l1 = P.text_layer('FREE ON', m.font(m.FB, 90), 10)
    l2 = P.text_layer('GOOGLE PLAY', m.font(m.FB, 128), 8, CYAN)
    l3 = P.text_layer('NO ADS  ·  NO IN-APP PURCHASES', fit_font('NO ADS  ·  NO IN-APP PURCHASES', m.FS, 46, 940, 4), 4, (214, 222, 236))
    pf = m.font(m.FB, 46); pt = 'SEARCH: RIFT ARMADA'; pw = int(m.twidth(pt, pf, 5)) + 100
    pill = Image.new('RGBA', (pw, 96), (0, 0, 0, 0)); dp = ImageDraw.Draw(pill)
    dp.rounded_rectangle([0, 0, pw - 1, 95], radius=22, fill=CYAN + (255,))
    m.spaced(dp, (pw / 2, 18), pt, pf, (6, 14, 26, 255), 5, 'm', False)
    items = [(ic, 0.15, 330), (name_, 0.35, 590), (l0, 0.6, 700), (l1, 0.9, 820), (l2, 1.1, 920), (l3, 1.45, 1090), (pill, 1.8, 1210)]
    def fr(i, n):
        t = i / FPS; z = 1.0 + 0.04 * i / n; bw, bh = int(VW * z), int(VH * z)
        im = bg.resize((bw, bh), Image.BILINEAR).crop(((bw - VW) // 2, (bh - VH) // 2, (bw - VW) // 2 + VW, (bh - VH) // 2 + VH)).convert('RGBA')
        for L_, t0, y in items:
            a = max(0, min(1, (t - t0) / 0.45))
            if a > 0: im.alpha_composite(fade_layer(L_, a), ((VW - L_.width) // 2, y + int((1 - a) ** 2 * 30)))
        fo = max(0.0, min(1.0, (t - (n / FPS - 0.8)) / 0.8))
        if fo > 0: im.alpha_composite(Image.new('RGBA', (VW, VH), (0, 0, 0, int(255 * fo))))
        return P.grain(im.convert('RGB'), 6, i + 777)
    return fr

def build_video(fac):
    S = SHORT[fac]; F, md, clips, endseg, end_dur = plan(fac); wd = os.path.join(WORK, fac); os.makedirs(wd, exist_ok=True)
    hook = hook_png(os.path.join(wd, 'hook.png'), S); brand = brand_png(os.path.join(wd, 'brand.png'), S)
    BARK = getattr(F, 'BARK', {})
    caps = []   # (Shortzeit, Dauer, Text, Funk)
    t = 0.0
    for (t0, kind, name, start, dur, o) in clips:
        for key, at in o.get('vo', []): caps.append((t + at, md['dur'].get(key, 2.5), md['text'].get(key, key), False))
        bk = o.get('bark', [])
        if isinstance(bk, tuple): bk = [bk[:2]]   # Legion: ein einzelner Funkspruch als (Satz, Einsatz[, Lautstärke])
        for key, at in bk: caps.append((t + at, 1.2, BARK.get(key, key), True))
        t += dur
    caps.sort(); caps = [(a, min(d, (caps[i + 1][0] - a - 0.3) if i + 1 < len(caps) else d), txt, r) for i, (a, d, txt, r) in enumerate(caps)]
    pngs = [caption_png(os.path.join(wd, 'cap%02d.png' % i), txt, r) for i, (a, d, txt, r) in enumerate(caps)]
    lst = []; t = 0.0
    for idx, (t0, kind, name, start, dur, o) in enumerate(clips):
        ov = [(hook, HOOK[0] - t, HOOK[1] - t), (brand, HOOK[1] + 0.1 - t, 999)]
        ov += [(p, a - t, a + d + 0.3 - t) for p, (a, d, txt, r) in zip(pngs, caps)]
        out = os.path.join(wd, '%02d-%s.mp4' % (idx, name)); seg_clip(out, F, name, start, dur, ov); lst.append(out)
        print('  %5.1f %s' % (t, name), flush=True); t += dur
    last = clips[-1]; last_frame = int(round((last[3] + last[4]) * FPS)) - 1
    out = os.path.join(wd, '%02d-end.mp4' % len(clips)); seg_frames(out, end_frames(S, last[2], last_frame), end_dur); lst.append(out)
    lf = os.path.join(wd, 'list.txt'); open(lf, 'w').write(''.join("file '%s'\n" % p for p in lst))
    P.run(['ffmpeg', '-loglevel', 'error', '-y', '-f', 'concat', '-safe', '0', '-i', lf, '-c', 'copy', os.path.join(wd, 'video.mp4')])
    return t + end_dur

# ---------------------------------------------------------------- Ton
def read_wav(p):
    w = wave.open(p, 'rb'); n = w.getnframes(); ch = w.getnchannels(); sr = w.getframerate()
    x = np.frombuffer(w.readframes(n), np.int16).astype(np.float32).reshape(-1, ch).T / 32767; w.close(); assert sr == SR; return x

def build_audio(fac, total):
    """Ton aus der Mischung des Films: der Abschnitt, dann (falls nicht direkt anschließend) die Schlusskarte mit kurzer Blende"""
    F, md, clips, endseg, end_dur = plan(fac); A = read_wav(os.path.join(F.WORK, 'audio.wav'))
    a0 = clips[0][0]; a1 = clips[-1][0] + clips[-1][4]; e0 = endseg[0]
    seg = lambda u, v: A[:, int(round(u * SR)):int(round(v * SR))]
    if abs(a1 - e0) < 1e-6:
        buf = seg(a0, e0 + end_dur)
    else:
        x, y = seg(a0, a1 + 0.12), seg(e0 - 0.12, e0 + end_dur); k = int(0.24 * SR)
        r = np.linspace(0, 1, k); mid = x[:, -k:] * (1 - r) + y[:, :k] * r
        buf = np.concatenate([x[:, :-k], mid, y[:, k:]], axis=1)
    n = int(round(total * SR)); buf = buf[:, :n]
    if buf.shape[1] < n: buf = np.concatenate([buf, np.zeros((2, n - buf.shape[1]))], axis=1)
    k = int(0.08 * SR); buf[:, :k] *= np.linspace(0, 1, k); k = int(0.9 * SR); buf[:, -k:] *= np.linspace(1, 0, k) ** 1.5
    p = os.path.join(WORK, fac, 'audio.wav'); w = wave.open(p, 'wb'); w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR)
    w.writeframes((np.clip(buf, -1, 1).T * 32767).astype(np.int16).tobytes()); w.close(); return p

def mux(fac, total):
    wd = os.path.join(WORK, fac); dst = os.path.join(OUT, 'rift-armada-short-%s.mp4' % fac)
    P.run(['ffmpeg', '-loglevel', 'error', '-y', '-i', os.path.join(wd, 'video.mp4'), '-i', os.path.join(wd, 'audio.wav'), '-map', '0:v', '-map', '1:a',
           '-c:v', 'libx264', '-preset', 'slow', '-crf', '23', '-maxrate', '16M', '-bufsize', '32M', '-pix_fmt', 'yuv420p', '-af', 'loudnorm=I=-14:TP=-1.5:LRA=11', '-ar', '48000',
           '-c:a', 'aac', '-b:a', '224k', '-movflags', '+faststart', '-shortest', dst + '.tmp.mp4'])
    os.replace(dst + '.tmp.mp4', dst); print('fertig %s: %.1f s, %.1f MB' % (fac, total, os.path.getsize(dst) / 1e6)); return dst

if __name__ == '__main__':
    facs = [a for a in sys.argv[1:] if a in SHORT] or list(SHORT)
    for fac in facs:
        if 'mux' in sys.argv[1:]:   # nur neu zusammenführen (Bild und Ton liegen schon in tools/promo/work/shorts48)
            F, md, clips, endseg, end_dur = plan(fac); mux(fac, sum(c[4] for c in clips) + end_dur); continue
        print('==', fac, flush=True); total = build_video(fac); build_audio(fac, total); mux(fac, total)
