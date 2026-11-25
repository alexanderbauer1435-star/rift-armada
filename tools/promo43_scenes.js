/* Legion-Film (Fassung 43) »The Golden Legion«: Kinoszenen aus Sicht der Goldenen Legion, 1920×1080.
   SCENES=tools/promo43_scenes.js PREFIX=v- DPR=1.5 node tools/promo29.js build/rift-armada.html [szenen]
   Erzählung: die Legion schläft dunkel am erloschenen Tor → das Tor flammt auf, das Licht kehrt zurück, Schiff um Schiff
   erwacht → das letzte Flaggschiff → die Brood quillt aus dem Riss → Lichtlanzen → ein Held fällt → das Flaggschiff fällt
   und steht wieder auf, der gefallene Held erwacht → die Armada zieht vor dem goldenen Planeten. */
const game = (map, seed, fs) => `() => { beginGame({ map: '${map}', seed: ${seed}, pace: 'tactical', players: [${fs.map((f, i) => `{ faction: '${f}', ${i ? 'ai: 0' : 'human: true'}, team: ${i} }`).join(', ')}] }, 'skirmish'); }`;
/* Startschiffe weg, niemand verliert ohne Basis */
const clean = () => { window.__cine36 = true; const g = UI.g; for (const u of g.ships.slice()) removeShip(g, u); for (const q of g.players) q.nob = true; };
/* Stationen der Spieler weg (stehen sonst am Horizont) */
const nobase = () => { const g = UI.g; for (const b of g.bldgs.slice()) removeBldg(g, b); };
/* Hilfen (eigener Schritt, damit auch die Überlebensszene sie hat) */
const helpers = () => { window.__cine36 = true; const g = UI.g;
  window.__LEG = [['sovereign', 0, 0], ['basilica', 60, -170], ['bastion', 70, 170], ['paladin', 140, -70], ['paladin', 140, 80], ['inquisitor', -90, -120], ['reliquary', -100, 140], ['herald', 210, -10], ['zealot', 200, -170], ['zealot', 200, 180], ['sanctum', -190, 20], ['oracle', -40, -260], ['templar', -40, 270]];
  window.__cx = g.map.w / 2; window.__cy = g.map.h / 2 + 520;
  window.__put = (o, list, x, y, ang) => list.map(([id, dx, dy, a2]) => { const u = addShip(g, id, o, x + Math.cos(ang) * dx - Math.sin(ang) * dy, y + Math.sin(ang) * dx + Math.cos(ang) * dy, ang + (a2 || 0)); u.shieldMax = 0; u.shield = 0; return u; });
  window.__mid = o => { let x = 0, y = 0, k = 0; for (const u of g.ships) if (!u.dead && (o < 0 || u.owner === o)) { x += u.x; y += u.y; k++; } return k ? { x: x / k, y: y / k } : null; };
  window.__tough = (arr, k) => { for (const u of arr) { u.hullMax *= k || 8; u.hull = u.hullMax; } };
  window.__kill = u => { if (u && !u.dead) damage(UI.g, u, 1e7, 'kin', null, 1, u.x, u.y, null, true); };
  window.__pace = (u, v) => { const x0 = u.x, y0 = u.y; __fwd(20); const s = Math.hypot(u.x - x0, u.y - y0) / (20 * STEP); UI.speed = s > 1 ? Math.min(1, v / s) : 1; return s; };
  window.__norings = () => { for (const u of g.ships) if (u.def.flag && FCMD[u.def.f]) u.abT[FCMD[u.def.f].ab] = 0; };
  /* Wachschlaf: dunkles, treibendes Wrack ohne Verfall */
  window.__sleep = arr => { for (const u of arr) { makeDerelict(g, u); u.dormant = 0; u.derT = g.time + 1e5; } };
  /* Erwachen: wieder bemannt; große Schiffe mit der goldenen Druckwelle der Wiederauferstehung, kleine mit Ring und Funken */
  window.__wake = u => { if (!u || u.dead) return; recrewShip(g, u, 1); u.dormant = 0; const e = g.ev[g.ev.length - 1]; if (e && e.t === 'recrew') g.ev.pop();
    if (u.def.r >= 25) ev(g, 'resurrect', { x: u.x, y: u.y, owner: u.owner, id: u.id });
    else { const fx = RA3D._.E.fx && RA3D._.E.fx.spawn; if (fx) { fx.ring(u.x, u.y, u.def.r * 4, '#f2c14e', 0.9); fx.flash(u.x, u.y, u.def.r * 2.4, '#fff1c8', 0.35); fx.spark(u.x, u.y, 14, 90, '#f2c14e'); } } };
  /* Licht der Szene (0 … 1): im Wachschlaf gedämpft, Gegenlicht bleibt für die Umrisse */
  window.__lights = k => { const S = RA3D._.S; if (!S.__b) S.__b = { key: S.key.intensity, rim: S.rim.intensity, fill: S.fill.intensity, hemi: S.hemi.intensity };
    const b = S.__b; S.key.intensity = b.key * k; S.fill.intensity = b.fill * k; S.rim.intensity = b.rim * (0.45 + 0.55 * k); S.hemi.intensity = b.hemi * (0.3 + 0.7 * k); };
  /* Nebelbänder, Trümmerfelder, Felsen und große Eiskörper der Karte aus (von der Seite flache Platten) */
  window.__hideClutter = () => { const w = RA3D._.S.scene.getObjectByName('world'); if (w) for (const nm of ['debris', 'fields']) { const o = w.getObjectByName(nm); if (o) Object.defineProperty(o, 'visible', { get: () => false, set() {}, configurable: true }); }
    __hideRocks(); __hideBig(); }; };
