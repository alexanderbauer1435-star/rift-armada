/* Allianz-Film Fassung 47 »Rift Armada – The Alliance«: neun Kinoszenen aus Sicht der Allianz, 1920×1080.
   SCENES=tools/promo47_scenes.js PREFIX=v- DPR=1.5 node tools/promo29.js build/rift-armada.html [szenen]
   Erzählung (Admiralin Ilya Voss spricht): Wracks des Imperiums am toten Tor, eine Kolonie im Dunkeln → der Konvoi, der
   alles teilt, die Schildkuppel → die Archipelago → das Tor öffnet sich, die Brood läuft gegen den Schildwall → Schilde
   gegen die Railguns des Mars → Träger setzen Jäger aus → das Exodus-Tor wirft die Flotte vor eine belagerte Kolonie →
   die Schlacht → die Flotte vor Haven.
   Wie Fassung 46: Kamera dicht über den Schiffen, in jedem Bild bewegt (opt.each); Zeiten in Clip-Sekunden (Schnitt
   beginnt bei 0,3 s der Aufnahme): __F(c) = Bildnummer. Die Allianz behält ihre Schilde (u.__nd, siehe promo29 __tick). */
const { startBare } = require('./promo_cine.js');
const S = [];

const kit = () => { const g = UI.g;
  /* Auflösung festhalten: sonst regelt das Spiel bei langsamen Bildern stufenweise herunter (Fassung 46) */
  window.__holdRes = () => { try { SET.hold = true; RA3D.setGfx({ hold: true }); RA3D.setAuto(false); } catch (e) { /* ohne 3D egal */ } };
  __holdRes();
  window.__F = c => Math.round((c + 0.3) * 30);
  window.__cl = (x, a, b) => Math.max(a, Math.min(b, x));
  /* Haven, die Hauptwelt der Charta: Ozeane und Wolkenbänder */
  window.__haven = (dir, el, r, rel) => __planet({ dir, el, d: 9000, r: r || 2400, c1: '#4a90d9', c2: '#071530', c3: '#eef6ff', rel: rel === undefined ? 1.5 : rel, band: 70, spots: 30, tilt: 0.3 });
  /* Schiffe mit Weltversatz (nicht gedreht) und Blickrichtung; __putS behält die Schilde (die Kinoaufnahme nullt sie sonst) */
  window.__putS = (o, list, x, y, face) => { const A = __put(o, list, x, y, 0, true); for (const u of A) { u.ang = face || 0; u.__nd = 1; } return A; };
  window.__putF = (o, list, x, y, face) => { const A = __put(o, list, x, y, 0); for (const u of A) u.ang = face || 0; return A; };
  /* Stationen: [Rolle, dx, dy, Stufe]; zäh, Schilde doppelt */
  window.__stations = (o, list, x, y) => { const B = list.map(([role, dx, dy, lv]) => { const b = addBldg(g, role, o, x + dx, y + dy, true); b.lv = lv || 1; const L = lvOf(b);
    b.hullMax = (L.hull || b.hullMax) * 20; b.hull = b.hullMax; b.shieldMax = (L.shield || 0) * 2; b.shield = b.shieldMax; b.wcd = (L.wpn || []).map(() => 0); return b; }); recalcPower(g, o); return B; };
  /* Schildwall: Emitter bei (x,y), Feld zum Anker (Turm oder Emitter); sehr stark, er soll halten */
  window.__wall = (o, x, y, anc) => { const w = addBldg(g, 'wall', o, x, y, true); w.link = anc.id; w.fhpMax = lvOf(w).field * 25; w.fhp = w.fhpMax; w.fdown = 0;
    w.hullMax *= 20; w.hull = w.hullMax; g.wallDirty = 1; recalcPower(g, o); return w; };
  window.__dark = arr => { for (const u of arr) { makeDerelict(g, u); u.dormant = 0; u.derT = g.time + 1e5; } };
  /* Träger mit vollem Hangar: die Jäger starten, sobald Feinde nahe sind */
  window.__hot = arr => { for (const u of arr) if (u.hangar) { u.hangar.dock = 6; u.hangar.rdy = 0; } };
  /* lockere Wolke (Brood), große Schiffe nach innen */
  window.__mass = (o, x, y, rx, ry, list, face) => list.map(id => { const big = SHIPS[id].cls === 'l', f = big ? 0.4 : 1, a = __rnd() * Math.PI * 2, r = Math.sqrt(__rnd()) * f;
    return addShip(g, id, o, x + Math.cos(a) * r * rx, y + Math.sin(a) * r * ry, (face === undefined ? Math.PI : face) + (__rnd() - 0.5) * 0.4); });
  window.__midOf = arr => { const L = arr.filter(u => u && !u.dead); if (!L.length) return null; return { x: L.reduce((s, u) => s + u.x, 0) / L.length, y: L.reduce((s, u) => s + u.y, 0) / L.length }; };
  window.__ids = arr => arr.filter(u => u && !u.dead).map(u => u.id);
};

