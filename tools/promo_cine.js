/* Gemeinsame Bausteine für die Volks-Filme (ab Fassung 44): Spielstart, Aufräumen, Hilfen im Spiel.
   Die Funktionen laufen im Browser (promo29.js serialisiert sie), deshalb steht alles, was sie brauchen, in window.
   Aus promo43_scenes.js übernommen (der Legion-Film bleibt bei seiner eigenen Fassung). */
const game = (map, seed, fs) => `() => { beginGame({ map: '${map}', seed: ${seed}, pace: 'tactical', players: [${fs.map((f, i) => `{ faction: '${f}', ${i ? 'ai: 0' : 'human: true'}, team: ${i} }`).join(', ')}] }, 'skirmish'); }`;
/* Startschiffe weg, niemand verliert ohne Basis */
const clean = () => { window.__cine36 = true; const g = UI.g; for (const u of g.ships.slice()) removeShip(g, u); for (const q of g.players) q.nob = true; };
/* Stationen der Spieler weg (stehen sonst am Horizont) */
const nobase = () => { const g = UI.g; for (const b of g.bldgs.slice()) removeBldg(g, b); };
const helpers = () => { window.__cine36 = true; const g = UI.g;
  window.__cx = g.map.w / 2; window.__cy = g.map.h / 2 + 520;
  /* Schiffe in Formation (dx, dy relativ, um ang gedreht); sh: Schilde behalten */
  window.__put = (o, list, x, y, ang, sh) => list.map(([id, dx, dy, a2]) => { const u = addShip(g, id, o, x + Math.cos(ang) * dx - Math.sin(ang) * dy, y + Math.sin(ang) * dx + Math.cos(ang) * dy, ang + (a2 || 0)); if (!sh) { u.shieldMax = 0; u.shield = 0; } return u; });
  window.__mid = o => { let x = 0, y = 0, k = 0; for (const u of g.ships) if (!u.dead && (o < 0 || u.owner === o)) { x += u.x; y += u.y; k++; } return k ? { x: x / k, y: y / k } : null; };
  window.__tough = (arr, k) => { for (const u of arr) { u.hullMax *= k || 8; u.hull = u.hullMax; } };
  window.__kill = u => { if (u && !u.dead) damage(UI.g, u, 1e7, 'kin', null, u.owner === 0 ? 1 : 0, u.x, u.y, null, true); };
  window.__pace = (u, v) => { const x0 = u.x, y0 = u.y; __fwd(20); const s = Math.hypot(u.x - x0, u.y - y0) / (20 * STEP); UI.speed = s > 1 ? Math.min(1, v / s) : 1; return s; };
  window.__norings = () => { for (const u of g.ships) if (u.def.flag && FCMD[u.def.f]) u.abT[FCMD[u.def.f].ab] = 0; };
  /* Zufall mit festem Startwert (gleiche Aufnahme bei jedem Lauf) */
  window.__rnd = (s => () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296)(7);
  /* Licht der Szene (0 … 1): gedämpft für Dunkelheit, Gegenlicht bleibt für die Umrisse */
  window.__lights = k => { const S = RA3D._.S; if (!S.__b) S.__b = { key: S.key.intensity, rim: S.rim.intensity, fill: S.fill.intensity, hemi: S.hemi.intensity };
    const b = S.__b; S.key.intensity = b.key * k; S.fill.intensity = b.fill * k; S.rim.intensity = b.rim * (0.45 + 0.55 * k); S.hemi.intensity = b.hemi * (0.3 + 0.7 * k); };
  /* Nebelbänder, Trümmerfelder, Felsen und große Eiskörper der Karte aus (von der Seite flache Platten) */
  window.__hideClutter = () => { const w = RA3D._.S.scene.getObjectByName('world'); if (w) for (const nm of ['debris', 'fields']) { const o = w.getObjectByName(nm); if (o) Object.defineProperty(o, 'visible', { get: () => false, set() {}, configurable: true }); }
    __hideRocks(); __hideBig(); }; };
const survival = fac => [`() => { window.__cine36 = true; toMenu(); MENU.mode = 'survival'; MENU.faction = '${fac}'; document.getElementById('mWaves').click(); }`, 400, () => { document.getElementById('mStart').click(); }, 3500];
const start = (map, seed, fs) => [game(map, seed, fs), 3000, clean, helpers];
const startBare = (map, seed, fs) => [game(map, seed, fs), 3000, clean, nobase, helpers];
module.exports = { game, clean, nobase, helpers, survival, start, startBare };
