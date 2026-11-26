/* Nexus-Film Fassung 46 »Rift Armada – The Nexus«: zehn Kinoszenen aus Sicht des Nexus, 1920×1080.
   SCENES=tools/promo46_scenes.js PREFIX=v- DPR=1.5 node tools/promo29.js build/rift-armada.html [szenen]
   Erzählung (die KI spricht selbst): das Netz der Tore und Stationen → die Stille: das Tor erlischt → die Prime Facet
   allein → Verschmelzen → Absorber kapern Kreuzer und Basis der Allianz → die Resonanz übernimmt einen ganzen
   Mars-Schwarm → das Tor öffnet sich, Gefecht gegen die Marslinie → die Basis hält stand → die Armada.
   Kamera wie in den Volks-Filmen 44/45: dicht über den Schiffen, in jedem Bild bewegt (opt.each).
   Zeiten in den Szenen sind Clip-Sekunden (Schnitt beginnt bei 0,3 s der Aufnahme): __F(c) = Bildnummer. */
const { startBare } = require('./promo_cine.js');
const S = [];

const kit = () => { const g = UI.g;
  /* Auflösung festhalten: sonst regelt das Spiel bei langsamen Bildern stufenweise herunter (1920 → 1098 Pixel breit) */
  window.__holdRes = () => { try { SET.hold = true; RA3D.setGfx({ hold: true }); RA3D.setAuto(false); } catch (e) { /* ohne 3D egal */ } };
  __holdRes();
  window.__F = c => Math.round((c + 0.3) * 30);
  window.__cl = (x, a, b) => Math.max(a, Math.min(b, x));
  window.__crystal = (dir, el, r) => __planet({ dir, el, d: 9000, r: r || 2200, c1: '#7a4cc4', c2: '#160a2a', c3: '#e2ccff', rel: 1.5, band: 24, spots: 70, tilt: 0.25 });
  /* Stationen: [Rolle, dx, dy, Stufe]; zäh, ohne Schildkuppel */
  window.__stations = (o, list, x, y) => list.map(([role, dx, dy, lv]) => { const b = addBldg(g, role, o, x + dx, y + dy, true); b.lv = lv || 1; const L = lvOf(b);
    b.hullMax = (L.hull || b.hullMax) * 20; b.hull = b.hullMax; b.shieldMax = 0; b.shield = 0; b.wcd = (L.wpn || []).map(() => 0); return b; });
  /* Netzpuls / Drohnenstrom: violetter Strahl zwischen zwei Körpern */
  window.__link = (a, b) => { if (a && b && !a.dead && !b.dead) ev(g, 'bound', { fx: a.x, fy: a.y, x: b.x + (__rnd() - 0.5) * 14, y: b.y + (__rnd() - 0.5) * 14, owner: 0 }); };
  /* Übernahme: das Ziel wechselt zum Nexus, mit Kristallblitz */
  window.__take = (t, from) => { if (!t || t.dead || t.owner === 0) return false; t.boarding = 0; t.boardBy = -1; captureEntity(g, t, from, 0);
    ev(g, 'merge', { x: t.x, y: t.y, owner: 0, r: (t.def.r || 20) * (t.k === 2 ? 1.4 : 1.1) }); window.__shk = Math.max(window.__shk, 5); return true; };
  /* Verschmelzen wie im Spiel (cmdMerge), aber ohne Werft- und Laborbedingung: drei Schiffe → die nächste Form */
  window.__fuse = (trio, type) => { const live = trio.filter(u => u && !u.dead); if (!live.length) return null; let x = 0, y = 0, a = 0;
    for (const u of live) { x += u.x / live.length; y += u.y / live.length; a += u.ang / live.length; removeShip(g, u); }
    const n = addShip(g, type, 0, x, y, a); n.merged = 1; n.shieldMax = 0; n.shield = 0; n.o = { t: 'hold' };
    ev(g, 'merge', { x, y, owner: 0, r: n.def.r, type, id: n.id }); return n; };
  /* Ziehen: Schiffe gleiten zu einem Punkt (Verschmelzen) */
  window.__putF = (o, list, x, y, face, sh) => { const A = __put(o, list, x, y, 0, sh); for (const u of A) u.ang = face; return A; };
  window.__pull = (arr, x, y) => execCmd(g, { t: 'move', p: 0, u: arr.filter(u => u && !u.dead).map(u => u.id), x, y });
};

