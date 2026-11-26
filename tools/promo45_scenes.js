/* Mars-Film (Fassung 45) »The Martian Republic«: Kinoszenen aus Sicht der Marsflotte, 1920×1080.
   SCENES=tools/promo45_scenes.js PREFIX=v- DPR=1.5 node tools/promo29.js build/rift-armada.html [szenen]
   Erzählung (Logbuch eines alten Admirals): die Flotte vor dem roten Planeten → die Stille: das Tor erlischt, alle Flotten
   werden dunkel → nur die Triebwerke des Mars zünden → vierzig Jahre Flug → Panzer statt Schilde → Railguns →
   Breitseite gegen den Nexus → die Linie vor dem Mars. */
const { startBare } = require('./promo_cine.js');
const S = [];
/* die Marsflotte in lockerer Formation (Olympus vorn in der Mitte) */
const kit = () => { window.__FLEET = [['olympus', 0, 0], ['hammer', -40, -150], ['hammer', -40, 150], ['spear', 60, -260], ['spear', 60, 260], ['anvil', -150, -60], ['anvil', -150, 70], ['hedgehog', 40, -80], ['hedgehog', 40, 85],
  ['longshot', -230, -200], ['longshot', -230, 210], ['breacher', -260, 0], ['mortar', -330, -110], ['mortar', -330, 120], ['wasp', 120, -180], ['wasp', 120, 190], ['needle', 150, -40], ['needle', 150, 50], ['caltrop', -380, 0], ['hammer', -120, -300], ['hammer', -120, 310]];
  window.__redplanet = (dir, el, r) => __planet({ dir, el, d: 9000, r: r || 2400, c1: '#d27a4e', c2: '#4a1c0c', c3: '#f0b08a', rel: 1.5, band: 1, spots: 160, tilt: 0.2 }); };

/* m01 Die eigene Werft: die Flotte liegt vor dem roten Planeten, Kamera gleitet tief am Rumpf der Olympus entlang */
S.push({ name: 'm01forge', sec: 7.8, steps: startBare('expanse', 7, ['mars', 'alliance']).concat([kit, () => {
  const g = UI.g, cx = 1300, cy = 3300, A = __put(0, __FLEET, cx, cy, 0); for (const u of A) u.o = { t: 'hold' }; __fwd(30); window.__O = A[0]; UI.speed = 0.6;
  __cineInit(); __hideClutter(); __redplanet(5.87, 0.1, 2600);
} ]), opt: { each: (i, n) => { __norings(); const O = __O, t = i / n, e = __ez(t); __cam([O.x - 120 + e * 80, 12 + e * 3, O.y + 72 - e * 8], [O.x + 120, 9, O.y - 30], 36, 0.03); } } });

/* m02 Die Stille: das Tor flackert und erlischt, die Schiffe der Allianz und der Legion davor werden eines nach dem anderen dunkel */
S.push({ name: 'm02silence', sec: 7.2, steps: startBare('twingates', 4, ['alliance', 'mars']).concat([() => {
  const g = UI.g, gt = g.gates[3], pr = g.byId.get(gt.pair); window.__G = [gt, pr]; for (const x of [gt, pr]) { x.state = 'active'; x.owner = 0; x.mode = 'bridge'; }
  const A = __put(0, [['archipelago', -200, 0], ['bulwark', -150, -130], ['bulwark', -160, 140], ['haven', -260, -90], ['aegis', -270, 100], ['lancer', -100, -60], ['lancer', -100, 70], ['wren', -60, -170], ['wren', -70, 180]], gt.x, gt.y, 0);
  const L = __put(0, [['basilica', -330, -230], ['paladin', -280, -300], ['zealot', -240, -260], ['bastion', -350, 250], ['herald', -290, 300]], gt.x, gt.y, 0);
  const all = A.concat(L); for (const u of all) u.o = { t: 'hold' }; __fwd(30); UI.speed = 0.6; window.__ALL = all.sort((a, b) => b.x - a.x);
  __cineInit(); __hideClutter(); __planet({ dir: 0.3, el: 0.12, d: 9000, r: 1500, c1: '#8aa0c8', c2: '#1a2236', rel: 1.4, band: 50, tilt: 0.3 });
} ]), opt: { each: (i, n) => { __norings(); const [gt, pr] = __G, t = i / n, g = UI.g;
  gt.state = pr.state = t < 0.28 ? 'active' : t < 0.46 ? ((i % 5 < 2) ? 'flicker' : 'active') : t < 0.52 ? 'flicker' : 'dead';
  __ALL.forEach((u, k) => { if (i === Math.round(n * (0.5 + k * 0.025)) && !u.derelict) { makeDerelict(g, u); u.dormant = 0; u.derT = g.time + 1e5; } });
  __lights(1 - 0.75 * __ez(Math.max(0, Math.min(1, (t - 0.48) / 0.3))));
  const e = __ez(t); __cam([gt.x - 470 + e * 70, 34 - e * 8, gt.y + 170 - e * 30], [gt.x - 60, 14, gt.y - 20], 40, 0.02); } } });

