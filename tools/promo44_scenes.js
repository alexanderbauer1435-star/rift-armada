/* Brood-Film (Fassung 44) »The Brood«: Kinoszenen aus Sicht des Schwarms, 1920×1080.
   SCENES=tools/promo44_scenes.js PREFIX=v- DPR=1.5 node tools/promo29.js build/rift-armada.html [szenen]
   Erzählung: der Schwarm wartet im Dunkeln hinter dem erloschenen Tor → das Tor flackert, der Schwarm bricht hindurch →
   Larven verpuppen sich und wachsen → Säure gegen die Schilde der Allianz → ein Mars-Schlachtschiff zerfällt →
   Parasiten schlüpfen aus einem Wirt → die Matriarchin → die Flut vor dem giftigen Planeten. */
const { startBare } = require('./promo_cine.js');
/* Brood-Werkzeuge im Spiel: dichte Wolke aus Schiffen (große in der Mitte), Puppen, Schlüpfen */
const kit = () => { const g = UI.g;
  window.__MASS = ['matriarch', 'leviathan', 'leviathan', 'behemoth', 'broodmother', 'acidmaw', 'acidmaw', 'plaguebearer', 'sporer', 'ravager', 'ravager', 'ravager', 'ravager', 'spitter', 'spitter', 'spitter',
    'leech', 'leech', 'boomer', 'larva', 'larva', 'larva', 'larva', 'swarm', 'swarm', 'swarm', 'swarm', 'swarm', 'swarm', 'nurse', 'parasitepod', 'clutch'];
  window.__mass = (o, x, y, ang, rx, ry, list) => (list || __MASS).map((id, k) => { const big = SHIPS[id].cls === 'l', f = big ? 0.35 : 1, a = __rnd() * Math.PI * 2, r = Math.sqrt(__rnd()) * f;
    const dx = Math.cos(a) * r * rx, dy = Math.sin(a) * r * ry; const u = addShip(g, id, o, x + Math.cos(ang) * dx - Math.sin(ang) * dy, y + Math.sin(ang) * dx + Math.cos(ang) * dy, ang + (__rnd() - 0.5) * 0.4); u.o = { t: 'hold' }; return u; });
  /* Puppe: Fortschrittsring füllt sich von a bis b (Anteil der Szene), bei b schlüpft die neue Form */
  window.__pupa = (u, to, a, b) => { u.cocoon = { t: 99, t0: 100, to }; u.__pp = [a, b]; };
  window.__pupaStep = (arr, t) => { for (const u of arr) { if (!u.cocoon || !u.__pp) continue; const [a, b] = u.__pp; const k = Math.max(0, Math.min(1, (t - a) / (b - a))); u.cocoon.t = Math.max(0.01, 100 * (1 - k)); if (t >= b) morphShip(g, u, u.cocoon.to); } };
  /* Schlüpfen: Schwärmlinge brechen aus dem Wirt hervor */
  window.__hatch = (u, n) => { if (!u || u.dead) return; for (let k = 0; k < n; k++) { const a = __rnd() * Math.PI * 2, s = addShip(g, 'swarm', 0, u.x + Math.cos(a) * u.def.r, u.y + Math.sin(a) * u.def.r, a); s.o = { t: 'attack', tid: u.id, x: u.x, y: u.y }; s.tgt = u.id; }
    ev(g, 'hatch', { x: u.x, y: u.y, owner: 0, r: u.def.r }); }; };
const S = [];

/* gemeinsamer Aufbau für Käfig und Ausbruch: der Schwarm drängt sich im Dunkeln vor dem erloschenen Tor */
const cageSetup = () => {
  const g = UI.g, gt = g.gates[3], pr = g.byId.get(gt.pair); window.__G = [gt, pr]; for (const x of [gt, pr]) { x.state = 'dead'; x.owner = -1; }
  const A = __mass(0, gt.x - 360, gt.y, 0, 260, 230); __fwd(30); UI.speed = 0.6; window.__A = A;
  __cineInit(); __hideClutter(); __lights(0.14); __planet({ dir: 0.55, el: 0.1, d: 9000, r: 1300, c1: '#7a5a9a', c2: '#160f24', rel: 1.7, band: 60, tilt: 0.3 }); };