const survival = fac => [`() => { window.__cine36 = true; toMenu(); MENU.mode = 'survival'; MENU.faction = '${fac}'; document.getElementById('mWaves').click(); }`, 400, () => { document.getElementById('mStart').click(); }, 3500];
const start = (map, seed, fs) => [game(map, seed, fs), 3000, clean, helpers];
const startBare = (map, seed, fs) => [game(map, seed, fs), 3000, clean, nobase, helpers];
const S = [];

/* gemeinsamer Aufbau für Wachschlaf und Erwachen: die Legion treibt dunkel vor dem erloschenen Tor */
const sleepSetup = () => {
  const g = UI.g, gt = g.gates[3], pr = g.byId.get(gt.pair); window.__G = [gt, pr]; for (const x of [gt, pr]) { x.state = 'dead'; x.owner = -1; }
  const A = __put(0, __LEG, gt.x - 430, gt.y, 0); A.forEach((u, k) => { u.ang += Math.sin(k * 1.7) * 0.25; }); __sleep(A); __fwd(30); UI.speed = 0.6; window.__A = A;
  __cineInit(); __hideClutter(); __lights(0.2); __planet({ dir: 5.85, el: 0.2, d: 9000, r: 1500, c1: '#9aa6c4', c2: '#1d2236', rel: 1.5, band: 60, tilt: 0.3 }); };

/* l01 Wachschlaf: dunkle Rümpfe vor einem kalten Planeten, Kamera gleitet tief an ihnen entlang, am Ende flackert das Tor */
S.push({ name: 'l01sleep', sec: 7.4, steps: startBare('twingates', 4, ['legion', 'brood']).concat([sleepSetup]), opt: { each: (i, n) => { const [gt, pr] = __G, t = i / n;
  const fl = t >= 0.74 && (t < 0.79 || (t > 0.86 && t < 0.9)); gt.state = pr.state = fl ? 'flicker' : 'dead'; __lights(fl && i % 3 === 0 ? 0.75 : 0.2);
  const e = __ez(t), s = __A[0]; __cam([s.x - 115 + e * 70, 5, s.y + 82 - e * 12], [s.x + 70, 24, s.y - 30], 38, 0.03); } } });

/* l02 Erwachen: das Tor flammt auf, das Licht kehrt zurück, das Flaggschiff erwacht zuerst, dann Schiff um Schiff;
   am Ende zünden die Triebwerke, die Legion fährt auf das Tor zu */
