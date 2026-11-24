/* Kinotrailer »Rift Armada« (Fassung 36): Szenen für tools/promo29.js, nur freie Kinokamera, 1920×1080.
   SCENES=tools/promo36_scenes.js PREFIX=v- DPR=1.5 node tools/promo29.js build/rift-armada.html [szenen]
   Kamera: __cam([x, Höhe, y], [Ziel x, Höhe, y], Öffnungswinkel, Rollwinkel); __shk = Wackeln; __planet({...}) Hintergrundplanet. */
const game = (map, seed, fs) => `() => { beginGame({ map: '${map}', seed: ${seed}, pace: 'tactical', players: [${fs.map((f, i) => `{ faction: '${f}', ${i ? 'ai: 0' : 'human: true'}, team: ${i} }`).join(', ')}] }, 'skirmish'); }`;
/* gemeinsamer Anfang: Startschiffe weg, niemand verliert ohne Basis; Hilfen zum Aufstellen */
const prep = () => { window.__cine36 = true; const g = UI.g; for (const u of g.ships.slice()) removeShip(g, u); for (const q of g.players) q.nob = true;
  window.__cx = g.map.w / 2; window.__cy = g.map.h / 2 + 520;
  window.__put = (o, list, x, y, ang) => list.map(([id, dx, dy]) => { const u = addShip(g, id, o, x + Math.cos(ang) * dx - Math.sin(ang) * dy, y + Math.sin(ang) * dx + Math.cos(ang) * dy, ang); u.shieldMax = 0; u.shield = 0; return u; });
  window.__near = d => { for (const u of g.ships) for (const w of g.ships) if (!u.dead && !w.dead && g.tm[u.owner] !== g.tm[w.owner] && Math.hypot(u.x - w.x, u.y - w.y) < d) return true; return false; };
  window.__mid = o => { let x = 0, y = 0, k = 0; for (const u of g.ships) if (!u.dead && (o < 0 || u.owner === o)) { x += u.x; y += u.y; k++; } return k ? { x: x / k, y: y / k } : null; };
  window.__tough = (arr, k) => { for (const u of arr) { u.hullMax *= k || 8; u.hull = u.hullMax; } };
  window.__noshield = arr => { for (const u of arr) { u.shieldMax = 0; u.shield = 0; } };
  window.__kill = u => { if (u && !u.dead) damage(UI.g, u, 1e7, 'kin', null, 1, u.x, u.y, null, true); };
  /* Tempo der Simulation so, dass ein Schiff etwa v Einheiten je Sekunde fliegt */
  window.__pace = (u, v) => { const x0 = u.x, y0 = u.y; __fwd(20); const s = Math.hypot(u.x - x0, u.y - y0) / (20 * STEP); UI.speed = s > 1 ? Math.min(1, v / s) : 1; return s; };
  window.__norings = () => { for (const u of g.ships) if (u.def.flag && FCMD[u.def.f]) u.abT[FCMD[u.def.f].ab] = 0; }; };
const survival = fac => [`() => { window.__cine36 = true; toMenu(); MENU.mode = 'survival'; MENU.faction = '${fac}'; document.getElementById('mWaves').click(); }`, 400, () => { document.getElementById('mStart').click(); }, 3500];
const S = [];

/* 01 Kaltstart: das Tor flackert und erlischt, dahinter ein Gasriese, zwei Wachschiffe davor – Funkspruch läuft darüber */
S.push({ name: 'c01gate', sec: 7, steps: [game('twingates', 4, ['alliance', 'mars']), 3000, prep, () => {
  const g = UI.g, gt = g.gates[3], pr = g.byId.get(gt.pair); window.__G = [gt, pr]; for (const x of [gt, pr]) { x.state = 'active'; x.owner = 0; x.mode = 'bridge'; }
  __put(0, [['lancer', -130, -60], ['wren', -170, 50], ['wren', -105, 95]], gt.x, gt.y, 0).forEach(u => { u.o = { t: 'hold' }; }); __fwd(40); UI.speed = 1;
  __cineInit(); __hideBig(); __planet({ dir: 5.95, el: 0.1, d: 9000, r: 1900, c1: '#c9905e', c2: '#5b3524', rel: 1.75, band: 80, tilt: 0.35 });
} ], opt: { each: (i, n) => { const [gt, pr] = __G, t = i / n, st = t < 0.42 ? 'active' : t < 0.8 ? 'flicker' : 'dead'; gt.state = pr.state = st; if (st === 'dead') gt.owner = pr.owner = -1;
  const a = 2.6 - t * 0.2, d = 330 - __ez(t) * 120; __cam([gt.x + Math.cos(a) * d, 78 - t * 30, gt.y + Math.sin(a) * d], [gt.x, 6, gt.y], 38, 0.025); } } });

