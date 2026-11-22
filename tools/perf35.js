/* Fassung 35: Leistungsanzeige – dritte Stufe der Einstellung zeigt Rechenzeiten, Werte stehen im Fehlerbericht. node tools/perf35.js build/rift-armada.html */
const { chromium } = require('playwright'); const path = require('path');
(async () => { const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }); const p = await b.newPage({ viewport: { width: 900, height: 420 } }); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.addInitScript(() => { window.__RA_TEST = true; localStorage.setItem('ra.prefs', JSON.stringify({ set: { gfx: '2d', lang: 'de', vol: 0, mus: 0, hints: false, gfxUser: true }, menu: {} })); localStorage.setItem('ra.seen', '1'); });
  await p.goto('file://' + path.resolve(process.argv[2])); await p.waitForTimeout(1500);
  let bad = 0; const chk = (c, m) => { console.log((c ? 'OK   ' : 'FAIL ') + m); if (!c) bad++; };
  const seg = await p.evaluate(() => [...document.querySelectorAll('#sFps button')].map(x => x.textContent)); chk(seg.length === 3 && seg[2] === 'Leistung', 'Einstellung hat drei Stufen: ' + seg.join(' / '));
  await p.evaluate(() => { beginGame({ map: 'expanse', seed: 7, pace: 'tactical', players: [{ faction: 'alliance', human: true, team: 0 }, { faction: 'mars', ai: 0, team: 1 }] }, 'skirmish'); });
  await p.waitForTimeout(2500);
  chk(await p.evaluate(() => document.getElementById('fpsBox').hidden), 'aus: keine Anzeige');
  await p.evaluate(() => { document.querySelectorAll('#sFps button')[1].click(); }); await p.waitForTimeout(2300);
  const t1 = await p.evaluate(() => document.getElementById('fpsBox').textContent); chk(/FPS/.test(t1) && !/Sim/.test(t1), 'Bildrate: eine Zeile (' + t1 + ')');
  await p.evaluate(() => { document.querySelectorAll('#sFps button')[2].click(); }); await p.waitForTimeout(2300);
  const t2 = await p.evaluate(() => document.getElementById('fpsBox').textContent); chk(/FPS/.test(t2) && /Sim \d+\.\d ms · Zeichnen \d+\.\d ms · längstes Bild \d+ ms · \d+ Schiffe · \d+×\d+/.test(t2), 'Leistung: zweite Zeile mit Rechenzeiten (' + t2.replace('\n', ' | ') + ')');
  chk(await p.evaluate(() => JSON.parse(localStorage.getItem('ra.prefs')).set.fps === 'perf'), 'Einstellung wird gespeichert');
  const fb = await p.evaluate(() => fbText({ kind: FB_KINDS[0][0], text: 'x', ctx: fbContext(), errs: [] })); chk(/Leistung: .*FPS · Sim/.test(fb), 'Fehlerbericht enthält die Leistungswerte');
  const pm = await p.evaluate(() => { const o = window.__raPerf().last; return o.sim >= 0 && o.draw > 0 && o.max > 0 && o.ships > 0; }); chk(pm, 'Messwerte plausibel');
  chk(!errs.length, 'keine Seitenfehler ' + errs.join(' / ')); console.log(bad ? bad + ' FEHLER' : 'ALL OK'); await b.close(); process.exit(bad ? 1 : 0); })();
