/* ===== pgs.js ===== (Fassung 41)
   GOOGLE PLAY SPIELE – freiwillig, nur in der App und nur, wenn die App mit Projekt-ID gebaut ist (app/pgs.json →
   window.RA_PGS, native Brücke »RaGames«). Ohne Anmeldung verbindet sich nichts: das Google-SDK startet erst, wenn der
   Spieler im Profil auf »Anmelden« tippt (danach bei jedem Start, bis er die Verbindung im Profil trennt).
   Angemeldet: errungene Abzeichen werden als Erfolge freigeschaltet (Kennungen aus der Play Console), Bestzeit im
   Tageseinsatz, Erfahrung und längste Serie gehen in Ranglisten, und der Fortschritt (ra.prog) liegt zusätzlich als
   Cloud-Speicherstand bei Google – beim Anmelden auf einem neuen Gerät werden beide Stände zusammengeführt
   (Abzeichen vereint, Zähler je Höchstwert), nichts geht verloren. */
'use strict';
const PGS = { cfg: window.RA_PGS || null, on: false, signed: false, name: '', busy: false };
function pgsPlugin() { return appNative() ? appPlugin('RaGames') : null; }
function pgsReady() { const c = PGS.cfg; return !!(pgsPlugin() && c && /^\d{6,}$/.test(String(c.projectId || ''))); }
function pgsAch(id) { const a = PGS.cfg && PGS.cfg.achievements; return a && a[id] ? a[id] : ''; }
function pgsLb(id) { const a = PGS.cfg && PGS.cfg.leaderboards; return a && a[id] ? a[id] : ''; }
/* einschalten: still prüfen, bei Bedarf (Knopfdruck) mit Anmeldefenster */
async function pgsConnect(interactive) {
  const P = pgsPlugin(); if (!P || PGS.busy) return false;
  PGS.busy = true;
  try {
    let r = await P.enable();
    if (r && r.available && !r.signedIn && interactive) r = await P.signIn();
    PGS.signed = !!(r && r.signedIn); PGS.on = PGS.signed;
    if (PGS.signed) {
      SET.pgs = true; savePrefs();
      try { const pl = await P.player(); PGS.name = pl && pl.name || ''; } catch (e) { PGS.name = ''; }
      await pgsCloudSync(); pgsSyncAll();
    } else if (interactive) toast(L('Anmeldung bei Google Play Spiele nicht möglich.'), 'warn', 3500);
  } catch (e) { PGS.signed = false; if (interactive) toast(L('Anmeldung bei Google Play Spiele nicht möglich.'), 'warn', 3500); }
  finally { PGS.busy = false; pgsRender(); }
  return PGS.signed;
}
function pgsDisconnect() { PGS.on = false; PGS.signed = false; SET.pgs = false; savePrefs(); pgsRender(); toast(L('Verbindung zu Google Play Spiele getrennt. Abmelden kannst du dich in der App Google Play Spiele.'), '', 4500); }
/* alle errungenen Abzeichen freischalten und Ranglisten nachtragen (nach dem Anmelden) */
function pgsSyncAll() {
  const P = pgsPlugin(); if (!P || !PGS.signed) return;
  const d = progLoad();
  for (const id in d.badges) if (d.badges[id] && pgsAch(id)) P.unlock({ id: pgsAch(id) }).catch(() => {});
  if (pgsLb('xp')) P.submitScore({ id: pgsLb('xp'), score: d.xp | 0 }).catch(() => {});
  if (pgsLb('streak') && d.streak) P.submitScore({ id: pgsLb('streak'), score: d.streak.best | 0 }).catch(() => {});
}
/* nach einer Partie (aus progEnd): neue Abzeichen, Bestzeit im Tageseinsatz, Erfahrung, Serie, Cloud */
function pgsAfter(r) {
  const P = pgsPlugin(); if (!P || !PGS.signed || !r) return;
  for (const id of r.got || []) if (pgsAch(id)) P.unlock({ id: pgsAch(id) }).catch(() => {});
  if (r.sdaily && UI.g && pgsLb('daily')) P.submitScore({ id: pgsLb('daily'), score: Math.round(UI.g.time * 1000) }).catch(() => {});
  pgsSyncAll(); pgsCloudSave();
}
/* Fortschritt zusammenführen: Abzeichen vereint (frühestes Datum), Zähler je Höchstwert */
function pgsMerge(a, b) {
  if (!b || typeof b !== 'object') return a;
  const o = JSON.parse(JSON.stringify(a)), mx = (x, y) => Math.max(+x || 0, +y || 0);
  o.xp = mx(a.xp, b.xp); o.dailyN = mx(a.dailyN, b.dailyN);
  for (const k in b.badges || {}) o.badges[k] = o.badges[k] ? Math.min(o.badges[k], b.badges[k]) : b.badges[k];
  for (const f in b.fs || {}) { const x = o.fs[f] || (o.fs[f] = { n: 0, won: 0, t: 0, kills: 0 }), y = b.fs[f]; for (const k of ['n', 'won', 't', 'kills']) x[k] = mx(x[k], y[k]); }
  o.ships = o.ships || {}; for (const t in b.ships || {}) { const x = o.ships[t] || (o.ships[t] = { b: 0, l: 0, k: 0 }), y = b.ships[t]; for (const k of ['b', 'l', 'k']) x[k] = mx(x[k], y[k]); }
  if (b.streak) { o.streak = o.streak || { n: 0, dn: 0, best: 0 }; o.streak.best = mx(o.streak.best, b.streak.best); if ((b.streak.dn || 0) > (o.streak.dn || 0)) { o.streak.n = b.streak.n; o.streak.dn = b.streak.dn; } }
  if (b.sd && (b.sd.day || 0) > ((o.sd && o.sd.day) || 0)) o.sd = b.sd;
  if (b.daily && (b.daily.done || 0) > ((o.daily && o.daily.done) || 0)) o.daily = b.daily;
  if (!o.col && b.col) o.col = b.col;
  return o;
}
async function pgsCloudSync() {
  const P = pgsPlugin(); if (!P || !PGS.signed) return;
  try {
    const r = await P.loadGame({ name: 'progress' });
    if (r && r.data) { const rem = JSON.parse(r.data); if (rem && rem.prog) { PROG.d = pgsMerge(progLoad(), rem.prog); progSave(); } }
  } catch (e) { /* Cloud ist ein Zusatz */ }
  await pgsCloudSave();
}
async function pgsCloudSave() {
  const P = pgsPlugin(); if (!P || !PGS.signed) return;
  const d = progLoad();
  try { await P.saveGame({ name: 'progress', data: JSON.stringify({ v: 1, at: Date.now(), prog: d }), desc: L('Rang {0}', progLevel(d.xp)) + ' · ' + Object.keys(d.badges).length + ' ★' }); } catch (e) { /* später wieder */ }
}
/* Abschnitt im Profilfenster */
function pgsRender() {
  const box = $('pgsBox'); if (!box) return;
  box.hidden = !pgsReady(); if (box.hidden) return;
  setText('pgsState', PGS.signed ? L('Angemeldet als {0}', PGS.name || L('Spieler')) : L('Nicht angemeldet'));
  $('pgsIn').hidden = PGS.signed; $('pgsAch').hidden = !PGS.signed; $('pgsLb').hidden = !PGS.signed; $('pgsOut').hidden = !PGS.signed;
}
function pgsInit() {
  if (!$('pgsBox')) return;
  $('pgsIn').addEventListener('click', () => { SND.play('click'); pgsConnect(true); });
  $('pgsOut').addEventListener('click', () => { SND.play('click'); pgsDisconnect(); });
  $('pgsAch').addEventListener('click', () => { const P = pgsPlugin(); if (P) P.showAchievements().catch(() => {}); });
  $('pgsLb').addEventListener('click', () => { const P = pgsPlugin(); if (P) P.showLeaderboard({ id: '' }).catch(() => {}); });
  pgsRender();
  /* schon einmal zugestimmt: still wieder verbinden */
  if (pgsReady() && SET.pgs) pgsConnect(false);
  const pe = progEnd; progEnd = function () { const r = pe.apply(this, arguments); try { pgsAfter(r); } catch (e) { /* Zusatz */ } return r; };
  const pr = progRender; progRender = function () { const r = pr.apply(this, arguments); pgsRender(); return r; };
}
