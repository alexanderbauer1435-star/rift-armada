/* ===== clip.js ===== (Fassung 41)
   GEFECHTS-HIGHLIGHTS – aus der Wiederholung der letzten Partie ein kurzes Video (etwa 30 s) zum Teilen. Zwei Durchläufe
   der deterministischen Wiederholung (replay.js): erst ohne Bild nach Höhepunkten suchen (Untergang von Schiffen nach
   Größe, Stationen, Superwaffen je Sekunde; die drei stärksten 8-Sekunden-Fenster mit Abstand), dann vorspulen und an
   jedem Fenster in normalem Tempo aufnehmen – die Kamera folgt dem Schwerpunkt des Geschehens. Aufgenommen wird eine
   eigene Leinwand (Spielbild ohne Balken und Markierungen, Uhrzeit und Bildunterschrift, Titel- und Schlusstafel mit
   QR-Code) über MediaRecorder, mit dem Ton des Spiels. Ergebnis als MP4 (wo das Gerät es kann) oder WebM; Teilen und
   Speichern wie bei der Siegkarte. Alles bleibt auf dem Gerät, bis der Spieler selbst teilt. */
'use strict';
const CLIP = { busy: false, mode: '', rec: null, parts: [], cv: null, x: null, win: null, cam: null, t0: 0, abort: false, blob: null, url: '' };
function clipOk() { try { return typeof MediaRecorder !== 'undefined' && !!HTMLCanvasElement.prototype.captureStream && !!clipMime(); } catch (e) { return false; } }
function clipMime() { for (const m of ['video/mp4;codecs=avc1.42E01E,mp4a.40.2', 'video/mp4', 'video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm']) try { if (MediaRecorder.isTypeSupported(m)) return m; } catch (e) { /* weiter */ } return ''; }
const clipSleep = ms => new Promise(r => setTimeout(r, ms));
function clipStatus(t, k) { setText('clipStat', t); const b = $('clipBar'); if (b) b.style.width = Math.round(100 * clamp(k || 0, 0, 1)) + '%'; }
/* Gewicht eines Ereignisses für die Höhepunkte und seine Bildunterschrift */
function clipWeight(e) {
  if (e.t === 'die' && !e.quiet && SHIPS[e.type]) { const d = SHIPS[e.type]; if (d.role === 'fighter') return [0.15]; const w = d.cls === 'l' ? 8 : d.cls === 'm' ? 3 : 1; return [w, w >= 8 || e.nm ? L('{0} zerstört', shipLabel(e.type, e.nm)) : '']; }
  if (e.t === 'bdie') return [4, L('Station zerstört')];
  if (e.t === 'superfire') return [10, L('Superwaffe abgefeuert')];
  return null;
}
/* Durchlauf 1: Höhepunkte suchen (in Häppchen, damit die Seite bedienbar bleibt) */
function clipScan(d) {
  return new Promise(res => {
    const g = rpCreate(d.opts, d.log), end = d.end || 1, B = [];
    const step = () => {
      if (CLIP.abort) return res(null);
      let n = 0;
      while (g.tick < end && !g.over && n < 1200) {
        stepGame(g); n++;
        for (const e of g.ev) { const w = clipWeight(e); if (!w || e.x === undefined) continue; const s = Math.floor(g.time), b = B[s] || (B[s] = { s: 0, x: 0, y: 0, cw: 0, cap: '' }); b.s += w[0]; b.x += e.x * w[0]; b.y += e.y * w[0]; if (w[1] && w[0] > b.cw) { b.cw = w[0]; b.cap = w[1]; } }
        g.ev.length = 0;
      }
      clipStatus(L('Suche Höhepunkte …'), 0.45 * g.tick / end);
      if (g.tick < end && !g.over) setTimeout(step, 0); else res(clipPick(B, Math.floor(g.time)));
    };
    step();
  });
}
/* die drei stärksten Fenster (8 s) mit mindestens 12 s Abstand, zeitlich geordnet */
function clipPick(B, T) {
  const sc = [];
  for (let t = 3; t <= T - 1; t++) { let s = 0; for (let k = t - 3; k <= t + 4; k++) if (B[k]) s += B[k].s; if (s > 0) sc.push([s, t]); }
  sc.sort((a, b) => b[0] - a[0]);
  const wins = [];
  for (const [s, t] of sc) { if (wins.length >= 3 || s < 2) break; if (wins.some(w => Math.abs(w.c - t) < 12)) continue; wins.push({ c: t, s }); }
  if (!wins.length) wins.push({ c: Math.max(4, T - 6), s: 0 });
  wins.sort((a, b) => a.c - b.c);
  for (const w of wins) {
    w.t0 = Math.max(1, w.c - 3); w.t1 = w.c + 5; w.path = []; let cw = 0;
    for (let k = w.t0 - 1; k <= w.t1; k++) { const b = B[k]; if (b && b.s > 0) { w.path.push({ t: k, x: b.x / b.s, y: b.y / b.s }); if (b.cw > cw) { cw = b.cw; w.cap = b.cap; } } }
    w.cap = w.cap || L('Gefecht');
  }
  return wins;
}
/* Kameraziel im Fenster: zwischen den Schwerpunkten der Sekunden gleiten */
function clipCamAt(w, t) {
  const P = w.path; if (!P.length) return null; if (t <= P[0].t) return P[0]; if (t >= P[P.length - 1].t) return P[P.length - 1];
  for (let i = 1; i < P.length; i++) if (P[i].t >= t) { const a = P[i - 1], b = P[i], k = (t - a.t) / Math.max(1e-6, b.t - a.t); return { x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k }; }
  return P[P.length - 1];
}
function clipFrame() {
  if (!CLIP.busy || CLIP.mode !== 'play' && CLIP.mode !== 'warm' || !CLIP.win || !UI.g) return;
  const q = clipCamAt(CLIP.win, UI.g.time); if (!q) return;
  const cam = R.cam, cx = cam.x + R.cssW / cam.z / 2, cy = cam.y + R.cssH / cam.z / 2, k = CLIP.mode === 'warm' ? 1 : 0.06;
  const nx = cx + (q.x - cx) * k, ny = cy + (q.y - cy) * k; cam.x = nx - R.cssW / cam.z / 2; cam.y = ny - R.cssH / cam.z / 2; R.clampCam();
}
/* Bild der Aufnahme: Spielbild (bildfüllend), Uhrzeit, Bildunterschrift; Tafeln am Anfang und Ende */
function clipDraw() {
  const x = CLIP.x, cv = CLIP.cv; if (!x) return;
  const W = cv.width, H = cv.height, k = H / 720, now = performance.now();
  if (CLIP.mode === 'play' || CLIP.mode === 'warm') {
    const src = R.mode3d && R.cv3 ? R.cv3 : R.cv, sw = src.width, sh = src.height, s = Math.max(W / sw, H / sh);
    x.fillStyle = '#020308'; x.fillRect(0, 0, W, H); x.drawImage(src, (W - sw * s) / 2, (H - sh * s) / 2, sw * s, sh * s);
    const w = CLIP.win, g = UI.g; x.textAlign = 'left'; x.shadowColor = 'rgba(0,0,0,0.85)'; x.shadowBlur = 8 * k;
    x.font = '700 ' + Math.round(30 * k) + 'px ' + FONT; x.fillStyle = '#ffd27a'; x.fillText(clock(g.time), 28 * k, H - 64 * k);
    x.font = '600 ' + Math.round(28 * k) + 'px ' + FONT; x.fillStyle = '#fff'; x.fillText(w.cap, 28 * k, H - 28 * k);
    x.textAlign = 'right'; x.font = '600 ' + Math.round(18 * k) + 'px ' + FONT; x.fillStyle = 'rgba(230,240,255,0.7)'; x.letterSpacing = Math.round(4 * k) + 'px'; x.fillText('RIFT ARMADA', W - 24 * k, 36 * k); x.letterSpacing = '0px'; x.shadowBlur = 0;
    return;
  }
  /* Tafeln */
  const a = clamp((now - CLIP.t0) / 500, 0, 1), F = FACTIONS[CLIP.fac] || FACTIONS.alliance;
  cardSky(x, W, H, F.team, 7); x.globalAlpha = a; x.textAlign = 'center'; x.shadowColor = 'rgba(0,0,0,0.8)'; x.shadowBlur = 12 * k;
  if (CLIP.mode === 'title') {
    x.letterSpacing = Math.round(10 * k) + 'px'; x.font = '600 ' + Math.round(34 * k) + 'px ' + FONT; x.fillStyle = 'rgba(220,235,255,0.85)'; x.fillText('RIFT ARMADA', W / 2, H * 0.4); x.letterSpacing = '0px';
    x.font = '800 ' + Math.round(76 * k) + 'px ' + FONT; x.fillStyle = '#ffd27a'; x.fillText(L('Gefechts-Highlights').toUpperCase(), W / 2, H * 0.4 + 90 * k);
    x.font = '600 ' + Math.round(30 * k) + 'px ' + FONT; x.fillStyle = '#fff'; x.fillText(CLIP.sub || '', W / 2, H * 0.4 + 140 * k);
  } else {
    x.font = '800 ' + Math.round(64 * k) + 'px ' + FONT; x.fillStyle = '#fff'; x.fillText('RIFT ARMADA', W / 2, H * 0.36);
    x.font = '600 ' + Math.round(34 * k) + 'px ' + FONT; x.fillStyle = '#ffd27a'; x.fillText(L('Jetzt bei Google Play'), W / 2, H * 0.36 + 56 * k);
    if (CLIP.qr) { const q = Math.round(170 * k); x.fillStyle = '#fff'; x.fillRect(W / 2 - q / 2 - 8 * k, H * 0.36 + 90 * k, q + 16 * k, q + 16 * k); x.imageSmoothingEnabled = false; x.drawImage(CLIP.qr, W / 2 - q / 2, H * 0.36 + 98 * k, q, q); x.imageSmoothingEnabled = true; }
  }
  x.globalAlpha = 1; x.shadowBlur = 0;
}
/* Durchlauf 2: aufnehmen */
async function clipMake() {
  if (CLIP.busy) return; const d = rpLoadLast(); if (!d) { toast(L('Keine Wiederholung vorhanden'), 'warn'); return; }
  if (!clipOk()) { toast(L('Videoaufnahme ist auf diesem Gerät nicht möglich.'), 'warn', 3500); return; }
  CLIP.busy = true; CLIP.abort = false; CLIP.parts = []; CLIP.blob = null;
  $('clipWin').hidden = false; $('clipView').hidden = true; $('clipActs').hidden = true; $('clipProg').hidden = false; clipStatus(L('Suche Höhepunkte …'), 0);
  SND.init();
  const wins = await clipScan(d);
  if (!wins || CLIP.abort) return clipEnd(true);
  /* Wiederholung im Hintergrund öffnen, angehalten, ohne Balken */
  rpStart(d); RP.play = false; UI.paused = true; UI.clean = true; document.body.classList.add('clip');
  const me = d.me >= 0 ? d.me : 0, P = UI.g.players[me]; CLIP.fac = P.faction; CLIP.sub = L(P.F.name) + ' · ' + clock((d.end || 0) * STEP);
  try { CLIP.qr = document.createElement('canvas'); qrDraw(CLIP.qr, qrMake(CARD.url, 'M'), 200); } catch (e) { CLIP.qr = null; }
  const land = R.cssW >= R.cssH, W = land ? 1280 : 720, H = land ? 720 : 1280;
  CLIP.cv = document.createElement('canvas'); CLIP.cv.width = W; CLIP.cv.height = H; CLIP.x = CLIP.cv.getContext('2d');
  const stream = CLIP.cv.captureStream(30);
  try { if (SND.ctx && SND.comp) { CLIP.ad = SND.ctx.createMediaStreamDestination(); SND.comp.connect(CLIP.ad); for (const t of CLIP.ad.stream.getAudioTracks()) stream.addTrack(t); } } catch (e) { CLIP.ad = null; }
  const mime = clipMime(); CLIP.mime = mime;
  try { CLIP.rec = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: 6000000, audioBitsPerSecond: 128000 }); } catch (e) { CLIP.rec = new MediaRecorder(stream); }
  CLIP.rec.ondataavailable = e => { if (e.data && e.data.size) CLIP.parts.push(e.data); };
  CLIP.draw = setInterval(() => { if (CLIP.mode === 'title' || CLIP.mode === 'end') clipDraw(); }, 33);
  /* Titeltafel */
  CLIP.mode = 'title'; CLIP.t0 = performance.now(); clipDraw(); CLIP.rec.start(250); await clipSleep(1800);
  for (let i = 0; i < wins.length && !CLIP.abort; i++) {
    const w = wins[i]; CLIP.rec.pause(); CLIP.mode = 'seek'; clipStatus(L('Aufnahme {0} von {1} …', i + 1, wins.length), 0.45 + 0.5 * i / wins.length);
    rpSeek(Math.max(0, Math.round(w.t0 / STEP) - 30)); while (RP.busy && !CLIP.abort) await clipSleep(30);
    CLIP.win = w; R.cam.z = clamp(Math.min(R.cssW, R.cssH) / 560, 0.7, 1.6); CLIP.mode = 'warm'; clipFrame();
    RP.speed = 1; UI.speed = 1; RP.play = true; UI.paused = false; await clipSleep(900);
    CLIP.mode = 'play'; CLIP.rec.resume();
    const tEnd = w.t1, lim = performance.now() + 14000; while (UI.g && UI.g.time < tEnd && !UI.g.over && performance.now() < lim && !CLIP.abort) await clipSleep(40);
    CLIP.rec.pause(); RP.play = false; UI.paused = true;
  }
  /* Schlusstafel */
  CLIP.mode = 'end'; CLIP.t0 = performance.now(); clipDraw(); CLIP.rec.resume(); await clipSleep(2400);
  await new Promise(res => { CLIP.rec.onstop = res; CLIP.rec.stop(); });
  clearInterval(CLIP.draw); try { if (CLIP.ad) SND.comp.disconnect(CLIP.ad); } catch (e) { /* egal */ }
  if (CLIP.abort) return clipEnd(true);
  CLIP.blob = new Blob(CLIP.parts, { type: (mime || 'video/webm').split(';')[0] }); CLIP.url = URL.createObjectURL(CLIP.blob);
  CLIP.mode = ''; $('clipProg').hidden = true; const v = $('clipView'); v.src = CLIP.url; v.hidden = false; $('clipActs').hidden = false; $('clipSave').hidden = appNative();
  clipStatus('', 1);
}
function clipEnd(quiet) {
  CLIP.busy = false; CLIP.mode = ''; CLIP.win = null; UI.clean = false; document.body.classList.remove('clip');
  try { clearInterval(CLIP.draw); if (CLIP.rec && CLIP.rec.state !== 'inactive') CLIP.rec.stop(); if (CLIP.ad) SND.comp.disconnect(CLIP.ad); } catch (e) { /* egal */ }
  if (quiet) { $('clipWin').hidden = true; if (UI.kind === 'replay') { rpStop(); toMenu(); } }
}
function clipClose() {
  CLIP.abort = true; const busy = CLIP.busy && !CLIP.blob; clipEnd(false); $('clipWin').hidden = true;
  const v = $('clipView'); v.pause(); v.removeAttribute('src'); if (CLIP.url) { URL.revokeObjectURL(CLIP.url); CLIP.url = ''; }
  if (UI.kind === 'replay') { rpStop(); toMenu(); } void busy;
}
function clipExt() { return /mp4/.test(CLIP.blob && CLIP.blob.type || '') ? '.mp4' : '.webm'; }
async function clipShare() {
  const b = CLIP.blob; if (!b) return; const name = 'rift-armada-highlights-' + Date.now() + clipExt();
  try {
    const S = appPlugin('Share'), FS = appPlugin('Filesystem');
    if (appNative() && S && FS) {
      const data = await new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(String(r.result).split(',')[1]); r.onerror = rej; r.readAsDataURL(b); });
      const w = await FS.writeFile({ path: name, data, directory: 'CACHE' });
      await S.share({ title: 'Rift Armada', text: L('Gefechts-Highlights aus Rift Armada') + ' ' + CARD.url, files: [w.uri], dialogTitle: L('Teilen') }); return 'app';
    }
    const f = new File([b], name, { type: b.type });
    if (navigator.share && navigator.canShare && navigator.canShare({ files: [f] })) { await navigator.share({ files: [f], text: L('Gefechts-Highlights aus Rift Armada') + ' ' + CARD.url }); return 'web'; }
  } catch (e) { if (e && e.name === 'AbortError') return 'abort'; }
  clipSave(); return 'dl';
}
function clipSave() { try { const a = document.createElement('a'); a.href = CLIP.url; a.download = 'rift-armada-highlights' + clipExt(); document.body.appendChild(a); a.click(); a.remove(); toast(L('Video gespeichert'), 'good', 2500); } catch (e) { toast(L('Speichern ist hier nicht möglich.'), 'warn'); } }
function clipInit() {
  const b = $('eClip'); if (!b) return;
  b.addEventListener('click', () => { SND.play('click'); clipMake(); });
  $('clipShare').addEventListener('click', () => { SND.play('click'); clipShare(); });
  $('clipSave').addEventListener('click', () => { SND.play('click'); clipSave(); });
  $('clipClose').addEventListener('click', () => { SND.play('click'); clipClose(); });
  /* Knopf nur, wenn es eine Wiederholung gibt und das Gerät Video aufnehmen kann */
  const se = showEnd; showEnd = function () { const was = UI.endShown; se(); if (!was && UI.endShown) b.hidden = !(clipOk() && !UI.g.mis && rpPossible(UI.g, UI.kind)); };
}