S.push({ name: 'l02wake', sec: 8, steps: startBare('twingates', 4, ['legion', 'brood']).concat([sleepSetup, () => { window.__ord = __A.slice(1).sort((a, b) => b.x - a.x); }]), opt: { each: (i, n) => { __norings(); const [gt, pr] = __G, t = i / n, g = UI.g;
  if (t < 0.2) { gt.state = pr.state = (i % 7 < 3 || t > 0.14) ? 'flicker' : 'dead'; } else if (gt.state !== 'active') { gt.state = pr.state = 'active'; gt.owner = pr.owner = 0; gt.mode = pr.mode = 'bridge'; ev(g, 'gateOn', { x: gt.x, y: gt.y, owner: 0, id: gt.id }); window.__shk = 3; }
  __lights(0.2 + 0.8 * __ez(Math.max(0, Math.min(1, (t - 0.2) / 0.22))));
  if (i === Math.round(n * 0.3)) { __wake(__A[0]); window.__shk = 7; }
  __ord.forEach((u, k) => { if (i === Math.round(n * (0.4 + k * 0.028))) __wake(u); });
  if (i === Math.round(n * 0.84)) execCmd(g, { t: 'move', p: 0, u: __A.map(u => u.id), x: gt.x + 200, y: gt.y });
  const e = __ez(t), s = __A[0]; __cam([s.x - 210 + e * 60, 36 - e * 12, s.y - 130 + e * 40], [s.x + 260, 6, s.y + 10], 40, -0.02); } } });

/* l03 Das letzte Flaggschiff: Kathedralenschiff vor dem goldenen Planeten, flach, Teleobjektiv, Geleit zu beiden Seiten */
S.push({ name: 'l03sovereign', sec: 7.8, steps: startBare('expanse', 7, ['legion', 'brood']).concat([() => {
  const g = UI.g, cx = 1300, cy = 3300;
  const A = __put(0, [['sovereign', 0, 0], ['paladin', -80, -110], ['paladin', -90, 115], ['herald', -40, -190], ['herald', -50, 200], ['basilica', -230, -60], ['bastion', -250, 150], ['zealot', -150, -260]], cx, cy, 0);
  execCmd(g, { t: 'move', p: 0, u: A.map(u => u.id), x: cx + 3000, y: cy }); window.__F = A[0]; __pace(A[0], 18); window.__K = null;
  __cineInit(); __hideClutter(); __planet({ dir: 3.08, el: 0.1, d: 9000, r: 2000, c1: '#e3b86e', c2: '#5c3a1a', rel: 1.7, band: 70, tilt: 0.35 });
} ]), opt: { each: (i, n) => { __norings(); const f = __F, t = i / n; if (!__K) window.__K = { x: f.x + 360, y: f.y + 30 };
  const e = __ez(t); __cam([f.x + 360 - 150 * e, 2 + t * 3, __K.y - t * 10], [f.x, 16, f.y], 16 + t * 4, -0.025); } } });

/* l04 Der Riss: über die Schultern der Legion auf den Riss, die Brood quillt heraus */
S.push({ name: 'l04rift', sec: 6.6, steps: survival('legion').concat([helpers, () => {
  const g = UI.g, W = g.wave; W.n = 8; W.next = 10.4; for (let i = 0; i < 4000 && !(W.soon && W.soon.length); i++) { stepGame(g); g.ev.length = 0; }
  const r = W.soon[0], me = UI.me, a = Math.atan2(g.map.h / 2 - r.y, g.map.w / 2 - r.x);
  for (const u of g.ships.slice()) if (u.owner === me) removeShip(g, u);
  ['sovereign', 'paladin', 'bastion', 'basilica', 'paladin', 'inquisitor', 'herald', 'zealot', 'herald'].forEach((id, k) => { const b2 = a + (k - 4) * 0.13, d = 560 + (k % 2) * 50 + (id === 'sovereign' ? 40 : 0); const u = addShip(g, id, me, r.x + Math.cos(b2) * d, r.y + Math.sin(b2) * d, b2 + Math.PI); u.o = { t: 'hold' }; u.shieldMax = 0; u.shield = 0; });
  window.__R = { x: r.x, y: r.y, a }; W.next = 1.4; UI.speed = 0.85; __cineInit(); __hideClutter();
} ]), opt: { each: (i, n) => { __norings(); const q = __R, t = i / n, e = __ez(t), d = 800 - e * 90, b = q.a + 0.07 - t * 0.06;
  if (i > 8 && i % 3 === 0) waveEmerge(UI.g, { t: ['ravager', 'swarm', 'spitter', 'larva', 'swarm', 'acidmaw', 'ravager', 'larva', 'leviathan', 'swarm', 'spitter', 'larva', 'swarm', 'matriarch'][(i / 3 | 0) % 14], x: q.x, y: q.y });
  __cam([q.x + Math.cos(b) * d, 30 - e * 8, q.y + Math.sin(b) * d], [q.x, 14, q.y], 32, 0.02); } } });

