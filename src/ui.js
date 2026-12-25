/* ===== ui.js ===== */
'use strict';
/* =====================================================================
   BEDIENUNG – Eingabe (Finger, Maus, Tastatur), Auswahl und Befehle, Leisten (HUD), Baumenü, Tooltips über langes
   Drücken, Meldungen, Hauptmenü, Einstellungen, Pause, Abschluss.
   ===================================================================== */
const UI = {
  hintQ: [], hintCur: '', hintT: 0,
  subAim: '', superTgt: null, docPick: null, abTarget: null, selS: 0, abId: '',
  g: null, me: -1, P: null, sel: new Set(), selB: 0, mode: 'normal', place: null, box: null, boxMode: false, keys: {}, paused: false, endShown: false, attract: true, kind: '', opts: null,
  speed: 1, tab: 'eco', showRange: false, showAll: false, mark: null, mouse: false, cx: 0, cy: 0, hx: 0, hy: 0, onView: false, rect: null, form: 'wedge', lastTap: 0, lastTapId: 0, hovT: 0, tipT: 0, saveAt: 0, alertT: -99, alertPos: null, camTravel: 0, fsOff: false, fsPause: false, mPage: 'home', items: []
};
const SET = { vol: 55, mus: 40, voice: true, scale: 1, speed: 1, bars: 'auto', qual: 'auto', fps: false, lang: 'de', gfx: '3d', dmgIcons: true, grally: false, apause: true, slowmo: false, pwr: 'auto', cb: false, vib: true, gfxUser: false };   /* Store-Fassung: pwr Stromsparen, cb Farbenblind, vib Vibration, gfxUser = Grafik selbst gewählt */   /* Fassung 22: dmgIcons – Schadenssymbole; grally, apause, slowmo (play.js) */
const MENU = { faction: 'alliance', map: 'haven', opp: 1, lvl: 2, res: 'normal', oppF: 'random', mode: 'skirmish', allies: 1, allyLvl: 2 };
const SCALES = [0.9, 1, 1.15, 1.3], SPEEDS = [0.75, 1, 1.5, 2];
const $ = id => document.getElementById(id);
const fmt = n => Math.round(n).toLocaleString(I18N.lang === 'en' ? 'en-US' : langLoc());
function setText(el, s) { if (typeof el === 'string') el = $(el); s = String(s); if (el._t !== s) { el._t = s; el.textContent = s; } }
function buzz(ms) { if (SET.vib === false) return; if (navigator.vibrate) { try { navigator.vibrate(ms); } catch (e) { /* nicht verfügbar */ } } }
function clock(t) { return Math.floor(t / 60) + ':' + ('0' + Math.floor(t % 60)).slice(-2); }
function esc(s) { return String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])); }
function issue(c) {
  c.p = UI.me; const r = issueCmd(UI.g, c);
  /* Fassung 39: Funkspruch zum Bewegungs- oder Angriffsbefehl */
  if (!r && c.u && c.u.length && (c.t === 'move' || c.t === 'attack' || c.t === 'artpos')) VOX.bark(c.t === 'attack' || c.am ? 'attack' : 'move', c.u.map(i => UI.g.byId.get(i)));
  return r;
}
const ids = us => us.map(u => u.id);
function isFoe(o) { return o >= 0 && UI.g.tm[o] !== UI.g.tm[UI.me]; }
/* Farbenblind-Modus: gut unterscheidbare Farben (Okabe-Ito) je Partei statt der Fraktionsfarben */
const CB_COLS = ['#56B4E9', '#E69F00', '#F0E442', '#CC79A7', '#009E73', '#D55E00', '#FFFFFF', '#0072B2'];
function pcolor(p) { if (SET.cb && p && !p.neutral) return CB_COLS[(p.id | 0) % CB_COLS.length]; return p.color || p.F.team; }
function costTxt(c) { c = c || { ice: 0, ore: 0 }; if (UI.P && UI.P.F && UI.P.F.bio) return (c.ice + c.ore) + ' ' + L('Biomasse'); return (c.ice ? c.ice + ' ' + L('Eis') : '') + (c.ice && c.ore ? ' · ' : '') + (c.ore ? c.ore + ' ' + L('Erz') : ''); }

/* ------------------------------------------------------------------ Meldungen */
function toast(msg, cls, ms) {
  const box = $('toasts'), el = document.createElement('div');
  el.className = 'toast ' + (cls || ''); el.textContent = msg;
  box.appendChild(el);
  while (box.children.length > 4) box.firstChild.remove();
  setTimeout(() => { el.style.opacity = '0'; el.style.transition = 'opacity 0.4s'; setTimeout(() => el.remove(), 420); }, ms || 3200);
}
/* Fassung 24: Erstkontakt-Hinweise. Jeder Hinweis erscheint einmal je Gerät (SET.seenTips), nicht in der Ausbildung,
   nicht im Zuschauermodus. Auf dem Bildschirm bleibt immer nur einer; weitere warten in einer kurzen Schlange. */
const HINTS = {
  shields: ['Schilde', 'Schilde fangen Treffer ab und laden sich außerhalb des Kampfes wieder auf. Ist der Schild weg, trifft es den Rumpf. Beschädigte Schiffe zur Werft schicken: Sie repariert im Umkreis.'],
  crippled: ['Lahmlegen statt zerstören', 'Ein manövrierunfähiges Schiff treibt hilflos. Wähle Schiffe mit Marines und tippe es an, um es zu entern – erbeutete Schiffe gehören dann dir.'],
  orient: ['Formation ausrichten', 'Nach einem Bewegungsbefehl vom Zielpunkt aus ziehen (mit der Maus: Rechtsklick ziehen), um die Formation in diese Richtung zu drehen. Die Schiffe schauen nach der Ankunft dorthin.'],
  wreck: ['Wracks', 'Zerstörte Schiffe hinterlassen Wracks. Frachter wählen und das Wrack antippen: Die Bergung bringt Rohstoffe.'],
  debris: ['Trümmerfeld', 'Schiffe im Trümmerfeld haben Deckung (−25 % Schaden) und sind schwer zu orten, fliegen aber langsamer. Jäger profitieren nicht davon.'],
  gate: ['Sprungtor', 'Fliege Schiffe durch die Mitte eines aktiven Tors, um zum verbundenen Tor zu springen. Tor antippen zeigt, wem es gehört.']
};
function hintOn() { const g = UI.g; return g && !UI.attract && SET.hints !== false && !(g.mis && (g.mis.id === 'tut' || g.mis.id === 'flight')); }
function hint(id) {
  if (!hintOn()) return;
  const seen = SET.seenTips || (SET.seenTips = {});
  if (seen[id] || UI.hintQ.includes(id) || UI.hintCur === id) return;
  UI.hintQ.push(id); if (!UI.hintCur) hintNext();
}
function hintNext() {
  const id = UI.hintQ.shift(), el = $('hintCard'); UI.hintCur = id || '';
  if (!id) { el.hidden = true; return; }
  const h = HINTS[id]; SET.seenTips[id] = 1; savePrefs();
  $('hintT').textContent = L(h[0]); $('hintX').textContent = L(h[1]); el.hidden = false; UI.hintT = performance.now() + 14000;
  $('hintOk').onclick = () => { SND.play('click'); hintNext(); };
}
/* einmal je Sekunde: Lagen, die kein eigenes Ereignis haben (Trümmerfeld, Tor in Sicht) */
function hintScan(g) {
  if (UI.hintCur && performance.now() > UI.hintT) hintNext();
  const now = performance.now(); if (!hintOn() || now < (UI.hintScanT || 0)) return; UI.hintScanT = now + 900;   /* nach Zeit, nicht nach Takt: bei langsamen Bildern springt g.tick über Vielfache von 30 */
  const seen = SET.seenTips || {};
  if (!seen.debris && g.ships.some(u => u.cov && u.owner === UI.me && !u.dead)) hint('debris');
  if (!seen.gate && g.gates.some(gt => gt.state === 'active' && R.seen(gt.x, gt.y) && R.inView(gt.x, gt.y, 0))) hint('gate');
  if (!seen.wreck && g.wrecks && g.wrecks.some(w => !w.ruin && R.seen(w.x, w.y) && R.inView(w.x, w.y, 0))) hint('wreck');
}
function showInfo(txt, ms) { const el = $('info'); el.textContent = txt; el.hidden = false; UI.infoT = performance.now() + (ms || 2500); }
/* Tooltip über langes Drücken auf eine Taste */
function tipShow(html) { const t = $('tip'); t.innerHTML = html; t.hidden = false; UI.tipT = performance.now(); }
function tipHide() { $('tip').hidden = true; }
/* Taste mit langem Drücken: kurz = fn, lang = Tooltip (tipHtml) oder alt (altFn) */
function bindHold(el, fn, tipHtml, altFn) {
  let tm = 0, held = false, pid = -1;
  const down = e => { if (e.button > 0) return; pid = e.pointerId; held = false; clearTimeout(tm); tm = setTimeout(() => { held = true; buzz(12); if (altFn) altFn(); else if (tipHtml) tipShow(typeof tipHtml === 'function' ? tipHtml() : tipHtml); }, 420); };
  const up = e => { if (e.pointerId !== pid) return; clearTimeout(tm); pid = -1; if (held) { if (!altFn) setTimeout(tipHide, 2600); return; } if (e.type === 'pointerup') fn(e); };
  el.addEventListener('pointerdown', down);
  el.addEventListener('pointerup', up);
  el.addEventListener('pointercancel', up);
  el.addEventListener('pointerleave', e => { if (e.pointerId === pid) { clearTimeout(tm); pid = -1; } });
  el.addEventListener('contextmenu', e => { e.preventDefault(); if (tipHtml) tipShow(typeof tipHtml === 'function' ? tipHtml() : tipHtml); setTimeout(tipHide, 2600); });
}

/* ------------------------------------------------------------------ Auswahl */
function selShips() { const g = UI.g, out = []; for (const id of UI.sel) { const u = g.byId.get(id); if (u && !u.dead && u.k === 1) out.push(u); else UI.sel.delete(id); } return out; }
function setSel(us) { const fresh = us.some(u => !UI.sel.has(u.id)); UI.sel.clear(); for (const u of us) UI.sel.add(u.id); UI.selB = 0; UI.selS = 0; endMode(); hudSel(); if (fresh && us.length) VOX.bark('select', us); }   /* Fassung 39: Funkspruch bei neuer Auswahl */
function selAdd(us) { for (const u of us) UI.sel.add(u.id); UI.selB = 0; hudSel(); }
function selBldg(b) { UI.sel.clear(); UI.selB = b.id; UI.selS = 0; endMode(); hudSel(); }
function selSite(o) { UI.sel.clear(); UI.selB = 0; UI.selS = o.id; endMode(); hudSel(); }
function tutorialGesture(id) {
  const g = UI.g;
  if (g && g.mis && g.mis.id === 'tut' && UI.kind !== 'replay' && !UI.attract && misOn(g, id)) issue({ t: 'tutAction', id });
}
function desel() { if (UI.sel.size || UI.selB || UI.selS) tutorialGesture('selhow'); UI.sel.clear(); UI.selB = 0; UI.selS = 0; endMode(); hudSel(); }
function mark(x, y, col) { UI.mark = { x, y, t: R.time, col: col || 'rgba(140,255,170,0.9)' }; }
function endMode() { UI.mode = 'normal'; UI.place = null; UI.superTgt = null; UI.superSource = 0; $('view').classList.remove('cu-place', 'cu-attack'); }
/* Was liegt unter dem Punkt? Eigene Schiffe zuerst, dann Feinde, Stationen, Vorkommen */
/* Konter-Hinweis für ein Schiff aus seinen Waffen (Schaden je Sekunde gewichtet): stark/schwach gegen eine Größenklasse */
function counterTxt(def) {
  let tot = 0; const m = { s: 0, m: 0, l: 0 };
  for (const w of def.wpn || []) { if (w.kind === 'pd' || !COUNTER[w.kind]) continue; const d = w.dmg / Math.max(0.05, w.reload); tot += d; for (const c in m) m[c] += d * COUNTER[w.kind][c]; }
  if (!tot) return '';
  let hi = 's', lo = 's'; for (const c in m) { m[c] /= tot; if (m[c] > m[hi]) hi = c; if (m[c] < m[lo]) lo = c; }
  const out = []; if (m[hi] >= 1.1) out.push(L('Stark gegen {0}', L(CLS_NAME[hi]))); if (m[lo] <= 0.9) out.push(L('schwach gegen {0}', L(CLS_NAME[lo])));
  return out.join(' · ');
}
function pickAt(wx, wy) {
  const g = UI.g, z = R.cam.z, slack = 10 / z;
  let best = null, bd = 1e9;
  const test = (e, r, pri) => { const d = hyp(e.x - wx, e.y - wy) - r; if (d < slack && d - pri * 1000 < bd) { bd = d - pri * 1000; best = e; } };
  for (const u of g.ships) { if (u.dead || !R.visible(u) || u.def.role === 'fighter') continue; test(u, u.type==='haven'?44:u.def.r + 4, u.owner === UI.me ? 2 : 1); }
  for (const b of g.bldgs) { if (b.dead || !R.visible(b)) continue; test(b, b.def.r, b.owner === UI.me ? 0.5 : 0.3); }
  if (!best) { for (const o of g.sites) if (R.seen(o.x, o.y)) test(o, o.r, 0.2); for (const o of g.gates) if (R.seen(o.x, o.y)) test(o, o.r, 0.2); }
  if (!best && g.rocks) for (const o of g.rocks) if (!o.dead && R.seen(o.x, o.y)) test(o, o.r + 4, 0.1);   /* Fassung 22: sprengbare Felsen */
  if (!best) for (const n of g.nodes) test(n, n.r, 0);
  return best;
}
function tap(sx, sy) {
  const g = UI.g, w = R.s2w(sx, sy), wx = w.x, wy = w.y;
  if (UI.mode === 'place') { movePlace(sx, sy); return; }
  if (UI.mode === 'amove') { orderMove(selShips(), wx, wy, true); endMode(); return; }
  /* Fassung 22: Artillerie – Feuer auf Stelle (nur erkundetes Gebiet) */
  if (UI.mode === 'artpos') { const r = issue({ t: 'artpos', u: ids(selShips().filter(u => u.def.art)), x: wx, y: wy }); if (r) toast(L(r), 'bad'); else { mark(wx, wy, '#ff5b47'); SND.play('order'); } endMode(); hudCmds(); return; }
  if (UI.mode === 'rally') { const b = g.byId.get(UI.selB); if (b) { issue({ t: 'rally', b: b.id, x: wx, y: wy }); mark(wx, wy); SND.play('order'); } endMode(); return; }
  if (UI.mode === 'board') { const hit = pickAt(wx, wy); if (hit && (hit.k === 1 || hit.k === 2) && (isFoe(hit.owner) || hit.derelict)) { const r = issue({ t: 'board', u: ids(selShips().filter(u => u.def.marines)), e: hit.id }); if (r) { toast(L(r), 'warn'); SND.play('err'); } else { mark(hit.x, hit.y, '#ffb86b'); SND.play('order'); } endMode(); hudCmds(); } else showInfo(L('Entern: feindliches Schiff antippen'), 1500); return; }
  /* Fassung 22: Begleiten – eigenes Schiff oder eigene Station antippen */
  if (UI.mode === 'escort') { const hit = pickAt(wx, wy); if (hit && (hit.k === 1 || hit.k === 2) && hit.owner === UI.me && !hit.derelict && hit.def.role !== 'fighter') { const r = issue({ t: 'escort', u: ids(selShips().filter(u => u.id !== hit.id)), e: hit.id }); if (r) { toast(L(r), 'warn'); SND.play('err'); } else { mark(hit.x, hit.y, '#8fe3ff'); SND.play('order'); showInfo(L('Begleitet {0}', L(hit.def.name)), 2000); } endMode(); hudCmds(); } else showInfo(L('Begleiten: eigenes Schiff oder eigene Station antippen'), 1500); return; }
  if (UI.mode === 'super') { UI.superTgt = { x: wx, y: wy }; mark(wx, wy, '#ffb86b'); SND.play('click'); hudCmds(true); return; }
  if (UI.mode === 'abt') { const hit = pickAt(wx, wy); if (hit && (hit.k === 1 || hit.k === 2) && isFoe(hit.owner)) { const r = issue({ t: 'ab', u: ids(selShips()), id: UI.abId, e: hit.id }); if (r) { toast(L(r), 'warn'); SND.play('err'); } else { mark(hit.x, hit.y, '#c9a0ff'); SND.play('order'); } endMode(); hudCmds(); } else showInfo(L('Feindliches Ziel antippen'), 1500); return; }
  const hit = pickAt(wx, wy), us = selShips();
  const now = performance.now(), dbl = hit && hit.id === UI.lastTapId && now - UI.lastTap < 380;
  UI.lastTap = now; UI.lastTapId = hit ? hit.id : 0;
  if (hit && hit.k === 1 && hit.owner === UI.me) {
    if (dbl) { const all = g.ships.filter(u => !u.dead && u.owner === UI.me && u.type === hit.type && R.inView(u.x, u.y, 0)); setSel(all); toast(L('{0} × {1} gewählt', all.length, L(hit.def.name))); }
    else if (UI.keys.ShiftLeft || UI.keys.ShiftRight) { if (UI.sel.has(hit.id)) { UI.sel.delete(hit.id); hudSel(); } else selAdd([hit]); }
    else setSel([hit]);
    SND.play('click'); return;
  }
  if (hit && hit.k === 2 && hit.owner === UI.me && !us.some(u => u.def.build && !hit.done)) { if (us.length && hit.role === 'yard' && us.some(u => u.hull < u.hullMax)) { orderMove(us, hit.x + (us[0].x - hit.x) * 0.3, hit.y + (us[0].y - hit.y) * 0.3, false); showInfo(L('Zur Werft: Reparatur im Umkreis')); return; } selBldg(hit); SND.play('click'); return; }
  if (!us.length) {
    if (hit && (hit.k === 4 || hit.k === 5)) { selSite(hit); SND.play('click'); return; }
    if (hit && hit.k === 6) showInfo(L('{0}: sprengbar ({1} / {2}). Kampfschiffe wählen und antippen.', L(hit.def.name), Math.max(0, Math.round(hit.hp)), hit.hpMax));   /* Fassung 22 */
    else if (hit && hit.k === 3) showInfo(hit.kind === 'ice' ? L('Eismond: {0} Eis', fmt(hit.amount)) : L('Erz: {0}', fmt(hit.amount)));
    else if (hit && hit.k === 1) showInfo((hit.derelict ? L('Wrack') + ': ' : L('Feind') + ': ') + L(hit.def.name) + (hit.crewMax ? ' · ' + L('Crew') + ' ' + Math.round(hit.crew) + '/' + hit.crewMax : ''));
    else if (hit && hit.k === 2) showInfo(L('Feind: {0} Stufe {1}', L(hit.def.name), ROMAN[hit.lv]));
    else { const w = nearWreck(g, wx, wy, 70 / Math.max(0.3, R.cam.z)); if (w && R.seen(w.x, w.y)) showInfo(L('Wrack: {0} bergbar. Frachter wählen und das Wrack antippen.', Math.round(w.sal))); else if (inDebris(g.map, wx, wy)) { showInfo(L('Trümmerfeld: Deckung (−25 % Schaden), schwer zu orten, langsamer'), 3000); if (UI.selB) desel(); } else if (UI.selB) desel(); }
    return;
  }
  order(us, hit, wx, wy);
}
function order(us, hit, wx, wy) {
  const g=UI.g;
  if (hit && hit.k===5 && gateOpen(g,hit,UI.me) && hyp(wx-hit.x,wy-hit.y)<hit.r*0.68) {
    orderMove(us,hit.x,hit.y,false); return;
  }
  if (hit && (hit.k === 4 || hit.k === 5)) { const a = datan2(wy - hit.y, wx - hit.x); orderMove(us, hit.x + dcos(a) * (hit.r + 60), hit.y + dsin(a) * (hit.r + 60), false); showInfo(L(hit.k === 5 ? 'Zum Tor. Durch die Mitte fliegen, um zu springen' : hit.kind === 'ruin' ? 'Zur Ruine: Schiffe daneben scannen sie' : 'Zur Stätte: Kampfschiffe daneben halten sie'), 3000); return; }
  if (hit && hit.k === 3) {
    const tk = us.filter(u => u.def.cargo);
    if (tk.length && hit.amount > 0) { issue({ t: 'harvest', u: ids(tk), e: hit.id }); mark(hit.x, hit.y, '#8fe3ff'); SND.play('order'); if (tk.length < us.length) orderMove(us.filter(u => !u.def.cargo), wx, wy, false); return; }
    orderMove(us, wx, wy, false); return;
  }
  if (!hit) {
    const w = nearWreck(UI.g, wx, wy, 70 / Math.max(0.3, R.cam.z)), tk = us.filter(u => u.def.cargo);
    if (w && tk.length && R.seen(w.x, w.y)) { const r = issue({ t: 'salvage', u: ids(tk), w: w.id }); if (!r) { mark(w.x, w.y, '#ffd36b'); SND.play('order'); showInfo(L('Bergung: {0} zerlegen das Wrack', tk.length)); if (tk.length < us.length) orderMove(us.filter(u => !u.def.cargo), wx, wy, false); return; } }
  }
  if (hit && hit.k === 1 && hit.derelict) {
    const gz = us.filter(u => u.def.eat);
    if (gz.length) { issue({ t: 'eat', u: ids(gz), id: hit.id }); mark(hit.x, hit.y, '#b4ff3c'); SND.play('order'); showInfo(L('Grazer verschlingen das Wrack')); if (gz.length < us.length) orderMove(us.filter(u => !u.def.eat), wx, wy, false); return; }
  }
  /* Fassung 23: manövrierunfähiges Feindschiff antippen → Enterschiffe der Auswahl entern, der Rest bleibt in der Nähe */
  if (hit && hit.k === 1 && hit.crip && isFoe(hit.owner)) {
    const tr = us.filter(u => u.def.marines && u.marines > 0);
    if (tr.length) { const r = issue({ t: 'board', u: ids(tr), e: hit.id }); if (!r) { mark(hit.x, hit.y, '#ffb347'); SND.play('order'); showInfo(L('Entern: {0} Enterschiffe setzen über', tr.length)); if (tr.length < us.length) orderMove(us.filter(u => tr.indexOf(u) < 0), hit.x, hit.y, false); return; } }
  }
  /* Fassung 22: Fels sprengen */
  if (hit && hit.k === 6) { const arm = us.filter(fleetMember); if (arm.some(armed)) { issue({ t: 'attack', u: ids(arm), e: hit.id }); mark(hit.x, hit.y, '#ffb86b'); SND.play('order'); showInfo(L('Feuer auf den Felsen')); if (arm.length < us.length) orderMove(us.filter(u => !fleetMember(u) && !u.def.heal), wx, wy, false); return; } }
  if (hit && (hit.k === 1 || hit.k === 2) && isFoe(hit.owner)) {
    const arm = us.filter(fleetMember);
    if (arm.some(armed)) { issue({ t: 'attack', u: ids(arm), e: hit.id, sub: hit.k === 1 && UI.subAim ? UI.subAim : undefined }); mark(hit.x, hit.y, UI.subAim && hit.k === 1 ? '#c9a0ff' : 'rgba(255,120,90,0.9)'); SND.play('order'); if (arm.length < us.length) orderMove(us.filter(u => !fleetMember(u) && !u.def.heal), wx, wy, false); return; }
    orderMove(us.filter(u => !u.def.heal), wx, wy, false); return;
  }
  if (hit && hit.k === 2 && !hit.done && hit.owner === UI.me) {
    const bl = us.filter(u => u.def.build);
    if (bl.length) { issue({ t: 'resume', u: ids(bl), b: hit.id }); mark(hit.x, hit.y); SND.play('order'); if (bl.length < us.length) orderMove(us.filter(u => !u.def.build), wx, wy, false); return; }
  }
  orderMove(us, wx, wy, false);
}
function orderMove(us, x, y, am, fa) {
  if (!us.length) return;
  const c = { t: 'move', u: ids(us), x, y, am, form: UI.form }; if (fa !== undefined) c.fa = fa;   /* Fassung 40: Blickrichtung */
  const danger=UI.g.mines.length&&routeMine61(UI.g,UI.me,us,formSlots(us,x,y,c.form,fa));
  const r = issue(c);
  if (r) { toast(L(r), 'warn'); SND.play('err'); return; }
  if(danger){showInfo(L('Minen auf der Flugroute'));UI.mine61={id:danger.id,until:UI.g.time+3}}
  mark(x, y, am ? 'rgba(255,120,90,0.9)' : undefined); SND.play('order');
  UI.lastMove = { x, y, am: !!am, ids: c.u, t: performance.now() };
  if (us.length > 1 && fa === undefined) hint('orient');
}
/* Fassung 40: Ausrichten – Vorschau der Plätze und Blickrichtung beim Ziehen (UI.orient), Befehl beim Loslassen */
function orientSet(o, sx, sy) { const w = R.s2w(sx, sy), d = Math.hypot(w.x - o.x, w.y - o.y); if (d * R.cam.z < 14) { UI.orient = null; return false; } UI.orient = { x: o.x, y: o.y, ang: Math.atan2(w.y - o.y, w.x - o.x), us: o.us, am: o.am }; return true; }
function orientDone() { const o = UI.orient; UI.orient = null; if (!o) return false; const us = o.us.map(id => UI.g.byId.get(id)).filter(u => u && !u.dead && u.owner === UI.me); if (!us.length) return false; orderMove(us, o.x, o.y, o.am, o.ang); return true; }
function finishBox(add) {
  const b = UI.box; UI.box = null;
  /* Fassung 24: winziger oder leerer Rahmen (Maus beim Klick leicht verrutscht) hebt die Auswahl auf wie ein Klick ins Leere */
  if (!b || Math.abs(b.x1 - b.x0) < 6 || Math.abs(b.y1 - b.y0) < 6) { if (b && !add && (UI.sel.size || UI.selB || UI.selS)) { desel(); SND.play('click'); } return; }
  const g = UI.g, a = R.s2w(Math.min(b.x0, b.x1), Math.min(b.y0, b.y1)), c = R.s2w(Math.max(b.x0, b.x1), Math.max(b.y0, b.y1));
  const us = g.ships.filter(u => !u.dead && u.owner === UI.me && u.def.role !== 'fighter' && u.x >= a.x && u.x <= c.x && u.y >= a.y && u.y <= c.y);
  if (!us.length) { if (!add && (UI.sel.size || UI.selB || UI.selS)) { desel(); SND.play('click'); } return; }
  /* Kampfschiffe vor Frachtern: Wer Frachter und Flotte zugleich erfasst, meint meistens die Flotte */
  const war = us.filter(fleetMember);
  const pick = war.length ? war : us;
  if (add) selAdd(pick); else setSel(pick);
  SND.play('click');
}
function grpSelect(i) {
  const us = UI.g.ships.filter(u => !u.dead && u.owner === UI.me && !u.derelict && u.grp === i);
  if (!us.length) { toast(L('Gruppe {0} ist leer. Lange drücken speichert die Auswahl.', i)); return; }
  setSel(us); SND.play('click');
  if (UI.grpLast === i && performance.now() - UI.grpT < 500) { let cx = 0, cy = 0; for (const u of us) { cx += u.x; cy += u.y; } R.center(cx / us.length, cy / us.length); }
  UI.grpLast = i; UI.grpT = performance.now();
}
function grpAssign(i) {
  const us = selShips();
  if (!us.length) { toast(L('Erst Schiffe wählen')); return; }
  issue({ t: 'group', u: ids(us), n: i });
  toast(L('Gruppe {0} gespeichert: {1} Schiffe', i, us.length), 'good'); SND.play('click'); hudGroups();
}

