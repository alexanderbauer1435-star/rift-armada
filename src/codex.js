/* ===== codex.js ===== (Fassung 40)
   FLOTTENKODEX – alle Schiffe der fünf Völker zum Nachschlagen: Liste je Volk, rechts das Schiff als drehendes
   3D-Modell (RA3D.preview, eigene Leinwand; ohne WebGL das gezeichnete Bild), Rolle und Klasse, Beschreibung, Werte als
   Balken im Vergleich zu allen Schiffen, Kosten, Waffen, Stärken und Schwächen, dazu der eigene Fortschritt: gebaut,
   verloren, beim Gegner vernichtet (lokal mitgezählt in ra.prog, progress.js). »Entdeckt« ist ein Schiff, sobald es
   einmal gebaut, verloren oder vernichtet wurde – unentdeckte stehen gedimmt in der Liste, ihre Werte sind trotzdem
   zu sehen. Modell mit dem Finger oder der Maus drehen. */
'use strict';
const CX = { f: 'alliance', type: '', pv: null, pv2d: false, raf: 0, yaw: 0.6, pitch: 0.42, drag: null, t0: 0, max: null };
function cxShips(f) { return Object.keys(SHIPS).filter(id => SHIPS[id].f === f && !SHIPS[id].hidden && SHIPS[id].role !== 'fighter').sort((a, b) => (SHIPS[a].tier - SHIPS[b].tier) || (SHIPS[a].cp - SHIPS[b].cp) || (SHIPS[a].hull - SHIPS[b].hull)); }
function cxStats(id) { const d = progLoad(); return (d.ships && d.ships[id]) || { b: 0, l: 0, k: 0 }; }
function cxKnown(id) { const s = cxStats(id); return s.b + s.l + s.k > 0; }
function cxDps(def) { let s = 0; for (const w of def.wpn || []) if (w.kind !== 'pd') s += w.dmg / Math.max(0.05, w.reload) * (w.n || 1); return s; }
/* Höchstwerte aller spielbaren Schiffe für die Balken */
function cxMax() {
  if (CX.max) return CX.max;
  const m = { hull: 1, shield: 1, armor: 1, speed: 1, turn: 1, sensor: 1, dps: 1 };
  for (const id in SHIPS) { const d = SHIPS[id]; if (d.hidden || !PLAYABLE.includes(d.f) || d.role === 'fighter') continue; m.hull = Math.max(m.hull, d.hull); m.shield = Math.max(m.shield, d.shield || 0); m.armor = Math.max(m.armor, d.armor || 0); m.speed = Math.max(m.speed, d.speed); m.turn = Math.max(m.turn, d.turn); m.sensor = Math.max(m.sensor, d.sensor); m.dps = Math.max(m.dps, cxDps(d)); }
  return (CX.max = m);
}
function cxCost(def) { const c = def.cost || { ice: 0, ore: 0 }; if (FACTIONS[def.f].bio) return (c.ice + c.ore) + ' ' + L('Biomasse'); return (c.ice ? c.ice + ' ' + L('Eis') : '') + (c.ice && c.ore ? ' · ' : '') + (c.ore ? c.ore + ' ' + L('Erz') : ''); }
function cxOpen(f, type) {
  if (f) CX.f = f;
  $('codex').hidden = false; SND.play('click');
  cxTabs(); cxList(); cxPick(type || CX.type && SHIPS[CX.type] && SHIPS[CX.type].f === CX.f && CX.type || cxShips(CX.f)[0]);
}
function cxClose() {
  $('codex').hidden = true; cancelAnimationFrame(CX.raf);
  CX.raf = 0; CX.drag = null; CX.w = CX.h = CX.dpr = CX.last = 0;
  if (CX.pv) {
    CX.pv.dispose(); CX.pv = null;
    // forceContextLoss gehört zur alten Leinwand. Beim Öffnen einen neuen Kontext anfordern.
    const cv = $('cxView'); cv.replaceWith(cv.cloneNode(false));
  }
  CX.pv2d = false;
}
function cxTabs() {
  const el = $('cxTabs'); el.textContent = '';
  let known = 0, all = 0; for (const f of PLAYABLE) for (const id of cxShips(f)) { all++; if (cxKnown(id)) known++; }
  setText('cxCount', L('Entdeckt {0} von {1}', known, all));
  for (const f of PLAYABLE) {
    const b = document.createElement('button'); b.textContent = L(FACTIONS[f].name); b.style.setProperty('--fc', FACTIONS[f].team);
    if (f === CX.f) b.className = 'on';
    b.addEventListener('click', () => { CX.f = f; SND.play('click'); cxTabs(); cxList(); cxPick(cxShips(f)[0]); });
    el.appendChild(b);
  }
}
function cxList() {
  const el = $('cxList'); el.textContent = '';
  for (const id of cxShips(CX.f)) {
    const d = SHIPS[id], b = document.createElement('button'), kn = cxKnown(id), ro = shipRoleIcon(d);
    b.className = 'cxItem' + (kn ? '' : ' unk') + (id === CX.type ? ' on' : ''); b.dataset.id = id;
    try { const sp = shipSprite(id, d.f, FACTIONS[d.f].team, 1), c = document.createElement('canvas'); c.width = c.height = 40; const x = c.getContext('2d'), k = Math.min(36 / sp.width, 36 / sp.height); x.translate(20, 20); x.rotate(-Math.PI / 2); x.drawImage(sp, -sp.width * k / 2, -sp.height * k / 2, sp.width * k, sp.height * k); b.appendChild(c); } catch (e) { /* ohne Bild */ }
    const t = document.createElement('span'); t.innerHTML = '<b>' + esc(L(d.name)) + '</b><small>' + ro[0] + ' ' + esc(L(ro[1])) + ' · ' + d.cp + ' ★</small>'; b.appendChild(t);
    b.addEventListener('click', () => { SND.play('click'); cxPick(id); });
    el.appendChild(b);
  }
}
function cxBar(lbl, v, max, txt) { const w = Math.round(100 * Math.min(1, v / max)); const sp = document.createElement('span'); sp.textContent = L(lbl); return '<div class="cxStat">' + sp.outerHTML + '<i><b ' + 'data-w=' + w + '></b></i><em>' + txt + '</em></div>'; }
function cxPick(id) {
  if (!id || !SHIPS[id]) return;
  CX.type = id; const d = SHIPS[id], ro = shipRoleIcon(d), M = cxMax(), st = cxStats(id), dps = cxDps(d);
  for (const b of $('cxList').children) b.classList.toggle('on', b.dataset.id === id);
  const cls = { s: 'Klein', m: 'Mittel', l: 'Groß' }[d.cls] || '';
  let h = '<h3>' + esc(L(d.name)) + '</h3><div class="cxRole">' + ro[0] + ' ' + esc(L(ro[1])) + ' · ' + esc(L('Klasse')) + ' ' + esc(L(cls)) + ' · ' + esc(L('Stufe {0}', ROMAN[d.tier] || d.tier)) + '</div>';
  if (d.cmdr) h += '<div class="cmdr">★ ' + esc(L(d.cmdr)) + '</div>';
  h += '<p>' + esc(L(d.desc || '')) + '</p>';
  h += '<div class="cxStats">' + cxBar('Hülle', d.hull, M.hull, d.hull) + (d.shield ? cxBar('Schild', d.shield, M.shield, d.shield) : '') + (d.armor ? cxBar('Panzerung', d.armor, M.armor, d.armor) : '') + cxBar('Feuerkraft', dps, M.dps, dps ? Math.round(dps) + ' / s' : '–') + cxBar('Tempo', d.speed, M.speed, d.speed) + cxBar('Wendigkeit', d.turn, M.turn, d.turn.toFixed(1)) + cxBar('Sicht', d.sensor, M.sensor, d.sensor) + '</div>';
  h += '<p class="fine">' + cxCost(d) + ' · ' + d.time + ' s · ' + d.cp + ' ★' + (d.drone==='cherub' ? ' · '+esc(L('Begleitdrohnen · {0} ab Werk',d.hangar)) : d.hangar ? ' · ' + L('Hangar') + ' ' + d.hangar : '') + '</p>';
  if (d.wpn.length) { const c = new Map(); for (const t of wpnTxt(d).split(' · ')) c.set(t, (c.get(t) || 0) + 1); h += '<p class="fine">' + [...c].map(([t, n]) => (n > 1 ? n + '× ' : '') + t).join(' · ') + '</p>'; }   /* gleiche Waffen zusammengefasst */
  const ct = counterTxt(d); if (ct) h += '<p class="fine good">' + ct + '</p>';
  h += '<div class="cxProg">' + (cxKnown(id) ? L('Gebaut {0} · Verloren {1} · Beim Gegner vernichtet {2}', st.b, st.l, st.k) : L('Noch nicht im Gefecht begegnet')) + '</div>';
  $('cxInfo').innerHTML = h;
  for (const b of $('cxInfo').querySelectorAll('b[data-w]')) b.style.width = b.dataset.w + '%';
  cxShow();
}
/* Modell zeigen: 3D, wenn möglich, sonst das gezeichnete Bild auf der zweiten Leinwand */
function cxShow() {
  const id = CX.type, d = SHIPS[id], cv = $('cxView'), c2 = $('cxView2');
  // Im gewählten 2D-Modus oder nach einem Kontextverlust kein zweites WebGL starten.
  if (!R.mode3d) CX.pv2d = true;
  if (!CX.pv && !CX.pv2d && window.RA3D && RA3D.preview) { try { CX.pv = RA3D.preview(cv); } catch { CX.pv = null; } if (!CX.pv) CX.pv2d = true; }
  if (!window.RA3D || !RA3D.preview) CX.pv2d = true;
  let ok3 = false;
  if (R.mode3d && CX.pv) { try { ok3 = CX.pv.show(id, d.f, FACTIONS[d.f].team, d, R.detail); } catch { ok3 = false; } }
  cv.hidden = !ok3; c2.hidden = ok3; CX.ok3 = ok3;
  if (!CX.raf) { CX.t0 = performance.now(); CX.raf = requestAnimationFrame(cxTick); }
}
function cxTick(now) {
  CX.raf = 0; if ($('codex').hidden) return;
  const t = (now - CX.t0) / 1000; const dt = CX.last ? clamp((now - CX.last) / 1000, 0, .12) : 0;
  CX.last = now;
  if (!CX.drag) CX.yaw += dt * .36;
  const wrap = $('cxViewWrap'), w = wrap.clientWidth || 300, hh = wrap.clientHeight || 220, dpr = window.devicePixelRatio || 1;
  if (CX.ok3 && CX.pv) {
    try {
      if (CX.w !== w || CX.h !== hh || dpr !== CX.dpr) {
        CX.w = w; CX.h = hh; CX.dpr = dpr; CX.pv.size(w, hh, dpr);
      }
      CX.ok3 = CX.pv.draw(t, CX.yaw, CX.pitch) !== false;
    } catch { CX.ok3 = false; }
    if (!CX.ok3) { $('cxView').hidden = true; $('cxView2').hidden = false; }
  }
  if (!CX.ok3) {
    const c2 = $('cxView2'), x = c2.getContext('2d'); if (c2.width !== Math.round(w * dpr)) { c2.width = Math.round(w * dpr); c2.height = Math.round(hh * dpr); }
    x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, c2.width, c2.height);
    try { const d = SHIPS[CX.type], sp = shipSprite(CX.type, d.f, FACTIONS[d.f].team, R.detail < 2 ? 3 : 5), k = Math.min(c2.width * 0.8 / sp.width, c2.height * 0.85 / sp.height); x.translate(c2.width / 2, c2.height / 2); x.rotate(-CX.yaw); x.drawImage(sp, -sp.width * k / 2, -sp.height * k / 2, sp.width * k, sp.height * k); } catch (e) { /* nichts */ }
  }
  CX.raf = requestAnimationFrame(cxTick);
}
function cxInit() {
  $('mCodex').addEventListener('click', () => cxOpen());
  /* Fassung 43: »Ausbildung« – Grundausbildung und die Chroniken der Völker stehen oben auf der Kampagnenseite */
  { const t = $('mTrain'); if (t) t.addEventListener('click', () => { SND.init(); SND.play('click'); menuPage('camp'); const a = document.querySelector('#campActs .act'); if (a && a.scrollIntoView) a.scrollIntoView({ block: 'start' }); }); }
  $('cxClose').addEventListener('click', () => { SND.play('click'); cxClose(); });
  const wrap = $('cxViewWrap');
  wrap.addEventListener('pointerdown', e => { CX.drag = { x: e.clientX, y: e.clientY, yaw: CX.yaw, pitch: CX.pitch }; try { wrap.setPointerCapture(e.pointerId); } catch (er) { /* egal */ } });
  wrap.addEventListener('pointermove', e => { const D = CX.drag; if (!D) return; CX.yaw = D.yaw + (e.clientX - D.x) * 0.012; CX.pitch = clamp(D.pitch + (e.clientY - D.y) * 0.008, -0.2, 1.35); });
  const up = () => { CX.drag = null; }; wrap.addEventListener('pointerup', up); wrap.addEventListener('pointercancel', up);
}
/* Mitzählen für den Kodex (aus progTrack): eigene Schiffe gebaut und verloren, gegnerische vernichtet */
function cxTrack(e, me) {
  if (e.t !== 'ready' && e.t !== 'die') return;
  if (!e.type || !SHIPS[e.type] || SHIPS[e.type].role === 'fighter' || e.quiet) return;
  const d = progLoad(), S = d.ships || (d.ships = {}), s = S[e.type] || (S[e.type] = { b: 0, l: 0, k: 0 });
  if (e.t === 'ready' && e.owner === me) s.b++;
  else if (e.t === 'die' && e.owner === me) s.l++;
  else if (e.t === 'die' && e.by === me) s.k++;
  else return;
  PROG.dirty = 1;
}