/* 02 Hook: die Brood packt einen Kreuzer der Allianz mit Fangarmen, er zerbricht */
S.push({ name: 'c02snatch', sec: 3.6, steps: [game('expanse', 7, ['alliance', 'brood']), 3000, prep, () => {
  const g = UI.g, T = __put(0, [['haven', 0, 0], ['bulwark', 40, 120]], __cx + 40, __cy, Math.PI); __tough(T); __noshield(T); for (const u of T) u.o = { t: 'hold' };
  const B = __put(1, [['leviathan', 0, 0], ['ravager', 30, -70], ['ravager', 20, 80], ['matriarch', -120, 40], ['swarm', 40, -140], ['larva', 50, 150]], __cx - 90, __cy, 0);
  execCmd(g, { t: 'attack', p: 1, u: B.map(u => u.id), e: T[0].id }); __fwd(160); window.__T = T[0]; window.__L = B[0]; UI.speed = 0.55;
} ], opt: { each: (i, n) => { const t = i / n, T = __T, L = __L.dead ? T : __L; if (i === Math.round(n * 0.7)) { __kill(T); window.__shk = 16; UI.speed = 0.25; }
  const mx = (T.x * 0.6 + L.x * 0.4), my = (T.y * 0.6 + L.y * 0.4), a = 1.2 + t * 0.14, d = 118 - t * 22; __cam([mx + Math.cos(a) * d, 22 - t * 6, my + Math.sin(a) * d], [mx, 5, my], 44, -0.06); } } });

/* 03 Überflug: das Flaggschiff der Allianz zieht dicht über die Kamera hinweg auf den Planeten zu */
S.push({ name: 'c03pass', sec: 5.6, steps: [game('expanse', 7, ['alliance', 'mars']), 3000, prep, () => {
  const g = UI.g, cx = 1100, cy = 3350;
  const A = __put(0, [['archipelago', 0, 0], ['lancer', -60, -110], ['lancer', -60, 110], ['wren', -140, -60], ['wren', -150, 70], ['bulwark', -260, 0]], cx, cy, 0);
  execCmd(g, { t: 'move', p: 0, u: A.map(u => u.id), x: cx + 4000, y: cy }); window.__F = A[0]; __pace(A[0], 30); window.__K = null;
  __cineInit(); __hideBig(); __hideRocks(); __planet({ dir: 0.0, el: 0.1, d: 9000, r: 3400, c1: '#6f9fd0', c2: '#22385a', rel: -1.85, band: 50, tilt: 0.2 });
} ], opt: { each: (i, n) => { const f = __F, t = i / n; if (!__K) window.__K = { x: f.x + 85, y: f.y + 10 };
  const k = __K; __cam([k.x + t * 10, -24, k.y], [k.x + 260, 30 - t * 8, k.y - 6], 56, 0.04 - t * 0.03); } } });

/* 04 Die Flotte: ganze Armada der Allianz im Verband, seitliche Fahrt mit Teleobjektiv vor Planet und Sonne */
S.push({ name: 'c04fleet', sec: 6, steps: [game('expanse', 7, ['alliance', 'mars']), 3000, prep, () => {
  const g = UI.g, cx = 900, cy = 3300, L = [];
  [['archipelago', 0, 0], ['haven', -110, -120], ['haven', -120, 130], ['bulwark', 60, -80], ['bulwark', 50, 90], ['aegis', -40, -220], ['aegis', -50, 230], ['reckoning', -200, 0],
   ['lancer', 120, -170], ['lancer', 120, 180], ['lancer', 150, 0], ['wren', 200, -90], ['wren', 210, 100], ['bulwark', -260, -150], ['bulwark', -270, 160], ['lancer', -320, 0], ['wren', 260, -220], ['wren', 250, 240], ['reckoning', -150, -300], ['envoy', -380, 80]]
    .forEach(q => L.push(q)); const A = __put(0, L, cx, cy, 0);
  execCmd(g, { t: 'move', p: 0, u: A.map(u => u.id), x: cx + 4000, y: cy }); window.__F = A[0]; __pace(A[0], 26); window.__A = A;
  __cineInit(); __hideBig(); __planet({ dir: 1.66, el: -0.06, d: 9000, r: 2900, c1: '#d8a46c', c2: '#6a3d26', rel: -1.8, band: 90, tilt: 0.3 });
} ], opt: { each: (i, n) => { const t = i / n, m = __mid(0); if (!m) return; if (!window.__C0) window.__C0 = { x: m.x, y: m.y };
  const c = __C0, cx = c.x + (m.x - c.x) * 0.82 - 160 + t * 70; __cam([cx, 115 - t * 20, m.y - 560], [m.x + 30 - t * 30, 0, m.y + 30], 32, 0.02); } } });