/* ------------------------------------------------------------------ Bauen */
function startPlace(role) {
  const us = selShips().filter(u => u.def.build);
  if (!us.length) return;
  const why = buildReq(UI.g, UI.me, role);
  if (why) { toast(L(why), 'warn'); SND.play('err'); return; }
  UI.mode = 'place';
  const u = us[0], a = u.ang, d = BLDG[UI.P.faction][role];
  UI.place = { role, x: u.x + dcos(a) * (d.r + u.def.r + 30), y: u.y + dsin(a) * (d.r + u.def.r + 30), ok: false, u: ids(us) };
  checkPlace();
  showInfo(L('Platz antippen oder ziehen, dann »Bauen« bestätigen'), 4000);
  hudCmds();
}
function movePlace(sx, sy) {
  const w = R.s2w(sx, sy); UI.place.x = w.x; UI.place.y = w.y;
  /* Fassung 22: am Fundament einer eben abgerissenen Station gleicher Rolle einrasten (baut schneller) */
  const p = UI.place, f = !p.row && (UI.g.found || []).find(q => q.owner === UI.me && q.role === p.role && hyp(q.x - w.x, q.y - w.y) < FOUND_SNAP * 1.5);
  if (f) { p.x = f.x; p.y = f.y; }
  p.fast = !!f;
  checkPlace();
}
/* Fassung 22: Reihe – mehrere Stationen gleicher Art vom Ankerpunkt (ax, ay) bis zum Zeiger, Abstand nach Größe */
function rowPts(p) {
  const def = BLDG[UI.P.faction][p.role], gap = def.r * 2 + 20, dx = p.x - p.ax, dy = p.y - p.ay, d = Math.hypot(dx, dy), n = Math.min(BQ_MAX, Math.floor(d / gap) + 1), out = [];
  for (let i = 0; i < n; i++) { const k = d > 0 ? i * gap / d : 0, x = Math.round(p.ax + dx * k), y = Math.round(p.ay + dy * k), why = canPlace(UI.g, UI.me, p.role, x, y); out.push({ x, y, ok: !why, why }); }
  return out;
}
function toggleRow() {
  const p = UI.place; if (!p) return;
  p.row = !p.row; if (p.row) { p.ax = p.x; p.ay = p.y; } p.pts = null;
  checkPlace();
  showInfo(L(p.row ? 'Reihe: Endpunkt antippen oder ziehen – gleicher Abstand, besetzte Plätze werden übersprungen' : 'Einzelne Station'), 3000);
  SND.play('click'); hudCmds(true);
}
function checkPlace() {
  const p = UI.place; if (!p) return;
  if (p.row) {
    const c = bcost(UI.P, BLDG[UI.P.faction][p.role]);
    p.pts = rowPts(p); const n = p.pts.filter(q => q.ok).length;
    p.cost = { ice: c.ice * n, ore: c.ore * n }; p.n = n;
    p.ok = n > 0 && canPay(UI.P, c); p.why = !n ? (p.pts[0].why || 'Nicht möglich') : p.ok ? null : 'Nicht genug Rohstoffe';
    if (n) showInfo(L('Reihe: {0} Stationen · {1}', n, costTxt(p.cost)) + (n < p.pts.length ? ' · ' + L('{0} Plätze übersprungen', p.pts.length - n) : ''), 1500);
    hudCmds(); return;
  }
  p.pts = null;
  p.why = canPlace(UI.g, UI.me, p.role, p.x, p.y); p.ok = !p.why; if (p.role === 'wall') { const a = wallAnchor(UI.g, UI.me, p.x, p.y, 0); p.anc = a ? a.id : 0; }   /* Fassung 22: Anker des Schildwalls */ const c = BLDG[UI.P.faction][p.role].lv[0].cost; if (p.ok && !canPay(UI.P, c)) { p.ok = false; p.why = 'Nicht genug Rohstoffe'; } hudCmds(); }
function confirmPlace() {
  const p = UI.place; if (!p) return;
  checkPlace();
  if (!p.ok) { toast(L(p.why), 'warn'); SND.play('err'); return; }
  const r = p.row ? issue({ t: 'buildrow', u: p.u, role: p.role, pts: p.pts.filter(q => q.ok).map(q => [q.x, q.y]) }) : issue(p.role === 'wall' && p.anc ? { t: 'build', u: p.u, role: p.role, x: p.x, y: p.y, to: p.anc } : { t: 'build', u: p.u, role: p.role, x: p.x, y: p.y });
  if (!r && p.row) toast(L('Reihe: {0} Stationen in der Bauliste', p.n), 'good', 2200);
  if (!r && p.fast) toast(L('Fundament: baut 50 % schneller'), 'good', 2200);
  if (r) { toast(L(r), 'warn'); SND.play('err'); return; }
  SND.play('place'); endMode(); hudCmds();
}

/* ------------------------------------------------------------------ Eingabe */
const PT = new Map();
let gest = null;
function evPos(e) { const r = UI.rect || (UI.rect = $('view').getBoundingClientRect()); return [e.clientX - r.left, e.clientY - r.top]; }
function ptDist(a, b) { return Math.hypot(a.x - b.x, a.y - b.y); }
function inputReset() { if (gest) clearTimeout(gest.tm); PT.clear(); gest = null; UI.box = null; }
function pinchApply() {
  if (!gest || gest.k !== 'pinch' || !gest.dirty || PT.size < 2) return;
  gest.dirty = false;
  const [a, b] = [...PT.values()], d = ptDist(a, b), mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
  R.cam.x -= (mx - gest.mx) / R.cam.z; R.cam.y -= (my - gest.my) / R.cam.z;
  let ratio = gest.d0 > 20 ? d / gest.d0 : 1;
  ratio = ratio > 1.06 ? ratio / 1.06 : ratio < 0.94 ? ratio / 0.94 : 1;
  R.zoomAt(mx, my, gest.z0 * ratio / R.cam.z);
  gest.mx = mx; gest.my = my;
}
function hoverAt(sx, sy) {
  const g = UI.g;
  if (!g || UI.attract) { R.hover = 0; return; }
  const w = R.s2w(sx, sy), hit = pickAt(w.x, w.y);
  R.hover = hit && (hit.k === 1 || hit.k === 2) ? hit.id : 0;
  const v = $('view');
  v.style.cursor = UI.mode === 'place' ? 'crosshair' : UI.mode === 'amove' || UI.mode === 'rally' || UI.mode === 'artpos' ? 'crosshair' : hit && hit.owner === UI.me ? 'pointer' : 'default';
}
function initInput() {
  const cv = $('view');
  window.addEventListener('pointerdown', e => { UI.mouse = e.pointerType === 'mouse'; }, true);
  window.addEventListener('pointermove', e => { if (e.pointerType === 'mouse') { UI.mouse = true; UI.cx = e.clientX; UI.cy = e.clientY; } }, { passive: true });
  cv.addEventListener('pointerdown', e => {
    if (!UI.g || UI.attract || UI.paused || UI.endShown) return;
    e.preventDefault();
    SND.init(); tipHide();
    const [x, y] = evPos(e), mouse = e.pointerType === 'mouse';
    if (mouse && (PT.size || e.button > 2)) return;
    try { cv.setPointerCapture(e.pointerId); } catch (er) { /* ohne Capture weiter */ }
    UI.glide = null;   /* Fassung 37: Finger aufs Bild hält die gleitende Kamera an */
    PT.set(e.pointerId, { x, y, sx: x, sy: y, type: e.pointerType });
    if (mouse) {
      UI.hx = x; UI.hy = y;
      if (e.button === 2) {
        gest = { k: 'rpan', moved: false, ctrl: e.ctrlKey || e.metaKey };
        /* Fassung 40: mit Auswahl auf freiem Raum: Ziehen richtet die Formation aus (sonst wie bisher Kamera ziehen) */
        const us = selShips(), w = R.s2w(x, y);
        if (us.length && UI.mode === 'normal' && !pickAt(w.x, w.y)) gest.ori = { x: w.x, y: w.y, us: ids(us), am: gest.ctrl };
      }
      else if (e.button === 1) gest = { k: 'pan', moved: false };
      else if (UI.mode === 'place') { gest = { k: 'mplace' }; movePlace(x, y); }
      else if (UI.mode !== 'normal') gest = { k: 'mmode' };
      else gest = { k: 'lpend', shift: e.shiftKey };
      return;
    }
    if (PT.size === 1) {
      const lm = UI.lastMove, lq = lm && UI.mode === 'normal' && performance.now() - lm.t < 3500 ? R.w2s(lm.x, lm.y) : null;
      if (UI.mode === 'place') { gest = { k: 'ghost', moved: false }; movePlace(x, y); }
      else if (lq && Math.hypot(lq.x - x, lq.y - y) < 44) gest = { k: 'oriT', moved: false, ori: { x: lm.x, y: lm.y, us: lm.ids, am: lm.am } };   /* Fassung 40: vom Zielpunkt aus ziehen richtet aus */
      else {
        gest = { k: 'pend', moved: false };
        /* Finger still halten: Angriffsmarsch dorthin (mit bewaffneter Auswahl), sonst Zielinfo */
        const gq = gest;
        gq.tm = setTimeout(() => { if (gest !== gq || gq.moved || PT.size !== 1) return; gq.held = true; const us = selShips().filter(fleetMember); const w = R.s2w(x, y); const hit = pickAt(w.x, w.y); if (us.length && UI.mode === 'normal' && (!hit || hit.k === 3)) { orderMove(us, w.x, w.y, true); buzz(18); } else if (hit && UI.mode === 'normal') { gq.tip = true; tipShow(objTip(hit)); buzz(10); setTimeout(tipHide, 3800); } }, 480);
      }
    } else if (PT.size === 2) {
      const [a, b] = [...PT.values()];
      if (gest && gest.tm) clearTimeout(gest.tm);
      gest = { k: 'pinch', d0: ptDist(a, b), z0: R.cam.z, mx: (a.x + b.x) / 2, my: (a.y + b.y) / 2 }; UI.orient = null;
      UI.box = null;
    }
  });
  cv.addEventListener('pointermove', e => {
    const [x, y] = evPos(e), p = PT.get(e.pointerId), mouse = e.pointerType === 'mouse';
    if (mouse) { UI.hx = x; UI.hy = y; }
    if (!p) { if (mouse && !UI.attract && UI.g) { if (UI.mode === 'place') movePlace(x, y); if (performance.now() - UI.hovT > 60) { UI.hovT = performance.now(); hoverAt(x, y); } } return; }
    const dx = x - p.x, dy = y - p.y;
    p.x = x; p.y = y;
    if (!gest) return;
    if (gest.k === 'pinch') { gest.dirty = true; return; }
    const far = Math.hypot(x - p.sx, y - p.sy) > (p.type === 'mouse' ? 5 : 11);
    switch (gest.k) {
      case 'pend':
        if (far && !gest.held) { gest.moved = true; clearTimeout(gest.tm); if (UI.boxMode) { gest.k = 'box'; UI.box = { x0: p.sx, y0: p.sy, x1: x, y1: y }; } else gest.k = 'pan'; }
        break;
      case 'lpend': if (far) { UI.box = { x0: p.sx, y0: p.sy, x1: x, y1: y, add: gest.shift }; gest = { k: 'box' }; } break;
      case 'box': UI.box.x1 = x; UI.box.y1 = y; break;
      case 'oriT': if (far || gest.moved) { gest.moved = true; orientSet(gest.ori, x, y); } break;
      case 'orient': orientSet(gest.ori, x, y); break;
      case 'rpan': if (!gest.moved) { if (!far) break; gest.moved = true; if (gest.ori) { gest.k = 'orient'; orientSet(gest.ori, x, y); break; } }
      // fällt durch
      case 'pan': {
        R.cam.x -= dx / R.cam.z; R.cam.y -= dy / R.cam.z; UI.camTravel += Math.hypot(dx, dy); R.clampCam();
        /* Fassung 37: Wischgeschwindigkeit (Bildpunkte je s, geglättet) für das Ausgleiten */
        const now = performance.now(), ms = Math.max(4, now - (gest.lt || now - 16)); gest.lt = now;
        const ivx = dx / ms * 1000, ivy = dy / ms * 1000; gest.vx = gest.vx === undefined ? ivx : gest.vx * 0.55 + ivx * 0.45; gest.vy = gest.vy === undefined ? ivy : gest.vy * 0.55 + ivy * 0.45;
        break;
      }
      case 'ghost': gest.moved = true; movePlace(x, y); break;
      case 'mplace': movePlace(x, y); break;
    }
  });
  const up = e => {
    const p = PT.get(e.pointerId);
    if (!p) return;
    pinchApply();
    PT.delete(e.pointerId);
    if (!gest) return;
    if (gest.k === 'pinch') { gest = PT.size === 0 ? null : { k: 'done' }; return; }
    if (gest.k === 'done') { gest = PT.size === 0 ? null : { k: 'done' }; return; }
    const k = gest.k, moved = gest.moved, held = gest.held, ctrl = gest.ctrl;
    clearTimeout(gest.tm);
    /* Fassung 37: losgelassen während der Bewegung → Kamera gleitet mit dem Schwung aus */
    if ((k === 'pan' || (k === 'rpan' && moved)) && SET.glide !== false && e.type === 'pointerup' && gest.lt && performance.now() - gest.lt < 100) {
      let vx = gest.vx || 0, vy = gest.vy || 0; const sp = Math.hypot(vx, vy);
      if (sp > 160) { const m = Math.min(1, 4200 / sp); vx *= m; vy *= m; UI.glide = { vx: -vx / R.cam.z, vy: -vy / R.cam.z }; }
    }
    gest = null;
    if (e.type === 'pointercancel') { UI.box = null; return; }
    if (e.type === 'pointercancel') UI.orient = null;
    switch (k) {
      case 'orient': if (!orientDone()) { /* zu kurz gezogen: wie Rechtsklick */ const us = selShips(), w = R.s2w(p.sx, p.sy); if (us.length) orderMove(us, w.x, w.y, ctrl); } break;
      case 'oriT': if (!moved || !orientDone()) { UI.orient = null; tap(p.x, p.y); } break;
      case 'pend': if (!held) tap(p.x, p.y); break;
      case 'lpend': {
        /* Maus: Linksklick ins Leere hebt die Auswahl auf (Befehle mit Rechtsklick); Wrack und Vorkommen bleiben anklickbar */
        const w = R.s2w(p.x, p.y);
        /* Fassung 24: auch über Fels, Vorkommen, Feld oder fremden Objekten: mit Maus wählt Links nur eigene Einheiten, Befehle gehen per Rechtsklick */
        const ph = UI.mode === 'normal' && UI.g ? pickAt(w.x, w.y) : null, own = ph && (ph.k === 1 || ph.k === 2) && ph.owner === UI.me;
        if (UI.mode === 'normal' && UI.g && !own && (UI.sel.size || UI.selB || UI.selS) && !(nearWreck(UI.g, w.x, w.y, 70 / Math.max(0.3, R.cam.z)) && selShips().some(u => u.def.cargo) && !ph)) { desel(); SND.play('click'); break; }
        if (UI.mode === 'normal' && UI.g && !ph && !(nearWreck(UI.g, w.x, w.y, 70 / Math.max(0.3, R.cam.z)) && selShips().some(u => u.def.cargo))) { if (UI.sel.size || UI.selB || UI.selS) { desel(); SND.play('click'); } break; }
        tap(p.x, p.y); break;
      }
      case 'rpan': if (!moved) { const us = selShips(); if (UI.mode === 'place') { endMode(); hudCmds(); break; } if (UI.mode !== 'normal') { endMode(); break; } if (us.length) { const w = R.s2w(p.x, p.y), hit = pickAt(w.x, w.y); if (ctrl) orderMove(us, w.x, w.y, true); else order(us, hit, w.x, w.y); } } break;
      case 'box': finishBox(UI.box && UI.box.add); break;
      case 'ghost': if (!moved) movePlace(p.x, p.y); break;
      case 'mplace': movePlace(p.x, p.y); confirmPlace(); break;
      case 'mmode': tap(p.x, p.y); break;
    }
    if (p.type === 'mouse') hoverAt(p.x, p.y);
  };
  cv.addEventListener('pointerup', up);
  cv.addEventListener('pointercancel', up);
  cv.addEventListener('wheel', e => {
    if (!UI.g || UI.attract || UI.paused) return;
    e.preventDefault();
    const [x, y] = evPos(e);
    if (e.ctrlKey) R.zoomAt(x, y, Math.exp(-clamp(e.deltaY, -60, 60) * 0.01));
    else if (SET.glide !== false) { const s = Math.log(e.deltaY < 0 ? 1.12 : 1 / 1.12); UI.zq = { x, y, rem: (UI.zq ? UI.zq.rem : 0) + s }; }   /* Fassung 37: weich zoomen */
    else R.zoomAt(x, y, e.deltaY < 0 ? 1.12 : 1 / 1.12);
  }, { passive: false });
  cv.addEventListener('contextmenu', e => e.preventDefault());
  cv.addEventListener('lostpointercapture', e => { if (PT.has(e.pointerId)) { PT.delete(e.pointerId); if (!PT.size) { gest = null; UI.box = null; } } });
  window.addEventListener('blur', inputReset);
  $('app').addEventListener('contextmenu', e => { if (UI.g && !UI.attract && !(e.target.closest && e.target.closest('textarea,input'))) e.preventDefault(); });
  /* Minikarte: tippen springt, ziehen verschiebt; Rechtsklick schickt die Auswahl */
  const mini = $('mini');
  const miniPos = e => { const r = mini.getBoundingClientRect(), w = R.miniToWorld(clamp((e.clientX - r.left) / r.width, 0, 1), clamp((e.clientY - r.top) / r.height, 0, 1)); return [w.x, w.y]; };
  const jump = e => { if (!UI.g || UI.attract) return; const [x, y] = miniPos(e); R.center(x, y); };
  mini.addEventListener('pointerdown', e => {
    e.preventDefault();
    if (e.pointerType === 'mouse' && e.button === 2) { const us = selShips(); if (us.length) { const [x, y] = miniPos(e); orderMove(us, x, y, e.ctrlKey); } return; }
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    try { mini.setPointerCapture(e.pointerId); } catch (er) { /* egal */ } mini._d = true; jump(e); tutorialGesture('mini');
  });
  mini.addEventListener('pointermove', e => { if (mini._d) jump(e); });
  mini.addEventListener('pointerup', () => { mini._d = false; });
  mini.addEventListener('pointercancel', () => { mini._d = false; });
  mini.addEventListener('contextmenu', e => e.preventDefault());
  /* Tastatur */
  const MOVE_KEYS = new Set(['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight']);
  window.addEventListener('keydown', e => {
    UI.keys[e.code] = true;
    if (!UI.g || UI.attract) return;
    const tg = e.target && e.target.tagName;
    if (tg === 'INPUT' || tg === 'TEXTAREA') return;
    const k = (e.key || '').toLowerCase(), code = e.code || '', mod = e.ctrlKey || e.metaKey || e.altKey;
    if (MOVE_KEYS.has(code) && !mod) { if (code.startsWith('Arrow')) e.preventDefault(); }
    const dig = /^(?:Digit|Numpad)([1-5])$/.exec(code);
    if (k === 'escape') { if (!$('settings').hidden) closeSettings(); else if (!$('help').hidden) $('help').hidden = true; else if (UI.mode !== 'normal') { endMode(); hudCmds(); } else if (UI.sel.size || UI.selB) desel(); else setPaused(!UI.paused); }
    else if (k === 'p' && !mod) setPaused(!UI.paused);
    else if (UI.paused || UI.endShown) return;
    else if (dig) { const i = +dig[1]; if (e.ctrlKey || e.shiftKey || e.metaKey) grpAssign(i); else grpSelect(i); e.preventDefault(); }
    else if (k === ' ') { jumpAlert(); e.preventDefault(); }
    else if (code === 'Home' || code === 'Backspace') { const b = anyBldg(UI.g, UI.me); if (b) R.center(b.x, b.y); e.preventDefault(); }
    else if (code === 'NumpadAdd' || k === '+') R.zoomAt(R.cssW / 2, R.cssH / 2, 1.15);
    else if (code === 'NumpadSubtract' || k === '-') R.zoomAt(R.cssW / 2, R.cssH / 2, 1 / 1.15);
    else if (k === 'a' && (e.ctrlKey || e.metaKey)) { const all = UI.g.ships.filter(u => u.owner === UI.me && fleetMember(u)); if (all.length) setSel(all); e.preventDefault(); }
    else if (mod) return;
    else if (k === 'h') doStop();
    else if (k === 'g') toggleHold();
    else if (k === 'v') cycleStance();
    else if (k === 'f') toggleFireMode();
    else if (k === 'c') cycleForm();
    else if (k === 'a') startAmove();
    else if (k === 'b') { const u = selShips().find(x => x.def.build); if (u) setSel([u]); }
    else if (k === 'r') toggleRange();
    else if (k === 'x') doExplore();
  });
  window.addEventListener('keyup', e => { UI.keys[e.code] = false; });
  window.addEventListener('blur', () => { UI.keys = {}; });
}
function jumpAlert() { const g = UI.g; if (UI.alertPos && g.time - UI.alertT < 30) { R.center(UI.alertPos.x, UI.alertPos.y); return; } const b = anyBldg(g, UI.me); if (b) R.center(b.x, b.y); }