/* l05 Lichtlanzen: Kamera tief an der Linie der Legion entlang, die Brood stürmt von rechts heran */
S.push({ name: 'l05lances', sec: 5.6, steps: startBare('expanse', 9, ['legion', 'brood']).concat([() => {
  const g = UI.g, cx = 1200, cy = 3350;
  const A = __put(0, [['basilica', 0, 0], ['paladin', 10, 100], ['inquisitor', 0, -110], ['bastion', 0, 220], ['paladin', 10, -220], ['templar', 0, 330], ['templar', 0, -330], ['sovereign', -120, 40], ['ballista', -110, -200], ['ballista', -110, 260]], cx, cy, 0);
  for (const u of A) u.o = { t: 'hold' }; __tough(A, 12);
  const ids = ['ravager', 'swarm', 'larva', 'swarm', 'spitter', 'ravager', 'acidmaw', 'larva', 'swarm', 'leech'], B = []; let s = 5; const rnd = () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296;
  for (let k = 0; k < 40; k++) B.push(addShip(g, ids[k % ids.length], 1, cx + 330 + rnd() * 240, cy - 360 + rnd() * 720, Math.PI));
  B.push(addShip(g, 'leviathan', 1, cx + 520, cy - 120, Math.PI), addShip(g, 'leviathan', 1, cx + 560, cy + 200, Math.PI), addShip(g, 'matriarch', 1, cx + 640, cy + 40, Math.PI)); __tough(B, 4);
  execCmd(g, { t: 'move', am: 1, p: 1, u: B.map(u => u.id), x: cx, y: cy }); __fwd(80); window.__C = { x: cx, y: cy }; UI.speed = 0.55; __cineInit(); __hideClutter();
} ]), opt: { each: (i, n) => { __norings(); const c = __C, t = i / n; if (i % 12 === 5) window.__shk = Math.max(window.__shk, 2.5);
  __cam([c.x - 300 + t * 60, 60 - t * 12, c.y + 260 - t * 40], [c.x + 200, 0, c.y - 20], 42, -0.03); } } });

/* l06 Ein Held fällt: die Brood fällt über einen Paladin her, er erlischt zum goldenen Wrack (ruht) – Zeitlupe */
S.push({ name: 'l06fall', sec: 6.4, steps: startBare('expanse', 7, ['legion', 'brood']).concat([() => {
  const g = UI.g, T = __put(0, [['paladin', 0, 0]], __cx + 40, __cy, Math.PI)[0]; __tough([T], 40); T.o = { t: 'hold' };
  const E = __put(0, [['herald', 120, -140], ['zealot', 160, 120]], __cx + 40, __cy, Math.PI); for (const u of E) u.o = { t: 'hold' }; __tough(E, 20);
  const B = __put(1, [['leviathan', 0, 0], ['ravager', 30, -70], ['ravager', 20, 80], ['swarm', 50, -130], ['swarm', 60, 140], ['larva', 70, 30], ['acidmaw', -60, 60], ['spitter', -50, -80]], __cx - 120, __cy, 0);
  execCmd(g, { t: 'attack', p: 1, u: B.map(u => u.id), e: T.id }); __fwd(150); window.__T = T; window.__B = B; UI.speed = 0.5; __cineInit(); __hideClutter(); window.__X = { x: T.x, y: T.y };
} ]), opt: { each: (i, n) => { __norings(); const t = i / n, T = __T;
  if (i === Math.round(n * 0.4)) { __kill(T); window.__shk = 9; UI.speed = 0.22; for (const u of __B) if (!u.dead) { u.o = { t: 'hold' }; u.tgt = 0; } }
  if (i > n * 0.4) for (const u of __B) if (!u.dead) u.tgt = 0;
  const X = __X, a = -0.4 + t * 0.28, d = 100 - t * 18; __cam([X.x + Math.cos(a) * d, 22 - t * 7, X.y + Math.sin(a) * d], [X.x - 40, 7, X.y + 4], 40, 0.05); } } });

/* l07 Wiederauferstehung: die Brood reißt das letzte Flaggschiff nieder – goldener Blitz, es steht wieder; die Druckwelle
   zerreißt die Angreifer; dann erwacht auch der gefallene Paladin daneben */