/* ===== Netz: Basis des Nexus am Tor (für n01 und n02) ===================================================== */
const netSetup = () => {
  const g = UI.g, gt = g.gates[3], pr = g.byId.get(gt.pair); window.__G = [gt, pr];
  for (const x of [gt, pr]) { x.state = 'active'; x.owner = 0; x.mode = 'bridge'; }
  const bx = gt.x - 640, by = gt.y + 60; window.__BX = { x: bx, y: by };
  window.__B = __stations(0, [['base', 0, 0, 3], ['yard', -200, -210, 3], ['relay', 230, -200, 2], ['relay', 250, 220, 2], ['turret', 400, -50, 3], ['turret', -40, 270, 3],
    ['reactor', -260, 140, 2], ['lab', -340, -50, 2], ['refinery', 60, -320, 2]], bx, by);
  const F = __put(0, [['facet', 150, 60]], bx, by, 0)[0]; F.o = { t: 'hold' }; window.__FC = F;
  const M = __put(0, [['monolith', -70, 150], ['prism', 170, -90], ['prism', 60, 210], ['spire', 320, 130], ['lattice', 180, 320], ['lumen', -130, -340], ['mirror', 330, -170]], bx, by, 0);
  for (const u of M) u.o = { t: 'hold' }; __tough(M.concat([F]), 20);
  /* Strom zum Tor: Ernter und Kristallschiffe fliegen in loser Reihe durch das Tor */
  const T = __put(0, [['shard', 300, -20], ['harvester', 400, 40], ['shard', 470, -50], ['binder', 380, -100], ['shard', 520, 70], ['conduit', 270, 60], ['harvester', 560, -10],
    ['shard', 610, 30], ['prism', 230, -140], ['shard', 200, 110]], bx, by, 0);
  execCmd(g, { t: 'move', p: 0, u: T.map(u => u.id), x: gt.x + 900, y: gt.y }); window.__T = T; window.__M = M;
  __fwd(24); UI.speed = 0.65; __cineInit(); __hideClutter(); __norings(); __crystal(5.75, 0.05, 2100);
  /* Netzknoten in Reihenfolge vom Kern nach außen (für die Pulse) */
  const B = __B; window.__NET = [[B[0], B[2]], [B[2], B[4]], [B[0], B[3]], [B[3], B[5]], [B[0], B[1]], [B[1], B[7]], [B[0], B[6]], [B[0], B[8]], [B[2], F], [B[3], __G[0]]];
};

/* n01 Netzwerk: Kranfahrt von hoch über der Basis hinunter zum leuchtenden Tor, Pulse laufen durch das Netz */
S.push({ name: 'n01network', sec: 8.2, steps: startBare('twingates', 4, ['nexus', 'alliance']).concat([kit, netSetup]), opt: { each: (i, n) => {
  if (i === 0) __holdRes(); __norings(); const t = i / n, [gt] = __G, B = __BX, e = __ez(t);
  if (i % 4 === 0) { const L = __NET[(i / 4) % __NET.length]; __link(L[0], L[1]); }
  const p = __mix([B.x - 760, 980, B.y + 900], [gt.x - 360, 42, gt.y + 230], e), q = __mix([B.x + 220, 0, B.y - 40], [gt.x + 10, 24, gt.y - 10], __ez(__cl(t * 1.15, 0, 1)));
  __cam(p, q, 42 - 6 * e, 0.02 - 0.04 * e); } } });

