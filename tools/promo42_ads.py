#!/usr/bin/env python3
"""Anzeigenbilder für Google Ads (App-Kampagne) aus Bildern des Trailers: Querformat 1200 × 628, quadratisch 1200 × 1200,
hochkant 1200 × 1500, je mit Text (Name, »New on Google Play«, »Free · No ads«) und ohne Text (nur Symbol und Name).
Ausgabe store/ads/. python3 tools/promo42_ads.py"""
import os, importlib.util, numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageEnhance
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
_sp = importlib.util.spec_from_file_location('promo28', os.path.join(ROOT, 'tools', 'promo28.py')); m = importlib.util.module_from_spec(_sp); _sp.loader.exec_module(m)
PR, OUT = os.path.join(ROOT, 'tools', 'promo'), os.path.join(ROOT, 'store', 'ads'); os.makedirs(OUT, exist_ok=True)
CYAN, WHITE, DIM = (120, 210, 255), (255, 255, 255), (205, 218, 232)
def frame(scene, k): return Image.open(os.path.join(PR, 'v-' + scene, '%04d.jpg' % k)).convert('RGB')
def grade(im):
    im = ImageEnhance.Contrast(im).enhance(1.1); im = ImageEnhance.Color(im).enhance(1.12); return im
def crop(im, cx, cy, w, h, W, H):
    x0 = int(min(max(0, cx - w / 2), im.width - w)); y0 = int(min(max(0, cy - h / 2), im.height - h)); return im.crop((x0, y0, x0 + w, y0 + h)).resize((W, H), Image.LANCZOS)
def shade(im, side, k=0.85):
    W, H = im.size; a = np.zeros((H, W), np.float32)
    if side == 'left': a[:] = np.clip(1 - np.arange(W)[None, :] / (W * 0.62), 0, 1) ** 1.4
    elif side == 'bottom': a[:] = np.clip((np.arange(H)[:, None] - H * 0.5) / (H * 0.5), 0, 1) ** 1.3
    elif side == 'top': a[:] = np.clip(1 - np.arange(H)[:, None] / (H * 0.36), 0, 1) ** 1.3
    elif side == 'both': a[:] = np.maximum(np.clip(1 - np.arange(H)[:, None] / (H * 0.3), 0, 1) ** 1.3, np.clip((np.arange(H)[:, None] - H * 0.6) / (H * 0.4), 0, 1) ** 1.3)
    arr = np.asarray(im).astype(np.float32); arr *= (1 - a[:, :, None] * k); arr += a[:, :, None] * k * np.array([3, 6, 14]); return Image.fromarray(np.clip(arr, 0, 255).astype(np.uint8))
def txt(d, xy, s, size, col, sp=0.06, anchor='l', bold=True): f = m.font(m.FB if bold else m.FS, size); m.spaced(d, xy, s, f, col + (255,), size * sp, anchor, True)
def pill(im, x, y, s, size, anchor='l'):
    f = m.font(m.FB, size); w = int(m.twidth(s, f, size * 0.08)) + size * 1.4; h = int(size * 1.55); x0 = x - (w / 2 if anchor == 'm' else 0)
    d = ImageDraw.Draw(im); d.rounded_rectangle([x0, y, x0 + w, y + h], radius=int(h * 0.28), fill=CYAN); m.spaced(d, (x0 + w / 2, y + (h - size) / 2 - size * 0.08), s, f, (6, 14, 26, 255), size * 0.08, 'm', False)
def save(im, name): p = os.path.join(OUT, name); im.convert('RGB').save(p, quality=92); print(p, im.size)

# Querformat: Flotte vor dem Gasriesen, Text links
base = grade(crop(frame('c04fleet', 90), 1010, 560, 1920, 1005, 1200, 628))
save(base, 'landscape-1200x628-clean.jpg')
im = shade(base, 'left').convert('RGBA'); d = ImageDraw.Draw(im); ic = m.icon(104); im.alpha_composite(ic, (56, 60))
txt(d, (178, 74), 'RIFT ARMADA', 60, WHITE, 0.08); txt(d, (180, 136), 'Real-time space strategy', 28, DIM, 0.02, bold=False)
txt(d, (58, 250), 'NEW ON', 54, CYAN, 0.06); txt(d, (58, 308), 'GOOGLE PLAY', 74, CYAN, 0.05); txt(d, (58, 400), 'FREE  ·  NO ADS', 46, WHITE, 0.07)
pill(im, 58, 492, 'PLAY FREE', 34); save(im, 'landscape-1200x628.jpg')

# Quadratisch: Flotte vor dem Gasriesen, Text oben und unten im freien Himmel
base = grade(crop(frame('c04fleet', 120), 1150, 540, 1080, 1080, 1200, 1200))
save(base, 'square-1200x1200-clean.jpg')
im = shade(base, 'both').convert('RGBA'); d = ImageDraw.Draw(im); ic = m.icon(120); im.alpha_composite(ic, (600 - 60, 46))
txt(d, (600, 182), 'RIFT ARMADA', 92, WHITE, 0.09, 'm'); txt(d, (600, 286), 'Real-time space strategy', 38, DIM, 0.02, 'm', bold=False)
txt(d, (600, 930), 'NEW ON GOOGLE PLAY', 70, CYAN, 0.05, 'm'); txt(d, (600, 1022), 'FREE  ·  NO ADS', 54, WHITE, 0.07, 'm'); save(im, 'square-1200x1200.jpg')

# Hochkant 4:5: Mars-Schlachtschiff in Nahaufnahme
base = grade(crop(frame('c08mars', 70), 900, 540, 864, 1080, 1200, 1500))
save(base, 'portrait-1200x1500-clean.jpg')
im = shade(base, 'both').convert('RGBA'); d = ImageDraw.Draw(im); ic = m.icon(130); im.alpha_composite(ic, (600 - 65, 60))
txt(d, (600, 210), 'RIFT ARMADA', 104, WHITE, 0.09, 'm'); txt(d, (600, 328), 'Real-time space strategy', 42, DIM, 0.02, 'm', bold=False)
txt(d, (600, 1150), 'NEW ON GOOGLE PLAY', 80, CYAN, 0.05, 'm'); txt(d, (600, 1252), 'FREE  ·  NO ADS', 62, WHITE, 0.07, 'm')
pill(im, 600, 1350, 'PLAY FREE', 44, 'm'); save(im, 'portrait-1200x1500.jpg')

# YouTube-Vorschaubild 1280 × 720: Gefecht mit Explosion, große Schrift links (auf dem Handy lesbar)
base = grade(crop(frame('c14fall', 110), 1000, 540, 1920, 1080, 1280, 720))
im = shade(base, 'left', 0.9).convert('RGBA'); d = ImageDraw.Draw(im); ic = m.icon(120); im.alpha_composite(ic, (60, 56))
txt(d, (200, 70), 'RIFT ARMADA', 76, WHITE, 0.07); txt(d, (202, 150), 'SPACE RTS', 34, DIM, 0.12, bold=False)
txt(d, (60, 280), 'NEW ON', 70, CYAN, 0.05); txt(d, (60, 352), 'GOOGLE PLAY', 104, CYAN, 0.04); pill(im, 62, 500, 'FREE  ·  NO ADS', 56)
p = os.path.join(ROOT, 'store', 'promo', 'thumbnail-release-1280x720.jpg'); im.convert('RGB').save(p, quality=90); print(p, os.path.getsize(p))
