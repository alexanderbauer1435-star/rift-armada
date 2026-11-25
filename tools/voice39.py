#!/usr/bin/env python3
"""Fassung 39: eingesprochene Meldungen (Flottenkommando) und Funksprüche der Völker erzeugen.
   Quelle: tools/voice/lines.json (Ansagen als deutscher Text – Übersetzung aus den Wörterbüchern des Spiels,
   Funksprüche mit allen Sprachen). Stimmen: Kokoro v1.0 (Apache-2.0) für en, fr, es, it, pt; Piper (rhasspy,
   Stimmen »kerstin« und »thorsten«, CC0) für de, »mls_6892« (CC BY 4.0) für pl. Die Brood spricht nicht: ihre
   Funksprüche sind errechnete Klick- und Zischlaute. Nachbearbeitung mit ffmpeg (Funkband, Kompressor, Effekte
   je Volk), Ausgabe als MP3 mono (Ansagen 16 kHz/24 kbit/s, Funksprüche im Funkband 11 kHz/16 kbit/s) nach src/vox/<sprache>/<schlüssel>.mp3 und src/vox/map.json.
   python3 tools/voice39.py [nur_sprache]"""
import json, os, subprocess, sys, tempfile, wave
import numpy as np, soundfile as sf
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, 'src', 'vox')
TTS = '/home/claude/tts'
LINES = json.load(open(os.path.join(ROOT, 'tools', 'voice', 'lines.json'), encoding='utf-8'))
LANGS = ['de', 'en', 'fr', 'es', 'it', 'pt', 'pl']
ONLY = sys.argv[1] if len(sys.argv) > 1 else None
# Stimmen je Sprache: (Motor, Stimme) für Ansage, Allianz, Mars, Legion, Nexus (zweite Stimme für den Chor)
KO = {'en': 'en-us', 'fr': 'fr-fr', 'es': 'es', 'it': 'it', 'pt': 'pt-br'}
V = {
    'de': {'ann': ('p', 'de-kerstin-low'), 'alliance': ('p', 'de-thorsten-low'), 'mars': ('p', 'de-thorsten-low'), 'legion': ('p', 'de-thorsten-low'), 'nexus': ('p', 'de-kerstin-low'), 'nexus2': ('p', 'de-thorsten-low')},
    'pl': {'ann': ('p', 'pl-mls_6892-low'), 'alliance': ('p', 'pl-mls_6892-low'), 'mars': ('p', 'pl-mls_6892-low'), 'legion': ('p', 'pl-mls_6892-low'), 'nexus': ('p', 'pl-mls_6892-low'), 'nexus2': ('p', 'pl-mls_6892-low')},
    'en': {'ann': ('k', 'af_heart'), 'alliance': ('k', 'am_michael'), 'mars': ('k', 'am_onyx'), 'legion': ('k', 'bm_george'), 'nexus': ('k', 'af_nicole'), 'nexus2': ('k', 'am_echo')},
    'fr': {'ann': ('k', 'ff_siwis'), 'alliance': ('k', 'ff_siwis'), 'mars': ('k', 'ff_siwis'), 'legion': ('k', 'ff_siwis'), 'nexus': ('k', 'ff_siwis'), 'nexus2': ('k', 'ff_siwis')},
    'es': {'ann': ('k', 'ef_dora'), 'alliance': ('k', 'em_alex'), 'mars': ('k', 'em_santa'), 'legion': ('k', 'em_alex'), 'nexus': ('k', 'ef_dora'), 'nexus2': ('k', 'em_alex')},
    'it': {'ann': ('k', 'if_sara'), 'alliance': ('k', 'im_nicola'), 'mars': ('k', 'im_nicola'), 'legion': ('k', 'im_nicola'), 'nexus': ('k', 'if_sara'), 'nexus2': ('k', 'im_nicola')},
    'pt': {'ann': ('k', 'pf_dora'), 'alliance': ('k', 'pm_alex'), 'mars': ('k', 'pm_santa'), 'legion': ('k', 'pm_alex'), 'nexus': ('k', 'pf_dora'), 'nexus2': ('k', 'pm_alex')},
}
# Tonhöhe je Volk in Halbtönen (für Sprachen mit nur einer Stimme deutlicher)
PITCH = {'alliance': 0, 'mars': -2, 'legion': -1, 'nexus': 0}
ONEVOICE = {'fr', 'pl'}
_k = None
_p = {}
def kokoro():
    global _k
    if _k is None:
        from kokoro_onnx import Kokoro
        _k = Kokoro(os.path.join(TTS, 'kokoro-v1.0.onnx'), os.path.join(TTS, 'voices-v1.0.bin'))
    return _k
