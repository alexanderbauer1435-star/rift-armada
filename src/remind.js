/* ===== remind.js ===== (Fassung 39)
   ERINNERUNG AN DEN TAGESEINSATZ – nur in der App, nur nach Einschalten in den Einstellungen (SET.remind = Stunde,
   0 = aus; Vorgabe aus). Lokale Benachrichtigungen über @capacitor/local-notifications: es wird nichts gesendet, das
   Gerät stellt sie selbst zu. Geplant werden die nächsten sieben Tage als einzelne Meldungen (Kennungen 3901–3907):
   heute nur, wenn der Tageseinsatz noch offen und die Uhrzeit noch nicht vorbei ist. Neu geplant wird bei jedem Start
   der App, beim Zurückkehren in die App und nach einem geschafften Tageseinsatz – wer eine Woche nicht spielt, bekommt
   danach keine Meldungen mehr. Genaue Wecker braucht es nicht (isExactNotification: false). */
'use strict';
const REM = { ids: [3901, 3902, 3903, 3904, 3905, 3906, 3907], busy: false };
function remPlugin() { return appNative() ? appPlugin('LocalNotifications') : null; }
function remOn() { return !!remPlugin(); }
/* geschafft heute? (Fortschritt in progress.js: d.sd.day ist der Tag des zuletzt geschafften Tageseinsatzes) */
function remDoneToday() { try { const d = progLoad(), q = sortieDaily(); return d.sd && d.sd.day === q.day; } catch (e) { return false; } }
/* die zu planenden Meldungen (auch ohne Plugin aufrufbar, für die Prüfung) */
function remPlan(hour, now) {
  now = now || new Date(); const out = [], n = progStreak ? progStreak() : 0, done = remDoneToday();
  for (let k = 0; k < 7; k++) {
    const at = new Date(now.getFullYear(), now.getMonth(), now.getDate() + k, hour, 0, 0, 0);
    if (k === 0 && (done || at <= now)) continue;
    const first = !out.length, body = first && n > 0 ? L('Deine Serie: {0} Tage. Halte sie mit dem heutigen Tageseinsatz!', n) : L('Ein neuer Tageseinsatz wartet auf dich.');
    out.push({ id: REM.ids[k], title: 'Rift Armada', body, schedule: { at, allowWhileIdle: true }, smallIcon: 'ic_stat_ra', iconColor: '#5fb8ff', isExactNotification: false });
  }
  return out;
}
async function remSync() {
  const LN = remPlugin(); if (!LN || REM.busy) return;
  REM.busy = true;
  try {
    await LN.cancel({ notifications: REM.ids.map(id => ({ id })) }).catch(() => {});
    const h = SET.remind | 0; if (!h) return;
    const p = await LN.checkPermissions().catch(() => null);
    if (!p || p.display !== 'granted') return;
    const list = remPlan(h); if (list.length) await LN.schedule({ notifications: list });
  } catch (e) { /* Erinnerung ist ein Zusatz */ } finally { REM.busy = false; }
}
/* Einschalten: Erlaubnis erfragen (Android 13+), ohne Erlaubnis bleibt es aus */
async function remSet(h) {
  const LN = remPlugin(); if (!LN) return;
  if (h) {
    let p = await LN.checkPermissions().catch(() => null);
    if (!p || p.display !== 'granted') p = await LN.requestPermissions().catch(() => null);
    if (!p || p.display !== 'granted') { SET.remind = 0; savePrefs(); toast(L('Ohne Erlaubnis für Benachrichtigungen bleibt die Erinnerung aus.'), 'warn', 4000); remSeg(); return; }
    toast(L('Erinnerung täglich um {0} Uhr', h), 'good', 3000);
  }
  SET.remind = h; savePrefs(); remSync();
}
function remSeg() { if ($('sRemind') && remOn()) segInit('sRemind', [[0, 'Aus'], [9, '9 Uhr'], [18, '18 Uhr'], [20, '20 Uhr']], () => SET.remind | 0, v => { SET.remind = v; remSet(v); }); }
function remInit() {
  const row = $('sRemindRow'); if (row) row.hidden = !remOn();
  if (!remOn()) return;
  remSeg(); remSync();
  document.addEventListener('visibilitychange', () => { if (!document.hidden) remSync(); });
}