S.push({ name: 'l07rise', sec: 7.4, steps: startBare('expanse', 7, ['legion', 'brood']).concat([() => {
  const g = UI.g, cx = __cx, cy = __cy, S0 = __put(0, [['sovereign', 0, 0]], cx, cy, 0.3)[0]; __tough([S0], 6); S0.o = { t: 'hold' };
  const P0 = addShip(g, 'paladin', 0, cx - 44, cy - 84, 0.3); P0.shieldMax = 0; P0.shield = 0; P0.hero = 'Lucan'; __sleep([P0]); P0.dormant = 1; P0.hull = P0.hullMax * 0.4;
  const B = __put(1, [['leviathan', 140, 0], ['matriarch', 220, -120], ['ravager', 100, -90], ['ravager', 110, 90], ['swarm', 160, -40], ['swarm', 170, 50], ['larva', 130, 140], ['acidmaw', 60, -150], ['spitter', 200, 120], ['leviathan', -40, -170]], cx, cy, 0.3);
  execCmd(g, { t: 'attack', p: 1, u: B.map(u => u.id), e: S0.id }); __fwd(140); S0.hull = S0.hullMax * 0.2; window.__S = S0; window.__P = P0; window.__B = B; UI.speed = 0.55; __cineInit(); __hideClutter();
  window.__X = { x: S0.x, y: S0.y };
} ]), opt: { each: (i, n) => { __norings(); const t = i / n, S0 = __S, k = Math.round(n * 0.3);
  if (i === k) { __kill(S0); window.__shk = 14; UI.speed = 0.3; }
  if (i === k + 4) { for (const u of __B) if (!u.dead && Math.hypot(u.x - S0.x, u.y - S0.y) < 260 && u.def.id !== 'leviathan') __kill(u); window.__shk = 10; }
  if (i === Math.round(n * 0.66)) { __wake(__P); window.__shk = 5; UI.speed = 0.45; }
  if (i > k) for (const u of __B) if (!u.dead) { u.tgt = 0; u.o = { t: 'hold' }; }
  const X = __X, e = __ez(t), a = 3.75 - t * 0.3, d = 250 - e * 40; __cam([X.x + Math.cos(a) * d, 12 + e * 4, X.y + Math.sin(a) * d], [X.x - 10, 18, X.y - 20], 32 + e * 4, -0.03); } } });

/* l08 Die Armada: die ganze Legion im Verband vor dem goldenen Planeten, seitliche Fahrt mit Teleobjektiv */
S.push({ name: 'l08armada', sec: 7.4, steps: startBare('expanse', 7, ['legion', 'brood']).concat([() => {
  const g = UI.g, cx = 900, cy = 3300;
  const A = __put(0, [['sovereign', 0, 0], ['basilica', -120, -140], ['basilica', -130, 150], ['paladin', 80, -90], ['paladin', 70, 100], ['bastion', -40, -250], ['bastion', -50, 260], ['inquisitor', -230, 0],
    ['herald', 150, -190], ['herald', 150, 200], ['zealot', 180, 0], ['oracle', 230, -100], ['oracle', 230, 110], ['reliquary', -280, -170], ['sanctum', -290, 180], ['templar', -350, 0], ['zealot', 280, -260], ['zealot', 270, 270],
    ['censer', -170, -330], ['hospitaller', -400, 90], ['ballista', -420, -100], ['templar', -40, 380]], cx, cy, 0);
  execCmd(g, { t: 'move', p: 0, u: A.map(u => u.id), x: cx + 4000, y: cy }); window.__F = A[0]; __pace(A[0], 24); window.__A = A;
  __cineInit(); __hideClutter(); __planet({ dir: 1.62, el: -0.05, d: 9000, r: 3000, c1: '#e6bb72', c2: '#6a4220', rel: -1.7, band: 90, tilt: 0.3 });
} ]), opt: { each: (i, n) => { __norings(); const t = i / n, m = __mid(0); if (!m) return; if (!window.__C0) window.__C0 = { x: m.x, y: m.y };
  const c = __C0, cx = c.x + (m.x - c.x) * 0.82 - 150 + t * 70; __cam([cx, 80 - t * 22, m.y - 540], [m.x + 60 - t * 30, 0, m.y + 30], 27, 0.02); } } });

module.exports = S;