/* n02 Stille: das Tor flackert und erlischt, die Schiffe werden dunkel, das Licht geht; Fahrt auf die einsame Facette */
S.push({ name: 'n02alone', sec: 7.6, steps: startBare('twingates', 4, ['nexus', 'alliance']).concat([kit, netSetup]), opt: { each: (i, n) => {
  if (i === 0) __holdRes(); __norings(); const t = i / n, g = UI.g, [gt, pr] = __G, F = __FC, c = i / 30 - 0.3;
  gt.state = pr.state = c < 0.4 ? 'active' : c < 1.0 ? ((i % 5 < 2) ? 'flicker' : 'active') : c < 1.3 ? 'flicker' : 'dead';
  if (c < 0.4 && i % 4 === 0) { const L = __NET[(i / 4) % __NET.length]; __link(L[0], L[1]); }
  const dark = __T.concat(__M).sort((a, b) => b.x - a.x);
  dark.forEach((u, k) => { if (i === __F(1.1 + k * 0.12) && !u.dead && !u.derelict) { makeDerelict(g, u); u.dormant = 0; u.derT = g.time + 1e5; } });
  __lights(1 - 0.8 * __ez(__cl((c - 0.9) / 2.2, 0, 1)));
  const e = __ez(t); __cam([F.x - 560 + e * 330, 150 - e * 118, F.y + 330 - e * 220], [F.x - 10, 16, F.y], 40 - e * 8, 0.03); } } });

/* n03 Prime Facet: frontal, flach, Teleobjektiv vor dem Kristallplaneten; dunkle Wracks treiben vorbei; Zoom hinein */
S.push({ name: 'n03facet', sec: 8.2, steps: startBare('expanse', 7, ['nexus', 'alliance']).concat([kit, () => {
  const g = UI.g, cx = 1300, cy = 3300, F = __put(0, [['facet', 0, 0]], cx, cy, 0)[0]; __tough([F], 20);
  const W = __put(0, [['shard', 150, -170], ['prism', 250, 200], ['shard', 300, -120], ['lattice', 90, 240], ['shard', 200, 130]], cx, cy, 0);
  for (const u of W) { makeDerelict(g, u); u.dormant = 0; u.derT = g.time + 1e5; }
  execCmd(g, { t: 'move', p: 0, u: [F.id], x: cx + 3000, y: cy }); window.__FC = F; __pace(F, 14); window.__K = null;
  __cineInit(); __hideClutter(); __lights(0.55); __crystal(3.15, 0.07, 2300);
} ]), opt: { each: (i, n) => { if (i === 0) __holdRes(); __norings(); const f = __FC, t = i / n; if (!__K) window.__K = { x: f.x + 420, y: f.y + 24 };
  __lights(0.55 + 0.25 * __ez(t)); const e = __ez(t);
  __cam([f.x + 340 - 190 * e, 5 + t * 5, f.y + 70 - 110 * e], [f.x, 15, f.y], 26 - 7 * e, -0.025 + 0.03 * e); } } });