/* a01 Dunkelheit: Wracks des Imperiums treiben am toten Tor; Fahrt an ihnen vorbei auf eine Kolonie zu, die als einzige noch Licht hat */
S.push({ name: 'a01dark', sec: 8.2, steps: startBare('twingates', 4, ['alliance', 'legion']).concat([kit, () => {
  const g = UI.g, gt = g.gates[3], pr = g.byId.get(gt.pair); window.__G = [gt, pr]; for (const x of [gt, pr]) { x.state = 'dead'; x.owner = -1; }
  const C = { x: gt.x - 780, y: gt.y + 60 }; window.__C = C;
  const Wk = __putF(1, [['basilica', -230, -70], ['paladin', -120, 120], ['zealot', -340, 170], ['bastion', -420, -160], ['herald', -150, -220], ['templar', -470, 40], ['zealot', -60, 30], ['sanctum', -300, 300]], gt.x, gt.y, 2.6);
  __dark(Wk); Wk.forEach((u, k) => { u.ang += k * 0.7; });
  __stations(0, [['base', 0, 0, 1], ['reactor', -150, 130, 1], ['refinery', 130, -140, 1], ['shield', 150, 110, 1], ['yard', -170, -140, 1]], C.x, C.y);
  const H = __putS(0, [['hauler', 100, -40], ['hauler', -40, 200], ['pathfinder', 220, 10]], C.x, C.y, 0);
  execCmd(g, { t: 'move', p: 0, u: [H[0].id], x: C.x + 160, y: C.y - 260 }); execCmd(g, { t: 'move', p: 0, u: [H[1].id], x: C.x - 220, y: C.y + 260 });
  __fwd(10); UI.speed = 0.6; __cineInit(); __hideClutter(); __hideBig(1); __lights(0.3); __haven(3.25, 0.05, 2300, 2.7);
} ]), opt: { each: (i, n) => { if (i === 0) __holdRes(); __norings(); const t = i / n, e = __ez(t), [gt, pr] = __G, C = __C; gt.state = pr.state = 'dead';
  const p = __mix([gt.x - 60, 24, gt.y + 120], [C.x + 370, 100, C.y + 240], e), q = __mix([gt.x - 330, 14, gt.y + 10], [C.x, 8, C.y], __ez(__cl(t * 1.2, 0, 1)));
  __cam(p, q, 40, 0.02 - 0.035 * e); } } });

/* a02 Teilen: der Konvoi zieht vorbei, Heiler flicken, Wespen der Brood stoßen herab – die Aegis spannt die Schildkuppel über alle */
S.push({ name: 'a02share', sec: 7.6, steps: startBare('expanse', 7, ['alliance', 'brood']).concat([kit, () => {
  const g = UI.g, cx = 900, cy = 3300;
  const A = __putS(0, [['hauler', 0, -40], ['hauler', -60, 50], ['hauler', 60, 60], ['hauler', -10, 140], ['aegis', 40, 10], ['mender', -120, -40], ['mender', 120, 130],
    ['bulwark', 150, -110], ['bulwark', -150, 160], ['lancer', 230, 30], ['lancer', -230, -20], ['wren', 260, -160], ['wren', 220, 220], ['wren', -250, 210]], cx, cy, 0);
  __tough(A, 15); for (const k of [0, 2, 9, 12]) A[k].hull = A[k].hullMax * 0.55;
  execCmd(g, { t: 'move', p: 0, u: __ids(A), x: cx + 4000, y: cy }); window.__A = A; __pace(A[4], 26);
  const B = __putF(1, [['swarm', 420, -430], ['swarm', 480, -470], ['leech', 380, -500], ['swarm', 540, -420], ['leech', 450, -540], ['swarm', 600, -480]], cx, cy, 2.4);
  execCmd(g, { t: 'move', am: 1, p: 1, u: __ids(B), x: cx + 520, y: cy }); window.__B = B;
  window.__C0 = null; __cineInit(); __hideClutter(); __hideBig(1); __haven(4.71, 0.08, 2500);
} ]), opt: { each: (i, n) => { if (i === 0) __holdRes(); __norings(); const g = UI.g, t = i / n, m = __midOf(__A); if (!m) return;
  if (i === __F(3.5)) { execCmd(g, { t: 'ab', p: 0, u: [__A[4].id], id: 'dome' }); window.__shk = 3; }
  [[4.6, 0], [5.3, 2], [6.0, 3], [6.6, 5]].forEach(([s, k]) => { if (i === __F(s)) __kill(__B[k]); });
  if (!window.__C0) window.__C0 = { x: m.x, y: m.y }; const c = __C0, e = __ez(t), x = c.x + (m.x - c.x) * 0.86 - 130 + t * 110;
  __cam([x, 26 + 18 * e, m.y + 240 - 50 * e], [m.x + 40, 8, m.y - 10], 34, 0.02); } } });