/* ------------------------------------------------------------------ Befehlstasten */
function canExplore(u) { return u.def.role !== 'builder' && u.def.role !== 'tanker' && !u.def.node && u.def.role !== 'fighter'; }
function doExplore() { const us = selShips().filter(canExplore); if (us.length) { const r = issue({ t: 'explore', u: ids(us) }); if (r) { toast(L(r), 'warn'); SND.play('err'); } else { SND.play('order'); hudSel(); } } }
function doStop() { const us = selShips(); if (us.length) { issue({ t: 'stop', u: ids(us) }); SND.play('order'); } }
function toggleHold() { const us = selShips(); if (!us.length) return; const on = !us.every(u => u.hold); issue({ t: 'hold', u: ids(us), on }); toast(L(on ? 'Stellung halten: Die Auswahl bleibt stehen' : 'Stellung aufgehoben')); SND.play('order'); hudCmds(); }
const STANCES = ['Offensiv', 'Defensiv', 'Feuer halten', 'Vorsichtig'], STANCE_HINT = ['Schießt auf jeden Feind in Sicht und verfolgt ihn', 'Schießt nur in Reichweite, verfolgt nicht', 'Schießt nicht', 'Kämpft wie Offensiv, fliegt unter 30 % Hülle zur Werft und kehrt repariert zurück'];
/* Fassung 23: Feuermodus Zerstören / Lahmlegen (Antrieb, Waffen, Schilde ausschießen; dann entern) */
function toggleFireMode() { const us = selShips().filter(u => armed(u)); if (!us.length) return; const v = us.every(u => u.fm === 1) ? 0 : 1; issue({ t: 'fmode', u: ids(us), v }); toast(v ? L('Lahmlegen: Antrieb, Waffen und Schilde ausschießen, dann entern') : L('Zerstören: Ziele werden vernichtet')); SND.play('click'); hudCmds(); }
function cycleStance() { const us = selShips(); if (!us.length) return; const v = ((us[0].stance | 0) + 1) % 4; issue({ t: 'stance', u: ids(us), v }); toast(L(STANCES[v]) + ': ' + L(STANCE_HINT[v])); SND.play('click'); hudCmds(); }
/* Fassung 22: dritte Formation »Rollen« (sim.js roleSlots) */
const FORMS = { range: ['↔', 'Distanz', 'Formation nach Reichweite'], wedge: ['⋀', 'Keil', 'Formation: Keil'], line: ['≡', 'Linie', 'Formation: Linie'], roles: ['▦', 'Rollen', 'Formation: Rollen – Schwere vorn, Artillerie und Träger hinten, Schnelle an den Flanken'] };
function cycleForm() { UI.form = UI.form === 'wedge' ? 'line' : UI.form === 'line' ? 'roles' : UI.form === 'roles' ? 'range' : 'wedge'; toast(L(FORMS[UI.form][2])); SND.play('click'); hudCmds(); }
/* Fassung 22: Begleiten (dann Ziel antippen) und Rückzug bei Schaden je Schiff */
function startEscort() { const us = selShips(); if (!us.length) return; if (UI.mode === 'escort') { endMode(); hudCmds(); return; } UI.mode = 'escort'; showInfo(L('Begleiten: eigenes Schiff oder eigene Station antippen'), 3000); hudCmds(); SND.play('click'); }
function toggleAutoRet() { const us = selShips().filter(fleetMember); if (!us.length) return; const on = !us.every(u => u.autoRet); issue({ t: 'autoRet', u: ids(us), on }); toast(L(on ? 'Rückzug bei Schaden: an – unter 30 % Hülle zur Werft, repariert zurück' : 'Rückzug bei Schaden: aus')); SND.play('click'); hudCmds(); }
/* Fassung 39: Schiff mit Namen (Großkampfschiffe, Helden der Legion) für Meldungen und Karten */
function shipLabel(type, nm) { const d = SHIPS[type]; return (d ? L(d.name) : '') + (nm ? ' ' + qt(L(nm)) : ''); }
/* Fassung 22: Rangboni als Text (Auswahlkarte und Hinweis) */
function rankTxt(u, short) {
  if (!u.rank) { const nx = XP_RANKS[0]; return u.def.wpn.length && u.def.role !== 'fighter' ? L('Erfahrung {0}/{1} Abschüsse bis {2}', Math.floor(u.kills * 10) / 10, nx, L(RANK_NAMES[1])) : ''; }
  const b = rankBonus(u.rank), nx = XP_RANKS[u.rank];
  return (short ? '★'.repeat(u.rank) + ' ' : '★'.repeat(u.rank) + ' ' + L(RANK_NAMES[u.rank]) + ': ') + L('+{0} % Schaden/Hülle/Schild · −{1} % Streuung · −{2} % Nachladen · {3} % Hülle/min außer Gefecht', b.dmg, b.acc, b.reload, b.regen) + (nx ? ' · ' + L('{0}/{1} Abschüsse bis {2}', Math.floor(u.kills * 10) / 10, nx, L(RANK_NAMES[u.rank + 1])) : '');
}
function startAmove() { const us = selShips().filter(u => armed(u)); if (!us.length) { toast(L('Erst Kampfschiffe wählen')); return; } UI.mode = 'amove'; showInfo(L('Angriffsmarsch: Ziel antippen'), 3000); hudCmds(); }
function toggleRange() { UI.showRange = !UI.showRange; $('bRange').classList.toggle('on', UI.showRange); SND.play('click'); }
function toggleBox() { UI.boxMode = !UI.boxMode; if (UI.boxMode) showInfo(L('Auswahl: Rahmen über Schiffe ziehen'), 2500); hudCmds(); SND.play('click'); }
/* Fähigkeiten der Auswahl: je Kennung einmal, bereit wenn mindestens ein Schiff sie zünden kann */
function selAbils(us) {
  const g = UI.g, m = new Map();
  const cnt = {}; for (const u of us) if (!u.dead && !u.derelict && u.def.merge) cnt[u.type] = (cnt[u.type] || 0) + 1;
  if (Object.values(cnt).some(n => n >= 3)) m.set('merge', { id: 'merge', ready: true, cd: 0 });
  for (const u of us) {
    if (u.dead || u.derelict) continue;
    for (const id of shipAbils(g, u)) {
      const e = m.get(id) || { id, ready:false, cd:Infinity, available:0, total:0 };
      const cd = Math.max(0, u.abcd[id] || 0);
      e.total++;
      if (!cd && ABIL[id].mut) {
        const c = mutationCost(g, u, ABIL[id]), p = g.players[u.owner];
        if (!e.source) e.source = u.def;
        if (c && (e.ice || 0) + c.ice <= p.ice && (e.cp || 0) + c.cp + p.cpUse + p.queued <= p.cpMax) {
          e.ice = (e.ice || 0) + c.ice; e.cp = (e.cp || 0) + c.cp;
          e.ready = true; e.available++;
        }
      } else if (!cd) { e.ready=true; e.available++; }
      e.cd=Math.min(e.cd,cd);
      m.set(id,e);
    }
  }
  return [...m.values()];
}
function useAbility(id) {
  const us = selShips();
  if (!us.length) return;
  if (id === 'board') { if (UI.mode === 'board') { endMode(); hudCmds(); return; } UI.mode = 'board'; showInfo(L('Entern: Ziel antippen'), 3000); hudCmds(); SND.play('click'); return; }
  if (id === 'bind') { if (UI.mode === 'abt') { endMode(); hudCmds(); return; } UI.mode = 'abt'; UI.abId = id; showInfo(L('Übernahme: angeschlagenes feindliches Schiff antippen') + ' · ≤ ' + Math.round(100 * Math.max(0, ...us.filter(u => shipAbils(UI.g, u).includes('bind') && !(u.abcd.bind > 0)).map(u => bindAt(UI.g, u)))) + ' %', 3000); hudCmds(); SND.play('click'); return; }
  if (id === 'merge') { const r = issue({ t: 'merge', u: ids(us) }); if (r) { toast(L(r), 'warn'); SND.play('err'); } else { SND.play('upgrade'); hudSel(); } return; }
  const r = issue({ t: 'ab', u: ids(us), id });
  if (r) { toast(L(r), 'warn'); SND.play('err'); } else { SND.play('order'); hudCmds(true); }
}
function toggleAuto() { const us = selShips(); if (!us.length) return; const on = !us.every(u => u.auto); issue({ t: 'auto', u: ids(us), on }); toast(L(on ? 'Auto: Fähigkeiten werden selbst eingesetzt' : 'Auto aus: Fähigkeiten nur auf Befehl')); SND.play('click'); hudCmds(); }
function cycleSub() {
  const list = [''].concat(SUBS), i = (list.indexOf(UI.subAim) + 1) % list.length;
  UI.subAim = list[i];
  toast(UI.subAim ? L('Ziel: {0}', L(SUB_NAMES[UI.subAim])) + ' · ' + L(SUB_HINT[UI.subAim]) : L('Ziel: Hülle'));
  /* laufende Angriffe sofort umstellen */
  const us = selShips().filter(u => u.o.t === 'attack' && u.o.tid);
  const by = new Map(); for (const u of us) { const t = UI.g.byId.get(u.o.tid); if (t && t.k === 1) by.set(t.id, (by.get(t.id) || []).concat(u.id)); }
  for (const [e, u] of by) issue({ t: 'attack', u, e, sub: UI.subAim || undefined });
  SND.play('click'); hudCmds();
}
const SUB_HINT = { drive: 'Das Ziel wird langsam und kann nicht fliehen', wpn: 'Das Ziel lädt dreimal so langsam nach', shield: 'Schilde laden nicht mehr (Mars: Panzerung wirkt schwächer)', sensor: 'Das Ziel sieht kaum noch etwas', life: 'Die Crew schwindet, das Schiff wird zum Wrack' };
function startSuper() {
  const b = UI.selB ? UI.g.byId.get(UI.selB) : null;
  if (!b || b.role !== 'super' || b.dead || b.owner !== UI.me || !b.done) return;
  if (b.off) { toast(L('Kein Netz'), 'warn'); return; }
  if (b.charge < 1) { toast(L('Lädt: {0} %', Math.round(b.charge * 100)), 'warn'); SND.play('err'); return; }
  UI.mode = 'super'; UI.superTgt = null; UI.superSource = b.id;
  showInfo(L('{0}: Zielpunkt antippen, dann »Feuern«', L(b.def.name)), 4000);
  hudCmds(); SND.play('click');
}
function confirmSuper() {
  const t = UI.superTgt;
  if (!t) { toast(L('Erst einen Zielpunkt antippen'), 'warn'); SND.play('err'); return; }
  if (!UI.superSource || UI.selB !== UI.superSource) { endMode(); hudCmds(true); return; }
  const r = issue({ t: 'super', b: UI.superSource, x: t.x, y: t.y });
  if (r) { toast(L(r), 'warn'); SND.play('err'); return; }
  SND.play('super'); endMode(); hudCmds();
}
/* ------------------------------------------------------------------ Doktrin */
function openDoctrine() {
  const P = UI.P, g = UI.g;
  if (!P || P.doctrine) return;
  const foes = g.players.filter(q => q.alive && !q.neutral && q.team !== P.team), foeF = foes.map(q => q.faction);
  $('docIntro').textContent = L('Einmalige Wahl für die ganze Partie. Jede Doktrin bringt dauerhafte Boni, ein exklusives Schiff und die vierte Fähigkeit deines Flaggschiffs.') + (foes.length ? ' ' + L('Gegner: {0}.', foes.map(q => L(q.F.name)).join(', ')) : '');
  const box = $('docCards'); box.textContent = '';
  UI.docPick = null; $('docConfirm').hidden = true;
  for (const d of DOCTRINES[P.faction]) {
    const el = document.createElement('div'); el.className = 'dcard';
    const rec = d.rec && foeF.indexOf(d.rec) >= 0;
    const fname = f => L(FACTIONS[f].name);
    el.innerHTML = (rec ? '<span class="rec">' + L('Empfohlen') + '</span>' : '') + '<h4><span>' + esc(L(d.name)) + '</span><small>' + esc(L(d.tag)) + '</small></h4><div class="style">' + esc(qt(L(d.style))) + '</div><p>' + esc(L(d.desc)) + '</p><ul>' + d.gives.map(x => '<li>' + esc(L(x)) + '</li>').join('') + '</ul>' +
      '<div class="vs"><b>' + L('Stark') + '</b><span>' + (d.strong.length ? d.strong.map(fname).join(', ') + ' – ' : '') + esc(L(d.strongWhy)) + '</span><b class="w">' + L('Schwach') + '</b><span>' + (d.weak.length ? d.weak.map(fname).join(', ') + ' – ' : '') + esc(L(d.weakWhy)) + '</span></div><div class="fit">' + L('Passt zu') + ': ' + esc(L(d.fit)) + '</div>';
    el.addEventListener('click', () => { UI.docPick = d.id; box.querySelectorAll('.dcard').forEach(x => x.classList.toggle('on', x === el)); const c = $('docConfirm'); c.hidden = false; c.textContent = L('{0} festlegen', L(d.name)); SND.play('click'); });
    box.appendChild(el);
  }
  $('doctrine').hidden = false; UI.slow = UI.kind !== 'mp';
}
/* Archiv: eine von drei Erbauer-Technologien, über denselben Kartendialog */
function openEtech() {
  const P = UI.P;
  if (!P || !P.etechAsk) return;
  $('docIntro').textContent = L('Das Archiv gewährt eine Erbauer-Technologie, nur für diese Partie.');
  document.querySelector('#doctrine h2').textContent = L('Erbauer-Technologie wählen');
  const box = $('docCards'); box.textContent = '';
  UI.docPick = null; $('docConfirm').hidden = true; UI.etechMode = true;
  for (const id of P.etechAsk) {
    const d = ETECH[id], el = document.createElement('div'); el.className = 'dcard';
    el.innerHTML = '<h4><span>' + esc(L(d.name)) + '</span><small>' + L('Erbauer') + '</small></h4><p>' + esc(L(d.desc)) + '</p>';
    el.addEventListener('click', () => { UI.docPick = id; box.querySelectorAll('.dcard').forEach(x => x.classList.toggle('on', x === el)); const c = $('docConfirm'); c.hidden = false; c.textContent = L('{0} wählen', L(d.name)); SND.play('click'); });
    box.appendChild(el);
  }
  $('docLater').hidden = true;
  $('doctrine').hidden = false; UI.slow = UI.kind !== 'mp';
}
function closeDoctrine() {
  $('docLater').hidden = false; document.querySelector('#doctrine h2').textContent = L('Doktrin wählen');
  if (UI.etechMode) { UI.etechMode = false; } UI.rewardMode = false; $('doctrine').hidden = true; UI.slow = false; UI.docPick = null; hudCmds(true); }