/* n04 Verschmelzen: zwei Dreiergruppen Scherben werden zu Prismen, drei Prismen zum Monolithen; Kamera kreist, zieht dann auf */
S.push({ name: 'n04merge', sec: 8.2, steps: startBare('expanse', 7, ['nexus', 'alliance']).concat([kit, () => {
  const g = UI.g, cx = __cx, cy = __cy; window.__X = { x: cx, y: cy };
  window.__A = __put(0, [['shard', -170, -150], ['shard', -60, -170], ['shard', -120, -60]], cx, cy, 0.2);
  window.__Bq = __put(0, [['shard', 120, -150], ['shard', 210, -80], ['shard', 110, -40]], cx, cy, 0.2);
  window.__P0 = __put(0, [['prism', 10, 150]], cx, cy, 0.2)[0];
  const E = __put(0, [['lattice', -330, 120], ['lumen', 330, 160], ['spire', -60, 330], ['lattice', 340, -260], ['conduit', -360, -230]], cx, cy, 0.2);
  for (const u of window.__A.concat(window.__Bq, [window.__P0], E)) u.o = { t: 'hold' };
  __fwd(10); UI.speed = 0.6; __cineInit(); __hideClutter(); __norings(); __crystal(1.0, 0.14, 1700);
} ]), opt: { each: (i, n) => { if (i === 0) __holdRes(); __norings(); const g = UI.g, t = i / n, X = __X, c = i / 30 - 0.3;
  const ring = (arr, k) => { const a = arr[k % arr.length], b = arr[(k + 1) % arr.length]; __link(a, b); };
  /* Gruppe A: 0,4 ziehen, Strahlen, 1,3 verschmelzen */
  if (i === __F(0.4)) __pull(__A, X.x - 115, X.y - 125);
  if (c > 0.4 && c < 1.3 && i % 4 === 0) ring(__A, i / 4);
  if (i === __F(1.3)) { window.__PA = __fuse(__A, 'prism'); window.__shk = 4; }
  /* Gruppe B */
  if (i === __F(1.6)) __pull(__Bq, X.x + 145, X.y - 95);
  if (c > 1.6 && c < 2.6 && i % 4 === 0) ring(__Bq, i / 4);
  if (i === __F(2.6)) { window.__PB = __fuse(__Bq, 'prism'); window.__shk = 4; }
  /* drei Prismen → Monolith */
  if (i === __F(3.0)) __pull([__PA, __PB, __P0], X.x + 10, X.y + 10);
  if (c > 3.0 && c < 4.6 && i % 3 === 0) { ring([__PA, __PB, __P0], i / 3); if (i % 9 === 0) ev(g, 'merge', { x: X.x + 10, y: X.y + 10, owner: 0, r: 8 }); }
  if (i === __F(4.6)) { window.__MO = __fuse([__PA, __PB, __P0], 'monolith'); window.__shk = 9; }
  const TA = [X.x - 115, 10, X.y - 125], TB = [X.x + 145, 10, X.y - 95], TC = [X.x + 10, 12, X.y + 10];
  const w1 = __ez(__cl((c - 1.3) / 0.7, 0, 1)), w2 = __ez(__cl((c - 2.7) / 0.7, 0, 1)), tg = __mix(__mix(TA, TB, w1), TC, w2);
  const a = 3.9 + t * 0.8, k = __ez(__cl((c - 4.5) / 2.4, 0, 1)), d = 150 + 25 * w2 + 95 * k, h = 26 + 10 * w2 + 34 * k;
  __cam([tg[0] + Math.cos(a) * d, h, tg[2] + Math.sin(a) * d], [tg[0], tg[1] + 4 * k, tg[2]], 38, 0.03); } } });