/* a03 Die Admiralin: die Archipelago frontal, flach, Teleobjektiv vor Haven, Geleitschiffe ziehen vorbei; Zoom hinein */
S.push({ name: 'a03voss', sec: 8.2, steps: startBare('expanse', 7, ['alliance', 'brood']).concat([kit, () => {
  const g = UI.g, cx = 1300, cy = 3300, F = __putS(0, [['archipelago', 0, 0]], cx, cy, 0)[0];
  const E = __putS(0, [['bulwark', -90, -150], ['bulwark', -90, 150], ['wren', 40, -240], ['wren', 20, 250], ['lancer', -220, -70], ['lancer', -230, 90]], cx, cy, 0);
  execCmd(g, { t: 'move', p: 0, u: [F.id], x: cx + 3000, y: cy }); execCmd(g, { t: 'move', p: 0, u: __ids(E), x: cx + 3000, y: cy });
  window.__FL = F; __pace(F, 15); __cineInit(); __hideClutter(); __hideBig(1); __lights(0.9); __haven(3.14, 0.07, 2600);
} ]), opt: { each: (i, n) => { if (i === 0) __holdRes(); __norings(); const f = __FL, t = i / n, e = __ez(t);
  __cam([f.x + 340 - 190 * e, 5 + 5 * t, f.y + 70 - 110 * e], [f.x, 15, f.y], 26 - 7 * e, -0.025 + 0.03 * e); } } });

/* a04 Belagerung: das Tor flackert und flammt auf, die Brood stürmt gegen den Schildwall zwischen den Lanzentürmen */
S.push({ name: 'a04siege', sec: 8.2, steps: startBare('twingates', 4, ['alliance', 'brood']).concat([kit, () => {
  const g = UI.g, gt = g.gates[3], pr = g.byId.get(gt.pair); window.__G = [gt, pr]; for (const x of [gt, pr]) { x.state = 'dead'; x.owner = -1; }
  const WX = gt.x - 520, Y = gt.y; window.__WX = WX;
  const T = __stations(0, [['turret', 0, -440, 3], ['turret', 0, 440, 3], ['turret', -70, 0, 3], ['base', -400, 40, 3], ['shield', -240, -130, 2], ['reactor', -430, -200, 3], ['yard', -320, 230, 2]], WX, Y);
  const E1 = __wall(0, WX, Y - 80, T[0]), E2 = __wall(0, WX, Y + 80, E1); __wall(0, WX, Y + 100, T[1]);
  const D = __putS(0, [['bulwark', -140, -120], ['aegis', -150, 110], ['lancer', -200, -260], ['lancer', -210, 280]], WX, Y, 0); for (const u of D) u.o = { t: 'hold' }; __tough(D, 20);
  const B = __mass(1, gt.x - 120, Y, 150, 280, ['leviathan', 'behemoth', 'acidmaw', 'acidmaw', 'plaguebearer', 'ravager', 'ravager', 'ravager', 'ravager', 'ravager', 'spitter', 'spitter', 'spitter', 'spitter',
    'leech', 'leech', 'leech', 'swarm', 'swarm', 'swarm', 'swarm', 'swarm', 'swarm', 'boomer', 'larva', 'larva'], Math.PI);
  for (const u of B) u.o = { t: 'hold' }; __tough(B, 2.5); window.__B = B;
  __fwd(10); UI.speed = 0.55; __cineInit(); __hideClutter(); __hideBig(1); __lights(0.35); __haven(0.05, 0.1, 2000);
} ]), opt: { each: (i, n) => { if (i === 0) __holdRes(); __norings(); const g = UI.g, t = i / n, [gt, pr] = __G, WX = __WX, Y = gt.y, c = i / 30 - 0.3;
  if (c < 0.3) gt.state = pr.state = 'dead';
  else if (c < 0.9) gt.state = pr.state = (i % 4 < 2) ? 'flicker' : 'dead';
  else if (gt.state !== 'active') { gt.state = pr.state = 'active'; gt.owner = pr.owner = 1; gt.mode = pr.mode = 'bridge'; ev(g, 'gateOn', { x: gt.x, y: gt.y, owner: 1, id: gt.id }); window.__shk = 6;
    execCmd(g, { t: 'move', am: 1, p: 1, u: __ids(__B), x: WX + 40, y: Y }); }
  __lights(0.35 + 0.65 * __ez(__cl((c - 0.9) / 0.6, 0, 1)));
  [[4.4, 10], [5.2, 5], [6.0, 17], [6.8, 11]].forEach(([s, k]) => { if (i === __F(s)) __kill(__B[k]); });
  if (i % 10 === 4 && c > 2.5) window.__shk = Math.max(window.__shk, 2);
  const e = __ez(t); __cam(__mix([WX - 330, 150, Y + 290], [WX - 150, 44, Y - 140], e), __mix([gt.x + 40, 0, Y], [WX + 150, 14, Y - 20], __ez(__cl((t - 0.3) / 0.6, 0, 1))), 42, 0.02); } } });