function confirmDoctrine() {
  if (!UI.docPick) return;
  const r = issue(UI.rewardMode ? { t: 'reward', id: UI.docPick } : UI.etechMode ? { t: 'etech', id: UI.docPick } : { t: 'doctrine', id: UI.docPick });
  if (r) { toast(L(r), 'warn'); SND.play('err'); return; }
  SND.play('upgrade'); closeDoctrine();
}
function cmdBtn(txt, sub, fn, tip, cls, alt) {
  const b = document.createElement('button');
  /* sub: deutscher Name der Taste (Schlüssel für die Ausbildung), angezeigt wird die Übersetzung */
  b.className = 'key ' + (cls || ''); b.innerHTML = esc(txt) + (sub ? '<small>' + esc(L(sub)) + '</small>' : '');
  if (sub) b.dataset.k = 'cmd:' + sub;
  bindHold(b, fn, tip ? () => '<h4>' + esc(txt) + '</h4><p>' + esc(L(tip)) + '</p>' : null, alt);
  return b;
}
/* Fassung 25: Fähigkeitsleiste sitzt über der Befehlsleiste; überdeckt sie die Auswahlkarte (Hochformat), rückt sie darüber */
function abilsPlace() {
  const ab = $('abils'), sc = $('selCard'), cm = $('cmds'); if (ab.hidden) return;
  ab.style.bottom = '';
  const a = ab.getBoundingClientRect(), c = cm.getBoundingClientRect();
  let top = Math.min(a.bottom, c.top - 4);
  if (sc && !sc.hidden) { const r = sc.getBoundingClientRect(); if (r.right > a.left && r.bottom > a.top) top = Math.min(top, r.top - 4); }
  ab.style.bottom = Math.max(0, innerHeight - top) + 'px';
}
function hudCmds(force) {
  const box = $('cmds');
  if (!UI.g || UI.attract) { box.textContent = ''; box._sig = ''; $('abils').textContent = ''; $('abils').hidden = true; return; }
  const us = selShips(), b = UI.selB ? UI.g.byId.get(UI.selB) : null;
  /* nur neu aufbauen, wenn sich etwas ändert: Ein laufender Fingerdruck soll seine Taste behalten */
  const abs = selAbils(us), so = UI.selS ? UI.g.byId.get(UI.selS) : null;
  const sig = [UI.mode, us.some(u => !!u.cocoon), b && !!b.off, so ? so.id + ':' + so.owner + ':' + (so.k===5&&!!gatePeer61(UI.g,UI.me,so)) + ':' + (so.mode || '') + ':' + (so.state || '') : '', UI.boxMode, UI.form, us.length, us.length ? us[0].stance : '', us.every(u => u.hold), us.some(u => armed(u)), b ? b.id + ':' + b.lv + ':' + (b.upg ? 1 : 0) + ':' + b.done + ':' + (b.done && b.lv < 3 && canPay(UI.P, b.def.lv[b.lv].cost)) + ':' + (b.role === 'super' ? (b.charge >= 1 ? 1 : 0) : '') + ':' + (b.role === 'base' && UI.P.docAsk && !UI.P.doctrine ? 1 : 0) : '', UI.place ? UI.place.ok + ':' + (UI.place.row ? 1 : 0) + ':' + (UI.place.n || 0) : '', UI.askSell && performance.now() - UI.askSellT < 4000 ? UI.askSell : 0, UI.subAim, abs.map(a => [a.id,a.available,a.total,Math.ceil(a.cd)].join(':')).join(','), us.length ? us.every(u => u.auto) : '', UI.superTgt ? 1 : 0, us.length ? us.every(u => u.autoRet) : '', refitSig(us)].join('|');
  if (!force && box._sig === sig) return;
  box._sig = sig;
  box.textContent = '';
  const ab = $('abils'); ab.textContent = ''; ab.hidden = true;
  if (UI.mode === 'place') {
    const p = UI.place;
    const bb = cmdBtn('✓', 'Bauen', confirmPlace, 'Station hier errichten', p && p.ok ? 'arm' : 'off');
    if (p && p.row && p.n > 1) bb.querySelector('small').textContent = L('Bauen') + ' ×' + p.n;
    box.appendChild(bb);
    box.appendChild(cmdBtn('⋯', 'Reihe', toggleRow, 'Reihe: mehrere gleiche Stationen in einer Linie. Ankerpunkt ist die jetzige Vorschau, dann den Endpunkt antippen oder ziehen. Das Bauschiff baut sie nacheinander, bezahlt wird je Station beim Baubeginn.', p && p.row ? 'on' : ''));
    box.appendChild(cmdBtn('✕', 'Abbruch', () => { endMode(); hudCmds(); }, 'Bauen abbrechen', 'warn'));
    if (p && !p.ok && p.why) showInfo(L(p.why), 1200);
    return;
  }
  box.appendChild(cmdBtn(UI.boxMode ? '▣' : '▢', 'Auswahl', toggleBox, 'Rahmen ziehen statt Karte verschieben', UI.boxMode ? 'on' : ''));
  if(so&&so.k===5&&gatePeer61(UI.g,UI.me,so))box.appendChild(cmdBtn('⇥','Partner',()=>{const q=gatePeer61(UI.g,UI.me,so);if(q)navFocus61(UI.g,UI.me,q,q.r)},'Partner'));
  if (so && so.k === 5 && so.owner === UI.me && so.state === 'active') {
    for (const [m, ic, nm, tip] of [['bridge', '⇄', 'Brücke', 'Brücke: jeder kann durch das Tor zum Partnertor springen'], ['lock', '⛨', 'Sperre', 'Sperre: nur deine Schiffe und Verbündete springen'], ['lance', '☄', 'Lanze', 'Lanze: lädt zwei Minuten, dann trifft ein Energiestoß alles am Partnertor. Nach dreimal überlastet das Tor (Torsturm).']])
      box.appendChild(cmdBtn(ic, nm, () => { const r = issue({ t: 'gate', id: so.id, mode: m }); if (r) { toast(L(r), 'warn'); SND.play('err'); } else { SND.play('click'); hudSel(); } }, tip, so.mode === m ? 'on' : ''));
    return;
  }
  /* Fassung 22: Untermenü Nachrüsten */
  if (us.length && UI.mode === 'refit') { refitBtns(box, us, true); return; }
  if (us.length) {
    const war = us.some(u => armed(u));
    if (war) box.appendChild(cmdBtn('➶', 'Vorstoß', startAmove, 'Angriffsmarsch: fliegt zum Ziel und greift alles auf dem Weg an', UI.mode === 'amove' ? 'on' : ''));
    if (us.some(u => u.def.art)) box.appendChild(cmdBtn('✹', 'Feuer auf Stelle', () => { if (UI.mode === 'artpos') { endMode(); hudCmds(); return; } UI.mode = 'artpos'; showInfo(L('Feuer auf Stelle: Punkt auf der erkundeten Karte antippen'), 3000); hudCmds(); }, 'Artillerie beschießt eine Stelle auf der erkundeten Karte, auch ohne Sicht – bis zum nächsten Befehl', UI.mode === 'artpos' ? 'on' : ''));
    if (us.some(u => u.cocoon)) box.appendChild(cmdBtn('✕', 'Kokon', () => {
      const r = issue({ t: 'cancelMutation', u: ids(selShips().filter(u => u.cocoon)) });
      if (r) toast(L(r), 'warn');
      hudCmds(true);
    }, L('Kokon') + ' · ' + L('Abbrechen'), 'warn'));
    box.appendChild(cmdBtn('■', 'Halt', doStop, 'Anhalten und Befehl aufheben'));
    if (us.some(canExplore)) box.appendChild(cmdBtn('◎', 'Erkunden', doExplore, 'Erkunden: fliegt selbständig unerkundete Gebiete ab, mehrere Erkunder teilen sich die Karte auf; bei schwerem Schaden zurück zur Basis', us.every(u => !canExplore(u) || u.o.t === 'explore') ? 'on' : ''));
    box.appendChild(cmdBtn('⌂', 'Stellung', toggleHold, 'Stellung halten: bleibt stehen, schießt nur in Reichweite', us.every(u => u.hold) ? 'on' : ''));
    if (war) box.appendChild(cmdBtn(['⚔', '🛡', '✋', '↩'][us[0].stance | 0], STANCES[us[0].stance | 0], cycleStance, 'Haltung wechseln: Offensiv, Defensiv, Feuer halten, Vorsichtig (Rückzug zur Reparatur)'));
    if (war) { const crip = us.filter(u => armed(u)).every(u => u.fm === 1); box.appendChild(cmdBtn(crip ? '⚡' : '✸', crip ? 'Lahmlegen' : 'Zerstören', toggleFireMode, 'Feuermodus (F): Zerstören oder Lahmlegen. Lahmgelegte Schiffe treiben manövrierunfähig, werden nicht weiter beschossen und können geentert werden; das dauert länger als Zerstören.', crip ? 'on' : '')); }
    if (war) box.appendChild(cmdBtn('↶', 'Rückzug', toggleAutoRet, 'Rückzug bei Schaden (je Schiff, unabhängig von der Haltung): unter 30 % Hülle zur nächsten Werft, nach der Reparatur zurück', 'ret' + (us.every(u => !armed(u) || u.autoRet) ? ' on' : '')));
    box.appendChild(cmdBtn('⛨', 'Begleiten', startEscort, 'Begleiten: dann ein eigenes Schiff oder eine Station antippen. Die Auswahl folgt in lockerem Ring und wehrt Feinde in seiner Nähe ab.', UI.mode === 'escort' ? 'on' : ''));
    if (us.length > 1) box.appendChild(cmdBtn(FORMS[UI.form][0], FORMS[UI.form][1], cycleForm, 'Formation ausrichten', '', chooseForm61));
    if(UI.mode==='normal')box.appendChild(cmdBtn('⌖','Kurs',routes61,'Kurs'));
    if (war) box.appendChild(cmdBtn(UI.subAim ? SUB_ICON[UI.subAim] : '◌', UI.subAim ? SUB_NAMES[UI.subAim] : 'Ziel', cycleSub, 'Subsystem anvisieren: Der nächste Angriffsbefehl beschießt gezielt Antrieb, Waffen, Schilde, Sensoren oder Lebenserhaltung des Ziels. Hüllenschaden sinkt dabei.', 'sub' + (UI.subAim ? ' on' : '')));
    for (const a of abs) {
      const A = ABIL[a.id], cdw = a.cd > 0 ? Math.round((1 - a.cd / A.cd) * 100) : 100;
      const el = cmdBtn(A.icon, A.name, () => useAbility(a.id), null, 'ab' + (a.ready ? '' : ' cd') + ((UI.mode === 'board' && a.id === 'board') || (UI.mode === 'abt' && a.id === UI.abId) ? ' on' : ''));
      el.innerHTML = '<span class="big">' + A.icon + '</span><small>' + esc(L(A.short || A.name)) + '</small><i class="cdb" style="width:' + cdw + '%"></i>';
      if (a.total > 1 || !a.ready) {
        const tag=document.createElement('span');
        tag.className='fleetCd';
        tag.textContent=a.ready || A.mut ? a.available+'/'+a.total : Math.ceil(a.cd)+'s';
        el.appendChild(tag);
      }
      bindHold(el, () => useAbility(a.id), () => '<h4>' + A.icon + ' ' + esc(L(A.name)) + '</h4><div class="cost">' + (A.mut ? costTxt({ ice: Math.max(0, shipCost(UI.P, SHIPS[A.mut]).ice - shipCost(UI.P, a.source || us[0].def).ice), ore: 0 }) + ' · ' + L('Kokon') + ' ' + Math.round(A.dur * UI.P.tfx.mutT) + ' s' : L('Abklingzeit') + ' ' + A.cd + ' s' + (A.dur ? ' · ' + L('Dauer') + ' ' + A.dur + ' s' : '') + (A.r ? ' · ' + L('Umkreis') + ' ' + A.r : '')) + '</div><p>' + esc(L(A.desc)) + '</p>' + (A.mut ? shipTip(SHIPS[A.mut]) : '') + (a.ready ? '' : '<p class="req">' + (A.mut ? L('Mutation nicht möglich: Biomasse, Brutgrube oder Kommandopunkte fehlen') : L('Bereit in {0} s', Math.ceil(a.cd))) + '</p>'));
      ab.appendChild(el);
    }
    if (abs.length) { ab.hidden = false; requestAnimationFrame(abilsPlace); ab.appendChild(cmdBtn('A', 'Auto', toggleAuto, 'Auto: Das Schiff setzt seine Fähigkeiten selbst ein, wenn es sich lohnt', us.every(u => u.auto) ? 'on' : '')); }
    refitBtns(box, us);
  } else if (b && b.owner === UI.me) {
    if (b.role === 'super' && b.done) {
      if (UI.mode === 'super') {
        box.appendChild(cmdBtn('✓', 'Feuern', confirmSuper, b.def.desc, UI.superTgt && !b.off && b.charge >= 1 ? 'arm' : 'off'));
        box.appendChild(cmdBtn('✕', 'Abbruch', () => { endMode(); hudCmds(); }, 'Zielwahl abbrechen', 'warn'));
      } else box.appendChild(cmdBtn('☄', b.def.name, startSuper, b.off ? 'Kein Netz' : b.def.desc, !b.off && b.charge >= 1 ? 'arm' : 'off'));
    }
    if (b.role === 'base' && b.done && UI.P.docAsk && !UI.P.doctrine) box.appendChild(cmdBtn('✦', 'Doktrin', openDoctrine, 'Doktrin wählen: dauerhafte Boni, ein Schiff und eine Flaggschiff-Fähigkeit', 'arm'));
    if (b.role === 'base' && b.done && UI.P.etechAsk) box.appendChild(cmdBtn('◈', 'Archiv', openEtech, 'Erbauer-Technologie aus dem Archiv wählen', 'arm'));
    /* Fassung 22: Turm von I auf II – Zweig wählen (Flak, Schwergeschütz, Störsender) */
    if (b.done && b.lv === 1 && b.def.sp && !b.upg) { const nx = b.def.lv[1]; for (const sp of TSPEC_ORDER) { const S = TSPEC[sp]; box.appendChild(cmdBtn(S.icon, S.name, () => { const r = issue({ t: 'upgrade', b: b.id, spec: sp }); if (r) { toast(L(r), 'warn'); SND.play('err'); } else { SND.play('click'); hudSel(); } }, () => '<h4>' + L('Ausbau auf Stufe') + ' ' + ROMAN[2] + ' · ' + esc(L(S.name)) + '</h4><div class="cost">' + costTxt(nx.cost) + ' · ' + nx.time + ' s</div><p>' + esc(L(S.desc)) + '</p><p class="fine">' + esc(specText(b, sp)) + '</p>', canPay(UI.P, nx.cost) ? 'arm' : '')); } }
    else if (b.done && b.lv < 3) { const nx = b.def.lv[b.lv]; box.appendChild(cmdBtn('▲', 'Ausbau ' + ROMAN[b.lv + 1], () => { const r = issue({ t: 'upgrade', b: b.id }); if (r) { toast(L(r), 'warn'); SND.play('err'); } else { SND.play('click'); hudSel(); } }, () => '<h4>' + L('Ausbau auf Stufe') + ' ' + ROMAN[b.lv + 1] + '</h4><div class="cost">' + costTxt(nx.cost) + ' · ' + nx.time + ' s</div><p>' + esc(upgradeText(b)) + '</p>', b.upg ? 'off' : canPay(UI.P, nx.cost) ? 'arm' : '')); }
    if (b.role === 'yard' && b.done) box.appendChild(cmdBtn('⚑', 'Sammeln', () => { UI.mode = 'rally'; showInfo(L('Sammelpunkt: Ziel antippen'), 3000); hudCmds(); }, 'Neue Schiffe fliegen zum Sammelpunkt', UI.mode === 'rally' ? 'on' : ''));
    /* Fassung 22: Abreißen – zweimal tippen, die Hälfte von allem Bezahlten kommt zurück, ein Fundament bleibt */
    if (b.role !== 'base' && b.role !== 'seal') { const ask = UI.askSell === b.id && performance.now() - UI.askSellT < 4000, back = spentOn(b), f = b.done ? DEMOLISH : 0.8; box.appendChild(cmdBtn('⌫', ask ? 'Sicher?' : 'Abreißen', () => { if (UI.askSell === b.id && performance.now() - UI.askSellT < 4000) { const r = issue({ t: 'sell', b: b.id }); UI.askSell = 0; if (r) { toast(L(r), 'warn'); SND.play('err'); } else desel(); } else { UI.askSell = b.id; UI.askSellT = performance.now(); toast(L('Noch einmal tippen: abreißen, {0} zurück', costTxt({ ice: Math.floor(back.ice * f), ore: Math.floor(back.ore * f) })), 'warn', 2500); hudCmds(true); } }, 'Station abreißen: die Hälfte aller Kosten (alle Stufen) zurück. Am selben Platz baut dieselbe Station binnen 60 s um 50 % schneller.', ask ? 'arm' : 'warn')); }
  }
}
/* Fassung 22: was ein Turmzweig auf Stufe II bringt (Schaden je Sekunde, Reichweite, Störwirkung) */
function specText(b, sp) {
  const l = b.def.sp[sp][1], dps = l.wpn.filter(w => w.kind !== 'pd').reduce((s, w) => s + w.dmg / w.reload, 0), rg = Math.max(0, ...l.wpn.filter(w => w.kind !== 'pd').map(w => w.range));
  if (l.jam) return L('Umkreis {0}, Tempo −{1} %, Reichweite −{2} %', l.jam, Math.round((1 - l.jamSlow) * 100), Math.round((1 - l.jamRange) * 100));
  return L('Schaden {0}/s, Reichweite {1}', Math.round(dps), rg) + (l.wpn.some(w => w.kind === 'pd') ? ', ' + L('Punktverteidigung') : '');
}
/* Was die nächste Stufe bringt, in einem Satz */
function upgradeText(b) {
  const a = lvOf(b), n = b.spec && b.def.sp ? b.def.sp[b.spec][b.lv] : b.def.lv[b.lv], out = [];
  const sg = v => (v > 0 ? '+' : '') + v;
  if (n.hull !== a.hull) out.push(L('Hülle {0} → {1}', a.hull, n.hull));
  if (n.shield !== a.shield && n.shield) out.push(L('Schild {0} → {1}', a.shield, n.shield));
  if (n.armor !== a.armor && n.armor) out.push(L('Panzerung {0} → {1}', a.armor, n.armor));
  if ((n.energy || 0) !== (a.energy || 0)) out.push(L('Energie {0} → {1}', sg(a.energy), sg(n.energy)));
  if (n.cp !== a.cp) out.push(L('Kommando +{0}', n.cp - a.cp));
  if (n.docks !== a.docks) out.push(L('Andockplätze {0}', n.docks) + (n.bonus > 1 ? ', ' + L('Aufschlag {0} %', Math.round((n.bonus - 1) * 100)) : ''));
  if (n.rate !== a.rate) out.push(L('Baugeschwindigkeit ×{0}', n.rate) + ', ' + L(b.lv + 1 === 2 ? 'Kreuzer möglich' : 'Großschiffe möglich'));
  if (n.wpn.length !== a.wpn.length) out.push(L('{0} Waffen', n.wpn.length) + (n.wpn.some(w => w.kind === 'pd') && !a.wpn.some(w => w.kind === 'pd') ? ', ' + L('Punktverteidigung') : '') + (n.wpn.some(w => w.kind === 'rail') && !a.wpn.some(w => w.kind === 'rail') ? ', Railgun' : ''));
  if (n.aura !== a.aura) out.push(L('Umkreis {0}, Schild {1}', n.aura, n.give));
  if (b.role === 'lab') out.push(L(b.lv + 1 === 2 ? 'Schaltet Großschiffe frei' : 'Höchste Technikstufe'));
  if (b.role === 'base') out.push(L(b.lv + 1 === 2 ? 'Bewaffnet, Andockarme' : 'Schwere Bewaffnung, Abwehr, Leuchtkranz'));
  return out.join(' · ');
}

/* ------------------------------------------------------------------ Baumenü und Auswahlkarte */
function itemBtn(name, c, fn, tipFn, extra) {
  const b = document.createElement('button');
  b.className = 'key item';
  b.innerHTML = '<span class="nm">' + esc(name) + '</span><span class="cost">' + (c ? (UI.P && UI.P.F.bio ? '<b>' + (c.ice + c.ore) + '</b> ' + L('Biomasse') : '<b>' + c.ice + '</b> ' + L('Eis') + ' <b>' + c.ore + '</b> ' + L('Erz')) : '') + '</span>' + (extra || '');
  bindHold(b, fn, tipFn);
  return b;
}
function reqTxt(def) { const r = []; if (def.yard > 1) r.push(L('Werft') + ' ' + ROMAN[def.yard]); if (def.tier > 1) r.push(L('Labor') + ' ' + ROMAN[def.tier - 1]); return r.join(', '); }
function wpnTxt(def) {
  const out = [];
  for (const w of def.wpn) { const k = w.kind === 'beam' ? 'Strahl' : w.kind === 'kin' ? 'Kanone' : w.kind === 'rail' ? 'Railgun' : w.kind === 'torp' ? 'Torpedo' : 'Abwehr'; out.push(L(k) + ' ' + w.range); }
  return out.join(' · ');
}
/* Fassung 23: Rolle je Schiff als Symbol im Baumenü (Bau, Fracht, Belagerung, Entern, Reparatur, Minen, Träger,
   Flaggschiff, Unterstützung, sonst nach Größe: Jäger, Linie, Schwer) */