/* 05 Der Riss öffnet sich: hinter der Postenlinie der Allianz, die Brood quillt heraus */
S.push({ name: 'c05rift', sec: 6.2, steps: survival('alliance').concat([() => {
  const g = UI.g, W = g.wave; W.n = 8; W.next = 10.4; for (let i = 0; i < 4000 && !(W.soon && W.soon.length); i++) { stepGame(g); g.ev.length = 0; }
  const r = W.soon[0], me = UI.me, a = Math.atan2(g.map.h / 2 - r.y, g.map.w / 2 - r.x);
  ['archipelago', 'bulwark', 'bulwark', 'lancer', 'aegis', 'lancer', 'wren', 'haven', 'wren'].forEach((id, k) => { const b2 = a + (k - 4) * 0.2, d = 300 + (k % 2) * 50; const u = addShip(g, id, me, r.x + Math.cos(b2) * d, r.y + Math.sin(b2) * d, b2 + Math.PI); u.o = { t: 'hold' }; u.shieldMax = 0; u.shield = 0; });
  window.__R = { x: r.x, y: r.y, a }; W.next = 1.4; UI.speed = 0.9;
} ]), opt: { each: (i, n) => { const q = __R, t = i / n, e = __ez(t), d = 470 - e * 120, b = q.a + 0.1 - t * 0.07;
  if (i > 30 && i % 4 === 0) waveEmerge(UI.g, { t: ['ravager', 'swarm', 'spitter', 'larva', 'swarm', 'acidmaw', 'ravager', 'larva', 'leviathan', 'swarm', 'spitter', 'larva'][(i / 4 | 0) % 12], x: q.x, y: q.y });
  __cam([q.x + Math.cos(b) * d, 85 - e * 20, q.y + Math.sin(b) * d], [q.x, 0, q.y], 40, 0.03); } } });

/* 06 Der Schwarm kommt: eine Wolke aus Brood-Schiffen rast auf die Kamera zu und unter ihr hindurch */
S.push({ name: 'c06swarm', sec: 4.2, steps: [game('expanse', 9, ['alliance', 'brood']), 3000, prep, () => {
  const g = UI.g, cx = 1300, cy = 3300; window.__C = { x: cx, y: cy };
  const T = __put(0, [['haven', 0, 0], ['bulwark', 0, 140], ['bulwark', 0, -140]], cx + 700, cy, Math.PI); __tough(T, 30); for (const u of T) u.o = { t: 'hold' };
  const ids = ['swarm', 'ravager', 'larva', 'swarm', 'spitter', 'larva', 'ravager', 'swarm', 'acidmaw', 'larva', 'swarm', 'leech']; let s = 3; const rnd = () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296; const B = [];
  for (let k = 0; k < 44; k++) { const a = rnd() * 6.283, r = Math.sqrt(rnd()); B.push(addShip(g, ids[k % ids.length], 1, cx - 650 + Math.cos(a) * r * 260, cy + Math.sin(a) * r * 330, 0)); }
  B.push(addShip(g, 'leviathan', 1, cx - 820, cy - 120, 0), addShip(g, 'leviathan', 1, cx - 860, cy + 150, 0), addShip(g, 'matriarch', 1, cx - 980, cy, 0));
  execCmd(g, { t: 'move', p: 1, u: B.map(u => u.id), x: cx + 1400, y: cy + 60 }); __fwd(40); __pace(B[0], 95); window.__C0 = __mid(1); __hideBig(); __hideRocks();
} ], opt: { each: (i, n) => { const c = __C0, m = __mid(1) || c, t = i / n, e = __ez(t);
  /* Kamera steht fest vor der Wolke, die Wolke rast auf sie zu und unter ihr durch; der Blick kippt mit nach unten */
  __cam([c.x + 380 - e * 40, 92 - e * 30, c.y + 150], [m.x + 120 + e * 60, 0, m.y + 20], 50 + e * 6, 0.05 - t * 0.12); } } });

