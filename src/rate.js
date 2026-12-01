/* ===== rate.js ===== */
'use strict';
/* BEWERTUNG (Fassung 43) – nach dem dritten Sieg fragt das Spiel einmal, ob es gefällt. Ja: in der Android-App das
   Bewertungsfenster von Google Play (Brücke RaReview), sonst die Store-Seite. Nicht so ganz: das Rückmeldung-Fenster.
   Später: nach drei weiteren Siegen noch einmal, höchstens zweimal. Gespeichert wird nur auf dem Gerät (ra.rate);
   gesendet wird nichts – die Bewertung selbst gibt der Spieler bei Google Play ab. */
const RATE = { key: 'ra.rate', first: 3, again: 3, url: 'https://play.google.com/store/apps/details?id=com.riftarmada.game' };
function rateLoad() { try { return JSON.parse(localStorage.getItem(RATE.key) || '{}') || {}; } catch (e) { return {}; } }
function rateStore(s) { try { localStorage.setItem(RATE.key, JSON.stringify(s)); } catch (e) {} }
/* bei jedem Sieg aufgerufen; zeigt die Frage kurz nach dem Ergebnis */
function rateWin() {
  if (window.__RA_TEST && !window.__RA_RATE) return;
  if (typeof UI !== 'undefined' && (UI.attract || UI.kind === 'replay')) return;
  const s = rateLoad(); s.wins = (s.wins || 0) + 1; rateStore(s);
  if (s.done || s.wins < (s.next || RATE.first)) return;
  setTimeout(() => { const w = $('rateWin'); if (w && $('end') && !$('end').hidden) w.hidden = false; }, 2600);
}
function rateClose(done) { const s = rateLoad(); if (done) s.done = 1; else { s.later = (s.later || 0) + 1; s.next = (s.wins || 0) + RATE.again; if (s.later >= 2) s.done = 1; } rateStore(s); $('rateWin').hidden = true; }
function rateStore2() { try { window.open(RATE.url, '_blank'); } catch (e) {} }
function rateYes() {
  rateClose(true); if (typeof SND !== 'undefined') SND.play('click');
  const P = typeof appPlugin === 'function' && appNative() ? appPlugin('RaReview') : null;
  if (P && P.request) { try { P.request().catch(rateStore2); } catch (e) { rateStore2(); } } else rateStore2();
}
function rateInit() {
  if (!$('rateWin')) return;
  $('rateYes').onclick = rateYes;
  $('rateNo').onclick = () => { rateClose(true); if (typeof fbOpen === 'function') fbOpen(); };
  $('rateLater').onclick = () => rateClose(false);
}