/* a05 Schilde hoch: die Railguns des Mars schlagen in die Linie der Allianz, die Kuppeln flammen auf; »Formation halten« */
S.push({ name: 'a05shields', sec: 7.6, steps: startBare('expanse', 9, ['alliance', 'mars']).concat([kit, () => {
  const g = UI.g, cx = 1200, cy = 3350; window.__X = { x: cx, y: cy };
  const A = __putS(0, [['archipelago', 0, 0], ['aegis', 40, -130], ['aegis', 30, 140], ['bulwark', 80, -250], ['bulwark', 70, 260], ['bulwark', 90, 10], ['lancer', -60, -330], ['lancer', -70, 350], ['mender', -120, 60], ['reckoning', -40, -190]], cx, cy, 0);
  __tough(A, 20); for (const u of A) u.o = { t: 'hold' }; window.__A = A;
  const M = __putF(1, [['olympus', 440, 0], ['hammer', 410, -150], ['hammer', 420, 160], ['spear', 390, -290], ['spear', 400, 300], ['longshot', 490, -80], ['longshot', 500, 90], ['anvil', 450, -220], ['anvil', 450, 230], ['hedgehog', 380, 40]], cx, cy, Math.PI);
  __tough(M, 2.2); for (const u of M) u.o = { t: 'hold' }; window.__M = M;
  __fwd(30); UI.speed = 0.5; __cineInit(); __hideClutter(); __hideBig(1); __haven(5.75, 0.1, 2000);
} ]), opt: { each: (i, n) => { if (i === 0) __holdRes(); const g = UI.g, t = i / n, X = __X, A = __A;
  if (i === __F(1.0)) { execCmd(g, { t: 'ab', p: 0, u: [A[1].id, A[2].id], id: 'dome' }); window.__shk = 4; }
  if (i === __F(4.0)) { execCmd(g, { t: 'ab', p: 0, u: [A[0].id], id: 'fcHold' }); window.__shk = 5; }
  [[4.8, 3], [5.6, 7], [6.4, 1]].forEach(([s, k]) => { if (i === __F(s)) { __kill(__M[k]); window.__shk = Math.max(window.__shk, 4); } });
  if (i % 9 === 4) window.__shk = Math.max(window.__shk, 1.5);
  const e = __ez(t); __cam(__mix([X.x - 170, 34, X.y + 120], [X.x - 90, 40, X.y + 240], e), __mix([X.x + 80, 14, X.y - 40], [X.x + 130, 14, X.y + 50], e), 40, -0.02); } } });

