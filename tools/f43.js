/* Prüfung Fassung 43 im Browser (3D): Heimatwelten (je Spieler der Planet seines Volks, sparsame Fassung auf schwachen
   Geräten), Einflug zu Spielbeginn (endet genau auf der Spielkamera, Eingabe bricht ab, abschaltbar), Siegfahrt vor der
   Auswertung. node tools/f43.js build/rift-armada.html */
const { chromium } = require('playwright'); const path = require('path');
const F = path.resolve(process.argv[2] || 'build/rift-armada.html');
let fail = 0; const ok = (c, m) => { console.log((c ? 'OK   ' : 'FAIL ') + m); if (!c) fail++; };
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }); const errs = [];
  const open = async (init) => {
    const p = await b.newPage({ viewport: { width: 1100, height: 640 } });
    p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { const t = m.text(); if ((m.type() === 'error' || /RA3D/.test(t)) && !/KHR_parallel/.test(t)) errs.push(t.slice(0, 200)); });
    await p.addInitScript(() => { window.__RA_TEST = true; localStorage.setItem('ra.prefs', JSON.stringify({ set: { gfx: '3d', lang: 'de', vol: 0, mus: 0, gfxUser: true, hints: false }, menu: {} })); localStorage.setItem('ra.seen', '1'); });
    if (init) await p.addInitScript(init);
    await p.goto('file://' + F, { timeout: 180000 }); await p.waitForTimeout(1500); return p;
  };
  const homes = () => { const h = RA3D._.S.scene.getObjectByName('homes'); return h ? h.children.map(o => ({ n: o.children.length, y: o.position.y, x: Math.round(o.position.x), z: Math.round(o.position.z) })) : null; };
  const start = (p, facs) => p.evaluate(facs => beginGame({ map: 'expanse', seed: 7, pace: 'tactical', players: facs.map((f, i) => ({ faction: f, human: i === 0, ai: i ? 0 : undefined, team: i })) }, 'skirmish'), facs);
  /* ---- Heimatwelten ---- */
  let p = await open();
  await start(p, ['alliance', 'mars', 'legion', 'nexus']); await p.waitForTimeout(2500);
  const h4 = await p.evaluate(homes), st = await p.evaluate(() => UI.g.players.filter(q => q.team < 90 && q.start).map(q => q.start));
  ok(h4 && h4.length === 4 && h4.every(o => o.y < -400), 'vier Spieler, vier Heimatwelten unter der Spielebene (' + (h4 && h4.length) + ')');
  ok(h4 && h4[2].n === 3 && h4[0].n === 2, 'Legion mit Ring, die anderen Kugel und Saum (' + (h4 && h4.map(o => o.n).join(',')) + ')');
  ok(h4 && h4.every((o, i) => Math.hypot(o.x - st[i].x, o.z - st[i].y) < 1400), 'jede Welt liegt bei der Startbasis ihres Spielers');
  ok(await p.evaluate(() => !CINE.on), 'im Test ohne Einflug');
  await p.close();
  p = await open(() => { window.__RA_LOW = true; });
  await start(p, ['brood', 'alliance']); await p.waitForTimeout(2500);
  const hl = await p.evaluate(homes); ok(hl && hl.length === 2 && hl.every(o => o.n === 1), 'schwaches Gerät: nur die Kugel, kein Saum (' + (hl && hl.map(o => o.n).join(',')) + ')');
  await p.close();
  /* ---- Einflug und Siegfahrt ---- */
  p = await open(() => { window.__RA_INTRO = true; });
  await start(p, ['legion', 'mars']); await p.waitForTimeout(600);
  const i0 = await p.evaluate(() => ({ on: CINE.on && CINE.on.kind, z0: CINE.on && CINE.on.c0.z, bars: document.body.classList.contains('cine') }));
  ok(i0.on === 'intro' && i0.bars, 'Einflug läuft zu Spielbeginn, mit Balken');
  await p.evaluate(() => { const C = CINE.on; C.hold = 0; C.t0 = performance.now() - C.dur * 0.5; }); await p.waitForTimeout(400);
  const i1 = await p.evaluate(() => ({ z: R.cam.z, orb: !!(RA3D._.CAM || {}).orb }));
  ok(i1.z < i0.z0 * 0.98, 'unterwegs weiter herausgezoomt (' + i1.z.toFixed(2) + ' < ' + i0.z0.toFixed(2) + ')');
  await p.evaluate(() => { const C = CINE.on; if (C) C.t0 = performance.now() - C.dur * 1.01; }); await p.waitForTimeout(600);
  const i2 = await p.evaluate(() => ({ on: !!CINE.on, z: R.cam.z, bars: document.body.classList.contains('cine') }));
  ok(!i2.on && !i2.bars && Math.abs(i2.z - i0.z0) < 1e-6, 'Einflug endet genau auf der Spielkamera');
  await start(p, ['alliance', 'mars']); await p.waitForTimeout(500);
  await p.mouse.click(550, 320); await p.waitForTimeout(300);
  ok(await p.evaluate(() => !CINE.on), 'Eingabe bricht den Einflug ab');
  await p.evaluate(() => { const g = UI.g; addShip(g, 'lancer', UI.me, UI.P.start.x + 200, UI.P.start.y, 0); g.over = true; g.winTeam = UI.P.team; showEnd(); }); await p.waitForTimeout(400);
  const w0 = await p.evaluate(() => ({ on: CINE.on && CINE.on.kind, end: UI.endShown, t: CINE.on && CINE.on.u && CINE.on.u.type }));
  ok(w0.on === 'win' && !w0.end && w0.t === 'lancer', 'Sieg: erst die Siegfahrt um ein Kampfschiff (' + w0.t + ')');
  await p.evaluate(() => { const C = CINE.on; if (C) C.t0 = performance.now() - C.dur * 1.01; }); await p.waitForTimeout(600);
  const w1 = await p.evaluate(() => ({ on: !!CINE.on, end: UI.endShown, hid: document.getElementById('end').hidden })); ok(!w1.on && w1.end, 'danach die Auswertung ' + JSON.stringify(w1));
  await p.evaluate(() => { SET.cine = false; }); await start(p, ['nexus', 'mars']); await p.waitForTimeout(400);
  ok(await p.evaluate(() => !CINE.on), '»Kinomomente aus« schaltet den Einflug ab');
  await p.close();
  ok(errs.length === 0, 'keine Fehler ' + errs.slice(0, 3).join(' | '));
  await b.close(); console.log(fail ? 'FAILS ' + fail : 'ALL OK'); process.exit(fail ? 1 : 0);
})();