def synth(lang, eng, voice, text, speed=1.0):
    """→ (samples float32, sr)"""
    if eng == 'k':
        s, sr = kokoro().create(text, voice=voice, speed=speed, lang=KO[lang])
        return np.asarray(s, dtype=np.float32), sr
    from piper import PiperVoice
    from piper.config import SynthesisConfig
    if voice not in _p: _p[voice] = PiperVoice.load(os.path.join(TTS, 'piper', 'voice-' + voice, voice + '.onnx'))
    pv = _p[voice]; tmp = tempfile.mktemp(suffix='.wav')
    with wave.open(tmp, 'wb') as w: pv.synthesize_wav(text, w, syn_config=SynthesisConfig(length_scale=1.0 / speed))
    s, sr = sf.read(tmp, dtype='float32'); os.unlink(tmp)
    return s, sr
def ff(inp, out, af, ar=16000, br='24k'):
    subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', inp, '-af', af, '-ac', '1', '-ar', str(ar), '-b:a', br, out], check=True)
def trim(s, sr):
    a = np.abs(s); th = max(1e-4, a.max() * 0.02); idx = np.where(a > th)[0]
    if not len(idx): return s
    return s[max(0, idx[0] - int(sr * 0.02)): min(len(s), idx[-1] + int(sr * 0.06))]
def shift(semi):
    if not semi: return ''
    k = 2 ** (semi / 12)
    return 'asetrate=%d,aresample=%d,atempo=%.4f,' % (int(24000 * k), 24000, 1 / k)
def squelch(sr, n=0.07, seed=1):
    r = np.random.default_rng(seed); t = np.arange(int(sr * n)) / sr
    return (r.standard_normal(len(t)) * 0.12 * np.exp(-t / 0.025)).astype(np.float32)
def save(path, s, sr, af, ar=16000, br='24k'):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    tmp = tempfile.mktemp(suffix='.wav'); sf.write(tmp, s, sr)
    tmp2 = tempfile.mktemp(suffix='.mp3'); ff(tmp, tmp2, af, ar, br); os.replace(tmp2, path); os.unlink(tmp)
def resamp(s, sr, to=24000):
    if sr == to: return s
    x = np.linspace(0, len(s) - 1, int(len(s) * to / sr)); return np.interp(x, np.arange(len(s)), s).astype(np.float32)
def tr_ann():
    """Ansagetexte in allen Sprachen aus den Wörterbüchern des Spiels (wie L() sie zeigt)"""
    js = "const fs=require('fs');const vm=require('vm');const c={};vm.createContext(c);for(const f of ['src/i18n_en.js','src/i18n_more.js'])vm.runInContext(fs.readFileSync(f,'utf8').replace(/^const (EN|LANGS) =/m,'this.$1 ='),c);process.stdout.write(JSON.stringify({en:c.EN,more:c.LANGS}));"
    d = json.loads(subprocess.run(['node', '-e', js], cwd=ROOT, capture_output=True, text=True, check=True).stdout)
    out = {}
    for lg in LANGS:
        out[lg] = {}
        for key, de in LINES['ann'].items():
            t = de if lg == 'de' else (d['en'].get(de) if lg == 'en' else d['more'].get(lg, {}).get(de) or d['en'].get(de))
            if not t: raise SystemExit('fehlende Übersetzung %s: %s' % (lg, de))
            out[lg][key] = t
    return out
