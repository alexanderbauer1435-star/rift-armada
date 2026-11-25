/* Prüfung Fassung 39 im Browser: Namen und Ränge in Auswahlkarte und Meldungen, eingesprochene Ansagen (alle Sprachen
   eingebettet, Wiedergabe statt Gerätestimme), Funksprüche bei Auswahl und Befehl, Siegkarte (Bild, Teilen →
   Download im Browser), Erinnerung an den Tageseinsatz mit nachgebildetem Benachrichtigungs-Plugin.
   node tools/f39.js build/rift-armada.html */
const { chromium } = require('playwright'); const path = require('path'), fs = require('fs');
const F = path.resolve(process.argv[2] || 'build/rift-armada.html');
let fail = 0; const ok = (c, m) => { console.log((c ? 'OK   ' : 'FAIL ') + m); if (!c) fail++; };
(async () => {
  const b = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
  const p = await b.newPage({ viewport: { width: 1000, height: 600 }, acceptDownloads: true }); const errs = [];
  p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { const t = m.text(); if (m.type() === 'error' && !/KHR_parallel/.test(t)) errs.push(t.slice(0, 200)); });
  await p.addInitScript(() => { window.__RA_TEST = true; localStorage.setItem('ra.prefs', JSON.stringify({ set: { gfx: '2d', lang: 'de', vol: 60, mus: 0, gfxUser: true, hints: false }, menu: {} })); localStorage.setItem('ra.seen', '1'); });
  await p.goto('file://' + F, { timeout: 180000 }); await p.waitForTimeout(1200);
  const emb = await p.evaluate(() => { const V = window.RA_VOX; return V ? { langs: Object.keys(V.ann), n: Object.keys(V.ann.de).length, bark: Object.keys(V.bark.de).length, x: Object.keys(V.bark.x).length } : null; });
  ok(emb && emb.langs.length === 7 && emb.n >= 18 && emb.bark >= 24 && emb.x >= 6, 'Aufnahmen eingebettet (' + JSON.stringify(emb) + ')');
  await p.evaluate(() => beginGame({ map: 'expanse', seed: 4, pace: 'tactical', players: [{ faction: 'alliance', human: true, team: 0 }, { faction: 'mars', ai: 0, team: 1 }] }, 'skirmish'));
  await p.waitForTimeout(1500);
  await p.mouse.click(500, 300);   /* Ton anwerfen (SND.init beim ersten Tippen) */
  await p.evaluate(() => { SND.init(); });
  await p.waitForTimeout(800);
  /* Namen und Rang */
  const nm = await p.evaluate(() => {
    const g = UI.g, me = UI.me; for (const q of g.players) q.nob = true;
    const c = addShip(g, 'haven', me, 2300, 2300, 0); setSel([c]); hudSel();
    const card = document.getElementById('sel') ? document.getElementById('sel').textContent : document.body.innerText;
    return { nm: c.nm, card: (card.match(/[»“"«][^»“"«]+[«”"»]/) || [''])[0], id: c.id, tip: objTip(c).indexOf(c.nm) >= 0 };
  });
  ok(nm.nm && nm.card.indexOf(nm.nm) >= 0 && nm.tip, 'Name in Auswahlkarte und Hinweis (' + nm.card + ')');
  const ts = await p.evaluate(() => new Promise(res => {
    const g = UI.g, c = g.byId.get(UI.sel.values().next().value), seen = [];
    const t0 = window.toast; window.toast = function (m, cl, ms) { seen.push(m); return t0.apply(this, arguments); };
    c.kills = 2.9; gainXp(g, c, 1);
    setTimeout(() => { c.hull = 1; kill(g, c, null, 1); setTimeout(() => { window.toast = t0; res(seen); }, 600); }, 300);
  }));
  ok(ts.some(m => /ist jetzt Veteran/.test(m)) && ts.some(m => /Veteran .*ist gefallen/.test(m)), 'Meldungen: Beförderung und Verlust des Veteranen (' + ts.join(' | ') + ')');
  /* eingesprochene Ansage statt Gerätestimme */
  const v1 = await p.evaluate(() => new Promise(res => { VOX.last = {}; VOX.say('attack', 'Basis wird angegriffen', { prio: 3, wait: 0 }); setTimeout(() => res({ n: VOX.nRec | 0, key: VOX.lastKey, st: SND.ctx && SND.ctx.state }), 1500); }));
  ok(v1.n >= 1 && v1.key === 'attack', 'Ansage aus Aufnahme abgespielt (' + JSON.stringify(v1) + ')');
  const v2 = await p.evaluate(() => new Promise(res => { setLang('pl'); VOX.stop(); VOX.last = {}; const n0 = VOX.nRec | 0; setTimeout(() => { VOX.say('lowpower', 'Energiemangel', { prio: 3, wait: 0 }); setTimeout(() => { const r = { n: (VOX.nRec | 0) - n0, key: VOX.lastKey }; setLang('de'); res(r); }, 1500); }, 400); }));
  ok(v2.n === 1 && v2.key === 'lowpower', 'Ansage nach Sprachwechsel (Polnisch) aus Aufnahme');
  /* Funksprüche */
  const br = await p.evaluate(() => new Promise(res => {
    VOX.stop(); const g = UI.g, me = UI.me, us = [addShip(g, 'lancer', me, 2400, 2400, 0), addShip(g, 'wren', me, 2420, 2400, 0)];
    VOX.bT = 0; setSel(us); const a = VOX.lastBark;
    setTimeout(() => { VOX.bT = 0; issue({ t: 'move', u: us.map(u => u.id), x: 2600, y: 2400, form: UI.form }); const b2 = VOX.lastBark;
      const bro = addShip(g, 'spitter', me, 2400, 2450, 0); bro.def = Object.assign({}, bro.def); setTimeout(() => { VOX.bT = 0; VOX.bark('select', [bro]); res({ a, b: b2, c: VOX.lastBark, n: VOX.nBark | 0 }); }, 200); }, 300);
  }));
  ok(/^alliance\.select\./.test(br.a) && /^alliance\.move\./.test(br.b) && /^brood\.select\./.test(br.c), 'Funksprüche bei Auswahl und Befehl, Brood ohne Worte (' + [br.a, br.b, br.c].join(', ') + ')');
  const thr = await p.evaluate(() => { const n0 = VOX.nBark | 0; const us = UI.g.ships.filter(u => u.owner === UI.me && u.def.role === 'war').slice(0, 2); VOX.bark('attack', us); VOX.bark('attack', us); return (VOX.nBark | 0) - n0; });
  ok(thr <= 1, 'Funksprüche gedrosselt (' + thr + ' von 2 gleich nacheinander)');
  /* Siegkarte */
  const cd = await p.evaluate(() => {
    const g = UI.g, P = UI.P; P.stats.kills = 23; P.stats.lost = 4; P.stats.razed = 3; P.ace = { id: 1, type: 'haven', nm: 'Lantern', nk: 9, rank: 2 };
    cardSet(true, { sub: 'The Alliance · Test' }); const shown = !document.getElementById('eShare').hidden;
    const cv = cardMake(); const x = cv.getContext('2d'), d = x.getImageData(0, 0, cv.width, cv.height).data; let lit = 0; for (let i = 0; i < d.length; i += 4 * 97) if (d[i] + d[i + 1] + d[i + 2] > 300) lit++;
    cardShow(); return { w: cv.width, h: cv.height, lit, shown, ov: !document.getElementById('card').hidden, url: cv.toDataURL('image/jpeg', 0.85) };
  });
  fs.mkdirSync('tools/shots', { recursive: true }); fs.writeFileSync('tools/shots/card39.jpg', Buffer.from(cd.url.split(',')[1], 'base64'));
  ok(cd.w === 1080 && cd.h === 1350 && cd.lit > 200 && cd.shown && cd.ov, 'Siegkarte 1080×1350 mit Inhalt, Knopf und Vorschau (' + cd.lit + ' helle Proben)');
  const [dl] = await Promise.all([p.waitForEvent('download', { timeout: 8000 }).catch(() => null), p.evaluate(() => cardShare())]);
  ok(dl && /\.png$/.test(dl.suggestedFilename()), 'Teilen ohne Teilen-Dienst lädt das Bild herunter (' + (dl ? dl.suggestedFilename() : '–') + ')');
  await p.evaluate(() => { document.getElementById('card').hidden = true; });
  /* Erinnerung mit nachgebildetem Plugin */
  const rm = await p.evaluate(async () => {
    const log = []; const LN = { checkPermissions: async () => ({ display: log.perm ? 'granted' : 'prompt' }), requestPermissions: async () => { log.perm = 1; return { display: 'granted' }; }, cancel: async o => { log.push(['cancel', o.notifications.length]); }, schedule: async o => { log.push(['schedule', o.notifications]); return {}; } };
    window.Capacitor = { isNativePlatform: () => true, Plugins: { LocalNotifications: LN } };
    remInit(); const row = !document.getElementById('sRemindRow').hidden;
    await remSet(18); await new Promise(r => setTimeout(r, 100));
    const sch = log.filter(e => e[0] === 'schedule').pop(), list = sch ? sch[1] : [];
    const off = await (async () => { await remSet(0); await new Promise(r => setTimeout(r, 50)); return log[log.length - 1][0] === 'cancel'; })();
    delete window.Capacitor;
    return { row, n: list.length, exact: list.every(q => q.isExactNotification === false), icon: list.every(q => q.smallIcon === 'ic_stat_ra'), hours: list.map(q => new Date(q.schedule.at).getHours()), body: list[0] && list[0].body, off, perm: !!log.perm, set: SET.remind };
  });
  ok(rm.row && rm.perm && rm.n >= 6 && rm.n <= 7 && rm.exact && rm.icon && rm.hours.every(h => h === 18), 'Erinnerung: Erlaubnis, ' + rm.n + ' Meldungen um 18 Uhr, ungenau, eigenes Symbol (' + rm.body + ')');
  ok(rm.off && rm.set === 0, 'Erinnerung abschaltbar');
  await p.screenshot({ path: 'tools/shots/f39.jpg', type: 'jpeg', quality: 80 });
  ok(!errs.length, 'keine Fehler' + (errs.length ? ' – ' + errs.slice(0, 3).join(' / ') : ''));
  await b.close(); console.log(fail ? fail + ' FEHLER' : 'ALL OK'); process.exit(fail ? 1 : 0);
})();