/* 07 Die Brood frisst: Leviathan mit Fangarmen an einem Träger, langsame Kreisfahrt */
S.push({ name: 'c07feed', sec: 3.2, steps: [game('expanse', 7, ['alliance', 'brood']), 3000, prep, () => {
  const g = UI.g, T = __put(0, [['haven', 0, 0], ['bulwark', 60, -140]], __cx + 60, __cy, Math.PI); __tough(T, 12); __noshield(T); for (const u of T) u.o = { t: 'hold' };
  const B = __put(1, [['leviathan', 0, 0], ['ravager', 20, -60], ['ravager', 10, 70], ['leech', -60, 120]], __cx - 70, __cy, 0);
  execCmd(g, { t: 'attack', p: 1, u: B.map(u => u.id), e: T[0].id }); __fwd(170); window.__T = T[0]; window.__L = B[0]; UI.speed = 0.5; __hideBig();
} ], opt: { each: (i, n) => { const t = i / n, T = __T, L = __L, mx = T.x * 0.62 + L.x * 0.38, my = T.y * 0.62 + L.y * 0.38, a = -1.1 + t * 0.4, d = 92 - t * 12;
  __cam([mx + Math.cos(a) * d, 78 - t * 10, my + Math.sin(a) * d], [mx, 0, my], 46, 0.05); } } });

/* 08 Mars: Schlachtlinie feuert Breitseiten, Kamera auf Höhe der Schiffe die Linie entlang */
S.push({ name: 'c08mars', sec: 3.6, steps: [game('expanse', 7, ['mars', 'alliance']), 3000, prep, () => {
  const g = UI.g, cx = 1100, cy = 3350;
  const M = __put(0, [['olympus', 0, 0], ['hammer', 0, 110], ['hammer', 0, -110], ['spear', 0, 220], ['spear', 0, -220], ['hammer', 0, 330], ['hedgehog', -50, 60], ['hedgehog', -50, -60], ['spear', 0, -330]], cx, cy, 0);
  const T = __put(1, [['bulwark', 0, 0], ['bulwark', 0, 120], ['bulwark', 0, -120], ['aegis', 30, 240], ['haven', 60, -230], ['lancer', -30, 60], ['lancer', -30, -60], ['bulwark', 10, 330]], cx + 320, cy, Math.PI);
  for (const u of M.concat(T)) u.o = { t: 'hold' }; __tough(T, 4); __noshield(T); __fwd(60); window.__C = { x: cx, y: cy }; UI.speed = 0.55;
} ], opt: { each: (i, n) => { __norings(); const c = __C, t = i / n; if (i % 11 === 3) window.__shk = Math.max(window.__shk, 3.5);
  __cam([c.x - 40 + t * 16, 10 + t * 3, c.y - 440 + t * 50], [c.x + 70, 8, c.y + 80], 36, -0.05); } } });

/* 09 Legion: Flaggschiff mit Geleit frontal auf die Kamera, Strahlen schießen an der Kamera vorbei */
S.push({ name: 'c09legion', sec: 3.6, steps: [game('expanse', 7, ['legion', 'mars']), 3000, prep, () => {
  const g = UI.g, cx = 1000, cy = 3350;
  const A = __put(0, [['sovereign', 0, 0], ['paladin', 40, -70], ['paladin', 40, 70], ['basilica', -110, -100], ['bastion', -100, 100], ['herald', 90, -30], ['herald', 90, 30], ['zealot', -30, -160], ['zealot', -30, 160], ['inquisitor', -200, 0]], cx, cy, 0);
  const T = __put(1, [['hammer', 0, -70], ['hammer', 0, 70], ['spear', 40, -170], ['spear', 40, 170], ['hedgehog', -20, 0]], cx + 430, cy, Math.PI); __tough(T, 10); for (const u of T) u.o = { t: 'hold' };
  execCmd(g, { t: 'move', am: 1, p: 0, u: A.map(u => u.id), x: cx + 3000, y: cy }); __fwd(60); window.__F = A[0]; __pace(A[0], 22); window.__K = null; __hideBig();
} ], opt: { each: (i, n) => { __norings(); const f = __F, t = i / n; if (!__K) window.__K = { x: f.x + 290, y: f.y - 22 };
  const k = __K; __cam([k.x, 9 + t * 2, k.y + t * 8], [f.x, 10, f.y], 25, 0.03); } } });