/* b01 Der Käfig: Kamera treibt langsam durch den wartenden Schwarm, nur das Leuchten der Brood im Dunkeln */
S.push({ name: 'b01cage', sec: 7.8, steps: startBare('twingates', 4, ['brood', 'alliance']).concat([kit, cageSetup]), opt: { each: (i, n) => { const [gt, pr] = __G, t = i / n;
  gt.state = pr.state = 'dead'; __lights(0.14);
  const e = __ez(t); __cam([gt.x - 600 + e * 150, 46 - e * 10, gt.y + 170 - e * 70], [gt.x - 190, 0, gt.y - 20], 40, 0.03); } } });

/* b02 Der Ausbruch: das Tor flackert, flammt auf, Licht fällt herein, der Schwarm stürzt hindurch */
S.push({ name: 'b02breach', sec: 8.4, steps: startBare('twingates', 4, ['brood', 'alliance']).concat([kit, cageSetup]), opt: { each: (i, n) => { const [gt, pr] = __G, t = i / n, g = UI.g;
  if (t < 0.36) gt.state = pr.state = 'dead';
  else if (t < 0.66) gt.state = pr.state = (i % 6 < 2 || (t > 0.54 && i % 3)) ? 'flicker' : 'dead';
  else if (gt.state !== 'active') { gt.state = pr.state = 'active'; gt.owner = pr.owner = 0; gt.mode = pr.mode = 'bridge'; ev(g, 'gateOn', { x: gt.x, y: gt.y, owner: 0, id: gt.id }); window.__shk = 6;
    execCmd(g, { t: 'move', p: 0, u: __A.map(u => u.id), x: gt.x + 1100, y: gt.y }); UI.speed = 0.75; }
  __lights(0.14 + 0.86 * __ez(Math.max(0, Math.min(1, (t - 0.66) / 0.14))));
  const e = __ez(t); __cam([gt.x - 560 + e * 130, 30 + e * 12, gt.y - 140 + e * 50], [gt.x + 30, 18, gt.y + 5], 40, -0.02); } } });

/* b03 Wachstum: Larven verpuppen sich, eine nach der anderen schlüpft als neue Form – zuletzt ein Leviathan */
S.push({ name: 'b03grow', sec: 6.8, steps: startBare('expanse', 7, ['brood', 'alliance']).concat([kit, () => {
  const g = UI.g, cx = __cx, cy = __cy;
  const L = __put(0, [['larva', 0, 0], ['larva', 70, -60], ['larva', 60, 70], ['larva', -60, -70], ['larva', -70, 60], ['larva', 120, 10], ['larva', -20, 130]], cx, cy, 0.4);
  const plan = [['ravager', 0.12, 0.3], ['acidmaw', 0.15, 0.42], ['spitter', 0.18, 0.53], ['broodmother', 0.2, 0.62], ['ravager', 0.22, 0.68], ['leech', 0.24, 0.72]];
  L.slice(1).forEach((u, k) => __pupa(u, plan[k][0], plan[k][1], plan[k][2])); __pupa(L[0], 'leviathan', 0.1, 0.78);
  for (const u of L) u.o = { t: 'hold' }; __put(0, [['swarm', -150, -40], ['swarm', 170, 120], ['nurse', -160, 100]], cx, cy, 0.4).forEach(u => u.o = { t: 'hold' });
  __fwd(20); window.__L = L; window.__X = { x: cx, y: cy }; UI.speed = 0.6; __cineInit(); __hideClutter();
  __planet({ dir: 4.3, el: 0.12, d: 9000, r: 1600, c1: '#8bbf5a', c2: '#1c2a12', rel: 1.4, band: 50, tilt: 0.4 });
} ]), opt: { each: (i, n) => { const t = i / n; __pupaStep(__L, t); if (i === Math.round(n * 0.78)) window.__shk = 8;
  const X = __X, a = 3.9 + t * 0.4, d = 190 - t * 30; __cam([X.x + Math.cos(a) * d, 26 - t * 8, X.y + Math.sin(a) * d], [X.x + 10, 10, X.y + 10], 40, 0.04); } } });

