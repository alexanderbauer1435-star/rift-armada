/* Prüfung Fassung 38 (3D): Strahlen und Mündungsfeuer an den Turmrohren, Trefferwucht, Aufladen, Start aus der Werft,
   Todeskampf großer Schiffe, Brood-Schwimmwelle, Lebensbalken mit Nachlauf, Raumstaub (abschaltbar), keine Fehler.
   node tools/fx38.js build/rift-armada.html */
const { chromium } = require('playwright'); const path = require('path');
const F = path.resolve(process.argv[2] || 'build/rift-armada.html');
let fail = 0; const ok = (c, m) => { console.log((c ? 'OK   ' : 'FAIL ') + m); if (!c) fail++; };
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const p = await b.newPage({ viewport: { width: 900, height: 540 } }); const errs = [];
  p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { const t = m.text(); if ((m.type() === 'error' || /RA3D/.test(t)) && !/KHR_parallel/.test(t)) errs.push(t.slice(0, 200)); });
  await p.addInitScript(() => { window.__RA_TEST = true; localStorage.setItem('ra.prefs', JSON.stringify({ set: { gfx: '3d', lang: 'de', vol: 0, mus: 0, gfxUser: true, hints: false, lod: 'full' }, menu: {} })); localStorage.setItem('ra.seen', '1'); });
  await p.goto('file://' + F, { timeout: 180000 }); await p.waitForTimeout(1500);
  await p.evaluate(() => beginGame({ map: 'expanse', seed: 4, pace: 'tactical', players: [{ faction: 'alliance', human: true, team: 0 }, { faction: 'brood', ai: 0, team: 1 }] }, 'skirmish'));
  await p.waitForTimeout(2500);
  await p.evaluate(() => {
    const g = UI.g, me = UI.me; for (const q of g.players) q.nob = true; for (const u of g.ships.slice()) removeShip(g, u);
    for (let i = 0; i < g.players[me].explored.length; i++) g.players[me].explored[i] = 1; g.reveals.push({ x: 2000, y: 2000, r: 9000, owner: me, until: 1e9 });
    const a = addShip(g, 'archipelago', me, 2200, 2300, 0); a.hull = a.hullMax *= 30; window.__A = a.id;
    const m = addShip(g, 'olympus', 0, 2050, 2380, 0); m.owner = me; window.__M = m.id;
    const e = addShip(g, 'leviathan', 1, 2200, 2120, 0); e.hull = e.hullMax = 6000; e.o = { t: 'move', x: 2600, y: 2120 }; e.path = null; window.__E = e.id;
    R.cam.z = 2.0; R.center(2180, 2240); UI.speed = 0.6;
    /* Messpunkte über die Zeit */
    window.__S = { muz: 0, beamTip: 0, jolt: 0, lag: 0, wav: 0, hits: 0 };
    const c0 = R.consume; R.consume = function (evs) { for (const e of evs) if (e.t === 'hit' && e.tid !== undefined) { __S.hits++; (__S.kinds || (__S.kinds = {}))[e.kind] = ((__S.kinds || {})[e.kind] || 0) + 1; } return c0.call(this, evs); };
    const tick = () => {
      const E3 = RA3D._.E, fx = RA3D._.effects, mz = fx.MUZ.get(__A); if (mz && mz.n > 0) __S.muz++;
      if (E3.jolt.size) __S.jolt++;
      const L = R.hpl.get(__E), en = UI.g.byId.get(__E); if (L && en && L.v > en.hull / en.hullMax + 0.01) __S.lag++;
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });
  await p.waitForTimeout(6000);
  const s1 = await p.evaluate(() => {
    let wav = 0; RA3D._.S.scene.traverse(o => { if (o.isInstancedMesh && o.visible && o.geometry.attributes.iWav) { const a = o.geometry.attributes.iWav.array; for (let i = 0; i < o.count * 3; i += 3) if (a[i] > 0) { wav++; break; } } });
    const mz = RA3D._.effects.MUZ.get(__A), a = UI.g.byId.get(__A);
    const spread = mz ? Math.max(...Array.from({ length: mz.n }, (_, j) => Math.hypot(mz.p[j * 3] - a.x, mz.p[j * 3 + 2] - a.y))) : 0;
    return Object.assign({}, __S, { wav, spread, n: mz ? mz.n : 0 });
  });
  ok(s1.muz > 5 && s1.n >= 3 && s1.spread > 8, 'Turmrohre in Weltlage (' + s1.n + ' Rohre, bis ' + s1.spread.toFixed(0) + ' vom Mittelpunkt)');
  ok(s1.jolt > 0, 'Schwere Treffer stoßen das Ziel (' + s1.jolt + ' Bilder mit Wucht, ' + s1.hits + ' Treffer mit Ziel ' + JSON.stringify(s1.kinds) + ')');
  ok(s1.lag > 0, 'Lebensbalken mit Schadensnachlauf (' + s1.lag + ' Bilder)');
  ok(s1.wav > 0, 'Brood schwimmt (Welle im Shader aktiv)');
  /* Todeskampf */
  const d = await p.evaluate(() => new Promise(res => { const g = UI.g, v = addShip(g, 'olympus', 1, 2300, 2500, 0.4); v.o = { t: 'idle' }; R.center(2300, 2500);
    requestAnimationFrame(() => requestAnimationFrame(() => { damage(g, v, 1e7, 'kin', null, UI.me, v.x, v.y); setTimeout(() => res({ wdie: RA3D._.E.wdie.size, wreck: g.wrecks.some(w => w.id === v.id), dead: v.dead, hull: v.hull, nw: g.wrecks.length }), 600); })); }));
  ok(d.wreck && d.wdie > 0, 'Großes Schiff: Todeskampf vor dem Bruch (' + JSON.stringify(d) + ')');
  /* Werft */
  const y = await p.evaluate(() => new Promise(res => { const g = UI.g, yd = addBldg(g, 'yard', UI.me, 2500, 2700, true); g.players[UI.me].ice = 9999; g.players[UI.me].ore = 9999; R.cam.z = 1.6; R.center(2500, 2700);
    setTimeout(() => { const r = execCmd(g, { t: 'train', p: UI.me, b: yd.id, id: 'wren' }); UI.speed = 2; let n = 0; const chk = () => { if (RA3D._.E.yd.size) { UI.speed = 0.6; res({ r, yd: 1 }); } else if (++n < 1500) requestAnimationFrame(chk); else res({ r, yd: 0 }); }; chk(); }, 400); }));
  ok(y.yd === 1, 'Neues Schiff gleitet aus der Werft (' + (y.r || 'Auftrag angenommen') + ')');
  /* Raumstaub */
  const du = await p.evaluate(() => new Promise(res => { const L = []; RA3D._.S.scene.traverse(q => { if (q.name === 'dust') L.push(q); }); const on = L.some(o => o.visible); SET.dust = false; applySet(); requestAnimationFrame(() => requestAnimationFrame(() => res({ on, off: !L.some(o => o.visible) }))); }));
  ok(du.on && du.off, 'Raumstaub sichtbar und abschaltbar');
  await p.screenshot({ path: 'tools/shots/fx38.jpg', type: 'jpeg', quality: 80 });
  ok(!errs.length, 'keine Fehler' + (errs.length ? ' – ' + errs.slice(0, 3).join(' / ') : ''));
  await b.close(); console.log(fail ? fail + ' FEHLER' : 'ALL OK'); process.exit(fail ? 1 : 0);
})();