/* 10 Nexus: Kristalllanzen über die Schulter des Monolithen, Brechung am Ziel */
S.push({ name: 'c10nexus', sec: 3.6, steps: [game('expanse', 7, ['nexus', 'alliance']), 3000, prep, () => {
  const g = UI.g, cx = 1100, cy = 3350;
  const N = __put(0, [['monolith', 0, 0], ['prism', 10, 130], ['facet', -40, -140], ['spire', 30, -260]], cx, cy, 0); for (const u of N) u.o = { t: 'hold' };
  const T = __put(1, [['bulwark', 0, 0], ['bulwark', 20, 120], ['haven', 30, -120], ['lancer', -30, 50], ['lancer', -30, -50], ['aegis', 10, -230]], cx + 250, cy, Math.PI); __tough(T, 10); for (const u of T) u.o = { t: 'hold' };
  __fwd(90); window.__M = N[0]; UI.speed = 0.6; __hideBig();
} ], opt: { each: (i, n) => { __norings(); const m = __M, t = i / n; __cam([m.x - 150 + t * 30, 78 - t * 10, m.y + 110 - t * 10], [m.x + 230, 0, m.y - 30], 40, -0.04); } } });

/* 11 Railgun: Mars-Lanzen schlagen durch Schilde, Kamera neben den Mündungen */
S.push({ name: 'c11rail', sec: 2.6, steps: [game('expanse', 7, ['mars', 'alliance']), 3000, prep, () => {
  const g = UI.g, cx = 1100, cy = 3350;
  const M = __put(0, [['spear', 0, 0], ['spear', 10, 70], ['longshot', -20, -60], ['olympus', -70, 140], ['longshot', -10, 130], ['spear', 10, -130]], cx, cy, 0); for (const u of M) u.o = { t: 'hold' };
  const T = __put(1, [['aegis', 0, 0], ['aegis', 10, 90], ['bulwark', 20, -80], ['haven', 40, 170]], cx + 360, cy, Math.PI); __tough(T, 10); for (const u of T) u.o = { t: 'hold' };
  __fwd(75); window.__M = M[0]; window.__T = T[0]; UI.speed = 0.5; __hideBig();
} ], opt: { each: (i, n) => { const m = __M, T = __T, t = i / n; if (i % 13 === 4) window.__shk = Math.max(window.__shk, 3);
  __cam([T.x + 40 - t * 10, 26, T.y - 62 + t * 8], [m.x + 40, 2, m.y + 40], 24, 0.04); } } });

/* 12 Torpedos: Mars-Wespen feuern Salven auf einen Träger der Legion, Kamera folgt der Salve */
S.push({ name: 'c12torp', sec: 2.6, steps: [game('expanse', 7, ['mars', 'legion']), 3000, prep, () => {
  const g = UI.g, cx = 1100, cy = 3350;
  const M = __put(0, [['wasp', 0, 0], ['wasp', 10, 55], ['wasp', 10, -55], ['wasp', -40, 110], ['wasp', -40, -110], ['needle', 30, 20], ['needle', 30, -20], ['needle', -60, 0]], cx, cy, 0); for (const u of M) u.o = { t: 'hold' };
  const T = __put(1, [['basilica', 0, 0], ['bastion', 30, 120], ['bastion', 30, -120]], cx + 330, cy, Math.PI); __tough(T, 10); for (const u of T) u.o = { t: 'hold' };
  __fwd(50); window.__M = M[0]; UI.speed = 0.55; __hideBig();
} ], opt: { each: (i, n) => { const m = __M, t = i / n; __cam([m.x - 70 + t * 120, 20, m.y + 26], [m.x + 330, 8, m.y], 42, 0.04); } } });

