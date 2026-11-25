/* Fassung 39: Namen der Großkampfschiffe, Abschüsse je Schiff, bestes Schiff der Partei, Verlustmeldung mit Rang. */
const { loadSim } = require('./harness.js'); const X = loadSim();
let fail = 0; const ok = (c, m) => { console.log((c ? 'OK   ' : 'FAIL ') + m); if (!c) fail++; };
const mk = (seed, f2 = 'mars') => { const g = X.createGame({ map: 'expanse', seed, players: [{ faction: 'alliance', human: true }, { faction: f2, ai: 0 }] }); for (const q of g.players) q.nob = true; for (const u of g.ships.slice()) X.removeShip(g, u); X.stepGame(g, []); return g; };
/* 1. Namen: nur Klasse l, je Partei verschieden, wiederholbar, je Startwert andere Reihenfolge */
{
  const g = mk(4), caps = [], smalls = [];
  for (let i = 0; i < 8; i++) caps.push(X.addShip(g, i % 2 ? 'haven' : 'haven', 0, 2000 + i * 40, 2000, 0));
  for (let i = 0; i < 4; i++) smalls.push(X.addShip(g, 'wren', 0, 2000 + i * 40, 2100, 0));
  const mc = X.addShip(g, 'hammer', 1, 2600, 2000, 0);
  const names = caps.map(u => u.nm);
  ok(names.every(n => typeof n === 'string' && n.length > 2) && new Set(names).size === names.length, 'Großkampfschiffe tragen verschiedene Namen (' + names.slice(0, 4).join(', ') + ' …)');
  ok(smalls.every(u => !u.nm), 'Kleine Schiffe bleiben namenlos');
  ok(require('vm').runInContext('SHIP_NAMES', X.ctx).mars.includes(mc.nm), 'Mars-Schiff mit Mars-Namen (' + mc.nm + ')');
  const g2 = mk(4); const again = []; for (let i = 0; i < 8; i++) again.push(X.addShip(g2, i % 2 ? 'haven' : 'haven', 0, 2000 + i * 40, 2000, 0).nm);
  ok(again.join() === names.join(), 'Gleicher Startwert → gleiche Namen');
  const g3 = mk(9); const other = X.addShip(g3, 'haven', 0, 2000, 2000, 0).nm;
  ok(other !== names[0], 'Anderer Startwert → anderer erster Name (' + other + ')');
  const leg = mk(4, 'legion'); const hero = X.addShip(leg, 'sovereign', 1, 2400, 2400, 0);
  ok(!hero.nm || !!hero.hero, 'Heldenschiffe der Legion behalten ihren Heldennamen (' + (hero.hero || hero.nm) + ')');
}
/* 2. Abschüsse je Schiff, bestes Schiff, Tod mit Name und Rang im Ereignis */
{
  const g = mk(4), A = X.addShip(g, 'hammer', 0, 2400, 2400, 0); A.hull = A.hullMax = 1e7;
  let rankEv = null, die = null;
  for (let i = 0; i < 6; i++) { const e = X.addShip(g, 'spear', 1, 2400 + 200, 2350 + i * 30, Math.PI); e.hull = 50; e.hullMax = 50; }
  for (let t = 0; t < 30 * 25 && g.ships.some(u => u.owner === 1 && !u.dead); t++) { X.stepGame(g, []); for (const e of g.ev) if (e.t === 'rank' && e.id === A.id) rankEv = e; g.ev.length = 0; }
  const P = g.players[0];
  ok(A.nk >= 5, 'Schiff zählt seine Abschüsse (' + A.nk + ')');
  ok(P.ace && P.ace.id === A.id && P.ace.nk === A.nk && P.ace.nm === A.nm, 'Bestes Schiff der Partei gemerkt (' + JSON.stringify(P.ace) + ')');
  ok(rankEv && rankEv.nm === A.nm && rankEv.type === 'hammer' && A.rank >= 1, 'Beförderung mit Name im Ereignis (Rang ' + A.rank + ')');
  g.ev.length = 0; A.hull = 1; X.damage(g, A, 1e9, 'kin', null, 1, A.x, A.y); if (!A.dead) { const K = require('vm').runInContext('kill', X.ctx); K(g, A, null, 1); }
  for (let t = 0; t < 3; t++) { for (const e of g.ev) if (e.t === 'die' && e.id === A.id) die = e; g.ev.length = 0; X.stepGame(g, []); }
  ok(die && die.nm === A.nm && die.rank === A.rank && die.nk === A.nk && die.by === 1, 'Verlust mit Name, Rang und Abschüssen im Ereignis');
}
/* 3. Gleicher Ablauf zweimal → gleiches Ergebnis (KI gegen KI mit Großkampfschiffen) */
{
  const run = () => { const g = X.createGame({ map: 'expanse', seed: 12, players: [{ faction: 'alliance', ai: 2 }, { faction: 'brood', ai: 2 }] }); while (g.time < 240) X.stepGame(g, []); return X.stateHash(g) + ':' + g.ships.filter(u => u.nm).map(u => u.nm).join(); };
  const a = run(), b = run(); ok(a === b, 'Zwei Läufe identisch (' + a.slice(0, 40) + ')');
}
console.log(fail ? fail + ' FAILS' : 'ALL OK'); process.exit(fail ? 1 : 0);