/* a06 Träger: zwei Haven setzen ihre Jäger aus, die Staffeln jagen an der Kamera vorbei in den Schwarm */
S.push({ name: 'a06carrier', sec: 5.6, steps: startBare('expanse', 7, ['alliance', 'brood']).concat([kit, () => {
  const g = UI.g, cx = __cx, cy = __cy; window.__X = { x: cx, y: cy };
  const H = __putS(0, [['haven', 0, 0], ['haven', -60, 190]], cx, cy, 0); __hot(H); for (const u of H) u.o = { t: 'hold' }; __tough(H, 20); window.__H = H;
  const E = __putS(0, [['bulwark', 130, -120], ['lancer', 170, 90], ['wren', 210, 270], ['aegis', 90, 330]], cx, cy, 0); for (const u of E) u.o = { t: 'hold' }; __tough(E, 20);
  const B = __mass(1, cx + 520, cy + 70, 120, 230, ['ravager', 'ravager', 'swarm', 'swarm', 'swarm', 'swarm', 'spitter', 'spitter', 'leech', 'leech', 'acidmaw', 'boomer', 'swarm', 'swarm', 'ravager'], Math.PI);
  execCmd(g, { t: 'move', am: 1, p: 1, u: __ids(B), x: cx + 100, y: cy + 60 }); __tough(B, 2.5); window.__B = B;
  __fwd(6); UI.speed = 0.55; __cineInit(); __hideClutter(); __hideBig(1); __haven(6.1, 0.1, 1900);
} ]), opt: { each: (i, n) => { if (i === 0) __holdRes(); __norings(); const t = i / n, H = __H[0], e = __ez(t);
  [[2.0, 0], [2.8, 6], [3.6, 10], [4.4, 1]].forEach(([s, k]) => { if (i === __F(s)) { __kill(__B[k]); window.__shk = Math.max(window.__shk, 4); } });
  __cam(__mix([H.x - 115, 24, H.y + 42], [H.x - 20, 34, H.y + 80], e), __mix([H.x + 300, 6, H.y + 10], [H.x + 420, 8, H.y + 30], e), 44, 0.03); } } });

/* a07 Exodus: die Brood fällt über eine Kolonie her – das Exodus-Tor wirft die ganze Flotte mitten hinein */
S.push({ name: 'a07exodus', sec: 8.2, steps: startBare('expanse', 9, ['alliance', 'brood']).concat([kit, () => {
  const g = UI.g, cx = 1900, cy = 3350; window.__X = { x: cx, y: cy };
  __stations(0, [['base', 0, 0, 1], ['turret', 110, -150, 2], ['turret', 120, 160, 2], ['refinery', -150, -90, 1], ['reactor', -160, 120, 1]], cx, cy);
  const SX = __stations(0, [['super', -1300, 0, 3]], cx, cy)[0]; SX.charge = 1;
  const FL = __putS(0, [['archipelago', -1300, 120], ['bulwark', -1240, -60], ['bulwark', -1380, -110], ['aegis', -1220, 200], ['lancer', -1200, 60], ['lancer', -1350, 260], ['haven', -1430, 40],
    ['wren', -1180, -150], ['wren', -1260, -220], ['mender', -1400, -200], ['reckoning', -1180, 260]], cx, cy, 0);
  __tough(FL, 15); __hot(FL); for (const u of FL) u.o = { t: 'hold' }; window.__FLT = FL;
  const B = __mass(1, cx + 540, cy, 160, 280, ['acidmaw', 'acidmaw', 'ravager', 'ravager', 'ravager', 'ravager', 'spitter', 'spitter', 'spitter', 'leech', 'leech', 'swarm', 'swarm', 'swarm', 'swarm', 'swarm', 'boomer', 'plaguebearer', 'behemoth'], Math.PI);
  execCmd(g, { t: 'move', am: 1, p: 1, u: __ids(B), x: cx + 40, y: cy }); __tough(B, 2); window.__B = B;
  __fwd(10); UI.speed = 0.55; __cineInit(); __hideClutter(); __hideBig(1); __haven(5.6, 0.1, 1900);
} ]), opt: { each: (i, n) => { if (i === 0) __holdRes(); __norings(); const g = UI.g, t = i / n, X = __X;
  if (i === __F(1.3)) { cmdSuper(g, 0, X.x + 250, X.y); window.__shk = 8; }
  if (i === __F(1.9)) execCmd(g, { t: 'move', am: 1, p: 0, u: __ids(__FLT), x: X.x + 460, y: X.y });
  [[3.2, 11], [4.0, 4], [4.8, 18], [5.6, 0], [6.4, 6]].forEach(([s, k]) => { if (i === __F(s)) { __kill(__B[k]); window.__shk = Math.max(window.__shk, k === 18 ? 9 : 4); } });
  const e = __ez(t); __cam(__mix([X.x - 120, 40, X.y + 300], [X.x + 20, 52, X.y + 250], e), __mix([X.x + 280, 12, X.y], [X.x + 360, 12, X.y - 10], e), 42, 0.02); } } });