/* 13 Ein Koloss fällt: der riesige Nexus-Koloss bricht unter dem Schwarm auseinander, Zeitlupe */
S.push({ name: 'c13colossus', sec: 2.8, steps: [game('expanse', 7, ['nexus', 'brood']), 3000, prep, () => {
  const g = UI.g, C = __put(0, [['colossus', 0, 0], ['prism', 70, 80]], __cx, __cy, 0)[0]; C.o = { t: 'hold' }; __tough([C], 6);
  const B = __put(1, [['matriarch', 0, 0], ['leviathan', 40, -100], ['ravager', 70, -40], ['ravager', 70, 40], ['swarm', 90, 0], ['swarm', 100, -90], ['swarm', 100, 90], ['acidmaw', 20, 110], ['larva', 120, 30], ['larva', 120, -30]], __cx + 260, __cy + 40, Math.PI);
  execCmd(g, { t: 'attack', p: 1, u: B.map(u => u.id), e: C.id }); __fwd(170); window.__T = C; UI.speed = 0.6; __hideBig();
} ], opt: { each: (i, n) => { const t = i / n, C = __T; if (i === Math.round(n * 0.42)) { __kill(C); window.__shk = 12; UI.speed = 0.22; }
  const a = 2.4 - t * 0.15, d = 260 - t * 30; __cam([C.x + Math.cos(a) * d, 38 - t * 6, C.y + Math.sin(a) * d], [C.x + 20, 10, C.y], 40, 0.06); } } });

/* 14 Die Station fällt: drei Flotten und der Schwarm an einer Basis, sie bricht auseinander, die Kamera stürzt hinein */
S.push({ name: 'c14fall', sec: 9, steps: [game('expanse', 7, ['alliance', 'brood', 'mars', 'legion']), 3000, prep, () => {
  const g = UI.g, bs = g.bldgs.find(b => b.owner === 0 && b.role === 'base'); bs.lv = 3; window.__B = bs; for (const b of g.bldgs.slice()) if (b.owner === 0 && b !== bs) removeBldg(g, b);
  const cx = bs.x + 20, cy = bs.y + 30;
  const D = __put(0, [['archipelago', 0, 0], ['bulwark', 30, -80], ['bulwark', 30, 80], ['lancer', 70, -30], ['lancer', 70, 30], ['aegis', -40, 60], ['wren', 90, 0]], cx + 150, cy + 60, 0.6);
  const B = __put(1, [['matriarch', 0, 0], ['leviathan', 40, -100], ['ravager', 100, -30], ['ravager', 100, 30], ['spitter', 20, 120], ['acidmaw', -30, 60], ['swarm', 130, 0], ['swarm', 130, -80], ['swarm', 130, 80], ['larva', 150, 40], ['larva', 150, -40], ['ravager', 110, 110]], cx + 620, cy + 260, Math.PI + 0.4);
  const M = __put(2, [['olympus', 0, 0], ['hammer', 30, -100], ['spear', 80, -40], ['spear', 80, 40], ['hedgehog', 40, 100], ['needle', 110, 0], ['needle', 110, 70], ['hammer', -40, 60]], cx + 240, cy + 640, -1.9);
  const Lg = __put(3, [['sovereign', 0, 0], ['basilica', 30, 100], ['paladin', 90, -40], ['paladin', 90, 40], ['herald', 120, 0], ['zealot', 60, -110]], cx + 660, cy - 150, 2.8);
  for (const u of D) u.o = { t: 'hold' };
  [B, M, Lg].forEach((arr, k) => execCmd(g, { t: 'move', am: 1, p: k + 1, u: arr.map(u => u.id), x: cx + 60, y: cy + 60 }));
  for (let i = 0; i < 3000 && !__near(360); i++) __fwd(1); __fwd(130); bs.hull = bs.hullMax * 0.5; UI.speed = 0.7;
  const far = u => !u.dead && Math.hypot(u.x - bs.x, u.y - bs.y) > 260, big = (a, b) => b.def.r - a.def.r; window.__A0 = g.ships.filter(u => u.owner === 2 && far(u)).sort(big)[0] || g.ships.filter(u => u.owner !== 0 && far(u)).sort(big)[0]; window.__D = D; window.__K = null; __hideBig();
} ], opt: { each: (i, n) => { __norings(); const b = __B, g = UI.g, t = i / n, k = Math.round(n * 0.42), f = __A0;
  if (i === k) { damage(g, b, 1e7, 'kin', null, 1, b.x + 80, b.y + 40, null, true); UI.speed = 0.28; window.__shk = 18; }
  if (i === k + 14 && __D[1] && !__D[1].dead) { damage(g, __D[1], 1e7, 'kin', null, 1, b.x, b.y, null, true); window.__shk = 8; }
  if (i === k + 30 && __D[0] && !__D[0].dead) { damage(g, __D[0], 1e7, 'kin', null, 1, b.x, b.y, null, true); window.__shk = 10; }
  const L = Math.hypot(f.x - b.x, f.y - b.y) || 1, ux = (f.x - b.x) / L, uy = (f.y - b.y) / L, p = Math.min(1, t / 0.42);
  if (i <= k || !__K) window.__K = [f.x + ux * (125 - p * 25) - uy * 34, 44 - p * 6, f.y + uy * (125 - p * 25) + ux * 34];
  const e = t < 0.42 ? 0 : __ez((t - 0.42) / 0.58), q = __K, end = [b.x + ux * 60 - uy * 10, 16, b.y + uy * 60 + ux * 10];
  __cam(__mix(q, end, e), [b.x, 12, b.y], 40 + e * 6, 0.04 + e * 0.14); } } });

