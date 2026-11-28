/* ===== photo.js ===== (Fassung 40)
   FOTOMODUS – aus dem Pausenmenü: das Spiel steht (im Mehrspieler läuft es weiter, Effekte eingefroren), die Bedienoberfläche ist aus,
   die Kamera frei: Ziehen verschiebt, Zwei-Finger-Spreizen und Mausrad zoomen, in 3D drehen und neigen zwei Regler die
   Kamera um den Bildmittelpunkt. »Aufnehmen« nimmt das Bild ohne Balken und Markierungen auf (im selben Bild wie das
   Zeichnen, sonst ist die WebGL-Leinwand leer), mit kleinem Schriftzug, und zeigt es zum Teilen oder Speichern
   (card.js). »Fertig« stellt Kamera und Spiel wieder her.
   KINOMOMENTE – geht ein Großkampfschiff im Bild unter oder schlägt eine Superwaffe ein, fährt die Kamera gut zwei
   Sekunden lang heran, dreht sich ein Stück und senkt sich (in 3D), mit schwarzen Balken oben und unten und – außer
   im Mehrspieler – in Zeitlupe; danach steht sie wieder, wo sie war. Nicht, wenn der Spieler gerade selbst die Kamera
   bewegt oder Befehle gibt (1,5 s), höchstens alle 40 s, nie im Mehrspieler-Wettlauf um Sekunden: dort nur ohne
   Zeitlupe. Jede Berührung bricht ab. Einstellung »Kinomomente« (SET.cine, Vorgabe an). */