/* n05 Entern: Absorber setzen Drohnen in einen Allianz-Kreuzer, dann in die Kommandobasis – beide wechseln die Seite */
S.push({ name: 'n05board', sec: 7.6, steps: startBare('expanse', 9, ['nexus', 'alliance']).concat([kit, () => {
  const g = UI.g, cx = 1200, cy = 3350, X = { x: cx + 300, y: cy }; window.__X = X;
  const AB = __stations(1, [['base', 0, 0, 2], ['turret', 120, -230, 2], ['reactor', 170, 190, 1]], X.x, X.y); window.__AB = AB;
  const A = __putF(1, [['bulwark', -230, -190], ['haven', 180, 290], ['lancer', -60, 120], ['wren', -10, -340], ['wren', 90, 300], ['aegis', 180, -60]], X.x, X.y, Math.PI, true);
  for (const u of A) u.o = { t: 'hold' }; __tough(A, 4); window.__AL = A;
  for (const t of [A[0], AB[0]]) { t.crew = t.crewMax = 5000; }
  const N = __put(0, [['assimilator', -330, -230], ['assimilator', -360, -150], ['assimilator', -420, 60], ['assimilator', -380, 150], ['prism', -520, -60], ['prism', -540, 120], ['shard', -470, -300], ['shard', -470, 280]], X.x, X.y, 0);
  __tough(N, 25); window.__N = N; for (const u of N.slice(4)) u.o = { t: 'hold' };
  execCmd(g, { t: 'move', p: 0, u: [N[2].id, N[3].id], x: X.x - 140, y: X.y + 70 });
  __fwd(16); UI.speed = 0.55; window.__BW0 = null; __cineInit(); __hideClutter(); __hideBig(1); __norings(); __crystal(5.5, 0.1, 1900);
} ]), opt: { each: (i, n) => { if (i === 0) __holdRes(); __norings(); const g = UI.g, t = i / n, X = __X, N = __N, BW = __AL[0], BS = __AB[0], c = i / 30 - 0.3;
  if (i === __F(0.3)) execCmd(g, { t: 'board', p: 0, u: [N[0].id, N[1].id], e: BW.id });
  if (i === __F(2.4)) execCmd(g, { t: 'board', p: 0, u: [N[2].id, N[3].id], e: BS.id });
  /* Drohnenstrom bis zur Übernahme: die Crew wehrt sich, bis sie überwältigt ist */
  if (BW.owner !== 0 && BW.boarding > 0) { BW.boarding = Math.max(BW.boarding, 60); if (i % 2 === 0) __link(N[i % 4 < 2 ? 0 : 1], BW); }
  if (BS.owner !== 0 && BS.boarding > 0) { BS.boarding = Math.max(BS.boarding, 60); if (i % 2 === 0) __link(N[i % 4 < 2 ? 2 : 3], BS); }
  if (i === __F(2.2)) __take(BW, 1);
  if (i === __F(4.5)) { __take(BS, 1); window.__shk = 7; }
  if (i === __F(4.6)) for (const b of __AB.slice(1)) __take(b, 1);
  if (i === __F(5.4)) __kill(__AL[3]); if (i === __F(6.2)) __kill(__AL[2]);
  /* erst dicht am Kreuzer (Absorber im Vordergrund), dann Schwenk zur Basis, am Ende etwas zurück */
  const w = __ez(__cl((c - 2.3) / 1.4, 0, 1)), k = __ez(__cl((c - 4.9) / 2.0, 0, 1)), C1 = __BW0 || (window.__BW0 = { x: BW.x, y: BW.y });
  const a1 = 2.55 + 0.25 * t, p1 = [C1.x + Math.cos(a1) * 175, 30, C1.y + Math.sin(a1) * 175];
  const a2 = 2.25 + 0.2 * t, d2 = 290 + 90 * k, p2 = [BS.x + Math.cos(a2) * d2, 60 + 30 * k, BS.y + Math.sin(a2) * d2];
  __cam(__mix(p1, p2, w), __mix([C1.x, 14, C1.y], [BS.x - 50, 18, BS.y - 40], w), 40, 0.03 - 0.04 * w); } } });

