/* Bildprüfung Fassung 36: weicher Tordurchflug. Ein Schlachtschiff taucht Bug voran in die Torebene ein (Abbild fliegt
   weiter, der Teil hinter der Ebene verschwindet), ein Kreuzer schiebt sich aus der Ebene des Gegentors heraus.
   Zeitlupe (UI.speed 0,2), damit die Übergänge auf mehreren Bildern liegen. 3D und 2D.
   node tools/gate36.js build/rift-armada.html [ordner] */
const { chromium } = require('playwright'); const path = require('path'), fs = require('fs');
const F = path.resolve(process.argv[2] || 'build/rift-armada.html'), OUT = process.argv[3] || 'tools/shots';
(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const res = []; let ok = true; const errs = [];
  for (const gfx of ['3d', '2d']) {
    const p = await b.newPage({ viewport: { width: 900, height: 500 } });
    p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { const t = m.text(); if ((m.type() === 'error' || /RA3D/.test(t)) && !/KHR_parallel/.test(t)) errs.push(t); });
    await p.addInitScript(g => { window.__RA_TEST = true; localStorage.setItem('ra.prefs', JSON.stringify({ set: { gfx: g, lang: 'de', vol: 0, mus: 0, gfxUser: true, hints: false }, menu: {} })); localStorage.setItem('ra.seen', '1'); }, gfx);
    await p.goto('file://' + F, { timeout: 180000 }); await p.waitForTimeout(1500);
    await p.evaluate(() => beginGame({ map: 'twingates', seed: 4, pace: 'tactical', players: [{ faction: 'alliance', human: true, team: 0 }, { faction: 'mars', ai: 0, team: 1 }] }, 'skirmish'));
    await p.waitForTimeout(3000);
    await p.evaluate(() => {
      const g = UI.g, me = UI.me; for (const q of g.players) q.nob = true;
      for (const u of g.ships.slice()) if (u.owner !== me) removeShip(g, u);
      for (let i = 0; i < g.players[me].explored.length; i++) g.players[me].explored[i] = 1; g.reveals.push({ x: g.map.w / 2, y: g.map.h / 2, r: 9000, owner: me, until: 1e9 });
      const gt = g.gates[0], pair = g.byId.get(gt.pair); for (const x of [gt, pair]) { x.state = 'active'; x.owner = me; x.mode = 'bridge'; }
      const a = addShip(g, 'archipelago', me, gt.x - 190, gt.y + 4, 0); a.o = { t: 'move', x: gt.x + 10, y: gt.y }; a.path = null; a.v = 40;
      window.__G = { gt, pair, a: a.id, c: 0 }; UI.speed = 0.2; R.center(gt.x + 10, gt.y); R.cam.z = 1.9;
    });
    /* Eintritt: sobald das Schiff versetzt ist, läuft am Tor das Abbild */
    let inOk = false;
    try { await p.waitForFunction(() => { const u = UI.g.byId.get(__G.a); return u && Math.hypot(u.x - __G.pair.x, u.y - __G.pair.y) < 200; }, null, { timeout: 120000, polling: 50 }); inOk = true; } catch (e) { /* unten */ }
    for (let i = 0; i < 4; i++) { await p.screenshot({ path: `${OUT}/gate36-${gfx}-ein-${i}.jpg`, type: 'jpeg', quality: 85 }); await p.waitForTimeout(900); }
    /* Austritt: Kreuzer fliegt ins Gegentor und kommt am ersten Tor heraus */
    await p.evaluate(() => { const g = UI.g, { gt, pair } = __G, ang = Math.atan2(gt.y - pair.y, gt.x - pair.x) + Math.PI, u = addShip(g, 'bulwark', UI.me, pair.x - 120, pair.y + 2, 0); u.o = { t: 'move', x: pair.x + 10, y: pair.y }; u.path = null; u.v = 50; __G.b = u.id; void ang; });
    let outOk = false;
    try { await p.waitForFunction(() => { const u = UI.g.byId.get(__G.b); return u && Math.hypot(u.x - __G.gt.x, u.y - __G.gt.y) < 200; }, null, { timeout: 120000, polling: 50 }); outOk = true; } catch (e) { /* unten */ }
    for (let i = 0; i < 4; i++) { await p.screenshot({ path: `${OUT}/gate36-${gfx}-aus-${i}.jpg`, type: 'jpeg', quality: 85 }); await p.waitForTimeout(800); }
    const st = await p.evaluate(() => ({ gin: (window.RA3D && RA3D._ && RA3D._.E) ? -1 : R.gin.length }));
    ok = ok && inOk && outOk; res.push(gfx + ': Eintritt ' + (inOk ? '✓' : '✗') + ', Austritt ' + (outOk ? '✓' : '✗'));
    void st; await p.close();
  }
  ok = ok && !errs.length;
  console.log((ok ? 'OK   ' : 'FAIL ') + 'Tordurchflug ' + res.join(' · ') + (errs.length ? ' Fehler: ' + errs.slice(0, 3).join(' / ') : ''));
  console.log(ok ? 'ALL OK' : '1 FEHLER'); await b.close(); process.exit(ok ? 0 : 1);
})();
