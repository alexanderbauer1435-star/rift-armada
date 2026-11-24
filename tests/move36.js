/* Fassung 36: Trägheit großer Schiffe. Mittlere und große Schiffe bauen die Drehrate auf und ab (kein Sprung der
   Drehrate, kein Überschießen), schwere kommen langsamer in Fahrt, kleine und Jäger drehen wie bisher sofort.
   Dazu: Schiffe erreichen ihr Ziel weiterhin, und der Tordurchflug meldet Kurs und Fahrt für die Darstellung. */
const { loadSim } = require('./harness.js'); const X = loadSim();
let fail = 0; const ok = (c, m) => { console.log((c ? 'OK   ' : 'FAIL ') + m); if (!c) fail++; };
const mk = () => { const g = X.createGame({ map: 'expanse', seed: 4, players: [{ faction: 'alliance', human: true }, { faction: 'mars', ai: 0 }] }); for (const q of g.players) q.nob = true; return g; };
const angDiff = (a, b) => { let d = (a - b) % (2 * Math.PI); if (d > Math.PI) d -= 2 * Math.PI; if (d < -Math.PI) d += 2 * Math.PI; return d; };
/* Wende um 150°: Drehrate je Schritt aufzeichnen */
function turnTrace(id) {
  const g = mk(), u = X.addShip(g, id, 0, 2400, 2400, 0); u.v = u.def.speed * 0.6;
  u.o = { t: 'move', x: 2400 + Math.cos(2.6) * 900, y: 2400 + Math.sin(2.6) * 900 }; u.path = null;
  const rates = []; let prev = u.ang, maxJump = 0, lastRate = 0, t = 0, arrived = -1;
  while (t < 40) { X.stepGame(g, []); t = g.time; const r = angDiff(u.ang, prev) / X.STEP; prev = u.ang; rates.push(r); maxJump = Math.max(maxJump, Math.abs(r - lastRate)); lastRate = r; if (arrived < 0 && u.o.t === 'idle') arrived = t; }
  const peak = Math.max(...rates.map(Math.abs)), first = rates.slice(0, 3).map(r => Math.abs(r));
  return { def: u.def, peak, maxJump, first, arrived, rates };
}
const L = turnTrace('archipelago'), M = turnTrace('bulwark'), S = turnTrace('wren');
ok(L.first[0] < L.peak * 0.2, 'Großes Schiff dreht langsam an: erster Schritt ' + L.first[0].toFixed(3) + ' rad/s, Höchstwert ' + L.peak.toFixed(2));
ok(L.maxJump * X.STEP <= L.def.turn * 1.6 * X.STEP * X.STEP * 1.05 + 1e-6 || L.maxJump < 0.06, 'Großes Schiff: Drehrate ändert sich je Schritt höchstens ' + L.maxJump.toFixed(3) + ' rad/s');
ok(M.first[0] < M.peak * 0.4 && M.maxJump < 0.2, 'Mittleres Schiff dreht weich an (' + M.first[0].toFixed(3) + ' → ' + M.peak.toFixed(2) + ' rad/s)');
ok(S.first[0] > S.peak * 0.8, 'Kleines Schiff dreht wie bisher sofort (' + S.first[0].toFixed(2) + ' rad/s)');
ok(L.arrived > 0 && M.arrived > 0 && S.arrived > 0, 'Alle erreichen das Ziel (groß ' + L.arrived.toFixed(1) + ' s, mittel ' + M.arrived.toFixed(1) + ' s, klein ' + S.arrived.toFixed(1) + ' s)');
/* kein Überschießen beim Ausrichten im Stand (face) */
{
  const g = mk(), u = X.addShip(g, 'olympus', 0, 2400, 2400, 0), want = 1.5; let over = 0, t = 0;
  while (t < 8) { X.ctx.face(u, want, X.STEP); t += X.STEP; over = Math.max(over, angDiff(u.ang, want)); }
  ok(over < 0.01 && Math.abs(angDiff(u.ang, want)) < 1e-6 && Math.abs(u.av) < 1e-6, 'Ausrichten im Stand ohne Überschießen (' + over.toFixed(4) + ' rad), am Ende Drehrate 0');
}
/* schweres Anfahren: nach 1 s ist das große Schiff langsamer als mit vollem Schub */
{
  const g = mk(), u = X.addShip(g, 'archipelago', 0, 2400, 2400, 0); u.o = { t: 'move', x: 3600, y: 2400 }; u.path = null;
  while (g.time < 1) X.stepGame(g, []);
  ok(u.v > 5 && u.v < u.def.accel * 0.95, 'Schweres Anfahren: nach 1 s ' + u.v.toFixed(1) + ' (voller Schub wären ' + u.def.accel + ')');
}
/* Tordurchflug: Ereignisse mit Kurs und Fahrt */
{
  const g = X.createGame({ map: 'twingates', seed: 4, players: [{ faction: 'alliance', human: true }, { faction: 'mars', ai: 0 }] }); for (const q of g.players) q.nob = true;
  const gt = g.gates[0], pr = g.byId.get(gt.pair); for (const x of [gt, pr]) { x.state = 'active'; x.owner = 0; x.mode = 'bridge'; }
  const u = X.addShip(g, 'bulwark', 0, gt.x - 200, gt.y, 0); u.o = { t: 'move', x: gt.x + 10, y: gt.y }; u.path = null;
  let ev = []; while (g.time < 20 && !ev.length) { X.stepGame(g, []); ev = g.ev.filter(e => e.t === 'jump' && e.gate); g.ev.length = 0; }
  const a = ev.find(e => e.from), b = ev.find(e => !e.from);
  ok(a && b && typeof a.ang === 'number' && a.v > 0 && b.ang !== undefined && a.id === u.id, 'Tordurchflug meldet Eintritt (Kurs ' + (a && a.ang.toFixed(2)) + ', Fahrt ' + (a && a.v.toFixed(0)) + ') und Austritt');
}
console.log(fail ? fail + ' FAILS' : 'ALL OK'); process.exit(fail ? 1 : 0);