/* b04 Säure gegen Schilde: aus dem Schwarm heraus auf die Linie der Allianz, Schilde flackern und brechen */
S.push({ name: 'b04acid', sec: 6.4, steps: startBare('expanse', 9, ['brood', 'alliance']).concat([kit, () => {
  const g = UI.g, cx = 1200, cy = 3350;
  const A = __put(1, [['bulwark', 0, 0], ['aegis', 10, 120], ['haven', 0, -125], ['bulwark', 10, 240], ['lancer', 40, -240], ['lancer', 40, 60], ['wren', 60, -60], ['wren', 60, 180]], cx + 420, cy, Math.PI, true);
  for (const u of A) u.o = { t: 'hold' }; __tough(A, 2.2);
  const B = __mass(0, cx + 60, cy, 0, 170, 300, ['acidmaw', 'acidmaw', 'acidmaw', 'spitter', 'spitter', 'spitter', 'spitter', 'ravager', 'ravager', 'ravager', 'swarm', 'swarm', 'swarm', 'swarm', 'swarm', 'leech', 'leech', 'boomer', 'plaguebearer']);
  __tough(B, 3); execCmd(g, { t: 'move', am: 1, p: 0, u: B.map(u => u.id), x: cx + 400, y: cy }); __fwd(60); window.__C = { x: cx, y: cy }; window.__AL = A; UI.speed = 0.55; __cineInit(); __hideClutter();
} ]), opt: { each: (i, n) => { const c = __C, t = i / n; if (i === Math.round(n * 0.55)) __kill(__AL[5]); if (i === Math.round(n * 0.8)) __kill(__AL[2]); if (i % 14 === 6) window.__shk = Math.max(window.__shk, 2);
  __cam([c.x + 170 + t * 50, 34 - t * 8, c.y + 270 - t * 40], [c.x + 410, 8, c.y + 30], 40, -0.03); } } });

/* b05 Panzer schmilzt: der Schwarm frisst sich in das Mars-Schlachtschiff, es bricht im Todeskampf auseinander */
S.push({ name: 'b05melt', sec: 6.4, steps: startBare('expanse', 7, ['brood', 'mars']).concat([kit, () => {
  const g = UI.g, cx = __cx, cy = __cy, O = __put(1, [['olympus', 0, 0]], cx, cy, 0.2)[0]; __tough([O], 3); O.o = { t: 'hold' };
  const M = __put(1, [['hammer', 30, 150], ['spear', -40, -160]], cx, cy, 0.2); for (const u of M) u.o = { t: 'hold' }; __tough(M, 4);
  const B = __put(0, [['leviathan', -170, 40], ['acidmaw', -110, -90], ['acidmaw', 120, -100], ['ravager', -80, 110], ['ravager', 90, 110], ['swarm', -40, -150], ['swarm', 40, 160], ['spitter', -200, -120], ['leech', 140, 20], ['leech', -130, -20], ['swarm', 160, -40]], cx, cy, 0.2);
  execCmd(g, { t: 'attack', p: 0, u: B.map(u => u.id), e: O.id }); __fwd(120); window.__O = O; window.__X = { x: O.x, y: O.y }; UI.speed = 0.5; __cineInit(); __hideClutter();
  __planet({ dir: 2.4, el: 0.08, d: 9000, r: 1900, c1: '#c86a3c', c2: '#2a120a', rel: -1.5, band: 60, tilt: 0.25 });
} ]), opt: { each: (i, n) => { const t = i / n; if (i === Math.round(n * 0.5)) { __kill(__O); window.__shk = 10; UI.speed = 0.4; }
  const X = __X, a = 5.3 + t * 0.25, d = 240 - t * 30; __cam([X.x + Math.cos(a) * d, 30 - t * 8, X.y + Math.sin(a) * d], [X.x, 10, X.y], 40, -0.04); } } });

