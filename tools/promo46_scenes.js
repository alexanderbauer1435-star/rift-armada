/* Nexus-Film Fassung 46 »Rift Armada – The Nexus«: 7 Kinoszenen.
   Die Nexus-KI spricht in erster Person – ruhig, weitläufig, maschinell.
   Reihenfolge: n01 Netzwerk · n02 Stille · n03 Prime Facet · [Titel] · n04 Verschmelzung ·
                n05 Eingliedern · n06 Strahlen · n07 Armada
   WICHTIG: sec = Aufnahmedauer in Sekunden (nicht Verzögerung).
            Muss ≥ start + dur (aus EDIT) sein; Aktionen während der Aufnahme in opt.each. */
'use strict';
const { startBare } = require('./promo_cine.js');
const S = [];

/* ===== n01 Netzwerk: aktive Tore, Nexus-Flotte ============================== */
S.push({ name: 'n01network', sec: 8.5, steps: [
  ...startBare('twingates', 4, ['nexus']),
  () => {
    const g = UI.g, pi = 0;
    const gt = g.gates[0];
    const gx = gt.x, gy = gt.y;
    __put(pi, [
      ['facet',    0,    0,   0.10],
      ['colossus', -210,  80, -0.10],
      ['monolith',  200, -90,  0.20],
      ['monolith', -130,-170, -0.20],
      ['prism',     90,  170,  0.00],
      ['prism',   -190,   90,  0.00],
      ['prism',    250,  -60,  0.08],
      ['spire',    170, -230,  0.00],
      ['conduit', -250,  170,  0.00],
      ['shard',    60,   270,  0.00],
      ['shard',   -90,   320,  0.00],
      ['shard',   310,    80,  0.00],
    ], gx + 180, gy - 90, 0.3);
    __tough(g.ships, 20); __norings(); __hideClutter();
    __cam([gx + 240, 1350, gy + 720], [gx + 80, 0, gy - 220], 35, 0);
  },
]});

/* ===== n02 Stille: Tor tot, ein Schiff im Dunkel ============================= */
S.push({ name: 'n02alone', sec: 8.0, steps: [
  ...startBare('twingates', 4, ['nexus']),
  () => {
    const g = UI.g, pi = 0;
    const cx = __cx - 60, cy = __cy + 240;
    const f = __put(pi, [['facet', 0, 0]], cx, cy, 0)[0];
    __tough([f], 20); __norings();
    for (const gt of g.gates) gt.state = 'dead';
    __lights(0.05); __hideClutter();
    __cam([cx - 110, 1850, cy - 320], [cx, 0, cy], 27, -0.03);
  },
]});

/* ===== n03 Prime Facet: Vorderansicht vor Kristallplanet ===================== */
S.push({ name: 'n03facet', sec: 8.5, steps: [
  ...startBare('expanse', 7, ['nexus']),
  () => {
    const g = UI.g, pi = 0;
    const cx = __cx - 380, cy = __cy + 280;
    __put(pi, [['facet', 0, 0]], cx, cy, -0.18);
    __tough(g.ships, 20); __norings(); __hideClutter();
    __planet({ dir: 225, el: 14, d: 8000, r: 1550, c1: '#7030a0', c2: '#280848', c3: '#c098f0', rel: 1.6, band: 0, spots: 70, tilt: 0.12 });
    __cam([cx - 50, 850, cy + 420], [cx, 60, cy], 20, 0);
  },
]});

/* ===== n04 Verschmelzung: Prismen → Monolith ================================
   Merge feuert bei 0.8s Aufnahmezeit (= 0.5s Clip-Zeit, da start=0.3).        */
S.push({ name: 'n04merge', sec: 8.5, steps: [
  ...startBare('expanse', 7, ['nexus']),
  () => {
    const g = UI.g, pi = 0;
    const cx = __cx - 60, cy = __cy + 220;
    window.__mp = __put(pi, [
      ['prism', -80,  40],
      ['prism',  80,  40],
      ['prism',   0,-100],
    ], cx, cy, 0);
    __put(pi, [
      ['prism', -300, -60], ['prism', 280, 80],
      ['shard', -180, 180], ['shard', 220,-140], ['shard', 60, 320],
    ], cx, cy, 0);
    __tough(g.ships, 20); __norings(); __hideClutter();
    window.__mcx = cx; window.__mcy = cy; window.__mpi = pi; window.__mfired = false;
    __cam([cx - 240, 1150, cy - 440], [cx, 50, cy - 60], 32, 0);
  },
], opt: { each: (i, n) => {
  /* Merge bei ~0.8s Aufnahmezeit (Frame 24 von ~255) */
  if (!window.__mfired && i >= Math.round(n * 0.8 / 8.5)) {
    window.__mfired = true;
    const g = UI.g, pi = window.__mpi, cx = window.__mcx, cy = window.__mcy;
    for (const u of (window.__mp || [])) if (u && !u.dead) removeShip(g, u);
    const mn = addShip(g, 'monolith', pi, cx, cy, 0);
    mn.merged = 1; mn.shieldMax = 0; mn.shield = 0;
    ev(g, 'merge', { x: cx, y: cy, owner: pi, r: 27, type: 'monolith', id: mn.id });
  }
} } });

/* ===== n05 Eingliedern: Absorber übernehmen Allianz-Schiffe =================
   Drei Übernahmen bei Clip-Zeiten 0.8 / 2.0 / 3.2 (Aufnahmezeit +0.3s).     */