/* n05r Resonanz: der Mars-Schwarm stürmt heran, die Superwaffe pulst – alle kleinen Schiffe gehören dem Nexus und drehen um */
S.push({ name: 'n05res', sec: 5.6, steps: startBare('expanse', 7, ['nexus', 'mars']).concat([kit, () => {
  const g = UI.g, cx = 1150, cy = 3300; window.__X = { x: cx, y: cy };
  const R = __stations(0, [['super', 650, -40, 3], ['relay', 560, 150, 2], ['base', 820, 120, 2]], cx, cy); R[0].charge = 1; window.__R = R;
  const NX = __putF(0, [['spire', 520, -150], ['facet', 600, 60], ['prism', 470, 40]], cx, cy, Math.PI); for (const u of NX) u.o = { t: 'hold' }; __tough(NX, 20);
  const SW = __put(1, [['wasp', 0, 0], ['wasp', -50, -70], ['wasp', -40, 80], ['needle', -110, -20], ['needle', -100, 130], ['wasp', -120, -140], ['hedgehog', -170, 40], ['needle', -180, -90],
    ['wasp', 30, -150], ['wasp', 20, 160], ['hedgehog', -220, 150], ['longshot', -250, -40], ['needle', -60, 230], ['wasp', -70, -230]], cx, cy, 0);
  const BIG = __put(1, [['olympus', -560, 0], ['hammer', -500, -170], ['hammer', -490, 180]], cx, cy, 0); __tough(BIG, 3); __tough(SW, 4);
  execCmd(g, { t: 'move', p: 1, u: SW.map(u => u.id), x: cx + 520, y: cy }); execCmd(g, { t: 'move', p: 1, u: BIG.map(u => u.id), x: cx + 200, y: cy });
  window.__SW = SW; window.__BIG = BIG; window.__CM = null; __fwd(14); UI.speed = 0.55; __cineInit(); __hideClutter(); __hideBig(1); __norings(); __crystal(4.75, 0.08, 1800);
} ]), opt: { each: (i, n) => { if (i === 0) __holdRes(); __norings(); const g = UI.g, t = i / n, R = __R[0], c = i / 30 - 0.3;
  if (i === __F(1.4)) { const L = __SW.filter(u => !u.dead), m = { x: L.reduce((s, u) => s + u.x, 0) / L.length, y: L.reduce((s, u) => s + u.y, 0) / L.length }; cmdSuper(g, 0, m.x, m.y); window.__shk = 9;
    for (const u of __SW) if (!u.dead && u.owner === 0) { ev(g, 'merge', { x: u.x, y: u.y, owner: 0, r: u.def.r * 1.2 }); ev(g, 'jump', { x: u.x, y: u.y, r: u.def.r * 1.6, owner: 0 }); } }
  /* Strahlen von der Resonanz zu jedem übernommenen Schiff, kurz nach dem Puls */
  if (c > 1.4 && c < 2.2 && i % 2 === 0) for (const u of __SW) if (!u.dead && u.owner === 0 && __rnd() < 0.5) __link(R, u);
  if (i === __F(2.0)) { const ids = __SW.filter(u => !u.dead && u.owner === 0).map(u => u.id); execCmd(g, { t: 'attack', p: 0, u: ids, e: __BIG[0].id }); }
  if (i === __F(3.6)) __kill(__BIG[1]); if (i === __F(4.5)) { __kill(__BIG[0]); window.__shk = 10; }
  /* Seitenblick, die Kamera fährt weich mit der Mitte des Schwarms */
  const L = __SW.filter(u => !u.dead), m = L.length ? { x: L.reduce((q, u) => q + u.x, 0) / L.length, y: L.reduce((q, u) => q + u.y, 0) / L.length } : __X;
  if (!window.__CM) window.__CM = { x: m.x, y: m.y }; const CM = __CM; CM.x += (m.x - CM.x) * 0.07; CM.y += (m.y - CM.y) * 0.07; const e = __ez(t);
  __cam([CM.x - 30, 34 - 8 * e, CM.y + 270 - 70 * e], [CM.x + 40, 12, CM.y - 30], 40, -0.03); } } });

