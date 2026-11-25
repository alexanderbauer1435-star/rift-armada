/* Prüfung Fassung 37 im Browser: Zwischenbilder (gezeichnet wird zwischen zwei Runden, danach stehen die Spielwerte
   wieder unverändert da), Kamera gleitet nach dem Wischen aus, Bildschirmwackeln abschaltbar, Gefecht mit Träger,
   Jägern, Türmen und Steuerdüsen ohne Fehler (3D und 2D).
   node tools/smooth37.js build/rift-armada.html */
const { chromium } = require('playwright'); const path = require('path');
const F = path.resolve(process.argv[2] || 'build/rift-armada.html');
let fail = 0; const ok = (c, m) => { console.log((c ? 'OK   ' : 'FAIL ') + m); if (!c) fail++; };
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  for (const gfx of ['3d', '2d']) {
    const p = await b.newPage({ viewport: { width: 900, height: 520 } }); const errs = [];
    p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { const t = m.text(); if (m.type() === 'error' && !/KHR_parallel/.test(t)) errs.push(t); });
    await p.addInitScript(g => { window.__RA_TEST = true; localStorage.setItem('ra.prefs', JSON.stringify({ set: { gfx: g, lang: 'de', vol: 0, mus: 0, gfxUser: true, hints: false }, menu: {} })); localStorage.setItem('ra.seen', '1'); }, gfx);
    await p.goto('file://' + F, { timeout: 180000 }); await p.waitForTimeout(1500);
    await p.evaluate(() => beginGame({ map: 'expanse', seed: 4, pace: 'tactical', players: [{ faction: 'alliance', human: true, team: 0 }, { faction: 'mars', ai: 0, team: 1 }] }, 'skirmish'));
    await p.waitForTimeout(2500);
    await p.evaluate(() => {
      const g = UI.g, me = UI.me; for (const q of g.players) q.nob = true;
      for (const u of g.ships.slice()) removeShip(g, u);
      for (let i = 0; i < g.players[me].explored.length; i++) g.players[me].explored[i] = 1; g.reveals.push({ x: 2000, y: 2000, r: 9000, owner: me, until: 1e9 });
      const mine = [['archipelago', 2300, 2350], ['haven', 2200, 2450], ['bulwark', 2350, 2500], ['bulwark', 2150, 2300]].map(([t, x, y]) => addShip(g, t, me, x, y, 0));
      for (const u of mine) if (u.hangar) u.hangar.dock = 6;   /* Träger mit vollem Hangar */
      const foes = [['hammer', 2650, 2300], ['hammer', 2700, 2450], ['olympus', 2800, 2400]].map(([t, x, y]) => addShip(g, t, 1, x, y, Math.PI));
      for (const u of mine) { u.o = { t: 'move', x: 2600, y: 2400 + (u.y - 2400) * 0.5 }; u.path = null; }
      for (const u of foes) { u.o = { t: 'idle' }; }
      window.__W = mine.map(u => u.id); R.center(2450, 2400); R.cam.z = 1.1;
      window.__L = 0; const c0 = R.consume; R.consume = function (evs) { for (const e of evs) if (e.t === 'launch') __L++; return c0.call(this, evs); };
    });
    /* Zwischenbilder: während R.frame liegt das Schiff zwischen zwei Runden, danach wieder auf der Spiellage */
    const ipr = await p.evaluate(() => new Promise(res => {
      /* direkter Zugriff: Lage während R.frame mit der Lage danach vergleichen */
      const g = UI.g, u = g.byId.get(__W[0]); let k = 0, inside = 0, equal = 0;
      const f1 = R.frame;
      R.frame = function (a, b) {
        const dx = u.x, dy = u.y; const r = f1.call(this, a, b);
        queueMicrotask(() => { const ex = u.x, ey = u.y; if (Math.abs(ex - dx) > 1e-9 || Math.abs(ey - dy) > 1e-9) inside++; else equal++; });
        return r;
      };
      const chk = () => { if (++k < 80) requestAnimationFrame(chk); else { R.frame = f1; res({ inside, equal }); } };
      requestAnimationFrame(chk);
    }));
    ok(ipr.inside > 10, gfx + ': Schiffe werden zwischen zwei Runden gezeichnet (' + ipr.inside + ' von ' + (ipr.inside + ipr.equal) + ' Bildern überblendet)');
    /* Spielwerte unverändert: Prüfsumme des Spielstands vor und nach einem Bild ohne Runde (Pause) */
    const same = await p.evaluate(() => new Promise(res => { UI.paused = true; requestAnimationFrame(() => { const h0 = stateHash(UI.g); requestAnimationFrame(() => requestAnimationFrame(() => { const h1 = stateHash(UI.g); UI.paused = false; res(h0 === h1); })); }); }));
    ok(same, gfx + ': Spielstand bleibt beim Zeichnen unverändert');
    await p.waitForTimeout(5000);
    const st = await p.evaluate(() => { const g = UI.g, c = g.ships.find(u => u.type === 'haven' && u.owner === UI.me); return { fighters: g.ships.filter(u => u.type === 'fighter' && !u.dead).length, dock: c && c.hangar ? c.hangar.dock || 0 : -1, fired: g.ships.filter(u => u.owner === UI.me && u.aimId).length, launched: __L }; });
    ok(st.launched > 0 && st.fired > 0, gfx + ': Gefecht läuft (Jägerstarts ' + st.launched + ', draußen ' + st.fighters + ', im Hangar ' + st.dock + ', Schiffe mit Ziel ' + st.fired + ')');
    if (gfx === '2d') {
      /* Kamera mit Schwung: schnell ziehen (mittlere Maustaste), loslassen, Kamera fährt weiter und hält dann an.
         In 2D geprüft: die Software-3D im Prüfbrowser braucht je Bild länger als das Zeitfenster fürs Ausgleiten. */
      const box = await p.$eval('#view', el => { const r = el.getBoundingClientRect(); return { x: r.left, y: r.top, w: r.width, h: r.height }; });
      const cx = box.x + box.w / 2, cy = box.y + box.h / 2;
      await p.evaluate(() => window.addEventListener('pointerup', () => { window.__c0 = R.cam.x; }, true));
      await p.mouse.move(cx, cy); await p.mouse.down({ button: 'middle' });
      for (let i = 1; i <= 6; i++) await p.mouse.move(cx - i * 40, cy);
      await p.mouse.up({ button: 'middle' }); const c0 = await p.evaluate(() => window.__c0);
      await p.waitForTimeout(250); const c1 = await p.evaluate(() => ({ x: R.cam.x, gl: !!UI.glide }));
      await p.waitForTimeout(2500); const c2 = await p.evaluate(() => ({ x: R.cam.x, gl: !!UI.glide }));
      ok(c1.x > c0 + 5 && !c2.gl, '2d: Kamera gleitet nach dem Loslassen weiter (' + (c1.x - c0).toFixed(0) + ' Einheiten) und hält an');
      const sh = await p.evaluate(() => { SET.shake = false; applySet(); const o = gfxOpts(); return o.shake === false; });
      ok(sh, '2d: Bildschirmwackeln lässt sich abschalten');
    }
    await p.screenshot({ path: 'tools/shots/smooth37-' + gfx + '.jpg', type: 'jpeg', quality: 80 });
    ok(!errs.length, gfx + ': keine Fehler' + (errs.length ? ' – ' + errs.slice(0, 3).join(' / ') : ''));
    await p.close();
  }
  await b.close(); console.log(fail ? fail + ' FEHLER' : 'ALL OK'); process.exit(fail ? 1 : 0);
})();
