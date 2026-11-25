/* Fassung 41: KI-Persönlichkeiten. Je Charakter eine Partie (Mittel, Allianz gegen Mars, gleiche Karte und Saat) über
   14 Minuten: erster Angriff, Geschütze, Anteil großer Schiffe, Störtrupps. Erwartung im Vergleich zu »ausgewogen«:
   Stürmer greift früher an, Festungsbauer baut mehr Geschütze und greift später an, Flottenkommandant baut schwerere
   Schiffe, Plünderer schickt mehr Störtrupps. Ohne Angabe bleibt alles wie bisher (gleicher Spielstand). */
const { loadSim } = require('./harness.js'); const X = loadSim();
let fail = 0; const ok = (c, m) => { console.log((c ? 'OK   ' : 'FAIL ') + m); if (!c) fail++; };
const run = pers => {
  const g = X.createGame({ map: 'expanse', seed: 21, players: [{ faction: 'alliance', ai: 2, pers }, { faction: 'mars', ai: 2 }] });
  let first = -1, raids = 0, lastRaid = null, big = 0, built = 0, turMax = 0, cp = 0;
  while (g.time < 840 && !g.over) {
    X.stepGame(g, []);
    for (const e of g.ev) { if (e.t === 'aiattack' && e.owner === 0 && first < 0) first = g.time; if (e.t === 'ready' && e.owner === 0 && X.SHIPS[e.type].role !== 'builder' && X.SHIPS[e.type].role !== 'tanker') { built++; cp += X.SHIPS[e.type].cp; if (X.SHIPS[e.type].cls === 'l') big++; } }
    g.ev.length = 0;
    const A = g.players[0].ai; if (A.raid && A.raid !== lastRaid) { raids++; lastRaid = A.raid; }
    if (g.tick % 90 === 0) turMax = Math.max(turMax, g.bldgs.filter(b => !b.dead && b.owner === 0 && (b.role === 'turret' || b.role === 'flak')).length);
  }
  return { first: Math.round(first), raids, big, built, cpAvg: built ? +(cp / built).toFixed(2) : 0, bigK: built ? +(big / built).toFixed(3) : 0, tur: turMax, hash: X.stateHash(g), pers: g.players[0].ai.pers };
};
const R = {}; for (const p of ['balanced', 'rush', 'turtle', 'admiral', 'raider']) { R[p] = run(p); console.log('     ' + p.padEnd(9) + JSON.stringify(R[p])); }
const B = R.balanced, first = r => r.first < 0 ? 1e9 : r.first;
ok(R.rush.pers === 'rush' && B.pers === 'balanced', 'Persönlichkeit wird übernommen');
ok(first(R.rush) < first(B) * 0.8, 'Stürmer greift früher an (' + R.rush.first + ' s gegenüber ' + B.first + ' s)');
ok(R.turtle.tur > B.tur && first(R.turtle) > first(B), 'Festungsbauer: mehr Geschütze (' + R.turtle.tur + ' gegenüber ' + B.tur + ') und späterer Angriff (' + R.turtle.first + ' s)');
ok(R.admiral.cpAvg > B.cpAvg * 1.02, 'Flottenkommandant baut schwerere Schiffe (im Mittel ' + R.admiral.cpAvg + ' gegenüber ' + B.cpAvg + ' Kommandopunkte)');
ok(R.raider.raids > B.raids, 'Plünderer schickt mehr Störtrupps (' + R.raider.raids + ' gegenüber ' + B.raids + ')');
/* ohne Angabe = ausgewogen, Spielstand identisch */
{ const g1 = X.createGame({ map: 'expanse', seed: 21, players: [{ faction: 'alliance', ai: 2 }, { faction: 'mars', ai: 2 }] }); while (g1.time < 840 && !g1.over) { X.stepGame(g1, []); g1.ev.length = 0; } ok(X.stateHash(g1) === B.hash, 'Ohne Persönlichkeit wie »ausgewogen« (gleicher Spielstand)'); }
console.log(fail ? fail + ' FAILS' : 'ALL OK'); process.exit(fail ? 1 : 0);