ANN_AF = 'highpass=f=160,lowpass=f=7000,acompressor=threshold=-20dB:ratio=3:attack=4:release=80,aecho=0.8:0.5:35:0.12,loudnorm=I=-16:TP=-1.5:LRA=7'
RADIO = 'highpass=f=380,lowpass=f=3600,acompressor=threshold=-22dB:ratio=6:attack=2:release=50,volume=1.6,alimiter=limit=0.9'
FX = {
    'alliance': RADIO,
    'mars': RADIO + ',acrusher=bits=10:mode=log:aa=1:mix=0.35',
    'legion': 'highpass=f=200,lowpass=f=5200,aecho=0.8:0.7:60|130:0.32|0.2,acompressor=threshold=-20dB:ratio=4,volume=1.5,alimiter=limit=0.9',
    'nexus': 'highpass=f=220,lowpass=f=6500,chorus=0.6:0.85:40|55:0.4|0.32:0.25|0.4:2|1.3,flanger=delay=2:depth=3:speed=0.4,aecho=0.8:0.6:22:0.25,volume=1.4,alimiter=limit=0.9',
}
def brood(dst):
    """Brood: Klicken, Zischen und Kreischen (errechnet), für alle Sprachen gleich"""
    sr = 24000; r = np.random.default_rng(7); res = {}
    def env(n, a=0.01, d=0.2):
        t = np.arange(n) / sr; return np.minimum(1, t / a) * np.exp(-t / d)
    for cat, kinds in {'select': 2, 'move': 2, 'attack': 2}.items():
        for i in range(kinds):
            dur = 0.55 + 0.25 * r.random(); n = int(sr * dur); t = np.arange(n) / sr; s = np.zeros(n, np.float32)
            # Klickfolge (Mandibeln)
            for c in range(int(5 + 6 * r.random())):
                p = int(r.random() * n * 0.7); m = int(sr * 0.012)
                if p + m < n: s[p:p + m] += (r.standard_normal(m) * np.exp(-np.arange(m) / (sr * 0.002))).astype(np.float32) * 0.6
            # Zischen bzw. Kreischen mit Tonhöhenverlauf
            f0 = {'select': 380, 'move': 300, 'attack': 520}[cat] * (0.85 + 0.3 * r.random())
            f = f0 * (1 + (0.6 if cat == 'attack' else 0.25) * np.sin(np.pi * t / dur)) * (1 + 0.04 * np.sin(2 * np.pi * 31 * t))
            ph = 2 * np.pi * np.cumsum(f) / sr
            voc = (np.sign(np.sin(ph)) * 0.5 + np.sin(ph * 2.01) * 0.3) * (0.4 if cat == 'attack' else 0.22)
            hiss = r.standard_normal(n) * 0.18
            s += ((voc + hiss) * env(n, 0.03, dur * 0.5)).astype(np.float32)
            key = 'brood.%s.%d' % (cat, i)
            save(os.path.join(dst, key + '.mp3'), s * 0.8, sr, 'highpass=f=120,lowpass=f=6000,aecho=0.8:0.5:30:0.2,acompressor=threshold=-20dB:ratio=4,loudnorm=I=-18:TP=-2')
            res[key] = key + '.mp3'
    return res
def main():
    ann = tr_ann(); M = {'ann': {}, 'bark': {}}
    for lg in LANGS:
        if ONLY and lg != ONLY: continue
        d = os.path.join(OUT, lg); M['ann'][lg] = {}; M['bark'][lg] = {}
        for key, text in ann[lg].items():
            eng, vc = V[lg]['ann']; s, sr = synth(lg, eng, vc, text, 1.05 if eng == 'k' else 1.0)
            s = resamp(trim(s, sr), sr); save(os.path.join(d, key + '.mp3'), s, 24000, ANN_AF); M['ann'][lg][key] = lg + '/' + key + '.mp3'
        for fac, cats in LINES['bark'].items():
            for cat, lines in cats.items():
                for i, ln in enumerate(lines):
                    eng, vc = V[lg][fac]; sp = 1.08 if fac != 'legion' else 0.95
                    s, sr = synth(lg, eng, vc, ln[lg], sp if eng == 'k' else sp * 0.98); s = resamp(trim(s, sr), sr)
                    if fac == 'nexus':   # Chor: zweite Stimme im Gleichklang
                        e2, v2 = V[lg]['nexus2']; s2, sr2 = synth(lg, e2, v2, ln[lg], sp); s2 = resamp(trim(s2, sr2), sr2)
                        n = max(len(s), len(s2)); s = np.pad(s, (0, n - len(s))) * 0.6 + np.pad(s2, (0, n - len(s2))) * 0.5
                    semi = PITCH[fac] - (2 if lg in ONEVOICE and fac == 'mars' else 0) - (1 if lg in ONEVOICE and fac == 'legion' else 0)
                    if fac in ('alliance', 'mars'): s = np.concatenate([squelch(24000, 0.05, i + 3), s, squelch(24000, 0.09, i + 9)])
                    key = '%s.%s.%d' % (fac, cat, i)
                    save(os.path.join(d, key + '.mp3'), s.astype(np.float32), 24000, shift(semi) + FX[fac] + ',loudnorm=I=-17:TP=-1.5:LRA=9', 11025, '16k'); M['bark'][lg][key] = lg + '/' + key + '.mp3'
        print(lg, len(M['ann'][lg]), 'Ansagen', len(M['bark'][lg]), 'Funksprüche', flush=True)
    if not ONLY:
        M['bark']['x'] = {k: 'x/' + v for k, v in brood(os.path.join(OUT, 'x')).items()}
        json.dump(M, open(os.path.join(OUT, 'map.json'), 'w'), indent=1)
        tot = sum(os.path.getsize(os.path.join(dp, f)) for dp, _, fs in os.walk(OUT) for f in fs if f.endswith('.mp3'))
        print('gesamt', tot, 'Bytes')
if __name__ == '__main__':
    main()