/* n06 Das Tor öffnet sich: Licht flammt auf, die Nexus-Flotte springt Schiff um Schiff heraus und zerschlägt die Marslinie */
S.push({ name: 'n06gate', sec: 8.2, steps: startBare('twingates', 4, ['nexus', 'mars']).concat([kit, () => {
  const g = UI.g, gt = g.gates[3], pr = g.byId.get(gt.pair); window.__G = [gt, pr]; for (const x of [gt, pr]) { x.state = 'dead'; x.owner = -1; }
  const X = { x: gt.x, y: gt.y - 130 }; window.__X = X;
  /* [Typ, seitlich, voraus]: erscheinen in dieser Reihenfolge */
  window.__NL = [['facet', 0, 0], ['monolith', -190, -40], ['monolith', 200, -50], ['prism', -90, 70], ['prism', 110, 60], ['shard', -240, 110], ['shard', 250, 120], ['spire', -310, -110],
    ['spire', 320, -120], ['conduit', 0, -150], ['shard', 20, 150], ['bulwark', -380, -20], ['mirror', 150, -170], ['binder', -150, -180], ['wasp', 390, 30], ['wasp', -400, 60]];
  window.__N = [];
  const MZ = __putF(1, [['olympus', 0, 0], ['hammer', -150, 10], ['hammer', 160, 20], ['spear', -290, 30], ['spear', 300, 30], ['anvil', -70, -60], ['anvil', 80, -60], ['longshot', -220, -100], ['longshot', 230, -90], ['hedgehog', 20, 60]],
    X.x, X.y - 540, Math.PI / 2);
  __tough(MZ, 2.5); for (const u of MZ) u.o = { t: 'hold' }; window.__MZ = MZ;
  __fwd(10); UI.speed = 0.5; __cineInit(); __hideClutter(); __hideBig(1); __norings(); __lights(0.35); __crystal(4.55, 0.1, 1700);
} ]), opt: { each: (i, n) => { if (i === 0) __holdRes(); __norings(); const g = UI.g, t = i / n, [gt, pr] = __G, X = __X, c = i / 30 - 0.3;
  if (c < 0.4) gt.state = pr.state = 'dead';
  else if (c < 0.9) gt.state = pr.state = (i % 4 < 2) ? 'flicker' : 'dead';
  else if (gt.state !== 'active') { gt.state = pr.state = 'active'; gt.owner = pr.owner = 0; gt.mode = pr.mode = 'bridge'; ev(g, 'gateOn', { x: gt.x, y: gt.y, owner: 0, id: gt.id }); window.__shk = 7; }
  __NL.forEach(([id, dx, dy], k) => { if (i === __F(1.0 + k * 0.07)) { const u = __putF(0, [[id, dx, -dy]], X.x, X.y, -Math.PI / 2)[0]; __tough([u], 15);
    ev(g, 'jump', { x: u.x, y: u.y, r: u.def.r, owner: 0 }); execCmd(g, { t: 'move', am: 1, p: 0, u: [u.id], x: u.x, y: X.y - 330 }); __N.push(u); } });
  __lights(0.35 + 0.65 * __ez(__cl((c - 0.9) / 0.5, 0, 1)));
  if (i === __F(2.4) && __N[0]) { execCmd(g, { t: 'ab', p: 0, u: [__N[0].id], id: 'fcSync' }); window.__shk = 5; }
  [[3.0, 9], [3.8, 5], [4.6, 0], [5.6, 2], [6.4, 7]].forEach(([s, k]) => { if (i === __F(s)) { __kill(__MZ[k]); window.__shk = Math.max(window.__shk, k === 0 ? 10 : 4); } });
  if (i % 11 === 5 && c > 2) window.__shk = Math.max(window.__shk, 2);
  const e = __ez(t); __cam(__mix([gt.x + 50, 48, gt.y + 230], [gt.x + 130, 78, gt.y - 210], e), __mix([gt.x - 10, 0, gt.y - 300], [gt.x - 30, 10, gt.y - 700], e), 42, -0.03); } } });