'use strict';
const PH = { on: false, ap0: false, cam0: null, yaw: 0, tilt: 0.95, pts: new Map(), pinch: null };
const CINE = { on: null, last: -1e9, inT: -1e9 };
const PH_TILT = 0.95;
function phOk() { return !!(UI.g && !UI.attract && !UI.endShown); }
function phEnter() {
  if (!phOk() || PH.on) return;
  PH.on = true; UI.photo = true; PH.cam0 = { x: R.cam.x, y: R.cam.y, z: R.cam.z };
  PH.yaw = 0; PH.tilt = PH_TILT; cineStop(true);
  document.body.classList.add('photo'); $('photo').hidden = false; applySet();   /* ohne Raumstaub (wirkt bei flacher Kamera wie Schnee) */
  $('phYaw').value = 0; $('phTilt').value = Math.round(PH_TILT * 180 / Math.PI);
  $('phOrbit').hidden = !R.mode3d;
  UI.sel.clear(); UI.selB = 0; endMode(); hudSel();
  SND.play('click');
}
function phExit() {
  if (!PH.on) return;
  PH.on = false; UI.photo = false; document.body.classList.remove('photo'); $('photo').hidden = true; applySet();
  phOrbit(null); if (PH.cam0) { R.cam.x = PH.cam0.x; R.cam.y = PH.cam0.y; R.cam.z = PH.cam0.z; R.clampCam(); }
  SND.play('click');
}
/* Umlaufkamera an RA3D geben und das Neuaufstellen der Kamera erzwingen */
function phOrbit(o) { if (!R.mode3d || typeof RA3D === 'undefined' || !RA3D.orbit) return; RA3D.orbit(o); R.c3x = NaN; R.vb = null; }
/* Ziehen in Bildschirmrichtung → Weltverschiebung (bei gedrehter Kamera gedreht) */
function phPan(dx, dy) {
  const z = R.cam.z, a = R.mode3d ? PH.yaw : 0, c = Math.cos(a), s = Math.sin(a);
  R.cam.x -= (dx * c + dy * s) / z; R.cam.y -= (-dx * s + dy * c) / z; R.clampCam();
}
function phInput() {
  const L = $('phLayer');
  L.addEventListener('pointerdown', e => { PH.pts.set(e.pointerId, { x: e.clientX, y: e.clientY }); try { L.setPointerCapture(e.pointerId); } catch (er) { /* egal */ } if (PH.pts.size === 2) { const [a, b] = [...PH.pts.values()]; PH.pinch = { d: Math.hypot(a.x - b.x, a.y - b.y) }; } });
  L.addEventListener('pointermove', e => {
    const p = PH.pts.get(e.pointerId); if (!p) return;
    if (PH.pts.size === 1) phPan(e.clientX - p.x, e.clientY - p.y);
    p.x = e.clientX; p.y = e.clientY;
    if (PH.pts.size === 2 && PH.pinch) { const [a, b] = [...PH.pts.values()], d = Math.hypot(a.x - b.x, a.y - b.y); if (PH.pinch.d > 0) R.zoomAt((a.x + b.x) / 2, (a.y + b.y) / 2, d / PH.pinch.d); PH.pinch.d = d; }
  });
  const up = e => { PH.pts.delete(e.pointerId); if (PH.pts.size < 2) PH.pinch = null; };
  L.addEventListener('pointerup', up); L.addEventListener('pointercancel', up);
  L.addEventListener('wheel', e => { e.preventDefault(); R.zoomAt(e.clientX, e.clientY, Math.exp(-e.deltaY * 0.0015)); }, { passive: false });
  $('phYaw').addEventListener('input', () => { PH.yaw = +$('phYaw').value * Math.PI / 180; phOrbit({ yaw: PH.yaw, tilt: PH.tilt }); });
  $('phTilt').addEventListener('input', () => { PH.tilt = +$('phTilt').value * Math.PI / 180; phOrbit({ yaw: PH.yaw, tilt: PH.tilt }); });
  $('phShot').addEventListener('click', () => { SND.play('click'); phShot(); });
  $('phDone').addEventListener('click', phExit);
}
/* Aufnahme: im nächsten Bild direkt nach dem Zeichnen (main.js ruft UI.snapCb) */
function phShot(cb) {
  UI.snapCb = () => {
    const src = R.mode3d && R.cv3 ? R.cv3 : R.cv, W = src.width, H = src.height, cv = document.createElement('canvas');
    cv.width = W; cv.height = H; const x = cv.getContext('2d');
    x.fillStyle = '#020308'; x.fillRect(0, 0, W, H); x.drawImage(src, 0, 0);
    const k = Math.max(1, H / 720); x.font = '600 ' + Math.round(18 * k) + 'px ' + FONT; x.textAlign = 'right'; x.fillStyle = 'rgba(230,240,255,0.75)'; x.shadowColor = 'rgba(0,0,0,0.8)'; x.shadowBlur = 6 * k;
    x.letterSpacing = Math.round(4 * k) + 'px'; x.fillText('RIFT ARMADA', W - 18 * k, H - 16 * k);
    PH.last = cv;
    if (cb) cb(cv); else cardShowCv(cv, L('Fotomodus'), L('Aufgenommen in Rift Armada'));
  };
}
/* ---------------- Kinomomente ---------------- */
function cineOk() { return SET.cine !== false && UI.g && !UI.attract && !PH.on && !UI.paused && !UI.endShown && !UI.cqOpen; }
function cineEvents(evs) {
  if (!cineOk() || CINE.on) return;
  const now = performance.now(); if (now - CINE.last < 40000 || now - CINE.inT < 1500) return;
  for (const e of evs) {
    let hit = false;
    if (e.t === 'die' && !e.quiet && SHIPS[e.type] && SHIPS[e.type].cls === 'l' && !SHIPS[e.type].swarm) hit = true;
    else if (e.t === 'superfire' && e.kind !== 'exodus') hit = true;
    if (!hit) continue;
    const x = e.x, y = e.y;
    if (x === undefined || !R.inView(x, y, 0) || !visAt(UI.g, UI.me, x, y)) continue;
    cineStart(x, y); return;
  }
}
function cineStart(x, y) {
  const cam = R.cam; CINE.last = performance.now();
  CINE.on = { t0: performance.now(), dur: 2600, x, y, c0: { x: cam.x, y: cam.y, z: cam.z }, z1: clamp(cam.z * 1.35, 0.5, 2.2), yaw: (Math.random() < 0.5 ? -1 : 1) * 0.34 };
  document.body.classList.add('cine');
}
function cineStop(keep) {
  const C = CINE.on; if (!C) return; CINE.on = null; document.body.classList.remove('cine'); UI.cineK = 1; phOrbit(null);
  if (!keep) { R.cam.x = C.c0.x; R.cam.y = C.c0.y; R.cam.z = C.c0.z; R.clampCam(); }
  if (C.done) { const d = C.done; C.done = null; if (!keep) d(); }   /* Siegfahrt: danach die Auswertung */
}
/* Fassung 43: Einflug zu Spielbeginn – die Kamera kommt von weit draußen über der Heimatwelt, dreht ein und landet genau
   auf der Spielkamera. Jede Eingabe bricht ab (cineStop stellt die Spielkamera wieder her). Nicht in Einsätzen mit
   Besprechung, nicht in Tests (außer window.__RA_INTRO), abschaltbar über »Kinomomente«. */