function shipRoleIcon(d) {   /* Fassung 25: eigener Name – »shipRole« gibt es schon in sim.js (Formation); im Gesamtskript überschrieb diese Fassung jene */
  if (d.build) return ['⚒', 'Bauschiff', 'Baut und repariert Stationen'];
  if (d.cargo) return ['⛏', 'Frachter', 'Sammelt Rohstoffe'];
  if (d.flag || d.hero) return ['★', 'Flaggschiff', 'Einzigartig, mit Flottenbefehl'];
  if (d.art) return ['◎', 'Belagerung', 'Beschießt Stationen aus großer Entfernung'];
  if (d.marines || d.troop) return ['⚑', 'Entern', 'Kapert angeschlagene oder lahmgelegte Schiffe'];
  if (d.heal) return ['✚', 'Reparatur', 'Repariert eigene Schiffe in der Nähe'];
  if (d.mines || d.mineT) return ['✱', 'Minen', 'Legt Minenfelder'];
  if (d.hangar) return ['⌖', 'Träger', 'Startet Jäger aus dem Hangar'];
  if (!d.wpn.some(w => w.kind !== 'pd')) return ['◇', 'Unterstützung', 'Ohne Hauptwaffen, stärkt die Flotte'];
  if (d.cls === 's') return ['➤', 'Jäger', 'Schnell und billig, gegen kleine Ziele'];
  if (d.cls === 'l') return ['▰', 'Schwer', 'Viel Hülle und Feuerkraft, langsam'];
  return ['◆', 'Linie', 'Rückgrat der Flotte'];
}
function shipTip(def) {
  const ro = shipRoleIcon(def);
  return '<h4>' + esc(L(def.name)) + ' <small class="roleT">' + ro[0] + ' ' + esc(L(ro[1])) + '</small></h4><p class="fine">' + esc(L(ro[2])) + '</p><div class="cost">' + costTxt(shipCost(UI.P, def)) + ' · ' + def.time + ' s · ' + def.cp + ' ★</div><p>' + esc(L(def.desc)) + '</p><p class="fine">' + L('Hülle') + ' ' + def.hull + (def.shield ? ' · ' + L('Schild') + ' ' + def.shield : '') + (def.armor ? ' · ' + L('Panzerung') + ' ' + def.armor : '') + ' · ' + L('Tempo') + ' ' + def.speed + (def.wpn.length ? '<br>' + wpnTxt(def) : '') + (counterTxt(def) ? '<br>' + counterTxt(def) : '') + '</p>' + (reqTxt(def) ? '<p class="req">' + L('Benötigt') + ' ' + reqTxt(def) + '</p>' : '');
}
/* Erklärung zu einem Objekt auf der Karte (langes Antippen): Name, Besitzer, Stufe, Funktion, Zustand */
function objTip(o) {
  const g = UI.g, who = o.owner >= 0 && g.players[o.owner] ? (o.owner === UI.me ? L('Du') : pname(o.owner) + (isFoe(o.owner) ? ' · ' + L('Feind') : ' · ' + L('Verbündet'))) : '';
  const col = o.owner >= 0 && g.players[o.owner] ? pcolor(g.players[o.owner]) : '#9ff0c0', hp = e => L('Hülle') + ' ' + Math.round(e.hull) + ' / ' + Math.round(e.hullMax) + (e.shieldMax ? ' · ' + L('Schild') + ' ' + Math.round(e.shield) + ' / ' + Math.round(e.shieldMax) : '');
  if (o.k === 2) { const lv = lvOf(o); return '<h4 style="color:' + col + '">' + esc(L(o.def.name)) + (o.spec ? ' · ' + esc(L(TSPEC[o.spec].name)) : '') + ' · ' + L('Stufe {0}', ROMAN[o.lv]) + '</h4><div class="cost">' + esc(who) + '</div><p>' + esc(L(o.def.desc)) + '</p><p class="fine">' + (o.done ? hp(o) : L('Im Bau') + ' ' + Math.round(o.prog * 100) + ' %') + (lv.energy ? ' · ' + L('Energie') + ' ' + (lv.energy > 0 ? '+' : '') + lv.energy : '') + (lv.wpn.length ? ' · ' + lv.wpn.length + ' ' + L(lv.wpn.length > 1 ? 'Waffen' : 'Waffe') : '') + '</p>'; }
  if (o.k === 1) return '<h4 style="color:' + col + '">' + esc(shipLabel(o.type, o.nm || o.hero)) + (o.rank ? ' · ' + esc(L(RANK_NAMES[o.rank])) : '') + '</h4><div class="cost">' + esc(who) + '</div><p>' + esc(L(o.def.desc)) + '</p><p class="fine">' + hp(o) + (counterTxt(o.def) ? '<br>' + counterTxt(o.def) : '') + (o.rank ? '<br>' + esc(rankTxt(o)) : '') + '</p>';
  if (o.k === 3) return '<h4>' + L(o.kind === 'ice' ? 'Eis' : 'Erz') + '</h4><p>' + L('Vorrat') + ' ' + Math.round(o.amount) + ' / ' + Math.round(o.max) + '</p>';
  if (o.k === 6) return rockTip(o);   /* Fassung 22 */
  if (o.k === 5) return '<h4 style="color:#9ff0c0">' + L('Sprungtor') + '</h4><p>' + L({ dead: 'Erloschen – ein Bauschiff kann es mit Relikten wecken.', flicker: 'Flackert: öffnet sich alle 50 Sekunden kurz.', active: 'Aktiv' }[o.state] || '') + '</p>';
  if (o.kind && SITE_DEF[o.kind]) return '<h4 style="color:#9ff0c0">' + esc(L(SITE_DEF[o.kind].name)) + '</h4><p>' + esc(L(SITE_DEF[o.kind].desc)) + '</p>';
  return '';
}
function bldgTip(def) {
  const l = def.lv[0];
  return '<h4>' + esc(L(def.name)) + '</h4><div class="cost">' + costTxt(l.cost) + ' · ' + l.time + ' s</div><p>' + esc(L(def.desc)) + '</p>' + (def.role === 'base' ? '<p class="fine">' + L('Außenbasis: ein Bauschiff kann weitere Kommandobasen überall auf der Karte errichten, auch fern der eigenen Stationen. Um sie herum lässt sich wieder bauen.') + '</p>' : '') + '<p class="fine">' + L('Hülle') + ' ' + l.hull + (l.shield ? ' · ' + L('Schild') + ' ' + l.shield : '') + (l.armor ? ' · ' + L('Panzerung') + ' ' + l.armor : '') + (l.energy ? ' · ' + L('Energie') + ' ' + (l.energy > 0 ? '+' : '') + l.energy : '') + (l.cp ? ' · ' + L('Kommando') + ' +' + l.cp : '') + '</p>';
}
function labStatus(g, p) {
  if (!p.research || p.research.lab) return L('Forschung läuft');
  const t = techDef(p.faction, p.research.id);
  return L('Pause') + ' · ' + L('Benötigt Labor Stufe ') + ROMAN[t.lv] + (hasBldg(g, p.id, 'lab', true)?.off ? ' · ' + L('Kein Netz') : '');
}
function hudBuild(force) {
  const box = $('build'), items = $('items'), tabs = $('tabs');
  const us = selShips(), b = UI.selB ? UI.g.byId.get(UI.selB) : null, g = UI.g, P = UI.P;
  const builder = us.find(u => u.def.build);
  let sig = '';
  if (builder && !us.some(u => armed(u))) sig = 'b|' + UI.tab + '|' + Object.values(BLDG[P.faction]).map(d => (buildReq(g, UI.me, d.role) || '') + (canPay(P, d.lv[0].cost) ? 1 : 0)).join(',');
  else if (b && b.owner === UI.me && b.role === 'yard' && b.done) sig = 'y|' + b.id + '|' + !!b.off + '|' + emergencyYard(g, b) + '|' + b.lv + '|' + b.q.map(q => q.id).join(',') + '|' + Math.round(b.qp * 20) + '|' + Object.values(SHIPS).filter(d => d.f === P.faction).map(d => (trainReq(g, UI.me, d.id) || '') + (canPay(P, shipCost(P, d)) ? 1 : 0)).join(',');
  else if (b && b.owner === UI.me && b.role === 'lab' && b.done) sig = 'l|' + b.id + '|' + !!b.off + '|' + b.lv + '|' + labLevel(g, UI.me) + '|' + (P.research ? P.research.lab + ':' + P.research.id + Math.round(P.research.prog * 20) : '') + '|' + TECH[P.faction].map(t => (P.tech[t.id] ? 1 : 0) + (canPay(P, t.cost) ? 1 : 0)).join(',');
  if (!force && box._sig === sig) return;
  box._sig = sig;
  items.textContent = ''; tabs.textContent = '';
  if (builder && !us.some(u => armed(u))) {
    box.hidden = false;
    for (const [id, nm] of BLDG_TABS) { const t = document.createElement('button'); t.className = 'key' + (UI.tab === id ? ' on' : ''); t.textContent = L(nm); t.dataset.k = 'tab:' + id; t.addEventListener('click', () => { UI.tab = id; SND.play('click'); hudBuild(true); }); tabs.appendChild(t); }
    const list = Object.values(BLDG[P.faction]).filter(d => d.tab === UI.tab);
    if (!list.length) { const p = document.createElement('p'); p.className = 'fine'; p.textContent = L('Kommt in einer späteren Runde.'); items.appendChild(p); }
    for (const d of list) {
      const why = buildReq(g, UI.me, d.role), afford = canPay(P, bcost(P, d));
      const el = itemBtn(L(d.name), bcost(P, d), () => { if (why) { toast(L(why), 'warn'); SND.play('err'); return; } if (!afford) { toast(L('Nicht genug Rohstoffe für {0}', L(d.name)), 'warn'); SND.play('err'); return; } SND.play('click'); startPlace(d.role); }, () => bldgTip(d), why ? '<span class="lock">' + esc(L(why)) + '</span>' : '');
      if (why || !afford) el.classList.add('off');
      el.dataset.k = 'item:' + d.role;
      items.appendChild(el);
    }
    return;
  }
  if (b && b.owner === UI.me && b.role === 'yard' && b.done) {
    box.hidden = false;
    const list = Object.values(SHIPS).filter(d => d.f === P.faction && !d.hidden);
    for (const d of list) {
      const why = (yardOffline(g, b, d) && 'Kein Netz') || trainReq(g, UI.me, d.id) || (b.lv < d.yard ? 'Benötigt Werft Stufe ' + ROMAN[d.yard] : null), afford = canPay(P, shipCost(P, d)), n = b.q.filter(q => q.id === d.id).length;
      const extra = (n ? '<span class="q">' + n + '</span>' : '') + (b.q.length && b.q[0].id === d.id ? '<span class="pb"><i style="width:' + Math.round(b.qp * 100) + '%"></i></span>' : '') + (why ? '<span class="lock">' + esc(L(why)) + '</span>' : '');
      /* Fassung 22: Doppeltippen/Umschalt-Klick reiht 5 ein, Tippen auf die Zahl oder Rechtsklick nimmt eines heraus (play.js) */
      const ro = shipRoleIcon(d), el = itemBtn(L(d.name), shipCost(P, d), e => plTrain(b, d, e), () => shipTip(d), extra + '<span class="role">' + ro[0] + '</span>');
      el.addEventListener('contextmenu', e => { if (plUnqueue(b, d)) { e.preventDefault(); e.stopImmediatePropagation(); } }, true);
      if (why || !afford) el.classList.add('off');
      el.dataset.k = 'item:' + d.id;
      items.appendChild(el);
    }
    if (b.q.length) { const c = document.createElement('button'); c.className = 'key item warn'; c.innerHTML = '<span class="nm">✕ ' + esc(L('Letztes abbrechen')) + '</span>'; bindHold(c, () => { issue({ t: 'cancel', b: b.id, i: b.q.length - 1 }); SND.play('click'); hudBuild(); }, '<h4>' + L('Abbrechen') + '</h4><p>' + L('Nimmt das letzte Schiff aus der Warteschlange, die Kosten kommen zurück.') + '</p>'); items.appendChild(c); }
    return;
  }
  if (b && b.owner === UI.me && b.role === 'lab' && b.done) {
    box.hidden = false;
    const t0 = document.createElement('div'); t0.className = 'fine'; t0.style.margin = '0';
    t0.textContent = P.research ? labStatus(g, P) + ': ' + L(techDef(P.faction, P.research.id).name) + ' ' + Math.round(P.research.prog * 100) + ' %' : L('Forschung: eine Technologie zugleich. Labor Stufe II und III schalten weitere frei.');
    tabs.appendChild(t0);
    for (const t of TECH[P.faction]) {
      const done = !!P.tech[t.id], why = done ? null : researchReq(g, UI.me, t.id), afford = canPay(P, t.cost), run = P.research && P.research.id === t.id;
      const extra = (done ? '<span class="q">✓</span>' : '') + (run ? '<span class="pb"><i style="width:' + Math.round(P.research.prog * 100) + '%"></i></span>' : '') + (why && !run && why !== 'Forschung läuft schon' ? '<span class="lock">' + esc(L(why)) + '</span>' : '');
      const el = itemBtn(L(t.name), done ? null : t.cost, () => { if (run) { issue({ t: 'cancelResearch' }); SND.play('click'); hudBuild(true); return; } const r = issue({ t: 'research', id: t.id }); if (r) { toast(L(r), 'warn'); SND.play('err'); } else { SND.play('click'); hudBuild(true); } }, () => '<h4>' + esc(L(t.name)) + '</h4><div class="cost">' + costTxt(t.cost) + ' · ' + t.time + ' s · ' + L('Labor') + ' ' + ROMAN[t.lv] + '</div><p>' + esc(L(t.desc)) + '</p>' + (run ? '<p class="req">' + L('Tippen bricht die Forschung ab') + '</p>' : ''), extra);
      if (done) el.classList.add('done'); else if (run) el.classList.add('on'); else if (why || !afford) el.classList.add('off');
      items.appendChild(el);
    }
    return;
  }
  box.hidden = true;
}
function selCardInit() { const c = $('selCard'); if (c._xi) return; c._xi = 1; c.addEventListener('click', e => { if (e.target.closest('.selX')) { e.stopPropagation(); desel(); SND.play('click'); } }); }
function hudSel() {
  selCardInit();
  const card = $('selCard'), us = selShips(), b = UI.selB ? UI.g.byId.get(UI.selB) : null, so = UI.selS ? UI.g.byId.get(UI.selS) : null;
  if (!us.length && !b && !so) { card.hidden = true; card._h = ''; UI.hasSel = false; hudCmds(); hudBuild(); return; }
  card.hidden = false; UI.hasSel = true;
  let h = '';
  if (so) {
    const g = UI.g;
    if (so.k === 5) {
      const pair = gatePeer61(g,UI.me,so), st = so.state === 'active' ? L('Aktiv') + ' · ' + L({ bridge: 'Brücke', lock: 'Sperre', lance: 'Lanze' }[so.mode]) : so.state === 'flicker' ? L('Flackernd') + (gateOpen(g, so, UI.me) ? ' · ' + L('offen!') : ' · ' + L('öffnet in {0} s', Math.ceil(50 - (g.time % 50)))) : L('Tot');
      h += '<h3><span>' + L('Sprungtor') + '</span><span>' + (so.owner >= 0 ? esc(pname(so.owner)) : '') + '</span></h3>';
      h += '<div class="sub">' + st + (pair ? ' · ' + L('Partner') + ' ' + Math.round(hyp(pair.x - so.x, pair.y - so.y) / 100) * 100 + ' ' + L('entfernt') : '') + '</div>';
      if (so.prog > 0) h += '<div class="bar prog"><i style="width:' + Math.round(so.prog * 100) + '%"></i></div><div class="sub">' + (so.by >= 0 ? esc(pname(so.by)) : '') + ' ' + L('hält das Tor') + ' ' + Math.round(so.prog * 100) + ' %</div>';
      if (so.state === 'active' && so.mode === 'lance') h += '<div class="bar charge"><i style="width:' + Math.round(so.charge * 100) + '%"></i></div><div class="sub">' + L('Lanze lädt') + ' ' + Math.round(so.charge * 100) + ' % · ' + L('Überlastung') + ' ' + so.overload + '/3</div>';
      h += '<div class="sub desc">' + (so.state === 'flicker' ? L('Öffnet sich alle 50 Sekunden für 8 Sekunden, für jeden. Durch die Mitte fliegen.') : so.state === 'dead' ? L('20 Sekunden mit Kampfschiffen halten und {0} Relikte zahlen, dann gehört es dir.', RELIC_GATE) : L('Dein Tor. Brücke, Sperre oder Lanze wählen. Feinde können es übernehmen, wenn sie es halten.')) + '</div>';
    } else {
      const D = SITE_DEF[so.kind];
      h += '<h3><span>' + esc(L(so.name)) + '</span><span>' + (so.owner >= 0 ? esc(pname(so.owner)) : '') + '</span></h3>';
      if (so.kind === 'ruin') h += '<div class="sub">' + (so.scanned ? L('Gescannt') + (so.result ? ': ' + L({ relics: 'Relikte', tech: 'Technikfragment', map: 'Karte aufgedeckt', trap: 'Falle' }[so.result]) : '') : L('Ungescannt')) + '</div>';
      else if (so.kind === 'citadel') h += '<div class="sub">' + (so.done ? L('Erobert') : so.guard.some(id => { const u = g.byId.get(id); return u && !u.dead; }) ? L('Von Wächterdrohnen bewacht') : L('Frei: 60 s mit 6 ★ Kampfschiffen halten')) + '</div>';
      else if (so.kind === 'warden') h += '<div class="sub">' + (so.done ? L('Zerstört') : so.woke ? L('Erwacht und auf Amoklauf!') : L('Schläft. Wer schießt, weckt ihn.')) + '</div>';
      else if (so.kind === 'forge') h += '<div class="sub">' + (so.held >= 0 ? L('Gehalten von {0}', pname(so.held)) : L('Niemand hält die Schmiede')) + '</div>';
      else if (OUTPOST[so.kind]) h += outpostCard(so);   /* Fassung 22: neutrale Station */
      else if (so.kind === 'archive') h += '<div class="sub">' + (so.used.length ? L('Genutzt von') + ': ' + so.used.map(pname).join(', ') : L('45 s halten')) + '</div>';
      if (so.prog > 0 && !so.done) h += '<div class="bar prog"><i style="width:' + Math.round(so.prog * 100) + '%"></i></div><div class="sub">' + (so.by >= 0 ? esc(pname(so.by)) : '') + ' ' + Math.round(so.prog * 100) + ' %</div>';
      h += '<div class="sub desc">' + esc(L(D.desc)) + '</div>';
    }
  } else if (b) {
    const lv = lvOf(b);
    h += '<h3><span>' + esc(L(b.def.name)) + (b.spec ? ' · ' + esc(L(TSPEC[b.spec].name)) : '') + ' ' + ROMAN[b.lv] + '</span><span>' + (b.owner === UI.me ? '' : esc(pname(b.owner))) + '</span></h3>';
    /* Fassung 22: Feld des Schildwalls */
    if (b.role === 'wall' && b.done) h += '<div class="bar sh"><i style="width:' + Math.round((b.fhpMax ? b.fhp / b.fhpMax : 0) * 100) + '%"></i></div><div class="sub">' + (b.up ? L('Feld') + ' ' + Math.round(b.fhp) + ' / ' + Math.round(b.fhpMax) : b.fdown > 0 ? L('Feld bricht neu auf in {0} s', Math.ceil(b.fdown)) : L('Feld aus (Energie oder Gegenstück fehlt)')) + '</div>';
    if (b.label) h += '<div class="sub" style="color:var(--acc2)">' + esc(L(b.label)) + '</div>';
    h += '<div class="bar"><i style="width:' + Math.round(b.hull / b.hullMax * 100) + '%"></i></div><div class="sub">' + L('Hülle') + ' ' + Math.round(b.hull) + ' / ' + Math.round(b.hullMax) + (lv.armor ? ' · ' + L('Panzerung') + ' ' + lv.armor : '') + '</div>';
    if (b.shieldMax || b.give) h += '<div class="bar sh"><i style="width:' + Math.round(((b.shield || 0) + (b.give || 0)) / ((b.shieldMax || 0) + (b.givep || 0)) * 100) + '%"></i></div><div class="sub">' + L('Schild') + ' ' + Math.round((b.shield || 0) + (b.give || 0)) + ' / ' + Math.round((b.shieldMax || 0) + (b.givep || 0)) + '</div>';
    if (!b.done) h += '<div class="bar prog"><i style="width:' + Math.round(b.prog * 100) + '%"></i></div><div class="sub">' + (b.bld ? L('Im Bau') + ' ' + Math.round(b.prog * 100) + ' %' : L('Wartet auf ein Bauschiff')) + (b.fast ? ' · ' + L('Fundament: baut 50 % schneller') : '') + '</div>';
    if (b.upg) h += '<div class="bar prog"><i style="width:' + Math.round(b.upg.prog * 100) + '%"></i></div><div class="sub">' + L('Ausbau auf Stufe') + ' ' + ROMAN[b.lv + 1] + ' ' + Math.round(b.upg.prog * 100) + ' %</div>';
    if (b.done && b.off) h += '<div class="sub" style="color:var(--acc2)">' + L('Kein Netz') + ' · ' + (emergencyYard(g, b) ? L('Wiederaufbauen') + ' · ' + L('Bauschiff') : L('Pause')) + '</div>';
    if (b.role === 'yard' && b.q.length) h += '<div class="sub">' + L(yardOffline(g, b, SHIPS[b.q[0].id]) ? 'Pause' : 'Baut') + ': ' + b.q.map(q => L(SHIPS[q.id].name)).join(', ') + '</div>';
    if (b.role === 'refinery' && b.done) h += '<div class="sub">' + L('Andockplätze') + ' ' + b.docks + '/' + lv.docks + ' <span class="docks">' + Array.from({ length: lv.docks }, (_, i) => i < b.docks ? '<i data-on="1"></i>' : '<i></i>').join('') + '</span>' + (b.lv < 3 ? ' · ' + L('Stufe {0}: {1}', ROMAN[b.lv + 1], b.def.lv[b.lv].docks) : '') + '</div>'; /* Fassung 22 */
    if (b.role === 'lab' && b.done && UI.P.research && b.owner === UI.me) h += '<div class="bar prog"><i style="width:' + Math.round(UI.P.research.prog * 100) + '%"></i></div><div class="sub">' + labStatus(g, UI.P) + ': ' + L(techDef(UI.P.faction, UI.P.research.id).name) + '</div>';
    if (b.role === 'super' && b.done) h += '<div class="bar charge"><i style="width:' + Math.round(b.charge * 100) + '%"></i></div><div class="sub">' + (b.off ? L('Kein Netz') : b.charge >= 1 ? L('Bereit') : L('Lädt') + ' ' + Math.round(b.charge * 100) + ' %') + '</div>';
    if (b.boarding > 0) h += '<div class="sub" style="color:var(--bad)">' + L('Wird geentert') + ': ' + Math.round(b.boarding) + ' ' + L('Marines') + ' · ' + L('Crew') + ' ' + Math.round(b.crew) + '</div>';
    if (b.done && b.owner === UI.me) h += '<div class="sub desc">' + esc(L(b.spec ? TSPEC[b.spec].desc : b.def.desc)) + '</div>';
  } else if (us.length === 1) {
    const u = us[0], d = u.def;
    h += '<h3><span>' + esc(L(d.name)) + (u.rank ? ' · ' + L(RANK_NAMES[u.rank]) : '') + refitMarks(u) + '</span><span>' + d.cp + ' ★</span></h3>';
    if (u.owner === UI.me && rankTxt(u)) h += (u.rank ? '<div class="sub rank on">' : '<div class="sub rank">') + esc(rankTxt(u, true)) + '</div>';   /* Fassung 22 */
    h += '<div class="bar"><i style="width:' + Math.round(u.hull / u.hullMax * 100) + '%"></i></div><div class="sub">' + L('Hülle') + ' ' + Math.round(u.hull) + ' / ' + Math.round(u.hullMax) + (d.armor || u.armorPlus ? ' · ' + L('Panzerung') + ' ' + (d.armor + (u.armorPlus || 0)) : '') + '</div>';
    h += refitCard(u);
    if (u.shieldMax) h += '<div class="bar sh"><i style="width:' + Math.round(u.shield / u.shieldMax * 100) + '%"></i></div><div class="sub">' + L('Schild') + ' ' + Math.round(u.shield) + ' / ' + Math.round(u.shieldMax) + '</div>';
    if (d.cargo) { const cap = Math.round(d.cargo * UI.P.tfx.cargo); h += '<div class="bar prog"><i style="width:' + Math.round(u.cargo / cap * 100) + '%"></i></div><div class="sub">' + L('Fracht') + ' ' + Math.round(u.cargo) + ' / ' + cap + (u.ckind ? ' ' + (u.ckind === 'ore' ? L('Erz') : L('Eis')) : '') + '</div>'; }
    const O = { escort: 'Begleitet', idle: 'Wartet', hold: 'Hält Stellung', move: 'Fliegt', amove: 'Angriffsmarsch', attack: 'Greift an', harvest: 'Baut ab', return: 'Liefert', build: 'Baut', board: 'Entert', explore: 'Erkundet', salvage: 'Birgt ein Wrack' };
    if (u.bq && u.bq.length) h += '<div class="sub" style="color:var(--acc2)">' + L('Bauliste: noch {0}', u.bq.length) + (u.bqW ? ' · ' + L('wartet auf Rohstoffe') : '') + '</div>'; /* Fassung 22 */
    if (d.cmdr) h += '<div class="cmdr">★ ' + esc(L(d.cmdr)) + '</div>';
    else if (u.hero || u.nm) h += '<div class="cmdr">' + esc(qt(L(u.hero || u.nm))) + (u.nk ? ' · ' + esc(L('{0} Abschüsse', u.nk)) : '') + '</div>';   /* Fassung 39: Name und Abschüsse */
    if (u.ion) h += '<div class="sub" style="color:var(--acc2)">' + L('Im Ionennebel: Schilde aus, Sicht nur im Nahbereich – für Feinde erst aus der Nähe zu sehen.') + '</div>';
    else if (inAsh(UI.g.map, u.x, u.y)) h += '<div class="sub" style="color:var(--bad)">' + L('Im Aschenebel: Schilde aus, die Hülle nimmt Schaden.') + '</div>';
    h += coverLine(u);   /* Fassung 22: In Deckung (Trümmerfeld) */
    if (u.abT.cloak > 0) h += '<div class="sub" style="color:var(--acc2)">' + L('Getarnt: noch {0} s. Ein Angriff hebt die Tarnung auf.', Math.ceil(u.abT.cloak)) + '</div>';
    if (u.retreat) h += '<div class="sub" style="color:var(--acc2)">' + L('Rückzug zur Werft: kehrt nach der Reparatur zurück.') + '</div>';
    else if (u.autoRet && u.stance !== 3 && u.owner === UI.me) h += '<div class="sub">↶ ' + L('Rückzug bei Schaden an') + '</div>';   /* Fassung 22 */
    if (u.o.t === 'escort') { const e = UI.g.byId.get(u.o.tid); if (e) h += '<div class="sub">⛨ ' + L('Begleitet {0}', L(e.def.name)) + (u.o.eid ? ' · ' + L('wehrt Feind ab') : '') + '</div>'; }
    if (u.dormant) h += '<div class="sub" style="color:var(--acc2)">' + L('Ruht. Ein Restorer daneben erweckt das Schiff mit allem Rang.') + '</div>';
    if (u.crip) h += '<div class="sub" style="color:var(--acc2)">⚠ ' + L('Manövrierunfähig: treibt, wehrlos. Entern möglich, noch {0} s.', Math.max(0, Math.ceil(u.crip - UI.g.time))) + '</div>';
    if (u.limp) h += '<div class="sub" style="color:var(--good, #7df9a0)">' + L('Gekapert: schleppt sich zur Werft, dort wird es instand gesetzt.') + '</div>';
    if (u.fm === 1 && u.owner === UI.me) h += '<div class="sub">⚡ ' + L('Feuermodus: Lahmlegen') + '</div>';
    if (u.derelict) h += '<div class="sub" style="color:var(--bad)">' + L('Wrack ohne Crew. Ein Bauschiff in der Nähe besetzt es neu.') + '</div>';
    else h += '<div class="sub">' + L(O[u.o.t] || u.o.t) + (u.o.t === 'attack' && u.o.sub ? ' → ' + L(SUB_NAMES[u.o.sub]) : '') + (d.wpn.length ? ' · ' + L(STANCES[u.stance | 0]) : '') + (u.kills ? ' · ' + u.kills + ' ' + L('Abschüsse') : '') + '</div>';
    if (u.crewMax) h += '<div class="crew"><span>' + L('Crew') + ' <b>' + Math.round(u.crew) + '</b>/' + u.crewMax + '</span>' + (d.marines ? '<span>' + L('Marines') + ' <b>' + Math.round(u.marines) + '</b></span>' : '') + (u.boarding > 0 ? '<span style="color:var(--bad)">' + L('Geentert') + ' ' + Math.round(u.boarding) + '</span>' : '') + '</div>';
    if (u.crewMax) h += '<div class="subs">' + SUBS.map(k => { const v = u.sub[k]; return '<span class="' + (v < 0.35 ? 'low' : v < 0.7 ? 'mid' : '') + (UI.subAim === k ? ' aim' : '') + '" title="' + esc(L(SUB_NAMES[k])) + '">' + SUB_ICON[k] + '<i><b style="width:' + Math.round(v * 100) + '%"></b></i></span>'; }).join('') + '</div>';
    if (u.hangar) h += '<div class="sub">' + L(d.drone === 'cherub' ? 'Begleitdrohnen' : 'Jäger') + ' ' + (u.hangar.n + (u.hangar.dock || 0)) + ' / ' + hangarMax(UI.g, u) + (u.hangar.dock ? ' · ' + L('{0} im Hangar', u.hangar.dock) : '') + '</div>';   /* Fassung 37 */
    if (u.adapt && Object.keys(u.adapt).length) h += '<div class="sub">' + L('Anpassung') + ': ' + Object.keys(u.adapt).map(k => ({ beam: 'Strahl', kin: 'Kanone', rail: 'Railgun', torp: 'Torpedo', pd: 'Abwehr' }[k] || k) + ' −' + Math.round(Math.min(0.5, u.adapt[k] * 0.012) * 100) + ' %').join(', ') + '</div>';
    if (u.abT.overload > 0 || u.abT.grush > 0 || u.abT.flak > 0 || u.abT.broadside > 0 || u.abT.invuln > 0 || u.dome > 0 || u.sprint > 0) h += '<div class="sub" style="color:var(--acc2)">' + L('Fähigkeit aktiv') + '</div>';
    else if (u.dis > 0) h += '<div class="sub" style="color:var(--warn)">' + L('Waffen aus') + ' ' + Math.ceil(u.dis) + ' s</div>';
    if (u.fcT > 0 && FCMD[u.fc]) h += FC_SUB[u.fc] + L('Flottenbefehl') + ': ' + esc(L(ABIL[FCMD[u.fc].ab].name)) + ' · ' + Math.ceil(u.fcT) + ' s</div>';
    else if (u.faT > UI.g.time && !d.flag) h += '<div class="sub" style="color:var(--acc2)">' + L('Im Umkreis des Flaggschiffs') + '</div>';
  } else {
    const by = new Map();
    for (const u of us) { const e = by.get(u.type) || { n: 0, hurt: 0, def: u.def }; e.n++; if (u.hull < u.hullMax * 0.6) e.hurt++; by.set(u.type, e); }
    let hull = 0, hullMax = 0, sh = 0, shMax = 0;
    for (const u of us) { hull += u.hull; hullMax += u.hullMax; sh += u.shield; shMax += u.shieldMax; }
    h += '<h3><span>' + us.length + ' ' + L('Schiffe') + '</span><span>' + us.reduce((s, u) => s + u.def.cp, 0) + ' ★</span></h3>';
    h += '<div class="bar"><i style="width:' + Math.round(hull / hullMax * 100) + '%"></i></div>' + (shMax ? '<div class="bar sh"><i style="width:' + Math.round(sh / shMax * 100) + '%"></i></div>' : '');
    h += '<div class="sellist">' + [...by.entries()].map(([t, e]) => '<button data-t="' + t + '"' + (e.hurt ? ' class="hurt"' : '') + '>' + e.n + ' × ' + esc(L(e.def.name)) + '</button>').join('') + '</div>';
  }
  h = '<button class="selX" title="' + L('Auswahl aufheben') + '">✕</button>' + h;   /* Fassung 25: Abwählen per Taste (auf dem Handy sonst umständlich) */
  if (card._h !== h) { card.innerHTML = h; card._h = h; }
  card.querySelectorAll('.sellist button').forEach(el => el.addEventListener('click', () => { const t = el.dataset.t; setSel(selShips().filter(u => u.type === t)); SND.play('click'); }));
  hudCmds(); hudBuild();
}
/* ------------------------------------------------------------------ Fassung 22: Nachrüsten an der Werft (Tasten, Karte) */
function refitMarks(u) { return u.rf && u.rf.length ? ' <b class="rfm">' + u.rf.map(k => REFIT[k].icon).join('') + '</b>' : ''; }
/* Zeile in der Farbe des Flottenbefehls (ganze Tags, damit die Übersetzung sie nicht als Text sammelt) */
const FC_SUB = { alliance: '<div class="sub" style="color:#8fe3ff">', mars: '<div class="sub" style="color:#ffb070">', legion: '<div class="sub" style="color:#f2c14e">', nexus: '<div class="sub" style="color:#c9a0ff">', brood: '<div class="sub" style="color:#b4ff3c">' };
function refitCard(u) {
  let h = '';
  if (u.rf && u.rf.length) h += '<div class="sub">' + L('Nachgerüstet') + ': ' + u.rf.map(k => REFIT[k].icon + ' ' + esc(L(REFIT[k].name))).join(', ') + ' (' + u.rf.length + '/' + REFIT_MAX + ')</div>';
  if (u.rfq) h += '<div class="bar prog"><i style="width:' + Math.round(u.rfq.prog * 100) + '%"></i></div>' + (u.rfq.away ? '<div class="sub" style="color:var(--warn)">' : '<div class="sub">') + L('Nachrüstung') + ': ' + esc(L(REFIT[u.rfq.id].name)) + ' ' + Math.round(u.rfq.prog * 100) + ' %' + (u.rfq.away ? ' · ' + L('zu weit von der Werft') : '') + '</div>';
  return h;
}
function refitSel(us) { const g = UI.g; return us.filter(u => u.owner === UI.me && !u.derelict && u.def.role !== 'fighter' && refitYard(g, u, 1)); }
function refitSig(us) { if (!us.length || !UI.g) return ''; return refitSel(us).map(u => u.id + ':' + (u.rf ? u.rf.join('') : '') + (u.rfq ? 'q' : '')).join(','); }
function refitBtns(box, us, sub) {
  const g = UI.g, near = refitSel(us);
  if (!near.length) { if (sub) { endMode(); hudCmds(true); } return; }
  if (!sub) { const any = near.some(u => REFIT_IDS.some(k => !refitReq(g, u, k))); box.appendChild(cmdBtn('⚒', 'Nachrüsten', () => { UI.mode = 'refit'; SND.play('click'); hudCmds(true); }, 'Nachrüsten an der Werft: Panzerung, Waffen, Antrieb oder Sensoren verbessern (höchstens zwei je Schiff)', 'rf' + (any ? ' arm' : near.some(u => u.rfq) ? ' on' : ''))); return; }
  box.appendChild(cmdBtn('‹', 'Zurück', () => { endMode(); hudCmds(true); }, 'Zurück zu den Befehlen'));
  for (const k of REFIT_IDS) {
    const R0 = REFIT[k], can = near.filter(u => !refitReq(g, u, k));
    const why = can.length ? null : refitReq(g, near[0], k);
    const c = can.length ? refitCost(UI.P, can[0], k) : refitCost(UI.P, near[0], k);
    const el = cmdBtn(R0.icon, R0.name, () => {}, null, 'rf' + (can.length && canPay(UI.P, c) ? ' arm' : ' off'));
    bindHold(el, () => { const r = issue({ t: 'refit', u: ids(near), id: k }); if (r) { toast(L(r), 'warn'); SND.play('err'); } else { SND.play('upgrade'); hudSel(); hudCmds(true); } }, () => '<h4>' + R0.icon + ' ' + L('Nachrüsten') + ': ' + esc(L(R0.name)) + '</h4><div class="cost">' + costTxt(c) + (can.length > 1 ? ' × ' + can.length : '') + ' · ' + refitTime((can[0] || near[0]).def) + ' s</div><p>' + esc(L(R0.desc)) + '</p><p>' + esc(L('Das Schiff muss so lange an der Werft bleiben. Höchstens zwei Nachrüstungen je Schiff, jede Art einmal.')) + '</p>' + (why ? '<p class="req">' + esc(L(why)) + '</p>' : ''));
    box.appendChild(el);
  }
  if (near.some(u => u.rfq)) box.appendChild(cmdBtn('✕', 'Abbruch', () => { issue({ t: 'refitCancel', u: ids(near) }); SND.play('click'); hudSel(); hudCmds(true); }, 'Nachrüstung abbrechen (volle Erstattung)', 'warn'));
}
function pname(pi) { const p = UI.g.players[pi]; if (p.name) return L(p.name); return L(p.F.name) + (p.ai ? ' (' + L('KI') + ')' : ''); }
function hudGroups() { const g = UI.g; if (!g) return; document.querySelectorAll('.grp').forEach(el => { const i = +el.dataset.g; el.classList.toggle('has', g.ships.some(u => !u.dead && u.owner === UI.me && u.grp === i)); }); }
function hudUpdate() {
  const g = UI.g, P = UI.P;
  if (!g || !P || UI.attract) return;
  setText('rIce', fmt(P.ice)); setText('rOre', fmt(P.ore)); const bio = !!P.F.bio; $('resOre').hidden = bio; $('resIce').classList.toggle('bio', bio);
  setText('rEnergy', (P.eGen - P.eUse >= 0 ? '+' : '') + (P.eGen - P.eUse) + ' (' + P.eGen + ')');
  $('resEnergy').classList.toggle('low', P.lowPower);
  setText('rCp', P.cpUse + '/' + P.cpMax);
  setText('rRelic', P.relics); $('resRelic').classList.toggle('zero', !P.relics);
  const W = g.wave; $('resWave').hidden = !W;
  if (W) { setText('rWave', W.phase === 'build' ? L('Welle {0} in {1}', W.n + 1, clock(Math.max(0, W.next))) : L('Welle {0} · {1} Feinde', W.n, W.alive !== undefined ? W.alive : W.spawned)); $('resWave').classList.toggle('hot', W.phase === 'wave' || W.next < 10); }
  $('resCp').classList.toggle('low', P.cpUse + P.queued >= P.cpMax);
  setText('clock', clock(g.time));
  if (UI.hasSel || UI.sel.size || UI.selB) hudSel();
  if ((g.tick % 30) < 4) hudGroups();
  if (UI.infoT && performance.now() > UI.infoT) { $('info').hidden = true; UI.infoT = 0; }
  if (g.mis) misUiHud();
  hintScan(g); afterBattle61(g);
  musMood(g, P);
}
function musMood(g, P) {
  let firing = 0, seen = 0;
  for (const u of g.ships) { if (u.dead) continue; if (u.owner === UI.me) { if (u.beams || u.o.t === 'attack') firing++; } else if (isFoe(u.owner) && canSee(g, UI.me, u)) seen++; }
  const hurt = g.time - P.hurtT < 15;
  MUS.want = Math.max(hurt ? 0.6 : firing || seen ? 0.5 : 0, sfxCombat(g));   /* Runde 18: Kampfdichte aus sfx.js */
}
/* Ereignisse der Simulation → Meldungen und Töne */
UI.consume = function (evs) {
  const g = UI.g, me = UI.me;
  sfxEvents(g, me, evs);   /* Runde 18: Kampfgeräusche, Sprachmeldungen, Kampfdichte (sfx.js) */
  for (const e of evs) {
    const mine = e.owner === me;
    switch (e.t) {
      case 'die': if (!e.quiet) {
        if(e.type!=='fighter'&&me>=0&&visAt(g,me,e.x,e.y)&&(!UI.salvCooldown61||g.time>UI.salvCooldown61)){UI.salv61=g.time+4;UI.salvCooldown61=g.time+28}
        if (mine && e.type !== 'fighter') { UI.alertT = g.time; UI.alertPos = { x: e.x, y: e.y }; }
        /* Fassung 39: Verlust eines Veteranen oder Großkampfschiffs mit Namen; feindliches Großkampfschiff vernichtet */
        if (mine && (e.rank || e.nm) && e.type !== 'fighter') { toast((e.rank ? L(RANK_NAMES[e.rank]) + ' ' : '') + L('{0} ist gefallen', shipLabel(e.type, e.nm)) + (e.nk ? ' · ' + L('{0} Abschüsse', e.nk) : ''), 'bad', 4500); R.ping(e.x, e.y, '#ffd27a'); VOX.say(e.rank ? 'vetLost' : 'capLost', e.rank ? 'Veteran verloren' : 'Großkampfschiff verloren', { prio: 2, wait: 0.3 }); }
        else if (e.nm && isFoe(e.owner) && e.by >= 0 && g.tm[e.by] === g.tm[me] && visAt(g, me, e.x, e.y)) { toast(L('{0} vernichtet', shipLabel(e.type, e.nm)), 'good', 3500); VOX.say('capKill', 'Feindliches Großkampfschiff vernichtet', { prio: 2, wait: 0.3 }); }
      } break;
      case 'bdie': if (mine) { toast(L('{0} verloren', L(BLDG[g.players[me].faction][e.role].name)), 'bad'); R.ping(e.x, e.y); UI.alertT = g.time; UI.alertPos = { x: e.x, y: e.y }; } break;
      case 'attack': if (mine && g.time - UI.alertT > 10) { UI.alertT = g.time; UI.alertPos = { x: e.x, y: e.y }; toast(L('Basis unter Beschuss! Leertaste oder Minikarte springt hin'), 'bad'); SND.play('alert'); buzz(40); } break;
      case 'built': if (mine) { SND.play('built'); toast(L('{0} fertig', L(BLDG[g.players[me].faction][e.role].name)), 'good', 2200); hudSel(); } break;
      case 'ready': if (mine) { SND.play('ready'); hudBuild(); } break;
      case 'upgrade': if (mine) { SND.play('upgrade'); hudSel(); } break;
      case 'wallDown': if (mine) toast(L('Ein Schildwall ist zusammengebrochen'), 'warn', 2500); break;   /* Fassung 22 */
      case 'labChange': if (mine && UI.P.research) { toast(labStatus(g, UI.P), e.id ? 'good' : 'warn', 4000); hudBuild(true); } break;
      case 'research': if (mine) { SND.play('upgrade'); toast(L(e.free ? 'Geschenkt: {0}' : 'Erforscht: {0}', L(techDef(g.players[me].faction, e.id).name)), 'good', 4000); hudBuild(true); } break;
      case 'lowpower': if (mine) { SND.play('lowpower'); toast(L('Energiemangel: Reaktor bauen'), 'warn'); } break;
      case 'rank': if (mine) { SND.play('rank', e.x, e.y); const d = SHIPS[e.type]; if (d && d.role !== 'fighter') { toast(L('{0} ist jetzt {1}', shipLabel(e.type, e.nm), L(RANK_NAMES[e.rank])) + ' ' + '★'.repeat(e.rank), 'good', 3500); VOX.say('rank', 'Beförderung', { prio: 1, wait: 0.5 }); } } break;   /* Fassung 39 */
      case 'elim': toast(L('{0} ist besiegt', pname(e.owner)), mine ? 'bad' : 'good', 5000); if (mine) SND.play('lose'); break;
      case 'aiattack': break;
      case 'over': showEnd(); break;
      case 'vo': chronVo(e.k); break;   /* Fassung 43: Stimme des Volksfilms */
      case 'radio': case 'cam': case 'ask': case 'chosen': case 'goal': case 'breach': case 'gateDark': misUiEvent(e); break;
      case 'place': if (mine) hudSel(); break;
      case 'sold': if (mine) { SND.play('click'); toast(L('Abgerissen: {0} zurück', costTxt({ ice: e.ice || 0, ore: e.ore || 0 })), 'good', 2200); } break; /* Fassung 22 */
      case 'bqskip': if (mine) toast(L('Bauliste: Platz übersprungen ({0})', L(e.why)), 'warn', 2000); break;
      case 'doctrine': if (mine) { toast(L('Kommandobasis Stufe II: Wähle deine Doktrin'), 'good', 5000); SND.play('ready'); setTimeout(() => { if (UI.g === g && !UI.P.doctrine) openDoctrine(); }, 900); } break;
      case 'doctrineSet': { const d = doctrineDef(g.players[e.owner].faction, e.id); if (mine) toast(L('Doktrin festgelegt: {0}', L(d.name)), 'good', 4000); else if (isFoe(e.owner)) toast(L('{0} wählt die Doktrin {1}', pname(e.owner), L(d.name)), 'warn', 4000); hudBuild(true); hudCmds(true); break; }
      case 'supercharged': if (mine) { SND.play('ready'); toast(L('{0} ist geladen', L(g.byId.get(e.id)?.def.name || BLDG[g.players[me].faction].super.name)), 'good', 4000); R.ping(e.x, e.y); } else if (isFoe(e.owner)) toast(L('Warnung: Die Superwaffe von {0} ist geladen', pname(e.owner)), 'bad', 4000); break;
      case 'superfire': if (mine) { SND.play('super'); } else if (isFoe(e.owner)) { toast(e.kind === 'strike' ? L('Massetreiber abgefeuert! Einschlag in 3 Sekunden') : e.kind === 'exodus' ? L('Exodus-Tor: {0} feindliche Schiffe versetzt', e.n) : L(g.byId.get(e.id)?.def.name || 'Superwaffe') + (e.n ? ' × ' + e.n : ''), 'bad', 4000); SND.play('alert'); R.ping(e.x, e.y); UI.alertT = g.time; UI.alertPos = { x: e.x, y: e.y }; buzz(60); } break;
      case 'strike': SND.play('bigboom', e.x, e.y); if (visAt(g, me, e.x, e.y)) buzz(30); break;
      case 'exodus': if (e.to === 0) SND.play('warp', e.x, e.y, 0.6); break;
      case 'ability': if (e.owner === me || visAt(g, me, e.x, e.y)) SND.play('ability', e.x, e.y, mine ? 0.9 : 0.6); break;
      case 'lance': SND.play('lance', e.x, e.y); break;
      case 'board': if (visAt(g, me, e.x, e.y)) SND.play('board', e.x, e.y); break;
      case 'captured': { const nm = L(e.name); if (e.to === me) { toast(L('{0} geentert und übernommen', nm), 'good', 4000); SND.play('rank', e.x, e.y); } else if (e.from === me) { toast(L('{0} wurde geentert und ist verloren', nm), 'bad', 4000); SND.play('lose'); R.ping(e.x, e.y); } hudSel(); break; }
      case 'derelict': if (mine) { toast(L('{0}: Crew verloren, treibt als Wrack', L(e.name)), 'warn', 4000); R.ping(e.x, e.y); } break;
      case 'shdown': if (g.byId) { /* Ereignis ohne Besitzer: eigenes Schiff an dieser Stelle? */ if (g.ships.some(u => u.owner === me && !u.dead && Math.abs(u.x - e.x) < 2 && Math.abs(u.y - e.y) < 2)) hint('shields'); } break;
      case 'crippled': if (mine || e.by === me) hint('crippled'); if (mine) { toast(L('{0} ist manövrierunfähig und treibt!', L(e.name)), 'bad', 4000); R.ping(e.x, e.y, '#ffb347'); } else if (e.by === me) { toast(L('{0} lahmgelegt. Jetzt entern!', L(e.name)), 'good', 4000); SND.play('rank', e.x, e.y); } break;
      case 'uncrippled': if (mine) toast(L('Crew hat das Schiff wieder flott gemacht'), 'good'); break;
      case 'repaired': if (mine) toast(L('{0} an der Werft instand gesetzt', L(e.name)), 'good', 3500); break;
      case 'recrew': if (mine) toast(L('Wrack neu besetzt'), 'good'); break;
      case 'boardfail': if (mine) toast(L('Enterkommando abgewehrt'), 'warn'); break;
      case 'dormant': if (mine) { toast(L('{0} »{1}« ruht als Wrack. Restorer hinschicken!', L(e.name), e.hero || ''), 'warn', 4000); R.ping(e.x, e.y, '#f2c14e'); } break;
      case 'resurrect': if (mine) { toast(L('Der Last Sovereign steht wieder auf'), 'good', 4000); SND.play('upgrade'); } break;
      case 'merge': if (mine) SND.play('upgrade'); hudSel(); break;
      /* Fassung 22: Nachrüsten */
      case 'refit': if (mine && e.st === 1) { SND.play('upgrade'); const u = g.byId.get(e.id); toast(L('Nachrüstung fertig: {0} – {1}', u ? L(u.def.name) : '', L(REFIT[e.k].name)), 'good', 3500); } else if (mine && e.st === -1) toast(L('Nachrüstung abgebrochen: keine Werft mehr'), 'warn'); if (mine) hudCmds(true); break;
      case 'bound': if (mine) { SND.play('rank', e.x, e.y); } else if (isFoe(e.owner)) { toast(L('Der Nexus hat ein Schiff übernommen'), 'bad'); } hudSel(); break;
      case 'netoff': if (mine) { toast(L('Station vom Netz getrennt: Knoten bauen oder reparieren'), 'warn', 4000); R.ping(e.x, e.y, '#ff5b47'); } break;
      case 'relics': if (mine) { toast(L('+{0} Relikte: {1}', e.n, L(e.why)), 'good', 3500); SND.play('ready'); } break;
      case 'ruin': if (mine) { toast(L({ relics: 'Ruine: Relikte geborgen', tech: 'Ruine: Technikfragment – eine Forschung geschenkt', map: 'Ruine: Sternkarte gefunden, Umgebung aufgedeckt', trap: 'Ruine: Falle! Wächterdrohnen erwachen' }[e.result]), e.result === 'trap' ? 'bad' : 'good', 4000); SND.play(e.result === 'trap' ? 'alert' : 'ready'); } break;
      case 'retreat': if (mine && performance.now() - (UI.retT || 0) > 8000) { UI.retT = performance.now(); toast(L('Schwer beschädigt: zieht sich zur Werft zurück'), '', 2500); } break;
      case 'fortFall': if (mine) { toast(L('Piratenfestung erobert! Schatz: +{0} Eis, +{1} Erz, +{2} Relikte', e.ice, e.ore, e.relics), 'good', 6000); SND.play('upgrade'); } else { toast(L('{0} hat die Piratenfestung erobert', pname(e.owner)), isFoe(e.owner) ? 'warn' : 'good', 5000); R.ping(e.x, e.y); } break;
      case 'siteWon': if (mine) { toast(L('{0} gehalten: {1}', L(e.name), L(e.reward)), 'good', 5000); SND.play('upgrade'); if (e.kind === 'archive') setTimeout(() => { if (UI.g === g && UI.P.etechAsk) openEtech(); }, 600); } else if (isFoe(e.owner)) { toast(L('{0} hält {1}', pname(e.owner), L(e.name)), 'warn', 4000); R.ping(e.x, e.y); } break;
      case 'siteLost': if (mine) toast(L('Sternenschmiede verloren'), 'warn'); break;
      case 'gateOn': if (mine) { toast(L('Sprungtor aktiviert. Tor antippen: Brücke, Sperre oder Lanze'), 'good', 5000); SND.play('upgrade'); } else if (isFoe(e.owner)) { toast(L('{0} hat ein Sprungtor aktiviert', pname(e.owner)), 'warn', 4000); R.ping(e.x, e.y); } break;
      case 'gateLost': if (mine) { toast(L('Dein Sprungtor wurde übernommen'), 'bad', 4000); R.ping(e.x, e.y); } break;
      case 'gateRelics': if (mine) { toast(L('Tor gehalten, aber es fehlen Relikte ({0} nötig). Ruinen scannen!', RELIC_GATE), 'warn', 4000); } break;
      case 'gateWarn': if (!mine) { toast(L('Warnung: Torlanze lädt. Weg vom Tor!'), 'bad', 4000); SND.play('alert'); R.ping(e.x, e.y); } break;
      case 'gateLance': SND.play('super'); if (visAt(g, me, e.x, e.y)) buzz(40); break;
      case 'gateStorm': toast(L('Torsturm! Ein Riss spuckt Wächterdrohnen aus'), 'bad', 5000); SND.play('alarm'); R.ping(e.x, e.y); break;
      case 'wake': toast(L('Der Wächter ist erwacht'), 'bad', 5000); SND.play('alarm'); R.ping(e.x, e.y); break;
      case 'wave': toast(L('Welle {0}: {1} Brood-Schiffe brechen durch die Risse', e.n, e.count), 'bad', 5000); SND.play('alarm'); buzz(80); break;
      case 'waveWarn': toast(L('Welle {0} in {1} Sekunden', e.n, e.s), 'warn', 4000); break;
      case 'rift': R.ping(e.x, e.y, '#b4ff3c'); break;
      case 'waveDone': toast(L('Welle {0} abgewehrt', e.n), 'good', 4000); SND.play('upgrade'); if (!g.over) setTimeout(() => { if (UI.g === g && !g.over) openReward(); }, 700); break;
      case 'reward': if (mine) { const d = REWARDS.find(r => r.id === e.id); if (d) toast(L('Belohnung: {0}', L(d.name)), 'good', 3000); } break;
      case 'flareWarn': toast(L('Sonneneruption in 25 Sekunden! Schiffe in den Schatten von Monden, Felsen und Stationen'), 'bad', 7000); SND.play('alarm'); buzz(60); break;
      case 'flareStart': toast(L('Sonneneruption! Im Freien brennen die Schiffe'), 'bad', 4000); break;
      case 'flareEnd': toast(L('Die Eruption ist vorbei'), 'good'); break;
      case 'hazNear': case 'stCap': case 'rockGone': terrUiEvent(g, e, me, mine); break;   /* Fassung 22 */
      case 'etech': if (mine) { toast(L('Erbauer-Technologie: {0}', L(ETECH[e.id].name)), 'good', 4000); } break;
    }
  }
};

