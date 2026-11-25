/* Prüfung Fassung 40 im Browser (3D): Flottenkodex (Liste, drehendes Modell, Werte, Zählung), Fotomodus (Spiel steht,
   Umlaufkamera, Aufnahme ohne Oberfläche, zurück), Kinomoment beim Untergang eines Großkampfschiffs, Formation per
   Rechtsklick-Ziehen ausrichten.
   node tools/f40.js build/rift-armada.html */
const { chromium } = require('playwright'); const path = require('path'), fs = require('fs');
const F = path.resolve(process.argv[2] || 'build/rift-armada.html');
let fail = 0; const ok = (c, m) => { console.log((c ? 'OK   ' : 'FAIL ') + m); if (!c) fail++; };
const lit = `(cv => { const c = document.createElement('canvas'); c.width = 160; c.height = 100; const x = c.getContext('2d'); x.drawImage(cv, 0, 0, 160, 100); const d = x.getImageData(0, 0, 160, 100).data; let n = 0; for (let i = 0; i < d.length; i += 4) if (d[i] + d[i + 1] + d[i + 2] > 120) n++; return n; })`;
(async () => {
  fs.mkdirSync('tools/shots', { recursive: true });
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const p = await b.newPage({ viewport: { width: 1100, height: 640 } }); const errs = [];
  p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { const t = m.text(); if ((m.type() === 'error' || /RA3D/.test(t)) && !/KHR_parallel/.test(t)) errs.push(t.slice(0, 200)); });
  await p.addInitScript(() => { window.__RA_TEST = true; localStorage.setItem('ra.prefs', JSON.stringify({ set: { gfx: '3d', lang: 'de', vol: 0, mus: 0, gfxUser: true, hints: false, lod: 'full' }, menu: {} })); localStorage.setItem('ra.seen', '1'); });
  await p.goto('file://' + F, { timeout: 180000 }); await p.waitForTimeout(1500);
  /* ---- Kodex ---- */
  await p.evaluate(() => { const d = progLoad(); d.ships = { haven: { b: 3, l: 1, k: 0 } }; progSave(); });
  await p.click('#mCodex'); await p.waitForTimeout(1500);
  const cx = await p.evaluate(lit => { const L = document.querySelectorAll('#cxList .cxItem'); return { n: L.length, unk: document.querySelectorAll('#cxList .cxItem.unk').length, title: document.querySelector('#cxInfo h3').textContent, bars: document.querySelectorAll('#cxInfo .cxStat').length, count: document.getElementById('cxCount').textContent, ok3: !!CX.ok3, lit: eval(lit)(document.getElementById(CX.ok3 ? 'cxView' : 'cxView2')) }; }, lit);
  ok(cx.n >= 12 && cx.unk === cx.n - 1 && cx.bars >= 5 && /1 von/.test(cx.count), 'Kodex: ' + cx.n + ' Allianz-Schiffe, eins entdeckt (' + cx.count + '), ' + cx.bars + ' Wertebalken');
  ok(cx.ok3 && cx.lit > 150, 'Kodex: 3D-Modell gezeichnet (' + cx.lit + ' helle Proben)');
  await p.evaluate(() => { const t = [...document.querySelectorAll('#cxTabs button')].find(x => /Brood/.test(x.textContent)); t.click(); });
  await p.waitForTimeout(400);
  await p.evaluate(() => { const it = [...document.querySelectorAll('#cxList .cxItem')].find(x => x.dataset.id === 'leviathan'); it.click(); });
  await p.waitForTimeout(1200);
  const cx2 = await p.evaluate(lit => ({ title: document.querySelector('#cxInfo h3').textContent, lit: eval(lit)(document.getElementById(CX.ok3 ? 'cxView' : 'cxView2')), prog: document.querySelector('#cxInfo .cxProg').textContent }), lit);
  ok(/Leviathan/i.test(cx2.title) && cx2.lit > 150 && /Noch nicht/.test(cx2.prog), 'Kodex: Volk und Schiff wechseln (' + cx2.title + ')');
  /* Drehen mit dem Finger */
  const yaw0 = await p.evaluate(() => CX.yaw); const box = await p.$eval('#cxViewWrap', el => { const r = el.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; });
  await p.mouse.move(box.x, box.y); await p.mouse.down(); await p.mouse.move(box.x + 120, box.y, { steps: 6 }); await p.mouse.up();
  const yaw1 = await p.evaluate(() => CX.yaw); ok(yaw1 - yaw0 > 1, 'Kodex: Modell lässt sich drehen (' + (yaw1 - yaw0).toFixed(2) + ' rad)');
  await p.screenshot({ path: 'tools/shots/codex40.jpg', type: 'jpeg', quality: 82 });
  await p.evaluate(() => cxClose());
  /* Zählung aus Ereignissen */
  const tr = await p.evaluate(() => { cxTrack({ t: 'ready', owner: 0, type: 'wren' }, 0); cxTrack({ t: 'die', owner: 1, by: 0, type: 'hammer' }, 0); cxTrack({ t: 'die', owner: 0, by: 1, type: 'wren' }, 0); const d = progLoad().ships; return { wren: d.wren, hammer: d.hammer }; });
  ok(tr.wren.b === 1 && tr.wren.l === 1 && tr.hammer.k === 1, 'Kodex zählt gebaut, verloren, vernichtet');
  /* ---- Gefecht in 3D ---- */
  await p.evaluate(() => beginGame({ map: 'expanse', seed: 4, pace: 'tactical', players: [{ faction: 'alliance', human: true, team: 0 }, { faction: 'mars', ai: 0, team: 1 }] }, 'skirmish'));
  await p.waitForTimeout(2500);
  await p.evaluate(() => {
    const g = UI.g, me = UI.me; for (const q of g.players) q.nob = true;
    for (let i = 0; i < g.players[me].explored.length; i++) g.players[me].explored[i] = 1; g.reveals.push({ x: 2000, y: 2000, r: 9000, owner: me, until: 1e9 });
    window.__us = [addShip(g, 'bulwark', me, 2300, 2300, 0), addShip(g, 'lancer', me, 2340, 2330, 0), addShip(g, 'wren', me, 2280, 2350, 0)].map(u => u.id);
    R.cam.z = 1.3; R.center(2400, 2300);
  });
  await p.waitForTimeout(800);
  /* ---- Formation ausrichten mit Rechtsklick-Ziehen ---- */
  await p.evaluate(() => setSel(__us.map(id => UI.g.byId.get(id))));
  const s0 = await p.evaluate(() => { const q = R.w2s(2500, 2250); return { x: q.x, y: q.y }; });
  await p.mouse.move(s0.x, s0.y); await p.mouse.down({ button: 'right' }); await p.mouse.move(s0.x + 20, s0.y + 40, { steps: 3 }); await p.mouse.move(s0.x + 10, s0.y + 90, { steps: 4 });
  const mid = await p.evaluate(() => UI.orient ? { ang: UI.orient.ang } : null);
  await p.screenshot({ path: 'tools/shots/orient40.jpg', type: 'jpeg', quality: 80 });
  await p.mouse.up({ button: 'right' }); await p.waitForTimeout(200);
  const ori = await p.evaluate(() => { const us = __us.map(id => UI.g.byId.get(id)); return { fa: us.map(u => u.o.fa), t: us.map(u => u.o.t), orient: UI.orient }; });
  ok(mid && ori.fa.every(a => typeof a === 'number' && Math.abs(a - ori.fa[0]) < 1e-9) && Math.sin(ori.fa[0]) > 0.7 && ori.t.every(t => t === 'move') && !ori.orient, 'Rechtsklick ziehen: Vorschau, dann Befehl mit Blickrichtung nach unten (' + (ori.fa[0] || 0).toFixed(2) + ' rad)');
  /* ---- Fotomodus ---- */
  await p.evaluate(() => { setPaused(true); }); await p.waitForTimeout(200);
  await p.click('#pPhoto'); await p.waitForTimeout(500);
  const ph = await p.evaluate(() => new Promise(res => { const t0 = UI.g.tick; setTimeout(() => res({ photo: document.body.classList.contains('photo'), hud: getComputedStyle(document.getElementById('hud')).display, frozen: UI.g.tick === t0, bar: !document.getElementById('photo').hidden, orbitUi: !document.getElementById('phOrbit').hidden }), 700); }));
  ok(ph.photo && ph.hud === 'none' && ph.frozen && ph.bar && ph.orbitUi, 'Fotomodus: Oberfläche aus, Spiel steht, Regler da');
  await p.evaluate(() => { const y = document.getElementById('phYaw'); y.value = 40; y.dispatchEvent(new Event('input')); const t = document.getElementById('phTilt'); t.value = 30; t.dispatchEvent(new Event('input')); });
  await p.waitForTimeout(400);
  const orb = await p.evaluate(() => RA3D.orbitOf());
  ok(orb && Math.abs(orb.yaw - 40 * Math.PI / 180) < 0.01 && Math.abs(orb.tilt - 30 * Math.PI / 180) < 0.01, 'Fotomodus: Kamera gedreht und geneigt');
  await p.screenshot({ path: 'tools/shots/photo40-view.jpg', type: 'jpeg', quality: 80 });
  const shot = await p.evaluate(lit => new Promise(res => { phShot(cv => res({ w: cv.width, h: cv.height, lit: eval(lit)(cv), url: cv.toDataURL('image/jpeg', 0.85) })); }), lit);
  fs.writeFileSync('tools/shots/photo40.jpg', Buffer.from(shot.url.split(',')[1], 'base64'));
  ok(shot.w > 500 && shot.lit > 300, 'Fotomodus: Aufnahme mit Bildinhalt (' + shot.w + '×' + shot.h + ', ' + shot.lit + ' helle Proben)');
  await p.evaluate(() => { phShot(); }); await p.waitForTimeout(500);
  const cardV = await p.evaluate(() => !document.getElementById('card').hidden && /Foto/.test(document.getElementById('cardTitle').textContent));
  ok(cardV, 'Fotomodus: Aufnahme zum Teilen angezeigt');
  await p.evaluate(() => { document.getElementById('cardClose').click(); document.getElementById('phDone').click(); });
  await p.waitForTimeout(600);
  const back = await p.evaluate(() => new Promise(res => { const t0 = UI.g.tick; setTimeout(() => res({ photo: document.body.classList.contains('photo'), orb: RA3D.orbitOf(), runs: UI.g.tick > t0 }), 600); }));
  ok(!back.photo && !back.orb && back.runs, 'Fotomodus beendet: Kamera und Spiel wie vorher');
  /* ---- Kinomoment ---- */
  const ci = await p.evaluate(() => new Promise(res => {
    const g = UI.g; CINE.last = -1e9; CINE.inT = -1e9; const v = addShip(g, 'hammer', 1, 2450, 2260, 0); v.o = { t: 'idle' };
    const z0 = R.cam.z, seen = { on: 0, k: 1, orb: 0 };
    requestAnimationFrame(() => { kill(g, v, null, UI.me); const t0 = performance.now();
      const chk = () => { if (CINE.on) { seen.on++; seen.k = Math.min(seen.k, UI.cineK || 1); const o = RA3D.orbitOf(); if (o && Math.abs(o.yaw) > 0.05) seen.orb++; if (document.body.classList.contains('cine')) seen.bars = 1; }
        if (performance.now() - t0 < 3600) requestAnimationFrame(chk); else res(Object.assign(seen, { end: !CINE.on && !RA3D.orbitOf() && !document.body.classList.contains('cine'), dz: Math.abs(R.cam.z - z0) })); };
      chk(); });
  }));
  ok(ci.on > 3 && ci.k < 0.7 && ci.orb > 0 && ci.bars && ci.end && ci.dz < 1e-6, 'Kinomoment: Kamerafahrt mit Zeitlupe und Balken, danach zurück (' + JSON.stringify(ci) + ')');
  const off = await p.evaluate(() => { SET.cine = false; CINE.last = -1e9; CINE.inT = -1e9; const v = addShip(UI.g, 'hammer', 1, 2450, 2260, 0); kill(UI.g, v, null, UI.me); return !!CINE.on; });
  ok(!off, 'Kinomomente abschaltbar');
  ok(!errs.length, 'keine Fehler' + (errs.length ? ' – ' + errs.slice(0, 3).join(' / ') : ''));
  await b.close(); console.log(fail ? fail + ' FEHLER' : 'ALL OK'); process.exit(fail ? 1 : 0);
})();
