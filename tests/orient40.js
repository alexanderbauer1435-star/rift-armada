/* Fassung 40: Bewegungsbefehl mit Blickrichtung (fa) – Formation quer zur befohlenen Richtung, nach der Ankunft schauen
   alle Schiffe dorthin; ohne fa wie bisher; Wiederholbarkeit. */
const { loadSim } = require('./harness.js'); const X = loadSim();
let fail = 0; const ok = (c, m) => { console.log((c ? 'OK   ' : 'FAIL ') + m); if (!c) fail++; };
const mk = () => { const g = X.createGame({ map: 'expanse', seed: 4, players: [{ faction: 'alliance', human: true }, { faction: 'mars', ai: 0 }] }); for (const q of g.players) q.nob = true; for (const u of g.ships.slice()) X.removeShip(g, u); X.stepGame(g, []); return g; };
const ad = (a, b) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));
/* 1. Formation nach Süden ausrichten, obwohl der Weg nach Osten führt */
{
  const g = mk(), us = []; for (let i = 0; i < 6; i++) us.push(X.addShip(g, i < 2 ? 'bulwark' : 'lancer', 0, 1800 + (i % 3) * 40, 2300 + ((i / 3) | 0) * 40, 0));
  const fa = Math.PI / 2;
  const r = X.execCmd(g, { t: 'move', p: 0, u: us.map(u => u.id), x: 2400, y: 2300, form: 'line', fa });
  ok(!r && us.every(u => u.o.fa === fa), 'Befehl angenommen, Blickrichtung je Schiff gemerkt');
  /* Linie quer zur Blickrichtung: Plätze liegen auf einer Ost-West-Linie (gleiches y) */
  const ys = us.map(u => u.o.y), xs = us.map(u => u.o.x);
  ok(Math.max(...ys) - Math.min(...ys) < 5 && Math.max(...xs) - Math.min(...xs) > 100, 'Linie steht quer zur Blickrichtung (Breite ' + (Math.max(...xs) - Math.min(...xs)).toFixed(0) + ')');
  for (let t = 0; t < 30 * 25; t++) X.stepGame(g, []);
  const errs = us.map(u => ad(u.ang, fa));
  ok(us.every(u => u.o.t === 'idle') && Math.max(...errs) < 0.12, 'Nach der Ankunft schauen alle nach Süden (größte Abweichung ' + Math.max(...errs).toFixed(3) + ' rad)');
  /* Ein neuer Befehl ohne fa löscht die Blickrichtung */
  X.execCmd(g, { t: 'move', p: 0, u: us.map(u => u.id), x: 2000, y: 2300, form: 'line' });
  ok(us.every(u => u.o.fa === undefined), 'Befehl ohne Ausrichtung: keine Blickrichtung');
  ok(X.execCmd(g, { t: 'move', p: 0, u: [us[0].id], x: 2000, y: 2300, fa: NaN }) === null && us[0].o.fa === undefined, 'Ungültige Blickrichtung wird ignoriert');
}
/* 2. Einzelschiff mit Blickrichtung */
{
  const g = mk(), u = X.addShip(g, 'archipelago', 0, 2000, 2000, 0);
  X.execCmd(g, { t: 'move', p: 0, u: [u.id], x: 2300, y: 2000, fa: Math.PI });
  for (let t = 0; t < 30 * 30; t++) X.stepGame(g, []);
  ok(ad(u.ang, Math.PI) < 0.12 && Math.hypot(u.x - 2300, u.y - 2000) < 40, 'Schlachtschiff dreht nach der Ankunft um (Abweichung ' + ad(u.ang, Math.PI).toFixed(3) + ')');
}
/* 3. Wiederholbarkeit mit Ausrichtung */
{
  const run = () => { const g = mk(), us = []; for (let i = 0; i < 5; i++) us.push(X.addShip(g, 'wren', 0, 2000 + i * 30, 2000, 0)); X.execCmd(g, { t: 'move', p: 0, u: us.map(u => u.id), x: 2500, y: 2200, form: 'wedge', fa: 1.1 }); for (let t = 0; t < 30 * 20; t++) X.stepGame(g, []); return X.stateHash(g); };
  ok(run() === run(), 'Zwei Läufe identisch');
}
console.log(fail ? fail + ' FAILS' : 'ALL OK'); process.exit(fail ? 1 : 0);
