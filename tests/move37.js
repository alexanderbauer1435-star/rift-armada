/* Fassung 37: Ausweichen, weichere Trennung, Jäger mit Hangar (Start, Heimflug, Landung, Nachladen), Ziel für Geschütztürme. */
const { loadSim } = require('./harness.js'); const X = loadSim();
let fail = 0; const ok = (c, m) => { console.log((c ? 'OK   ' : 'FAIL ') + m); if (!c) fail++; };
const mk = (f2 = 'mars') => { const g = X.createGame({ map: 'expanse', seed: 4, players: [{ faction: 'alliance', human: true }, { faction: f2, ai: 0 }] }); for (const q of g.players) q.nob = true; for (const u of g.ships.slice()) X.removeShip(g, u); X.stepGame(g, []); return g; };
const hyp = Math.hypot;
/* 1. Ausweichen: Kreuzer fährt auf ein stehendes Schlachtschiff zu und lenkt vorher zur Seite */
{
  const g = mk(), A = X.addShip(g, 'bulwark', 0, 2000, 2400, 0), B = X.addShip(g, 'archipelago', 0, 2300, 2402, 0);
  A.o = { t: 'move', x: 2700, y: 2400 }; A.path = null; B.o = { t: 'idle' };
  let minGap = 1e9, maxOff = 0, minEarly = 1e9;
  while (g.time < 14 && A.o.t !== 'idle') { X.stepGame(g, []); const d = hyp(A.x - B.x, A.y - B.y) - (A.def.r + B.def.r) * 0.9; minGap = Math.min(minGap, d); maxOff = Math.max(maxOff, Math.abs(A.y - 2400)); if (A.x < B.x - 60) minEarly = Math.min(minEarly, Math.abs(A.avo || 0) > 0.05 ? A.x : 1e9); }
  ok(maxOff > (A.def.r + B.def.r) * 0.6 && minEarly < B.x - 60, 'Kreuzer weicht vor dem Schlachtschiff aus (Seitenversatz ' + maxOff.toFixed(0) + ', Lenken ab x=' + (minEarly < 1e9 ? minEarly.toFixed(0) : '–') + ')');
  ok(A.o.t === 'idle' && hyp(A.x - 2700, A.y - 2400) < 40, 'und erreicht sein Ziel (' + g.time.toFixed(1) + ' s)');
  ok(minGap > -12, 'kaum Überlappung beim Vorbeifahren (' + minGap.toFixed(1) + ')');
}
/* 2. Weichere Trennung: dichter Pulk, größter Ruck je Runde kleiner als die halbe Überlappung */
{
  const g = mk(), us = []; for (let i = 0; i < 16; i++) us.push(X.addShip(g, 'bulwark', 0, 2400 + (i % 4) * 6, 2400 + ((i / 4) | 0) * 6, 0));
  let jump = 0; const last = us.map(u => [u.x, u.y]);
  for (let k = 0; k < 90; k++) { X.stepGame(g, []); us.forEach((u, i) => { if (k >= 8) jump = Math.max(jump, hyp(u.x - last[i][0], u.y - last[i][1])); last[i] = [u.x, u.y]; }); }
  let over = 0; for (let i = 0; i < us.length; i++) for (let j = i + 1; j < us.length; j++) over = Math.max(over, (us[i].def.r + us[j].def.r) * 0.9 - hyp(us[i].x - us[j].x, us[i].y - us[j].y));
  ok(jump < 6 && over < 6, 'Pulk löst sich ohne große Sprünge auf (größter Schritt nach 8 Runden ' + jump.toFixed(1) + ', Restüberlappung ' + over.toFixed(1) + ')');
}
/* 3. Jäger: ohne Gegner im Hangar, bei Gegnern Start einzeln, danach Heimflug und Landung */
{
  const g = mk(), C = X.addShip(g, 'haven', 0, 2400, 2400, 0); C.o = { t: 'idle' };
  while (g.time < 40) X.stepGame(g, []);
  const h = C.hangar, docked0 = h.dock || 0;
  ok(h.n === 0 && docked0 >= 5, 'Ohne Gegner bleiben die Jäger im Hangar (draußen ' + h.n + ', im Hangar ' + docked0 + ')');
  const E = X.addShip(g, 'hammer', 1, 2700, 2400, Math.PI); E.o = { t: 'idle' }; E.hull = E.hullMax = 1e6;
  let launches = [], t0 = g.time, firstOut = -1;
  while (g.time < t0 + 6) { X.stepGame(g, []); for (const e of g.ev) if (e.t === 'launch') launches.push(g.time); g.ev.length = 0; if (firstOut < 0 && h.n > 0) firstOut = g.time - t0; }
  const gaps = launches.slice(1).map((t, i) => t - launches[i]);
  ok(launches.length >= 5 && firstOut >= 0 && firstOut < 1.2 && Math.min(...gaps) >= 0.3, 'Feind in Reichweite: Jäger starten einzeln (' + launches.length + ' Starts, erster nach ' + firstOut.toFixed(2) + ' s, Abstand ≥ ' + Math.min(...gaps).toFixed(2) + ' s)');
  X.removeShip(g, E); let lands = 0; t0 = g.time;
  while (g.time < t0 + 25 && h.n > 0) { X.stepGame(g, []); for (const e of g.ev) if (e.t === 'land') lands++; g.ev.length = 0; }
  ok(h.n === 0 && lands >= 3 && (h.dock || 0) >= lands, 'Gegner weg: alle Überlebenden kehren zurück und landen (' + lands + ' Landungen in ' + (g.time - t0).toFixed(1) + ' s)');
  /* Nachladen nach 45 s Einsatz */
  const E2 = X.addShip(g, 'icehauler', 1, 2600, 2400, Math.PI);   /* unbewaffnet: Jäger überleben den ganzen Einsatz */ E2.o = { t: 'idle' }; E2.hull = E2.hullMax = 1e7; t0 = g.time; let rearm = 0;
  while (g.time < t0 + 60) { X.stepGame(g, []); for (const e of g.ev) if (e.t === 'land') rearm++; g.ev.length = 0; }
  ok(rearm >= 3, 'Nach dem Einsatz fliegen Jäger zum Nachladen heim (' + rearm + ' Landungen im Kampf)');
}
/* 4. Ziel für die Geschütztürme */
{
  const g = mk(), A = X.addShip(g, 'archipelago', 0, 2400, 2400, 0), E = X.addShip(g, 'hammer', 1, 2400, 2250, 0); E.hull = E.hullMax = 1e6;
  while (g.time < 4) X.stepGame(g, []);
  ok(A.aimId === E.id && g.time - A.fireT < 2, 'Schiff merkt sich das beschossene Ziel (aimId ' + A.aimId + ')');
}
/* 5. Gleicher Ablauf zweimal → gleiches Ergebnis */
{
  const run = () => { const g = X.createGame({ map: 'expanse', seed: 11, players: [{ faction: 'alliance', ai: 1 }, { faction: 'mars', ai: 1 }] }); while (g.time < 120) X.stepGame(g, []); return X.hashGame ? X.hashGame(g) : g.ships.map(u => u.x.toFixed(3) + u.y.toFixed(3)).join(); };
  ok(run() === run(), 'Zwei Läufe mit KI identisch');
}
console.log(fail ? fail + ' FAILS' : 'ALL OK'); process.exit(fail ? 1 : 0);