/* 15 Der Held: das Flaggschiff der Allianz taucht aus Glut und Trümmern auf, flach von unten, Teleobjektiv */
S.push({ name: 'c15hero', sec: 6.4, steps: [game('expanse', 7, ['alliance', 'brood']), 3000, prep, () => {
  const g = UI.g, cx = 1500, cy = 3300, wr = o => g.wrecks.push(Object.assign({ owner: 0, id: g.nextId++, sal: 100, sal0: 100 }, o));
  wr({ ruin: 1, x: cx - 330, y: cy + 60, ang: 0.6, role: 'base', f: 'alliance', lv: 2, r: 64, until: g.time + 900 });
  wr({ ruin: 1, x: cx - 420, y: cy - 140, ang: 2.1, role: 'yard', f: 'alliance', lv: 1, r: 50, until: g.time + 900 });
  [['bulwark', -230, 120, 0.4, 3], ['haven', -300, -80, 2.6, 5], ['lancer', -180, -150, 4.0, 2], ['aegis', -380, 200, 5.2, 4], ['bulwark', -460, 20, 3.9, 6]].forEach(([type, dx, dy, ang, age]) => wr({ x: cx + dx, y: cy + dy, ang, type, until: g.time + 120 - age }));
  const A = __put(0, [['archipelago', 0, 0], ['lancer', -70, -95], ['lancer', -70, 95], ['bulwark', -150, -40], ['aegis', -160, 60]], cx - 250, cy, 0);
  const E = __put(0, [['lancer', -130, 40], ['bulwark', -190, -110], ['aegis', -280, 60], ['bulwark', -240, 170], ['haven', -330, -60]], cx - 250, cy, 0.3); for (const u of E) { u.o = { t: 'hold' }; u.hull = u.hullMax * 0.2; }
  execCmd(g, { t: 'move', p: 0, u: A.map(u => u.id), x: cx + 3000, y: cy }); window.__F = A[0]; window.__E = E; __pace(A[0], 20); window.__K = null;
  __cineInit(); __hideBig(); __planet({ dir: 3.0, el: 0.13, d: 9000, r: 1700, c1: '#b4785a', c2: '#3a2018', rel: 1.9, band: 60, tilt: 0.4 });
} ], opt: { each: (i, n) => { __norings(); const f = __F, t = i / n; if (!__K) window.__K = { x: f.x + 330, y: f.y + 12 };
  [12, 46, 88, 130].forEach((fr, j) => { if (i === fr && __E[j]) { __kill(__E[j]); window.__shk = Math.max(window.__shk, 4); } });
  /* Abstand zum Flaggschiff fest geführt (330 → 200), damit es nie durch die Kamera fährt */
  const e = __ez(t); __cam([f.x + 330 - 130 * e, 4 + t * 2, __K.y], [f.x, 14, f.y], 17 + t * 3, -0.02); } } });

module.exports = S;
