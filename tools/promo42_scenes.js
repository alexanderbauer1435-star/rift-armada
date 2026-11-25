/* Release-Trailer (Fassung 42): neue Kinoszenen mit dem aktuellen Stand (Mündungsfeuer aus den Turmrohren, Todeskampf
   großer Schiffe, Raumstaub). Für tools/promo29.js:
   SCENES=tools/promo42_scenes.js PREFIX=v- DPR=1.5 node tools/promo29.js build/rift-armada.html [szenen] */
const game = (map, seed, fs) => `() => { beginGame({ map: '${map}', seed: ${seed}, pace: 'tactical', players: [${fs.map((f, i) => `{ faction: '${f}', ${i ? 'ai: 0' : 'human: true'}, team: ${i} }`).join(', ')}] }, 'skirmish'); }`;
const prep = () => { window.__cine36 = true; const g = UI.g; for (const u of g.ships.slice()) removeShip(g, u); for (const q of g.players) q.nob = true;
  window.__put = (o, list, x, y, ang) => list.map(([id, dx, dy]) => addShip(g, id, o, x + Math.cos(ang) * dx - Math.sin(ang) * dy, y + Math.sin(ang) * dx + Math.cos(ang) * dy, ang));
  window.__tough = (arr, k) => { for (const u of arr) { u.hullMax *= k || 8; u.hull = u.hullMax; } };
  window.__noshield = arr => { for (const u of arr) { u.shieldMax = 0; u.shield = 0; } };
  window.__kill = u => { if (u && !u.dead) damage(UI.g, u, 1e7, 'kin', null, 1, u.x, u.y, null, true); };
  window.__norings = () => { for (const u of g.ships) if (u.def.flag && FCMD[u.def.f]) u.abT[FCMD[u.def.f].ab] = 0; }; };
const S = [];

/* n01 Breitseite: Allianz-Linie gegen Mars-Linie, Strahlen und Geschosse aus den Türmen, das Olympus bricht im Todeskampf auseinander */
S.push({ name: 'n01duel', sec: 6.6, steps: [game('expanse', 7, ['alliance', 'mars']), 3000, prep, () => {
  const g = UI.g, cx = 1100, cy = 3350;
  const A = __put(0, [['archipelago', 0, 0], ['bulwark', 10, 130], ['bulwark', 10, -130], ['aegis', -40, 250], ['lancer', 60, 60], ['wren', 70, -60]], cx, cy, 0);
  const M = __put(1, [['olympus', 0, 0], ['hammer', 0, 135], ['hammer', 0, -135], ['spear', 20, 250], ['spear', 20, -250]], cx + 340, cy, Math.PI);
  for (const u of A.concat(M)) u.o = { t: 'hold' }; __tough(A, 6); __tough(M, 2.5); __noshield(A); __fwd(50);
  window.__C = { x: cx, y: cy }; window.__O = M[0]; UI.speed = 0.6;
  __cineInit(); __hideBig(); __planet({ dir: 1.35, el: 0.12, d: 9000, r: 1500, c1: '#7fb2d8', c2: '#22405e', rel: -1.6, band: 70, tilt: 0.2 });
} ], opt: { each: (i, n) => { __norings(); const c = __C, t = i / n;
  if (i === Math.round(n * 0.42)) { __kill(__O); window.__shk = 6; }
  if (i % 13 === 5) window.__shk = Math.max(window.__shk, 2.5);
  const e = __ez(t); __cam([c.x - 70 + e * 50, 48 + t * 8, c.y - 430 + e * 40], [c.x + 210, 10, c.y + 30], 40, -0.03); } } });

module.exports = S;