/* m03 Nur der Mars fliegt weiter: Dunkelheit, dann zünden die Triebwerke Schiff um Schiff, das Licht kehrt warm zurück,
   die Flotte zieht dicht an der Kamera vorbei */
S.push({ name: 'm03ignite', sec: 7.6, steps: startBare('expanse', 7, ['mars', 'alliance']).concat([kit, () => {
  const g = UI.g, cx = 1300, cy = 3300, A = __put(0, __FLEET, cx, cy, 0); for (const u of A) u.o = { t: 'hold' }; __fwd(20); UI.speed = 0.7;
  window.__A = A.slice().sort((a, b) => b.x - a.x); window.__X = { x: cx, y: cy }; __cineInit(); __hideClutter(); __lights(0.2); __redplanet(3.3, 0.06, 2000);
} ]), opt: { each: (i, n) => { __norings(); const t = i / n, g = UI.g, X = __X;
  __A.forEach((u, k) => { if (i === Math.round(n * (0.18 + k * 0.012))) execCmd(g, { t: 'move', p: 0, u: [u.id], x: u.x + 3000, y: u.y }); });
  __lights(0.2 + 0.8 * __ez(Math.max(0, Math.min(1, (t - 0.2) / 0.35))));
  const m = __mid(0), e = __ez(t); __cam([X.x + 230 - e * 20, 12 + e * 4, X.y + 120 - e * 10], [m.x + 20, 10, m.y + 5], 42, -0.03); } } });

/* m04 Vierzig Jahre: die Flotte in langer Kolonne vor einem Eisplaneten, seitliche Fahrt mit Teleobjektiv */
S.push({ name: 'm04voyage', sec: 7.2, steps: startBare('expanse', 7, ['mars', 'alliance']).concat([kit, () => {
  const g = UI.g, cx = 900, cy = 3300; const col = __FLEET.map(([id], k) => [id, -k * 46 + (k % 2) * 10, ((k % 3) - 1) * 70]);
  const A = __put(0, col, cx, cy, 0); execCmd(g, { t: 'move', p: 0, u: A.map(u => u.id), x: cx + 4000, y: cy }); window.__F = A[0]; __pace(A[0], 24);
  __cineInit(); __hideClutter(); __planet({ dir: 1.62, el: -0.04, d: 9000, r: 3000, c1: '#b6d4ee', c2: '#18283e', rel: -1.6, band: 60, tilt: 0.25 });
} ]), opt: { each: (i, n) => { __norings(); const t = i / n, m = __mid(0); if (!m) return; if (!window.__C0) window.__C0 = { x: m.x, y: m.y };
  const c = __C0, cx = c.x + (m.x - c.x) * 0.85 - 220 + t * 90; __cam([cx, 60 - t * 15, m.y - 520], [m.x - 60 - t * 30, 0, m.y + 20], 25, 0.02); } } });

/* m05 Panzer statt Schilde: ein Hammer steht im Feuer der Nexus-Kristalle, Funken auf der Panzerung, er hält */
S.push({ name: 'm05armor', sec: 6.4, steps: startBare('expanse', 7, ['mars', 'nexus']).concat([kit, () => {
  const g = UI.g, cx = __cx, cy = __cy, A = __put(0, [['hammer', 0, 0], ['hedgehog', -40, 110], ['anvil', -60, -120]], cx, cy, 0); __tough(A, 25); for (const u of A) u.o = { t: 'hold' };
  const N = __put(1, [['prism', 0, 0], ['monolith', 30, 150], ['shard', -20, -120], ['lattice', 20, -200], ['mirror', 40, 260], ['shard', -30, 80]], cx + 330, cy, Math.PI); __tough(N, 12);
  execCmd(g, { t: 'attack', p: 1, u: N.map(u => u.id), e: A[0].id }); for (const u of A) u.tgt = 0; __fwd(90); window.__H = A[0]; UI.speed = 0.5; __cineInit(); __hideClutter();
  __redplanet(2.8, 0.1, 1800);
} ]), opt: { each: (i, n) => { const t = i / n, H = __H; if (i % 10 === 4) window.__shk = Math.max(window.__shk, 2);
  const a = 2.55 - t * 0.3, d = 140 - t * 20; __cam([H.x + Math.cos(a) * d, 18 - t * 5, H.y + Math.sin(a) * d], [H.x + 30, 10, H.y], 40, 0.04); } } });