/* ------------------------------------------------------------------ Abschluss, Pause, Menü */
function showEnd() {
  const g = UI.g, P = UI.P;
  if (g.mis) return misShowEnd();
  if (UI.endShown) return;
  UI.endShown = true; UI.endAt = performance.now();
  $('endMis').hidden = true; $('eNext').hidden = true; setText('eMenu', L('Hauptmenü'));
  let won = g.winTeam === P.team;
  $('endTitle').textContent = won ? L('Sieg') : L('Niederlage'); $('endTitle').className = won ? 'good' : 'bad';
  $('endText').textContent = won ? L('Der Kessel gehört dir. Spielzeit {0}.', clock(g.time)) : L('Deine Flotte ist geschlagen. Spielzeit {0}.', clock(g.time));
  if (g.wave && g.opts.mode === 'survival') { const n = g.wave.cleared, rec = setBestWave(P.faction, n); won = rec; $('endTitle').textContent = L('{0} Wellen überlebt', n); $('endTitle').className = rec ? 'good' : ''; $('endText').textContent = (rec ? L('Neuer Rekord mit {0}!', L(P.F.name)) : L('Rekord mit {0}: Welle {1}.', L(P.F.name), bestWave(P.faction))) + ' ' + L('Spielzeit {0}.', clock(g.time)); }
  else if (g.wave) { $('endText').textContent = won ? L('Das Siegel hält. {0} Wellen der Brood abgewehrt, Spielzeit {1}.', g.wave.n, clock(g.time)) : L('Das Siegel ist gefallen nach {0} Wellen. Die Brood strömt in den Kessel.', g.wave.cleared); }
  if (won) rateWin();
  const st = $('endStats'); st.innerHTML = '<span></span><b>' + L('Abschüsse') + '</b><b>' + L('Verluste') + '</b>' + g.players.filter(p => !p.neutral).map(p => '<span style="color:' + pcolor(p) + '">' + esc(pname(p.id)) + '</span><span>' + p.stats.kills + ' / ' + p.stats.razed + '</span><span>' + p.stats.lost + ' / ' + p.stats.bLost + '</span>').join('');
  setText('eAgain', L(UI.kind === 'mp' ? 'Zur Lobby' : 'Noch einmal'));
  setTimeout(() => { $('end').hidden = false; MUS.sting(won ? 'win' : 'lose'); SND.play(won ? 'win' : 'lose'); clearSave(); VOX.say(won ? 'win' : 'lose', won ? 'Sieg! Das Feld gehört uns' : 'Niederlage. Unsere Flotte ist geschlagen', { prio: 5, wait: 1.2 }); }, won ? 1200 : 1800);
  cardSet(won, { sub: L(P.F.name) + ' · ' + (g.wave ? L('{0} Wellen überlebt', g.wave.cleared) : pname(UI.me)) });   /* Fassung 39: Siegkarte */
}
function setPaused(p, remote) {
  if (UI.attract || UI.endShown) return;
  const mp = UI.kind === 'mp' && NET.live;
  if (mp && !remote) mpSend({ k: 'pz', on: !!p });
  UI.paused = p;
  $('pause').hidden = !p;
  if (!p) { $('settings').hidden = true; $('help').hidden = true; inputReset(); }
  else if (mp) { $('pNote').hidden = false; $('pNote').textContent = remote ? L('Dein Mitspieler hat pausiert. »Weiter« setzt auf beiden Geräten fort.') : L('Die Pause gilt auch für deinen Mitspieler.'); if (remote) SND.play('click'); }
  else { const ok = saveNow(); $('pNote').hidden = false; $('pNote').textContent = ok ? L('Gespeichert. Im Hauptmenü geht es mit »Fortsetzen« weiter.') : L('Speichern ist hier nicht möglich.'); }
  if (p) { misPauseLog(); if (mp) $('pSaveRow').hidden = true; else pauseSlots(); }
  setText('pQuit', L(mp ? 'Gefecht verlassen' : UI.kind === 'mis' ? 'Kampagne' : UI.kind === 'cq' ? 'Rückzug' : 'Hauptmenü'));
}
/* Einstellungen */
function loadPrefs() {
  let d = {};
  try { d = JSON.parse(localStorage.getItem('ra.prefs') || '{}') || {}; Object.assign(SET, d.set || {}); Object.assign(MENU, d.menu || {}); } catch (e) { /* keine Einstellungen */ }
  if (!d.set || !langOk(d.set.lang)) SET.lang = langDefault();
  /* Erststart: Gegner auf »Leicht«, damit die ersten Partien gewinnbar sind (umstellbar im Gefechtsmenü) */
  if(typeof matchMedia==='function'&&matchMedia('(prefers-reduced-motion: reduce)').matches){
    if(d.set?.booms===undefined)SET.booms=false;
    if(d.set?.shake===undefined)SET.shake=false;
  }
  if (!d.menu) { MENU.lvl = 1; MENU.allyLvl = 1; }
  /* Grafik: Vorgabe 3D; Prüfläufe (Playwright) laufen in 2D, 3D prüft tools/game3d.js mit eigener Einstellung */
  if (!d.set || (d.set.gfx !== '2d' && d.set.gfx !== '3d')) { let wd = false; try { wd = !!navigator.webdriver; } catch (e) { /* kein Browser */ } SET.gfx = wd ? '2d' : gfxGuess(); }
  if (!d.set || (d.set.pwr !== 'save' && d.set.pwr !== 'auto')) SET.pwr = 'auto';
}
/* Erststart: schwache Geräte (wenig Speicher oder Kerne) beginnen in 2D; der Leistungswächter (main.js) korrigiert später */
/* Fassung 23: 3D ist Standard, nur ohne WebGL 2D; ruckelt es im Gefecht, schlägt perfWatch (main.js) 2D vor */
function gfxGuess() { try { const c = document.createElement('canvas'); if (!(c.getContext('webgl2') || c.getContext('webgl'))) return '2d'; } catch (e) { return '2d'; } return '3d'; }
function savePrefs() { try { localStorage.setItem('ra.prefs', JSON.stringify({ set: SET, menu: MENU })); } catch (e) { /* Speicher gesperrt */ } }
/* Fassung 25: erweiterte Grafik-Einstellungen → Renderer (Schatten bleiben aus: im All ohne Boden kaum sichtbar) */
function gfxOpts() {
  return { lod: SET.lod || 'auto', bloom: SET.bloom || 'auto', halos: SET.halos !== false, trails: SET.trails !== false, booms: SET.booms !== false, hold: !!SET.hold, shake: SET.shake !== false, dust: SET.dust !== false && !UI.photo,
    shadows: false };
}
function syncGfxMode() {
  for (const id of ['sBloom', 'sLod', 'sDust']) {
    const row = $(id)?.closest('.row');
    if (row) row.hidden = !R.mode3d;
  }
  const buttons = $('sGfx').children;
  if (buttons.length === 2) {
    buttons[0].classList.toggle('on', R.mode3d);
    buttons[1].classList.toggle('on', !R.mode3d);
  }
}
function applySet() {
  SND.setVol(SET.vol / 100); MUS.setVol(SET.mus / 100);
  document.documentElement.style.setProperty('--ui', (15 * SET.scale) + 'px');
  UI.speed = SET.speed; UI.showAll = SET.bars === 'all';
  R.qScale = SET.qual === 'low' ? 0.6 : 1; R.detail = SET.qual === 'low' ? 1 : SET.qual === 'ultra' ? 3 : 2;
  fxTier56(R.detail);
  const fb = document.getElementById('fpsBox'); if (fb) fb.hidden = !SET.fps;
  if (R.cv) {
    R.setMode(SET.gfx || '3d');
    SET.gfx3dFailed = SET.gfx === '3d' && !R.mode3d;
    if (R.mode3d) {
      try { RA3D.setDetail(R.detail); if (RA3D.setGfx) RA3D.setGfx(gfxOpts()); }
      catch (err) { R.fallback3d(err); }
    }
    R.resize();
    syncGfxMode();
  }
  if (typeof layout === 'function') layout();
}
function segInit(id, opts, get, set) {
  const el = $(id); el.textContent = '';
  for (const [v, txt, sub, cls] of opts) { const b = document.createElement('button'); b.textContent = L(txt); if (sub) { const sm = document.createElement('small'); sm.textContent = sub; b.appendChild(sm); } b.className = (get() === v ? 'on' : '') + (cls ? ' ' + cls : ''); b.addEventListener('click', () => { set(v); SND.play('click'); segInit(id, opts, get, set); }); el.appendChild(b); }
}
function initSettings() {
  const vol = $('sVol'), mus = $('sMus');
  vol.value = SET.vol; mus.value = SET.mus; setText('sVolV', SET.vol + ' %'); setText('sMusV', SET.mus + ' %');
  vol.addEventListener('input', () => { SET.vol = +vol.value; setText('sVolV', SET.vol + ' %'); applySet(); savePrefs(); SND.play('click'); });
  mus.addEventListener('input', () => { SET.mus = +mus.value; setText('sMusV', SET.mus + ' %'); applySet(); savePrefs(); });
  const seg = () => {
    segInit('sScale', [[0.9, 'Klein'], [1, 'Normal'], [1.15, 'Groß'], [1.3, 'Sehr groß']], () => SET.scale, v => { SET.scale = v; applySet(); savePrefs(); });
    segInit('sSpeed', [[0.75, 'Langsam'], [1, 'Normal'], [1.5, 'Schnell'], [2, 'Sehr schnell']], () => SET.speed, v => { SET.speed = v; applySet(); savePrefs(); });
    segInit('sBars', [['auto', 'Bei Schaden'], ['all', 'Immer']], () => SET.bars, v => { SET.bars = v; applySet(); savePrefs(); });
    segInit('sVoice', [[true, 'An'], [false, 'Aus']], () => SET.voice !== false, v => { SET.voice = v; savePrefs(); if (v) VOX.test(); else VOX.stop(); });   /* Runde 18 */
    segInit('sBarks', [[true, 'An'], [false, 'Aus']], () => SET.barks !== false, v => { SET.barks = v; savePrefs(); if (v) { VOX.bT = 0; VOX.bark('select', selShips && UI.g ? selShips() : []); } });   /* Fassung 39 */
    if (typeof remSeg === 'function') remSeg();   /* Fassung 39: Erinnerung (nur App) */
    segInit('sGfx', [['3d', '3D'], ['2d', '2D']], () => R.mode3d ? '3d' : '2d', v => { R.failed3d = false; SET.gfx = v; SET.gfxUser = true; applySet(); savePrefs(); if (v === '3d' && !R.mode3d) toast(L('3D ist auf diesem Gerät nicht verfügbar – es bleibt bei 2D.'), 'warn', 4000); });
    segInit('sQual', [['ultra', 'Ultra', L('starke Geräte')], ['auto', 'Hoch'], ['low', 'Sparsam']], () => SET.qual, v => { SET.qual = v; applySet(); savePrefs(); if (v === 'ultra') { const gi = R.mode3d && RA3D.gpu ? RA3D.gpu() : null; toast(gi && gi.low ? L('Diese Grafikkarte ist für Ultra zu schwach – empfohlen ist Hoch.') : L('Ultra: volle Auflösung, feinere Modelle und mehr Effekte – braucht mehr Akku. Fällt bei zu wenig Bildrate selbst auf Hoch zurück.'), gi && gi.low ? 'bad' : ''); } });
    /* Fassung 25: erweiterte Grafik */
    const gs = (id, opts, key, def) => segInit(id, opts, () => SET[key] === undefined ? def : SET[key], v => { SET[key] = v; applySet(); savePrefs(); });
    gs('sLod', [['full', 'Voll'], ['auto', 'Auto'], ['lo', 'Sparsam']], 'lod', 'auto');
    gs('sBloom', [['auto', 'Auto'], ['on', 'An'], ['off', 'Aus']], 'bloom', 'auto');
    gs('sHalo', [[true, 'An'], [false, 'Aus']], 'halos', true);
    gs('sTrail', [[true, 'An'], [false, 'Aus']], 'trails', true);
    gs('sBoom', [[true, 'Groß'], [false, 'Einfach']], 'booms', true);
    gs('sDust', [[true, 'An'], [false, 'Aus']], 'dust', true);   /* Fassung 38 */
    gs('sHold', [[false, 'Automatisch'], [true, 'Halten']], 'hold', false);
    segInit('sFps', [[false, 'Aus'], [true, 'Bildrate'], ['perf', 'Leistung']], () => SET.fps === 'perf' ? 'perf' : !!SET.fps, v => { SET.fps = v; applySet(); savePrefs(); });   /* Fassung 35: dritte Stufe mit Rechenzeiten */   /* Fassung 24: Bildratenanzeige */
    segInit('sHints', [[false, 'Aus'], [true, 'An'], ['again', 'Neu zeigen']], () => SET.hints !== false, v => { if (v === 'again') { SET.seenTips = {}; SET.hints = true; toast(L('Hinweise werden wieder gezeigt')); } else SET.hints = v; savePrefs(); });
    segInit('sPwr', [['auto', 'Flüssig'], ['save', 'Akku sparen']], () => SET.pwr, v => { SET.pwr = v; savePrefs(); });
    /* Fassung 37: Kamera mit Schwung (Wischen gleitet aus, Mausrad zoomt weich) und Bildschirmwackeln abschaltbar */
    segInit('sGlide', [[true, 'Mit Schwung'], [false, 'Direkt']], () => SET.glide !== false, v => { SET.glide = v; UI.glide = null; UI.zq = null; savePrefs(); });
    segInit('sShake', [[true, 'An'], [false, 'Aus']], () => SET.shake !== false, v => { SET.shake = v; applySet(); savePrefs(); });
    segInit('sCine', [[true, 'An'], [false, 'Aus']], () => SET.cine !== false, v => { SET.cine = v; savePrefs(); if (!v && typeof cineStop === 'function') cineStop(); });   /* Fassung 40 */
    segInit('sCb', [[false, 'Aus'], [true, 'An']], () => !!SET.cb, v => { SET.cb = v; savePrefs(); if (R.drawMini) try { R.drawMini(); } catch (e) { /* nichts */ } });
    segInit('sVib', [[true, 'An'], [false, 'Aus']], () => SET.vib !== false, v => { SET.vib = v; savePrefs(); if (v) buzz(40); });
    segInit('sDmg', [[true, 'An'], [false, 'Aus']], () => SET.dmgIcons !== false, v => { SET.dmgIcons = v; savePrefs(); });   /* Fassung 22: Schadenssymbole */
    langPick('sLang', () => seg());
    /* Fassung 22: Spielhilfen (play.js) */
    segInit('sGrally', [[true, 'An'], [false, 'Aus']], () => !!SET.grally, v => { SET.grally = v; savePrefs(); plGrallySync(true); });
    segInit('sApause', [[true, 'An'], [false, 'Aus']], () => SET.apause !== false, v => { SET.apause = v; savePrefs(); if (!v) plSetAP(false); plQpUpdate(); });
    segInit('sSlowmo', [[true, 'An'], [false, 'Aus']], () => !!SET.slowmo, v => { SET.slowmo = v; savePrefs(); });
  };
  seg();
  $('sClose').addEventListener('click', closeSettings);
  $('mSettings').addEventListener('click', () => { seg(); $('settings').hidden = false; SND.play('click'); });
  $('pSettings').addEventListener('click', () => { seg(); $('settings').hidden = false; SND.play('click'); });
}
/* nach dem Sprachwechsel: alles neu beschriften, was gerade zu sehen ist */
function langRefresh() {
  menuRender();
  if (UI.mPage === 'setup') setupRender();
  if (UI.mPage === 'camp') campRender();
  if (MISUI.brief && !$('brief').hidden) openBrief(MISUI.brief);
  if (UI.cqOpen) { if (CQS.C && !$('cqMapPane').hidden) cqPanel(); else if (!$('cqSetup').hidden) cqShowSetup(); }
  if (UI.g && !UI.attract) { hudCmds(true); hudBuild(true); hudSel(); MISUI.gh = ''; misUiHud(); if (UI.paused) setPaused(true); }
  applyLang();
}
function closeSettings() { $('settings').hidden = true; SND.play('click'); }
/* Aufstellung im Hauptmenü */
/* Sprachwahl ganz oben im Hauptmenü (dieselbe Einstellung wie unter Einstellungen) */
function homeLang() { if (!$('homeLang')) return; langPick('homeLang'); }
/* Sprachwahl als Auswahlliste (sieben Sprachen passen nicht in eine Knopfleiste) */
function langPick(id, after) {
  const el = $(id); el.textContent = ''; el.classList.add('langPick');
  const sel = document.createElement('select'); sel.setAttribute('aria-label', 'Sprache · Language'); sel.setAttribute('data-nol', '');
  for (const [v, txt] of LANG_LIST) { if (!langOk(v)) continue; const o = document.createElement('option'); o.value = v; o.textContent = txt; sel.appendChild(o); }
  sel.value = SET.lang;
  sel.addEventListener('change', () => { SET.lang = sel.value; savePrefs(); setLang(sel.value); langRefresh(); if (after) after(); });
  el.appendChild(sel);
}
function menuPage(p) { UI.mPage = p; $('pHome').hidden = p !== 'home'; $('setup').hidden = p !== 'setup'; $('pCamp').hidden = p !== 'camp'; $('pSort').hidden = p !== 'sort'; if (p !== 'camp' && p !== 'sort') closeBrief(); if (p === 'setup') setupRender(); if (p === 'camp') campRender(); if (p === 'sort') sortRender(); if (p === 'home') dailyRender(); }
/* Startplatz-Reihenfolge je Spieler: Platz 0 (du) auf MENU.myStart, falls gesetzt; sonst Zufall bei Spielstart */
function startOrder(np) {
  /* automatisierte Tests (webdriver): fester Platz 1, damit Abläufe reproduzierbar bleiben */
  const auto = typeof navigator !== 'undefined' && navigator.webdriver && MENU.myStart === undefined;
  let mine = MENU.myStart >= 0 && MENU.myStart < np ? MENU.myStart : auto ? 0 : (Math.random() * np) | 0;
  const rest = []; for (let k = 0; k < np; k++) if (k !== mine) rest.push(k);
  return [mine].concat(rest);
}
/* Farben der Startplätze in der Vorschau: bei gewähltem Platz die tatsächliche Verteilung, sonst der Reihe nach */
function previewCols(pm) {
  const list = slotPlayers(), cols = list.map(q => q.color || FACTIONS[q.faction === 'random' ? 'guardian' : q.faction].team);
  if (!(MENU.myStart >= 0 && MENU.myStart < list.length)) return cols;
  const order = startOrder(list.length), out = []; order.forEach((si, i) => { out[si] = cols[i]; }); return out;
}
function startPick(ev) {
  const pm = UI.prevMap, cv = $('mapPrev'); if (!pm || MENU.mode !== 'skirmish') return;
  const r = cv.getBoundingClientRect(), px = (ev.clientX - r.left) * cv.width / r.width, py = (ev.clientY - r.top) * cv.height / r.height;
  const i = mapStartAt(cv, pm, px, py, 28); if (i < 0 || i >= slotPlayers().length) return;
  MENU.myStart = MENU.myStart === i ? -1 : i; savePrefs(); SND.play('click'); setupRender();
}
function setupRender() {
  segInit('modeSeg', [['skirmish', 'Gefecht'], ['survival', 'Rift Survival'], ['quarantine', 'Quarantine Line']], () => MENU.mode, v => { MENU.mode = v; savePrefs(); setupRender(); });
  const wv = MENU.mode !== 'skirmish';
  $('rowMap').hidden = wv; $('rowAllies').hidden = MENU.mode !== 'quarantine';
  setText('setupTitle', L(MENU.mode === 'survival' ? 'Rift Survival' : MENU.mode === 'quarantine' ? 'Quarantine Line' : 'Gefecht'));
  segInit('alliesSeg', [[0, '0'], [1, '1'], [2, '2'], [3, '3']], () => MENU.allies, v => { MENU.allies = v; savePrefs(); setupRender(); });
  segInit('allyLvlSeg', [[1, 'Leicht'], [2, 'Mittel'], [3, 'Schwer']], () => MENU.allyLvl, v => { MENU.allyLvl = v; savePrefs(); });
  const fc = $('facCards'); fc.textContent = '';
  for (const f of PLAYABLE) { const F = FACTIONS[f], c = document.createElement('button'); c.className = 'card' + (MENU.faction === f ? ' on' : ''); c.style.setProperty('--fc', F.team); c.innerHTML = '<h4 style="color:' + F.team + '">' + esc(F.name) + '</h4><p>' + esc(L(F.desc)) + '</p>'; c.addEventListener('click', () => { MENU.faction = f; savePrefs(); SND.play('click'); setupRender(); }); fc.appendChild(c); }
  slotsFix();
  const np = slotPlayers().length, mapId = mapFor(MENU.map, np);
  $('rowSize').hidden = wv || !!MAPS[mapId].layout; $('rowSlots').hidden = wv; $('slotNote').hidden = wv;   /* KARTENEDITOR: eigene Karten ohne Größenwahl */
  /* Karten mit Spielerzahl; Karten, die für die aktuelle Zahl nicht ausgelegt sind, erscheinen gedimmt */
  const npTxt = a => a.every((v, i) => !i || v === a[i - 1] + 1) && a.length > 1 ? a[0] + '–' + a[a.length - 1] : a.join('/');
  /* KARTENEDITOR: eigene Karten (editor.js) hinter den eingebauten */
  segInit('mapSeg', MAP_ORDER.concat(edMapIds()).map(k => [k, MAPS[k].name, npTxt(MAPS[k].np), MAPS[k].np.indexOf(np) < 0 ? 'na' : '']), () => MENU.map, v => { MENU.map = v; savePrefs(); setupRender(); });
  segInit('sizeSeg', [['small', 'Klein'], ['normal', 'Mittel'], ['large', 'Groß']], () => MENU.size || 'normal', v => { MENU.size = v; savePrefs(); setupRender(); });
  if (MENU.mode === 'skirmish') { const n = slotPlayers().length; setText('startNote', MENU.myStart >= 0 && MENU.myStart < n ? L('Dein Startplatz: {0}. Erneut antippen für Zufall.', MENU.myStart + 1) : L('Startplatz: Zufall. Tippe in der Vorschau auf einen Startplatz, um ihn zu wählen.')); } else setText('startNote', '');
  segInit('paceSeg', [['tactical', 'Taktisch'], ['normal', 'Normal'], ['fast', 'Schnell']], () => MENU.pace || 'tactical', v => { MENU.pace = v; savePrefs(); toast(L(v === 'tactical' ? 'Taktisch: lange Gefechte, Zeit für Rückzug, Flanken und Subsysteme' : v === 'normal' ? 'Normal: Gefechte etwa halb so lang wie Taktisch' : 'Schnell: Schiffe fallen in Sekunden')); });
  segInit('resSeg', [['low', 'Knapp'], ['normal', 'Normal'], ['rich', 'Reich']], () => MENU.res, v => { MENU.res = v; savePrefs(); });
  terrSetup(mapId);   /* Fassung 22: Wandernde Gefahren, Zufallskarte neu würfeln */
  slotsRender();
  setText('slotNote', (mapId !== MENU.map ? L('{0} ist für {1} Spieler nicht ausgelegt – es wird {2} gespielt.', L(MAPS[MENU.map].name), np, L(MAPS[mapId].name)) + ' ' : '') + L('Tippen wechselt Fraktion, Stärke und Team. Gleiches Team = Verbündete; »–« spielt für sich.'));
  if (MENU.mode === 'survival') setText('mapDesc', L('Allein gegen endlose Wellen der Brood. Nach jeder Welle eine von drei Belohnungen, alle fünf Wellen ein Leviathan. Rekord mit {0}: Welle {1}.', L(FACTIONS[MENU.faction].name), bestWave(MENU.faction)));
  else if (MENU.mode === 'quarantine') setText('mapDesc', L('Gemeinsam das Siegel in der Kartenmitte halten: 20 Wellen der Brood aus immer mehr Rissen, alle fünf ein Leviathan, zuletzt die Matriarch. Fällt das Siegel, haben alle verloren.'));
  else { const pm0 = generateMap(mapId, np, 7, MENU.size, undefined, randSeedMenu()); setText('mapDesc', L(MAPS[mapId].desc) + ' · ' + L('{0} Spieler', np) + ' · ' + pm0.w + ' × ' + pm0.h); }
  /* Kartenvorschau: Layout der gewählten Karte (Gefecht) bzw. der Wellenkarte, Startplätze in den Spielerfarben */
  const pm = MENU.mode === 'skirmish' ? generateMap(mapId, np, 7, MENU.size, undefined, randSeedMenu()) : MENU.mode === 'quarantine' ? generateMap('quarantine', MENU.allies + 1, 7) : null;
  $('rowPrev').hidden = !pm; $('mapLegend').hidden = !pm;
  UI.prevMap = pm;
  if (!UI.prevPickOn) { $('mapPrev').addEventListener('click', startPick); UI.prevPickOn = 1; }
  if (pm) { const cv = $('mapPrev'), side = Math.round(360 * Math.min(1, pm.w / pm.h)), tall = Math.round(360 * Math.min(1, pm.h / pm.w)); cv.width = side; cv.height = tall; cv.style.aspectRatio = side + ' / ' + tall; mapLayout(cv, pm, { haz: MENU.mode === 'skirmish' && hazOn(mapId, MENU.haz), mine: MENU.mode === 'skirmish' && MENU.myStart >= 0 && MENU.myStart < pm.starts.length ? MENU.myStart : -1, starts: MENU.mode === 'skirmish' ? previewCols(pm) : [FACTIONS[MENU.faction].team] }); setText('mapLegend', mapLegend(pm)); }
}
/* ---------- Spielerplätze im Gefecht: Platz 0 bist du, bis zu sieben KI-Plätze mit Fraktion (oder Zufall), Stärke und Team ---------- */
const SLOT_FACS = ['random'].concat(PLAYABLE);
const SLOT_COLS = ['#4fa3ff', '#ff6a3d', '#f2c14e', '#c9a0ff', '#5ddc8a', '#ff7bd1', '#4fe3e3', '#f4f1e6'];
function slotsFix() {
  if (!Array.isArray(MENU.slots) || MENU.slots.length !== 7) MENU.slots = [{ f: MENU.oppF && MENU.oppF !== 'random' && PLAYABLE.indexOf(MENU.oppF) >= 0 ? MENU.oppF : 'random', lvl: MENU.lvl || 2, team: 0 }].concat(Array.from({ length: 6 }, () => ({ f: 'off', lvl: 2, team: 0 })));
  if (!MENU.slots.some(q => q.f !== 'off')) MENU.slots[0].f = 'random';
  if (MENU.team === undefined) MENU.team = 0;
}
/* Spielerliste aus den Plätzen: Fraktion »random« wird erst beim Start gezogen; Farben: Fraktionsfarbe, solange jede Fraktion
   nur einmal vorkommt, sonst feste Platzfarben */