/* n06d Die Basis hält: ein Angriff der Allianz läuft in die Kristallwachen und den Kernknoten, Schiff um Schiff zerspringt */
S.push({ name: 'n06defense', sec: 5.2, steps: startBare('expanse', 9, ['nexus', 'alliance']).concat([kit, () => {
  const g = UI.g, cx = 1200, cy = 3350, B = { x: cx + 300, y: cy }; window.__X = B;
  window.__B = __stations(0, [['base', 120, 0, 3], ['turret', -130, -170, 3], ['turret', -160, 20, 3], ['turret', -120, 210, 3], ['relay', 0, -330, 2], ['yard', 230, -220, 3], ['reactor', 260, 200, 2]], B.x, B.y);
  const D = __put(0, [['monolith', -40, 110], ['spire', -60, -80], ['prism', 20, 300]], B.x, B.y, Math.PI); for (const u of D) u.o = { t: 'hold' }; __tough(D, 20);
  const A = __put(1, [['bulwark', -620, 0], ['aegis', -600, -160], ['lancer', -520, 120], ['lancer', -540, -60], ['wren', -480, -220], ['wren', -470, 240], ['haven', -700, 170], ['wren', -500, 40], ['lancer', -650, -280]], B.x, B.y, 0);
  __tough(A, 2); execCmd(g, { t: 'move', am: 1, p: 1, u: A.map(u => u.id), x: B.x - 40, y: B.y }); window.__AL = A;
  __fwd(40); UI.speed = 0.5; __cineInit(); __hideClutter(); __norings(); __crystal(3.2, 0.1, 1900);
} ]), opt: { each: (i, n) => { if (i === 0) __holdRes(); __norings(); const t = i / n, B = __X;
  [[1.0, 4], [1.8, 2], [2.6, 0], [3.4, 5], [4.1, 3]].forEach(([s, k]) => { if (i === __F(s)) { __kill(__AL[k]); window.__shk = Math.max(window.__shk, k === 0 ? 9 : 4); } });
  if (i % 9 === 4) window.__shk = Math.max(window.__shk, 2);
  const e = __ez(t); __cam(__mix([B.x - 60, 30, B.y + 340], [B.x - 120, 44, B.y - 200], e), [B.x - 420 + 60 * e, 10, B.y + 10 - 40 * e], 40, 0.03); } } });

/* n07 Armada: die ganze Flotte mit den eingegliederten Schiffen der Allianz und des Mars, seitliche Fahrt, Zoom zurück */
S.push({ name: 'n07armada', sec: 8.2, steps: startBare('expanse', 7, ['nexus', 'alliance']).concat([kit, () => {
  const g = UI.g, cx = 900, cy = 3300;
  const A = __put(0, [['colossus', 0, 0], ['facet', 60, -170], ['facet', 50, 180], ['monolith', -150, -60], ['monolith', -150, 80], ['monolith', -60, -300], ['prism', 120, -60], ['prism', 120, 70],
    ['spire', -250, -200], ['spire', -250, 210], ['conduit', -300, 0], ['mirror', 160, -280], ['mirror', 150, 290], ['shard', 220, -150], ['shard', 230, 160], ['shard', 260, 0], ['lattice', -380, -120], ['lumen', -380, 130],
    ['bulwark', -100, 330], ['haven', -200, -380], ['hammer', -360, 330], ['olympus', -430, -300], ['wasp', 300, -230], ['wasp', 310, 240], ['needle', 280, 90], ['wren', 290, -80], ['assimilator', -460, 0], ['assimilator', -470, 220]], cx, cy, 0);
  execCmd(g, { t: 'move', p: 0, u: A.map(u => u.id), x: cx + 4000, y: cy }); window.__FL = A[0]; __pace(A[0], 22);
  __cineInit(); __hideClutter(); __norings(); __crystal(1.62, -0.04, 3000);
} ]), opt: { each: (i, n) => { if (i === 0) __holdRes(); __norings(); const t = i / n, m = __mid(0); if (!m) return; if (!window.__C0) window.__C0 = { x: m.x, y: m.y };
  const c = __C0, e = __ez(t), cx = c.x + (m.x - c.x) * 0.84 - 160 + t * 80;
  __cam([cx, 60 + 120 * e, m.y - 520 - 260 * e], [m.x + 40 - t * 30, 0, m.y + 40], 26 + 10 * e, 0.02); } } });

module.exports = S;