S.push({ name: 'n05absorb', sec: 7.8, steps: [
  ...startBare('expanse', 7, ['nexus', 'alliance']),
  () => {
    const g = UI.g, pi = 0;
    const cx = __cx, cy = __cy + 80;
    window.__alli = __put(1, [
      ['haven',    0,   0],
      ['bulwark',  90,-130],
      ['aegis',  -110, 110],
    ], cx + 320, cy, Math.PI);
    __put(pi, [
      ['assimilator',   0,   0],
      ['assimilator',  60,-110],
      ['assimilator', -60, 110],
    ], cx - 80, cy + 40, 0);
    __put(pi, [
      ['prism', -300, 60], ['prism', -200,-180], ['facet', -420, 10],
    ], cx, cy, 0);
    __tough(g.ships, 20); __norings(); __hideClutter();
    window.__abFired = [false, false, false];
    __cam([cx - 220, 1050, cy - 360], [cx + 160, 0, cy], 29, 0.02);
  },
], opt: { each: (i, n) => {
  /* Clip-Zeiten: 0.8 / 2.0 / 3.2  →  Aufnahme: 1.1 / 2.3 / 3.5  →  relativ: /7.8 */
  const ts = [1.1 / 7.8, 2.3 / 7.8, 3.5 / 7.8];
  ts.forEach((t, k) => {
    if (!window.__abFired[k] && i >= Math.round(n * t)) {
      window.__abFired[k] = true;
      const g = UI.g, tgt = (window.__alli || [])[k];
      if (tgt && !tgt.dead) captureEntity(g, tgt, 1, 0);
    }
  });
} } });

/* ===== n06 Strahlen: fcSync-Breitfeuer gegen Feinde ========================
   Beam feuert bei 0.5s Clip-Zeit (= 0.8s Aufnahmezeit).                       */
S.push({ name: 'n06beam', sec: 8.5, steps: [
  ...startBare('expanse', 7, ['nexus', 'mars']),
  () => {
    const g = UI.g, pi = 0;
    const cx = __cx, cy = __cy;
    const nex = __put(pi, [
      ['facet',    0,    0, 0.15],
      ['monolith',-180,  90,-0.10],
      ['prism',   110, -120, 0.00],
      ['prism',  -110, -190, 0.00],
      ['prism',   180,  110, 0.00],
      ['conduit', -60, -290, 0.00],
    ], cx - 220, cy + 100, 0.2);
    const enemies = __put(1, [
      ['olympus',   340,  -60, 0],
      ['olympus',   420,   90, 0],
      ['hammer',    380, -190, 0],
      ['spear',     300,  170, 0],
      ['longshot',  460,   10, 0],
    ], cx + 120, cy, Math.PI);
    __tough(g.ships, 25); __norings(); __hideClutter();
    window.__nexFacet = nex[0];
    window.__beamFired = false;
    __cam([cx - 440, 1550, cy - 540], [cx + 80, 0, cy + 80], 40, 0);
  },
], opt: { each: (i, n) => {
  /* Beam bei ~0.8s Aufnahmezeit (Frame 24 von ~255) */
  if (!window.__beamFired && i >= Math.round(n * 0.8 / 8.5)) {
    window.__beamFired = true;
    const g = UI.g;
    if (window.__nexFacet && !window.__nexFacet.dead)
      execCmd(g, { t: 'ab', p: 0, u: [window.__nexFacet.id], id: 'fcSync' });
  }
} } });

/* ===== n07 Armada: volle Nexus-Flotte vor Kristallplanet ==================== */
S.push({ name: 'n07armada', sec: 8.5, steps: [
  ...startBare('expanse', 7, ['nexus']),
  () => {
    const g = UI.g, pi = 0;
    const cx = __cx, cy = __cy + 80;
    __put(pi, [
      ['colossus',    0,    0, 0.00],
      ['facet',    -290,  -60,-0.08],
      ['facet',     300,   70, 0.08],
      ['monolith', -170,  190,-0.05],
      ['monolith',  210, -190, 0.05],
      ['monolith',   70, -290, 0.00],
      ['prism',    -400,   70, 0.00],
      ['prism',     380, -120, 0.00],
      ['prism',     -90,  330, 0.00],
      ['prism',     190,  290, 0.00],
      ['prism',    -320, -210, 0.00],
      ['prism',     460,   30, 0.00],
      ['spire',    -210, -310, 0.00],
      ['spire',     250,  250, 0.00],
      ['spire',    -460,  110, 0.00],
      ['conduit',   110, -370, 0.00],
      ['conduit',  -130,  420, 0.00],
      ['lodestar',  490,  -70, 0.00],
      ['shard',    -520,    0, 0.00],
      ['shard',     520,  110, 0.00],
      ['shard',       0,  480, 0.00],
    ], cx, cy, 0.1);
    __tough(g.ships, 20); __norings(); __hideClutter();
    __planet({ dir: 185, el: 11, d: 8000, r: 2100, c1: '#7030a0', c2: '#280848', c3: '#c098f0', rel: 1.6, band: 0, spots: 70, tilt: 0.12 });
    __cam([cx - 320, 2750, cy - 820], [cx + 120, 0, cy + 200], 44, -0.04);
  },
]});

module.exports = S;
