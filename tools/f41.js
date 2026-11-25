/* Prüfung Fassung 41 im Browser: KI-Charakter im Gefechtsmenü (Knopf, Übernahme, Meldung), Gefechts-Highlights als
   Video aus einer Wiederholung (KI gegen KI), Google Play Spiele mit nachgebildeter Brücke (Anmelden, Zusammenführen,
   Erfolge, Ranglisten, Cloud-Speicherstand; ohne Projekt-ID unsichtbar).
   node tools/f41.js build/rift-armada.html */
const { chromium } = require('playwright'); const path = require('path'), fs = require('fs');
const F = path.resolve(process.argv[2] || 'build/rift-armada.html');
let fail = 0; const ok = (c, m) => { console.log((c ? 'OK   ' : 'FAIL ') + m); if (!c) fail++; };
(async () => {
  fs.mkdirSync('tools/shots', { recursive: true });
  const b = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
  const p = await b.newPage({ viewport: { width: 1000, height: 600 }, acceptDownloads: true }); const errs = [];
  p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { const t = m.text(); if (m.type() === 'error' && !/KHR_parallel/.test(t)) errs.push(t.slice(0, 200)); });
  await p.addInitScript(() => { window.__RA_TEST = true; localStorage.setItem('ra.prefs', JSON.stringify({ set: { gfx: '2d', lang: 'de', vol: 40, mus: 0, gfxUser: true, hints: false }, menu: {} })); localStorage.setItem('ra.seen', '1'); });
  await p.goto('file://' + F, { timeout: 180000 }); await p.waitForTimeout(1200);
  /* ---- Google Play Spiele: ohne Projekt-ID unsichtbar ---- */
  const hid = await p.evaluate(() => { progRender(); return document.getElementById('pgsBox').hidden; });
  ok(hid, 'Google Play Spiele ohne Projekt-ID und ohne App unsichtbar');
  /* ---- KI-Charakter ---- */
  const ps = await p.evaluate(() => {
    slotsFix(); MENU.slots[0].f = 'mars'; MENU.slots[0].pers = undefined; menuPage('setup'); slotsRender();
    const b0 = document.querySelector('#slots .slot:nth-child(2) button.prs'); const t0 = b0 && b0.textContent; b0.click();
    const b1 = document.querySelector('#slots .slot:nth-child(2) button.prs'); const t1 = b1.textContent;
    const pl = slotPlayers(); return { t0, t1, pers: MENU.slots[0].pers, pl: pl.filter(q => !q.human).map(q => q.pers) };
  });
  ok(/Zufall/.test(ps.t0) && ps.pers === 'balanced' && /Ausgewogen/.test(ps.t1) && ps.pl[0] === 'balanced', 'KI-Charakter: Knopf schaltet um (' + ps.t0 + ' → ' + ps.t1 + ')');
  const rnd = await p.evaluate(() => { MENU.slots[0].pers = 'random'; const s = new Set(); for (let i = 0; i < 40; i++) s.add(slotPlayers().find(q => !q.human).pers); return [...s]; });
  ok(rnd.length >= 4 && rnd.every(x => ['balanced', 'rush', 'turtle', 'admiral', 'raider'].includes(x)), 'Zufälliger Charakter wird beim Start gezogen (' + rnd.join(', ') + ')');
  const st = await p.evaluate(() => new Promise(res => { const seen = []; const t0 = window.toast; window.toast = function (m) { seen.push(m); return t0.apply(this, arguments); };
    beginGame({ map: 'expanse', seed: 3, pace: 'tactical', players: [{ faction: 'alliance', human: true, team: 0 }, { faction: 'mars', ai: 2, team: 1, pers: 'turtle' }] }, 'skirmish');
    setTimeout(() => { window.toast = t0; res({ pers: UI.g.players[1].ai.pers, msg: seen.find(m => /Festungsbauer/.test(m)) || '' }); }, 3200); }));
  ok(st.pers === 'turtle' && st.msg, 'Charakter im Spiel und gemeldet (' + st.msg + ')');
  /* ---- Gefechts-Highlights ---- */
  await p.evaluate(() => { toMenu(); });
  const can = await p.evaluate(() => clipOk() + ' ' + clipMime());
  ok(/^true/.test(can), 'Videoaufnahme möglich (' + can + ')');
  await p.evaluate(() => { localStorage.setItem('ra.replay', JSON.stringify({ v: window.RA_BUILD || window.RA_VERSION || 'dev', opts: { map: 'expanse', seed: 5, pace: 'tactical', players: [{ faction: 'alliance', ai: 3, pers: 'rush', team: 0 }, { faction: 'brood', ai: 3, pers: 'rush', team: 1 }] }, log: [], end: 30 * 330, me: 0, kind: 'skirmish', at: Date.now() })); SND.init(); });
  const t0 = Date.now();
  await p.evaluate(() => { clipMake(); });
  let st2 = null;
  for (let i = 0; i < 360; i++) { await p.waitForTimeout(1000); st2 = await p.evaluate(() => ({ busy: CLIP.busy, mode: CLIP.mode, blob: CLIP.blob ? CLIP.blob.size : 0, type: CLIP.blob ? CLIP.blob.type : '', stat: document.getElementById('clipStat').textContent })); if (st2.blob) break; if (i % 10 === 0) await p.screenshot({ path: 'tools/shots/clip41-run.jpg', type: 'jpeg', quality: 70 }); }
  const secs = ((Date.now() - t0) / 1000).toFixed(0);
  ok(st2 && st2.blob > 60000, 'Highlight-Video erstellt (' + (st2 ? (st2.blob / 1024).toFixed(0) + ' KB, ' + st2.type : '–') + ', ' + secs + ' s)');
  const vd = await p.evaluate(() => new Promise(res => { const v = document.getElementById('clipView'); const done = () => res({ d: v.duration, w: v.videoWidth, h: v.videoHeight, shown: !v.hidden });
    if (v.readyState >= 1) done(); else { v.onloadedmetadata = done; setTimeout(done, 4000); } }));
  /* WebM aus MediaRecorder hat oft keine Gesamtdauer (Infinity) – dann über die Bildgröße prüfen */
  ok(vd.shown && vd.w >= 640 && (vd.d === Infinity || vd.d > 15), 'Video spielbar (' + vd.w + '×' + vd.h + ', Dauer ' + vd.d + ')');
  if (st2 && st2.blob) { const b64 = await p.evaluate(() => new Promise(r => { const fr = new FileReader(); fr.onload = () => r(String(fr.result).split(',')[1]); fr.readAsDataURL(CLIP.blob); })); fs.writeFileSync('tools/shots/clip41' + (/mp4/.test(st2.type) ? '.mp4' : '.webm'), Buffer.from(b64, 'base64')); }
  const [dl] = await Promise.all([p.waitForEvent('download', { timeout: 8000 }).catch(() => null), p.evaluate(() => clipShare())]);
  ok(dl && /highlights.*\.(webm|mp4)$/.test(dl.suggestedFilename()), 'Teilen ohne Teilen-Dienst lädt das Video herunter (' + (dl ? dl.suggestedFilename() : '–') + ')');
  await p.evaluate(() => clipClose()); await p.waitForTimeout(500);
  const back = await p.evaluate(() => ({ menu: !document.getElementById('menu').hidden, clean: !!UI.clean, kind: UI.kind }));
  ok(back.menu && !back.clean, 'Nach dem Schließen zurück im Menü');
  /* ---- Google Play Spiele mit nachgebildeter Brücke ---- */
  const pg = await p.evaluate(async () => {
    const log = [];
    const remote = { v: 1, prog: { xp: 999999, badges: { keep: 1000, first: 5 }, fs: { mars: { n: 9, won: 4, t: 100, kills: 50 } }, streak: { n: 2, dn: 1, best: 9 }, ships: { hammer: { b: 7, l: 0, k: 3 } } } };
    const G = { enable: async () => { log.push('enable'); return { available: true, signedIn: false }; }, signIn: async () => { log.push('signIn'); return { signedIn: true }; }, player: async () => ({ name: 'Testpilot' }),
      unlock: async o => { log.push('unlock:' + o.id); }, submitScore: async o => { log.push('score:' + o.id + '=' + o.score); }, showAchievements: async () => { log.push('ach'); }, showLeaderboard: async () => { log.push('lb'); },
      loadGame: async () => { log.push('load'); return { data: JSON.stringify(remote) }; }, saveGame: async o => { log.push('save'); window.__saved = o.data; } };
    window.Capacitor = { isNativePlatform: () => true, Plugins: { RaGames: G } };
    PGS.cfg = { projectId: '123456789012', achievements: { first: 'CgkI_first', keep: 'CgkI_keep', ace: '' }, leaderboards: { daily: 'CgkI_daily', xp: 'CgkI_xp', streak: 'CgkI_streak' } };
    const d0 = progLoad(); d0.badges.first = 50; progSave();
    progRender(); const shown = !document.getElementById('pgsBox').hidden;
    document.getElementById('pgsIn').click(); await new Promise(r => setTimeout(r, 400));
    const d = progLoad(), state = document.getElementById('pgsState').textContent;
    document.getElementById('pgsAch').click(); await new Promise(r => setTimeout(r, 50));
    pgsAfter({ got: ['ace'], sdaily: true }); await new Promise(r => setTimeout(r, 100));
    const saved = JSON.parse(window.__saved || '{}');
    delete window.Capacitor;
    return { shown, log, state, xp: d.xp, badges: Object.keys(d.badges).sort(), first: d.badges.first, best: d.streak.best, hammer: d.ships && d.ships.hammer, savedXp: saved.prog && saved.prog.xp, set: SET.pgs };
  });
  ok(pg.shown && pg.log.indexOf('enable') >= 0 && pg.log.indexOf('signIn') > pg.log.indexOf('enable') && /Testpilot/.test(pg.state), 'Anmelden auf Knopfdruck (' + pg.state + ')');
  ok(pg.xp === 999999 && pg.badges.includes('keep') && pg.first === 5 && pg.best === 9 && pg.hammer && pg.hammer.b === 7 && pg.savedXp === 999999, 'Cloud-Stand zusammengeführt und gesichert');
  ok(pg.log.includes('unlock:CgkI_first') && pg.log.includes('unlock:CgkI_keep') && pg.log.includes('score:CgkI_xp=999999') && pg.log.includes('score:CgkI_streak=9') && pg.log.includes('ach') && pg.log.some(x => /^score:CgkI_daily=/.test(x)), 'Erfolge, Ranglisten, Bestzeit im Tageseinsatz');
  ok(!pg.log.some(x => x === 'unlock:'), 'Erfolge ohne Kennung werden übersprungen');
  ok(pg.set === true, 'Zustimmung gemerkt (verbindet beim nächsten Start still)');
  ok(!errs.length, 'keine Fehler' + (errs.length ? ' – ' + errs.slice(0, 3).join(' / ') : ''));
  await b.close(); console.log(fail ? fail + ' FEHLER' : 'ALL OK'); process.exit(fail ? 1 : 0);
})();