/* b06 Schlüpfen: Parasiten im Rumpf eines Allianz-Kreuzers, Schwärmlinge brechen hervor, der Wirt stirbt */
S.push({ name: 'b06hatch', sec: 5.6, steps: startBare('expanse', 7, ['brood', 'alliance']).concat([kit, () => {
  const g = UI.g, H = __put(1, [['bulwark', 0, 0]], __cx, __cy, 0.6)[0]; __tough([H], 30); H.o = { t: 'hold' }; H.para = { t: 1e9, owner: 0, n: 4 };
  const P = __put(0, [['parasitepod', -150, -60], ['leech', -120, 80], ['leech', -90, -110]], __cx, __cy, 0.6); execCmd(g, { t: 'attack', p: 0, u: P.map(u => u.id), e: H.id });
  __fwd(60); window.__H = H; window.__X = { x: H.x, y: H.y }; UI.speed = 0.5; __cineInit(); __hideClutter();
} ]), opt: { each: (i, n) => { const t = i / n, H = __H;
  [0.25, 0.36, 0.47, 0.56].forEach(a => { if (i === Math.round(n * a)) { __hatch(H, 3); window.__shk = 4; } });
  if (i === Math.round(n * 0.66)) { H.para = null; __kill(H); window.__shk = 9; }
  const X = __X, a = 2.2 - t * 0.3, d = 130 - t * 18; __cam([X.x + Math.cos(a) * d, 24 - t * 6, X.y + Math.sin(a) * d], [X.x, 8, X.y], 42, 0.05); } } });

/* b07 Die Mutter: die Brut-Matriarchin frontal, flach, Teleobjektiv, vor dem violetten Planeten, Leviathane zu beiden Seiten */
S.push({ name: 'b07mother', sec: 7.8, steps: startBare('expanse', 7, ['brood', 'alliance']).concat([kit, () => {
  const g = UI.g, cx = 1300, cy = 3300;
  const A = __put(0, [['matriarch', 0, 0], ['leviathan', -110, -150], ['leviathan', -120, 160], ['ravager', -40, -90], ['ravager', -50, 95], ['swarm', 30, -60], ['swarm', 20, 70], ['behemoth', -300, 0], ['acidmaw', -200, -230], ['acidmaw', -210, 240], ['swarm', -150, -40], ['swarm', -160, 60]], cx, cy, 0);
  execCmd(g, { t: 'move', p: 0, u: A.map(u => u.id), x: cx + 3000, y: cy }); window.__F = A[0]; __pace(A[0], 18); window.__K = null;
  __cineInit(); __hideClutter(); __planet({ dir: 3.1, el: 0.1, d: 9000, r: 2100, c1: '#a46ad8', c2: '#1e0f30', rel: 1.6, band: 70, tilt: 0.35 });
} ]), opt: { each: (i, n) => { const f = __F, t = i / n; if (!__K) window.__K = { x: f.x + 380, y: f.y + 30 };
  const e = __ez(t); __cam([f.x + 380 - 160 * e, 3 + t * 3, __K.y - t * 10], [f.x, 18, f.y], 17 + t * 5, -0.025); } } });

/* b08 Die Flut: der ganze Schwarm zieht vor dem giftgrünen Planeten, seitliche Fahrt mit Teleobjektiv */
S.push({ name: 'b08tide', sec: 7.6, steps: startBare('expanse', 7, ['brood', 'alliance']).concat([kit, () => {
  const g = UI.g, cx = 900, cy = 3300, A = __mass(0, cx, cy, 0, 480, 400, __MASS.concat(__MASS.filter(id => SHIPS[id].cls !== 'l'), ['ravager', 'ravager', 'swarm', 'swarm', 'swarm', 'swarm', 'swarm', 'swarm', 'spitter', 'spitter', 'leviathan', 'leviathan', 'behemoth', 'acidmaw', 'larva', 'larva', 'boomer', 'leech', 'swarm', 'swarm']));
  execCmd(g, { t: 'move', p: 0, u: A.map(u => u.id), x: cx + 4000, y: cy }); window.__F = A.find(u => u.def.id === 'matriarch'); __pace(__F, 26); window.__A = A;
  __cineInit(); __hideClutter(); __planet({ dir: 1.62, el: -0.05, d: 9000, r: 3000, c1: '#9fd65a', c2: '#1a3010', rel: -1.7, band: 90, tilt: 0.3 });
} ]), opt: { each: (i, n) => { const t = i / n, m = __mid(0); if (!m) return; if (!window.__C0) window.__C0 = { x: m.x, y: m.y };
  const c = __C0, cx = c.x + (m.x - c.x) * 0.82 - 150 + t * 70; __cam([cx, 120 - t * 30, m.y - 600], [m.x + 60 - t * 30, 0, m.y + 40], 33, 0.02); } } });

module.exports = S;