function slotPlayers() {
  const list = [{ faction: MENU.faction, human: true, team: MENU.team, slot: 0 }];
  /* Fassung 41: Persönlichkeit je KI-Platz; »Zufall« wird hier gezogen und steht damit in den Optionen (Wiederholung, Mehrspieler) */
  MENU.slots.forEach((q, i) => { if (q.f !== 'off') list.push({ faction: q.f, ai: q.lvl, team: q.team, slot: i + 1, pers: q.pers && q.pers !== 'random' && AI_PERS[q.pers] ? q.pers : AI_PERS_IDS[(Math.random() * AI_PERS_IDS.length) | 0] }); });
  const facs = list.map(q => q.faction), dup = list.length > 4 || facs.some((f, i) => f === 'random' || facs.indexOf(f) !== i);
  list.forEach((q, i) => { if (dup) q.color = SLOT_COLS[i]; });
  return list;
}
function slotsRender() {
  const box = $('slots'); box.textContent = '';
  const facName = f => f === 'random' ? L('Zufall') : f === 'off' ? L('Aus') : FACTIONS[f].name.replace('The ', '').replace('Martian ', '').replace('Golden ', '');
  const teamName = t => t ? L('Team') + ' ' + t : '–';
  const row = (who, me) => { const el = document.createElement('div'); el.className = 'slot'; const w = document.createElement('button'); w.textContent = who; w.className = me ? 'me' : ''; w.disabled = true; el.appendChild(w); return el; };
  const btn = (el, cls, txt, fn) => { const b = document.createElement('button'); b.className = cls; b.textContent = txt; b.addEventListener('click', () => { fn(); SND.play('click'); savePrefs(); setupRender(); }); el.appendChild(b); return b; };
  const r0 = row(L('Du'), true); btn(r0, 'fac', facName(MENU.faction), () => {}).disabled = true; btn(r0, 'tm', teamName(MENU.team), () => { MENU.team = (MENU.team + 1) % 5; }); box.appendChild(r0);
  MENU.slots.forEach((q, i) => {
    const el = row(L('KI') + ' ' + (i + 1)); if (q.f === 'off') el.classList.add('off');
    btn(el, 'fac', facName(q.f), () => { const order = ['off'].concat(SLOT_FACS); q.f = order[(order.indexOf(q.f) + 1) % order.length]; });
    if (q.f !== 'off') { btn(el, 'lvl', L(['', 'Leicht', 'Mittel', 'Schwer'][q.lvl]), () => { q.lvl = q.lvl % 3 + 1; });
      const po = ['random'].concat(AI_PERS_IDS), pb = btn(el, 'prs', q.pers && AI_PERS[q.pers] ? '✦ ' + L(AI_PERS[q.pers].short) : '✦ ' + L('Zufall'), () => { q.pers = po[(po.indexOf(q.pers || 'random') + 1) % po.length]; }); pb.title = q.pers && AI_PERS[q.pers] ? L(AI_PERS[q.pers].desc) : L('Die KI bekommt einen zufälligen Charakter');   /* Fassung 41 */
      btn(el, 'tm', teamName(q.team), () => { q.team = (q.team + 1) % 5; }); }
    box.appendChild(el);
  });
}
function bestWave(f) { try { const d = JSON.parse(localStorage.getItem('ra.best') || '{}'); return d[f] || 0; } catch (e) { return 0; } }
function setBestWave(f, n) { try { const d = JSON.parse(localStorage.getItem('ra.best') || '{}'); if (n > (d[f] || 0)) { d[f] = n; localStorage.setItem('ra.best', JSON.stringify(d)); return true; } } catch (e) { /* Speicher gesperrt */ } return false; }
/* Belohnungskarten nach einer Welle: derselbe Kartendialog wie Doktrin und Archiv */
function openReward() {
  const P = UI.P;
  if (!P || !P.rewardAsk || !P.rewardOpts || !$('doctrine').hidden) return;
  $('docIntro').textContent = L('Welle {0} abgewehrt. Wähle eine Belohnung.', UI.g.wave.cleared);
  document.querySelector('#doctrine h2').textContent = L('Belohnung');
  const box = $('docCards'); box.textContent = '';
  UI.docPick = null; $('docConfirm').hidden = true; UI.rewardMode = true;
  for (const id of P.rewardOpts) {
    const d = REWARDS.find(r => r.id === id), el = document.createElement('div'); el.className = 'dcard';
    const n = (P.rewards || []).filter(x => x === id).length;
    el.innerHTML = '<h4><span>' + esc(L(d.name)) + '</span><small>' + (n ? n + '×' : L('Neu')) + '</small></h4><p>' + esc(L(d.desc)) + '</p>';
    el.addEventListener('click', () => { UI.docPick = id; box.querySelectorAll('.dcard').forEach(x => x.classList.toggle('on', x === el)); const c = $('docConfirm'); c.hidden = false; c.textContent = L('{0} nehmen', L(d.name)); SND.play('click'); });
    box.appendChild(el);
  }
  $('docLater').hidden = true;
  $('doctrine').hidden = false; UI.slow = UI.kind !== 'mp';
}
/* Lade-Fenster: automatische Sicherung und drei Plätze mit Karte, Fraktion, Spielzeit und Datum */
function slotLine(d) {
  if (!d) return { t: L('Leer'), s: '' };
  const m = d.meta || {}, F = FACTIONS[m.fac], mins = Math.floor((m.t || 0) / 60), MIN = ' min' + ' · ', date = new Date(m.date || (d.ui && d.ui.t) || Date.now());
  const kind = { skirmish: 'Gefecht', sandbox: 'Übungsplatz', waves: 'Wellen', mis: 'Kampagne', cq: 'Conquest' }[m.kind || (d.ui && d.ui.kind)] || 'Gefecht';
  return { t: (m.map ? L(m.map) : L(kind)) + (F ? ' · ' + L(F.name) : ''), s: L(kind) + ' · ' + mins + MIN + date.toLocaleDateString(I18N.lang === 'de' ? 'de-AT' : langLoc()) + ' ' + date.toLocaleTimeString(I18N.lang === 'de' ? 'de-AT' : langLoc(), { hour: '2-digit', minute: '2-digit' }) };
}
function openLoad() {
  const box = $('loadList'); box.textContent = '';
  const add = (title, d, onLoad, onDel) => {
    const row = document.createElement('div'); row.className = 'slotRow' + (d ? '' : ' empty'); const ln = slotLine(d);
    row.innerHTML = '<div class="info"><b></b><small></small></div>'; row.querySelector('b').textContent = title + ' — ' + ln.t; row.querySelector('small').textContent = ln.s;
    if (d) { const b = document.createElement('button'); b.className = 'key arm'; b.textContent = L('Laden'); b.addEventListener('click', () => { $('loadWin').hidden = true; launch(onLoad); }); row.appendChild(b); const x = document.createElement('button'); x.className = 'key'; x.textContent = '✕'; x.title = L('Löschen'); x.addEventListener('click', () => { onDel(); SND.play('click'); openLoad(); menuRender(); }); row.appendChild(x); }
    box.appendChild(row);
  };
  add(L('Automatisch'), readSave(), () => continueGame(), clearSave);
  for (const n of [1, 2, 3]) add(L('Platz {0}', n), readSlot(n), () => continueGame(n), () => clearSlot(n));
  $('loadWin').hidden = false;
}
/* Pausenmenü: Speicherplätze beschriften (belegt mit Spielzeit), Zeile nur, wo Speichern geht */
function pauseSlots() {
  const okKind = UI.kind === 'skirmish' || UI.kind === 'sandbox' || UI.kind === 'waves';
  $('pSaveRow').hidden = !okKind;
  if (!okKind) return;
  for (const n of [1, 2, 3]) { const d = readSlot(n); setText('pSave' + n, L('Platz {0}', n) + (d && d.meta ? ' · ' + Math.floor((d.meta.t || 0) / 60) + ' min' : ' · ' + L('leer'))); }
}
function menuRender() {
  const d = readSave();
  $('mCont').hidden = !(d && d.game);
  homeLang();
  /* Neu hier: Hinweis auf die Ausbildung */
  const n = $('mNote');
  if (typeof CAMP !== 'undefined' && !CAMP.done.tut && !Object.keys(CAMP.done).length && (n.hidden || n.dataset.tut)) { n.dataset.tut = 1; n.hidden = false; n.innerHTML = esc(L('Neu hier?')) + ' <button class="key" id="mTut">' + esc(L('Ausbildung')) + '</button> ' + esc(L('zeigt die Bedienung in zehn Minuten.')); $('mTut').onclick = () => { SND.init(); SND.play('click'); menuPage('camp'); openBrief('tut'); }; }
  else if (n.dataset.tut) { n.hidden = true; delete n.dataset.tut; }
  menuPage(UI.mPage === 'setup' || UI.mPage === 'camp' ? UI.mPage : 'home');
}
function initHudStatic() {
  bindHold($('bPause'), () => setPaused(!UI.paused), null);
  bindHold($('bRange'), toggleRange, () => '<h4>' + L('Reichweiten') + '</h4><p>' + L('Zeigt Reichweite und Schussfeld der gewählten Schiffe.') + '</p>');
  document.querySelectorAll('.grp').forEach(el => bindHold(el, () => grpSelect(+el.dataset.g), null, () => grpAssign(+el.dataset.g)));
  $('pResume').addEventListener('click', () => setPaused(false));
  $('pHelp').addEventListener('click', () => { $('help').hidden = false; });
  $('mHelp').addEventListener('click', () => { $('help').hidden = false; SND.play('click'); });
  $('helpClose').addEventListener('click', () => { $('help').hidden = true; SND.play('click'); });
  $('docLater').addEventListener('click', () => { closeDoctrine(); toast(L('Die Doktrin wählst du später über die Kommandobasis'), '', 3000); SND.play('click'); });
  $('docConfirm').addEventListener('click', confirmDoctrine);
}

