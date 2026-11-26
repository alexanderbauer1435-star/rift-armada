/* Shorts (Fassung 48): die Szenen der Volksfilme 43–47 (und drei Szenen des Kinotrailers 36) im Hochformat.
   VW=720 VH=1280 DPR=1.5 SCENES=tools/promo48_scenes.js PREFIX=v- node tools/promo29.js build/rift-armada.html [szenen]
   → tools/promo/v-y<szene>/ in 1080×1920. Die Szenen laufen unverändert (gleiche Ereignisse zur gleichen Bildnummer, damit
   der Ton der Filme passt); nur die Kamera bekommt einen weiteren senkrechten Blickwinkel: das Hochformat schneidet sonst
   links und rechts zu viel ab. k = Faktor auf den Blickwinkel der Szene, cap = höchstens so viel Grad. */
const SHORTS = {
  legion: { file: './promo43_scenes.js', scenes: ['l05lances', 'l06fall', 'l07rise', 'l08armada'] },
  brood: { file: './promo44_scenes.js', scenes: ['b05melt', 'b06hatch', 'b07mother', 'b08tide'] },
  mars: { file: './promo45_scenes.js', scenes: ['m05armor', 'm06rails', 'm07broadside', 'm08line'] },
  nexus: { file: './promo46_scenes.js', scenes: ['n05board', 'n05res', 'n06gate', 'n06defense'] },
  alliance: { file: './promo47_scenes.js', scenes: ['a05shields', 'a06carrier', 'a07exodus', 'a08battle'] },
  cine: { file: './promo36_scenes.js', scenes: ['c09legion', 'c07feed', 'c08mars'] }
};
/* Hochformat-Kamera: Blickwinkel weiten (k, höchstens cap Grad), die Kamera über das Ziel anheben (lift, Anteil des Abstands)
   und etwas heranrücken (pull) – die Flotte staffelt sich so in die Höhe des Bildes statt als schmales Band in der Mitte zu
   liegen; das Ziel der Szene bleibt in der Bildmitte. Eigene Werte je Szene, wo der Standard nicht passt. */
const DEF = { k: 1.2, cap: 64, lift: 0.3, pull: 0.85, shift: [0, 0], sr: 0, su: 0, cr: 0 };
/* Wo das Motiv im Breitbild seitlich lag (Vorlauf vor der Flotte, Drittelregel), sitzt es im Hochformat am Rand:
   shift = Blickziel in Weltkoordinaten [x, y] verschieben; sr / su = Blickziel nach rechts im Bild / nach oben (Welthöhe);
   cr = Kamera seitlich versetzen (nahe Schiffe wandern stärker ins Bild als ferne). Alles in Welteinheiten. */
const VIEW = {
  l08armada: { pull: 0.62, lift: 0.22, shift: [-26, 0] },
  m06rails: { k: 1.5, cap: 66, lift: 0.08, pull: 1.15, sr: 42 },
  a06carrier: { k: 1.35, lift: 0.04, pull: 1.0, cr: -25 },
  c07feed: { k: 1.25, lift: 0.05, pull: 1.0, sr: 28, su: 30 },
  c08mars: { lift: 0.12, pull: 0.95, shift: [-75, 0] }
};
const vert = v => `() => { const c0 = window.__cam; window.__cam = (p, t, fov, roll) => { const dx = p[0] - t[0], dy = p[1] - t[1], dz = p[2] - t[2], d = Math.hypot(dx, dy, dz) || 1;
  const P = [t[0] + dx * ${v.pull}, t[1] + (dy + d * ${v.lift}) * ${v.pull}, t[2] + dz * ${v.pull}];
  let fx = t[0] - P[0], fz = t[2] - P[2]; const fl = Math.hypot(fx, fz) || 1; fx /= fl; fz /= fl;
  return c0([P[0] - fz * ${v.cr}, P[1], P[2] + fx * ${v.cr}], [t[0] + ${v.shift[0]} - fz * ${v.sr}, t[1] + ${v.su}, t[2] + ${v.shift[1]} + fx * ${v.sr}],
    Math.min(${v.cap}, (fov || 35) * ${v.k}), (roll || 0) * 0.6); }; }`;
const S = [];
for (const fac in SHORTS) {
  const all = require(SHORTS[fac].file);
  for (const n of SHORTS[fac].scenes) {
    const s = all.find(x => x.name === n); if (!s) throw new Error('Szene fehlt: ' + n);
    const v = Object.assign({}, DEF, VIEW[n] || {});
    S.push({ name: 'y' + n, sec: s.sec, steps: s.steps.concat([vert(v)]), opt: s.opt });
  }
}
module.exports = S;
module.exports.SHORTS = SHORTS;