function introStart() {
  const g = UI.g, P = UI.P;
  if (!cineOk() || CINE.on || !R.mode3d || !g || g.mis || !P || !P.start || UI.kind === 'replay' || (window.__RA_TEST && !window.__RA_INTRO)) return;
  const cam = R.cam, c0 = { x: cam.x, y: cam.y, z: cam.z }, cx = cam.x + R.cssW / cam.z / 2, cy = cam.y + R.cssH / cam.z / 2;
  let dx = P.start.x - g.map.w / 2, dy = P.start.y - g.map.h / 2; const dl = Math.hypot(dx, dy) || 1; dx /= dl; dy /= dl;
  CINE.on = { kind: 'intro', t0: performance.now(), dur: 3400, c0, x: cx, y: cy, px: cx + dx * 330, py: cy + dy * 330, z0: c0.z * 0.4, yaw: (dx < 0 ? 1 : -1) * 0.55, hold: 4 };
  document.body.classList.add('cine'); cineFrame();
}
/* Fassung 43: Siegfahrt – nach einem gewonnenen Gefecht kreist die Kamera kurz um das erfahrenste eigene Schiff (sonst die
   Basis), dann erst erscheint die Auswertung. Abbruch durch Eingabe zeigt die Auswertung sofort. */
function winCine(done) {
  const g = UI.g, P = UI.P;
  if (!cineOk() || CINE.on || !R.mode3d || !g || (g.mis && !MISSIONS[g.mis.id].chron) || !P || g.winTeam !== P.team || UI.kind === 'replay' || (window.__RA_TEST && !window.__RA_INTRO)) return false;
  let best = null, bs = -1; for (const u of g.ships) { const d = SHIPS[u.type]; if (u.dead || u.owner !== UI.me || u.convoy || !d || d.role === 'tanker' || d.role === 'builder') continue; const sc = (u.kills || 0) * 1000 + (d.hull || 0); if (sc > bs) { bs = sc; best = u; } }   /* erfahrenstes Kampfschiff, bei Gleichstand das größte */
  const t = best || anyBldg(g, UI.me); if (!t) return false;
  const cam = R.cam;
  CINE.on = { kind: 'win', t0: performance.now(), dur: 3000, x: t.x, y: t.y, u: best, c0: { x: cam.x, y: cam.y, z: cam.z }, z1: clamp(cam.z * 1.5, 0.9, 2.4), yaw: 0.9, done };
  document.body.classList.add('cine'); return true;
}
function cineFrame() {
  const C = CINE.on; if (!C) return;
  if (!cineOk() && !PH.on) { cineStop(); return; }
  if (C.hold > 0) { C.hold--; C.t0 = performance.now(); }   /* die Uhr läuft erst, wenn die ersten Bilder stehen (Ladehänger zu Beginn) */
  const k = (performance.now() - C.t0) / C.dur; if (k >= 1) { cineStop(); return; }
  if (C.kind === 'intro') {
    const e = k * k * (3 - 2 * k), e2 = 1 - (1 - k) * (1 - k) * (1 - k), cam = R.cam, z = C.z0 + (C.c0.z - C.z0) * e2, cx = C.px + (C.x - C.px) * e, cy = C.py + (C.y - C.py) * e;
    cam.z = z; cam.x = cx - R.cssW / z / 2; cam.y = cy - R.cssH / z / 2;
    phOrbit({ yaw: C.yaw * (1 - e), tilt: PH_TILT - 0.32 * (1 - e) }); UI.cineK = 1; return;
  }
  if (C.kind === 'win') {
    const sm = v => v * v * (3 - 2 * v), w = sm(Math.min(1, k / 0.3)), cam = R.cam, z = C.c0.z + (C.z1 - C.c0.z) * w; if (C.u && !C.u.dead) { C.x = C.u.x; C.y = C.u.y; }
    const cx0 = C.c0.x + R.cssW / C.c0.z / 2, cy0 = C.c0.y + R.cssH / C.c0.z / 2, cx = cx0 + (C.x - cx0) * w, cy = cy0 + (C.y - cy0) * w;
    cam.z = z; cam.x = cx - R.cssW / z / 2; cam.y = cy - R.cssH / z / 2;
    phOrbit({ yaw: C.yaw * (k - 0.5), tilt: PH_TILT - 0.3 * w }); UI.cineK = 1; return;
  }
  const ein = Math.min(1, k / 0.35), aus = k > 0.7 ? (k - 0.7) / 0.3 : 0, sm = v => v * v * (3 - 2 * v), w = sm(ein) * (1 - sm(aus));
  const cam = R.cam, z = C.c0.z + (C.z1 - C.c0.z) * w, cx0 = C.c0.x + R.cssW / C.c0.z / 2, cy0 = C.c0.y + R.cssH / C.c0.z / 2;
  const cx = cx0 + (C.x - cx0) * w * 0.85, cy = cy0 + (C.y - cy0) * w * 0.85;
  cam.z = z; cam.x = cx - R.cssW / z / 2; cam.y = cy - R.cssH / z / 2;
  if (R.mode3d) phOrbit({ yaw: C.yaw * sm(Math.min(1, k / 0.9)) * (1 - sm(aus)), tilt: PH_TILT - 0.22 * w });
  UI.cineK = UI.kind === 'mp' ? 1 : 1 - 0.65 * w;
}
function phInit() {
  phInput();
  $('pPhoto').addEventListener('click', () => { setPaused(false); setTimeout(phEnter, 50); });
  /* Eingaben des Spielers: Kinomoment abbrechen und eine Weile keinen neuen beginnen */
  const stamp = () => { CINE.inT = performance.now(); if (CINE.on) cineStop(); };
  for (const ev of ['pointerdown', 'wheel', 'keydown']) window.addEventListener(ev, stamp, { capture: true, passive: true });
  const rs = resetUi; resetUi = function () { if (PH.on) { PH.on = false; UI.photo = false; document.body.classList.remove('photo'); $('photo').hidden = true; } cineStop(true); phOrbit(null); return rs.apply(this, arguments); };
  /* Fassung 43: vor der Auswertung eines Sieges die Siegfahrt */
  const se = showEnd; showEnd = function () { if (!UI.endShown && !UI._winCine && winCine(() => { UI._winCine = true; try { se(); } finally { UI._winCine = false; } })) return; return se.apply(this, arguments); };
  const cons = UI.consume; UI.consume = function (evs) { const r = cons.call(this, evs); try { cineEvents(evs); } catch (e) { /* Zierde */ } return r; };
}