/* a08 Die Schlacht: die Linie der Allianz gegen die schweren Formen der Brood, Leviathan und Behemoth brechen; seitliche Fahrt */
S.push({ name: 'a08battle', sec: 5.2, steps: startBare('expanse', 9, ['alliance', 'brood']).concat([kit, () => {
  const g = UI.g, cx = 1200, cy = 3350; window.__X = { x: cx, y: cy };
  const A = __putS(0, [['archipelago', 0, 0], ['haven', -130, 210], ['bulwark', 60, -150], ['bulwark', 70, 170], ['aegis', 40, 330], ['lancer', 120, -290], ['lancer', 110, 60], ['wren', 160, -50], ['wren', 170, 240], ['reckoning', 30, -330]], cx, cy, 0);
  __tough(A, 15); __hot(A); for (const u of A) u.o = { t: 'hold' }; window.__A = A;
  const B = __putF(1, [['leviathan', 480, 0], ['behemoth', 520, -210], ['broodmother', 500, 220], ['acidmaw', 420, -90], ['acidmaw', 430, 110], ['ravager', 380, -260], ['ravager', 390, 270], ['spitter', 400, 0], ['swarm', 360, -150], ['swarm', 350, 160]], cx, cy, Math.PI);
  __tough(B, 2.5); execCmd(g, { t: 'move', am: 1, p: 1, u: __ids(B), x: cx + 160, y: cy }); window.__B = B;
  __fwd(30); UI.speed = 0.5; __cineInit(); __hideClutter(); __hideBig(1); __haven(6.2, 0.1, 2000);
} ]), opt: { each: (i, n) => { if (i === 0) __holdRes(); __norings(); const g = UI.g, t = i / n, X = __X;
  if (i === __F(0.3)) execCmd(g, { t: 'ab', p: 0, u: [__A[4].id], id: 'dome' });
  [[1.2, 5], [2.2, 1], [2.8, 3], [3.6, 0], [4.3, 7]].forEach(([s, k]) => { if (i === __F(s)) { __kill(__B[k]); window.__shk = Math.max(window.__shk, k <= 1 ? 10 : 4); } });
  if (i % 9 === 4) window.__shk = Math.max(window.__shk, 1.5);
  const e = __ez(t); __cam([X.x - 120, 36, X.y + 360 - 520 * e], [X.x + 330, 12, X.y + 200 - 380 * e], 40, 0.03); } } });

/* a09 Die Allianz: die ganze Flotte vor Haven, seitliche Fahrt mit Teleobjektiv, Zoom zurück */
S.push({ name: 'a09fleet', sec: 8.2, steps: startBare('expanse', 7, ['alliance', 'brood']).concat([kit, () => {
  const g = UI.g, cx = 900, cy = 3300;
  const A = __putS(0, [['archipelago', 0, 0], ['haven', -160, -160], ['haven', -170, 170], ['bulwark', 80, -110], ['bulwark', 80, 120], ['bulwark', -60, -300], ['bulwark', -60, 310], ['aegis', -260, 0], ['aegis', 150, 0],
    ['lancer', 180, -230], ['lancer', 190, 240], ['lancer', -320, -200], ['lancer', -330, 210], ['wren', 260, -90], ['wren', 270, 100], ['wren', 300, -330], ['wren', 300, 340], ['mender', -380, -60], ['mender', -390, 80],
    ['envoy', -460, 0], ['beacon', 330, 0], ['tripwire', -440, -260], ['catapult', -450, 270], ['reckoning', -230, -380], ['reckoning', -240, 390]], cx, cy, 0);
  execCmd(g, { t: 'move', p: 0, u: __ids(A), x: cx + 4000, y: cy }); window.__A = A; window.__C0 = null; __pace(A[0], 22);
  __cineInit(); __hideClutter(); __hideBig(1); __haven(1.78, -0.02, 2600);
} ]), opt: { each: (i, n) => { if (i === 0) __holdRes(); __norings(); const t = i / n, m = __midOf(__A); if (!m) return; if (!window.__C0) window.__C0 = { x: m.x, y: m.y };
  const c = __C0, e = __ez(t), x = c.x + (m.x - c.x) * 0.84 - 160 + t * 80;
  __cam([x, 60 + 120 * e, m.y - 520 - 260 * e], [m.x + 40 - t * 30, 0, m.y + 40], 26 + 10 * e, 0.02); } } });

module.exports = S;