// Schnellwahl über langen Druck. Ein einzelner Tipp auf die Formation bleibt ein Wechsel.
function menu61(title, rows) {
  closeMenu61();
  const g=UI.g, dlg=document.createElement('div');
  dlg.id='nav61'; dlg.setAttribute('role','dialog'); dlg.setAttribute('aria-label',title);
  dlg.style.cssText='position:fixed;z-index:2000;left:50%;bottom:max(15px,env(safe-area-inset-bottom));transform:translateX(-50%);box-sizing:border-box;width:min(410px,94vw);max-height:80vh;overflow-y:auto;overscroll-behavior:contain;touch-action:pan-y;padding:10px;border:1px solid #477394;border-radius:14px;background:#0a1425fa;box-shadow:0 10px 60px #000b;color:#eff8ff;text-align:left';
  const btn=(name,fn,active)=>{
    const b=document.createElement('button'); b.type='button'; b.textContent=name;
    b.style.cssText='font-size:14px;min-height:43px;width:100%;margin:2px 0;padding:8px 11px;text-align:left;white-space:normal;line-height:1.35;border:1px solid #365372;border-radius:8px;background:'+(active?'#185450':'#172943')+';color:#eafaff';
    b.onclick=()=>{ closeMenu61(); if(g===UI.g&&!UI.attract&&!g.over&&!UI.paused)fn(); };
    dlg.append(b);return b;
  };
  const top=btn('×    '+title,()=>{});top.style.fontWeight='700';top.style.color='#92e8ff';
  for(const row of rows)btn(...row);
  const outside=e=>{if(!dlg.contains(e.target))closeMenu61()};
  const escKey=e=>{if(e.key==='Escape'){e.preventDefault();e.stopPropagation();closeMenu61()}};
  dlg.remove61=()=>{document.removeEventListener('pointerdown',outside,true);document.removeEventListener('keydown',escKey,true);dlg.remove()};
  document.addEventListener('pointerdown',outside,true);document.addEventListener('keydown',escKey,true);
  document.body.append(dlg);top.focus({preventScroll:true});
}
function closeMenu61(){const el=document.getElementById('nav61');if(el)el.remove61()}
function chooseForm61(){
  menu61(L('Formation ausrichten'),Object.keys(FORMS).map(k=>[FORMS[k][0]+'   '+L(FORMS[k][2]),()=>{UI.form=k;hudCmds(true);toast(L(FORMS[k][2]))},k===UI.form]));
}
function known61(g,p,s) {
  if(!s||p<0||!g.players[p])return false;
  return !!g.players[p].explored[clamp((s.y/VIS)|0,0,g.vh-1)*g.vw+clamp((s.x/VIS)|0,0,g.vw-1)];
}
// Für Wracks braucht die Empfehlung aktuelle Sicht und einen rechtzeitig erreichbaren Weg.
// Keine Abfrage unbekannter feindlicher Mauern für die Streckenberechnung.
function salvage61(g,p,us){
  const cargo=us.filter(u=>!u.dead&&!u.derelict&&u.owner===p&&u.def.cargo&&!u.crip);
  if(!cargo.length)return null;
  let best=null,dist=Infinity;
  for(const w of g.wrecks){
    if(w.sal<=0||w.until<=g.time||!visAt(g,p,w.x,w.y))continue;
    for(const u of cargo){
      const speed=u.def.speed,limit=(w.until-g.time)*speed;
      if(hyp(w.x-u.x,w.y-u.y)>=Math.min(dist,limit))continue;
      const path=findPath(g.map,u.cls,u.x,u.y,w.x,w.y,-1);
      if(!path||!path.length)continue;
      let a=u,len=0;
      for(const b of path){len+=hyp(b.x-a.x,b.y-a.y);a=b}
      if(hyp(w.x-a.x,w.y-a.y)>12||len>=Math.min(dist,limit))continue;
      dist=len;best={w,u,dist};
    }
  }
  return best;
}
function gatePeer61(g,p,s){const e=g.byId.get(s.pair);return known61(g,p,e)?e:null}
function navOptions61(g,p,us){
  const out=[],group=us.filter(u=>u.owner===p&&!u.dead&&!u.derelict&&u.def.role!=='fighter');
  if(!group.length)return out;
  const ship=group[0],war=group.some(armed),build=group.some(u=>u.def.build),hurt=group.filter(u=>u.hull<u.hullMax);
  const byDist=s=>hyp(s.x-ship.x,s.y-ship.y);
  const add=(o,label,action,r,t)=>{out.push({o,label,action,r,t,d:byDist(o)})};
  const salv=salvage61(g,p,group);
  if(salv)add(salv.w,L('Wrack')+'  +'+Math.round(salv.w.sal)+' · '+Math.ceil(salv.w.until-g.time)+' s','salvage',45,[salv.u]);
  for(const s of g.sites){
    if(!known61(g,p,s)||s.done)continue;
    const allied=s.owner>=0&&g.tm[s.owner]===g.tm[p],focus=s.owner===p||visAt(g,p,s.x,s.y);
    if(!focus)continue;
    if(s.kind==='drydock'&&allied&&hurt.length)add(s,L('Reparaturwerft')+' · '+hurt.length+' × 2,5 %/s','repair',s.r+OP_HEAL_R,hurt);
    else if(s.kind==='relayst'&&s.owner===p&&build)add(s,L('Relaisstation')+' · '+L('Bauradius')+' '+OP_BUILD,'build',OP_BUILD,group.filter(u=>u.def.build));
    else if(s.kind==='ruin'&&!s.scanned)add(s,L(s.name)+' · '+L('Ungescannt'),'move',s.r+120,group);
    else if(war&&!allied&&(OUTPOST[s.kind]||['citadel','archive','forge','warden'].includes(s.kind)))add(s,L(s.name)+(s.kind==='refplat'?'  +4 / +2':OUTPOST[s.kind]?' · 15 s':''),'move',s.r+OP_RANGE,group);
  }
  for(const s of g.gates){
    if(!known61(g,p,s)||!(s.owner===p||visAt(g,p,s.x,s.y)))continue;
    const peer=gatePeer61(g,p,s),mode=s.state==='active'?L(({bridge:'Brücke',lock:'Sperre',lance:'Lanze'})[s.mode]):L(s.state==='dead'?'Tot':'Flackernd');
    const go=gateOpen(g,s,p);
    if(!go&&!war)continue;
    add(s,L('Sprungtor')+' · '+mode+(s.mode==='lance'?' · '+s.overload+'/3':'')+(go?' → '+(peer?Math.round(peer.x)+' / '+Math.round(peer.y):'?'):''),go?'jump':'move',s.r+180,group);
  }
  return out.sort((a,b)=>a.d-b.d||a.o.id-b.o.id);
}
function navFocus61(g,p,o,r){
  R.center(o.x,o.y);mark(o.x,o.y,'#7fe4ff');
  UI.focus61={id:o.id,x:o.x,y:o.y,r,until:g.time+6};
}
function previewRoute61(g,p,row){
  const {o,label,t,r,action}=row;
  const valid=()=>t.filter(u=>!u.dead&&!u.derelict&&u.owner===p&&g.byId.get(u.id)===u);
  const fresh=()=>navOptions61(g,p,valid()).find(a=>a.o.id===o.id&&a.action===action);
  if(!fresh()){showInfo(L('Nicht möglich'));return}
  navFocus61(g,p,o,r);
  const choices=[[action==='salvage'?L('Bergen'):action==='repair'?L('Reparieren'):action==='jump'?L('Sprungtor'):L('Fliegen'),()=>{
    const now=fresh();if(!now){showInfo(L('Nicht möglich'));return}
    const us=now.t;
    setSel(us);
    if(action==='salvage'){
      const err=issue({t:'salvage',u:ids(us),w:o.id});if(err)showInfo(L(err));else mark(o.x,o.y,'#ffd36b');
    }else if(action==='jump')orderMove(us,o.x,o.y,false);
    else{
      const a=datan2(us[0].y-o.y,us[0].x-o.x);
      orderMove(us,o.x+dcos(a)*(o.r+45),o.y+dsin(a)*(o.r+45),false);
    }
  }]];
  if(o.k===5){
    const peer=gatePeer61(g,p,o);
    if(peer)choices.push([L('Partner')+' → '+Math.round(peer.x)+' / '+Math.round(peer.y),()=>navFocus61(g,p,peer,peer.r)]);
  }
  if(o.k===4||o.k===5)choices.push([L('Details'),()=>selSite(o)]);
  menu61(label,choices);
}
function routes61(){
  const g=UI.g,p=UI.me,opts=navOptions61(g,p,selShips());
  if(!opts.length){showInfo(L('Keine bekannten Ziele'));return}
  menu61(L('Kurs'),opts.map(a=>[a.label+'   ·   '+Math.round(a.d),()=>previewRoute61(g,p,a)]));
}
function afterBattle61(g){
  if(!UI.salv61||g.time<UI.salv61||UI.paused||UI.askOpen||UI.clean||UI.photo||g.over||UI.attract||UI.me<0||UI.kind==='replay')return;
  if(g.ships.some(u=>u.owner===UI.me&&!u.dead&&u.hotT>g.time-3)){UI.salv61=g.time+3;return}
  UI.salv61=0;
  const opt=salvage61(g,UI.me,g.ships.filter(u=>u.o.t==='idle'||u.o.t==='hold'));
  if(!opt)return;
  const b=document.createElement('button'),p=UI.me;
  document.getElementById('wreck61')?.remove();
  b.id='wreck61';b.className='key';
  b.style.cssText='position:fixed;top:max(46px,10vh);left:50%;transform:translateX(-50%);z-index:30;background:#222008e8;color:#ffe194;min-height:36px;border-radius:12px;padding:4px 12px;font-size:13px;width:auto;white-space:nowrap';
  b.textContent='◇  '+L('Wrack')+' +'+Math.round(opt.w.sal)+'  →';
  b.onclick=()=>{b.remove();if(UI.g===g&&!UI.paused&&!UI.attract)previewRoute61(g,p,{o:opt.w,t:[opt.u],r:45,action:'salvage',label:L('Wrack')+' +'+Math.round(opt.w.sal)})};
  document.body.append(b);setTimeout(()=>b.remove(),5500);
}