/* m06 Railguns: Speere und Langschüsse feuern, die Kristallschiffe des Nexus zerspringen; Kamera neben den Mündungen */
S.push({ name: 'm06rails', sec: 5.6, steps: startBare('expanse', 7, ['mars', 'nexus']).concat([kit, () => {
  const g = UI.g, cx = 1100, cy = 3350;
  const M = __put(0, [['spear', 0, 0], ['spear', 10, 80], ['longshot', -20, -70], ['olympus', -90, 170], ['longshot', -10, 150], ['spear', 10, -150], ['longshot', -40, 240], ['hammer', -110, -230]], cx, cy, 0); for (const u of M) u.o = { t: 'hold' }; __tough(M, 10);
  const N = __put(1, [['prism', 0, 0], ['shard', 20, -90], ['shard', 30, 100], ['mirror', -20, 200], ['lattice', 40, -200], ['conduit', 10, 300], ['spire', -10, -300], ['geode', 50, 30]], cx + 400, cy + 40, Math.PI); __tough(N, 1.4);
  execCmd(g, { t: 'move', am: 1, p: 1, u: N.map(u => u.id), x: cx, y: cy }); __fwd(40); window.__C = { x: cx, y: cy }; UI.speed = 0.5; __cineInit(); __hideClutter();
} ]), opt: { each: (i, n) => { __norings(); const c = __C, t = i / n; if (i % 9 === 3) window.__shk = Math.max(window.__shk, 3);
  __cam([c.x + 30 + t * 25, 12 + t * 2, c.y - 125 + t * 15], [c.x + 330, 8, c.y + 30], 34, -0.04); } } });

/* m07 Breitseite: die ganze Marslinie gegen die Linie des Nexus, der Koloss bricht auseinander; Kamera über dem Heck der Olympus */
S.push({ name: 'm07broadside', sec: 7.6, steps: startBare('expanse', 9, ['mars', 'nexus']).concat([kit, () => {
  const g = UI.g, cx = 1200, cy = 3350;
  const M = __put(0, [['olympus', 0, 0], ['hammer', 0, 130], ['hammer', 0, -130], ['spear', 10, 250], ['spear', 10, -250], ['anvil', -60, 70], ['anvil', -60, -70], ['breacher', 20, 360], ['longshot', -80, -330], ['hammer', -20, -380], ['mortar', -140, 200], ['mortar', -140, -200]], cx, cy, 0);
  for (const u of M) u.o = { t: 'hold' }; __tough(M, 10);
  const N = __put(1, [['colossus', 0, 0], ['monolith', 20, 170], ['monolith', 20, -170], ['prism', -30, 90], ['prism', -30, -90], ['facet', 60, 300], ['mirror', -20, 260], ['mirror', -20, -260], ['shard', -60, 0], ['lattice', -50, 330], ['lattice', -50, -330]], cx + 520, cy, Math.PI);
  __tough(N, 2.2); execCmd(g, { t: 'move', am: 1, p: 1, u: N.map(u => u.id), x: cx + 200, y: cy }); __fwd(80);
  window.__M = M; window.__N = N; window.__C = { x: cx, y: cy }; UI.speed = 0.5; __cineInit(); __hideClutter(); __redplanet(0.2, 0.12, 1700);
} ]), opt: { each: (i, n) => { const c = __C, t = i / n, g = UI.g;
  if (i === Math.round(n * 0.22)) { execCmd(g, { t: 'ab', p: 0, u: [__M[0].id], id: 'fcBroad' }); window.__shk = 6; }
  if (i === Math.round(n * 0.6)) { __kill(__N[0]); window.__shk = 10; UI.speed = 0.35; }
  if (i === Math.round(n * 0.45)) __kill(__N[3]); if (i === Math.round(n * 0.75)) __kill(__N[1]);
  const O = __M[0]; __cam([O.x - 150 + t * 40, 46 - t * 10, O.y - 60 + t * 20], [c.x + 470, 6, c.y + 10], 40, -0.02); } } });

/* m08 Die Linie: die ganze Marsflotte im Verband vor dem roten Planeten, seitliche Fahrt mit Teleobjektiv */
S.push({ name: 'm08line', sec: 7.6, steps: startBare('expanse', 7, ['mars', 'alliance']).concat([kit, () => {
  const g = UI.g, cx = 900, cy = 3300, A = __put(0, __FLEET.concat([['hammer', -60, -420], ['spear', 20, 400], ['anvil', -220, -330], ['anvil', -220, 340], ['wasp', 200, 0]]), cx, cy, 0);
  execCmd(g, { t: 'move', p: 0, u: A.map(u => u.id), x: cx + 4000, y: cy }); window.__F = A[0]; __pace(A[0], 22);
  __cineInit(); __hideClutter(); __redplanet(1.62, -0.05, 3000);
} ]), opt: { each: (i, n) => { __norings(); const t = i / n, m = __mid(0); if (!m) return; if (!window.__C0) window.__C0 = { x: m.x, y: m.y };
  const c = __C0, cx = c.x + (m.x - c.x) * 0.82 - 150 + t * 70; __cam([cx, 95 - t * 25, m.y - 560], [m.x + 60 - t * 30, 0, m.y + 30], 29, 0.02); } } });

module.exports = S;
