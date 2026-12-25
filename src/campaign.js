/* ===== campaign.js ===== */
'use strict';
/* =====================================================================
   KAMPAGNE (Oberfläche) – Kampagnenseite im Hauptmenü, Einsatzbesprechung, Titelkarte, Funk mit Porträt und Ziele
   im Gefecht, Entscheidungen, Kamerafahrten, Nachbesprechung und Fortschritt (localStorage 'ra.camp').
   Die Missionen selbst laufen deterministisch in mission.js / missions.js; hier wird nur angezeigt und befohlen.
   ===================================================================== */
const CAMP = { done: {}, ch: {}, st: {}, bt: {}, sideBest: {}, lvl: 2, fac: 'alliance', all: false, last: '' };   /* st: Sterne der Einsätze (sorties.js) */
const CAMP_KEY = 'ra.camp';
const MISUI = { brief: '', gh: '', cam: null, ask: '', fold: false, picT: 0, daily: null, best: false };
const RADIO = { q: [], cur: null, age: 0, shown: -1, log: [] };
const RADIO_CPS = 52, LVL_NAME = ['', 'Leicht', 'Normal', 'Schwer'];
/* Entscheidungen, wie die Chronik sie erzählt */
const CARRY_TXT = {
  save: { convoy: 'Haven rettete den Konvoi, die Torwache fiel.', gate: 'Haven hielt die Torwache, der Konvoi ging verloren.', both: 'Haven rettete Konvoi und Torwache.' },
  voss: { spare: 'Die Legion verschonte Ilya Voss.', kill: 'Die Legion tötete Ilya Voss.' },
  node: { lost: 'K-7 ist verloren.', live: 'Prime Facet ließ Knoten K-7 leben.', kill: 'Prime Facet löschte Knoten K-7.' },
  end: { seal: 'Die Tore wurden für immer versiegelt.', open: 'Die Tore blieben offen.' }
};
/* was eine frühere Entscheidung in dieser Mission bewirkt */
const CARRY_EFFECT = {
  a2m1: { save: { convoy: ['Der gerettete Konvoi bringt dir 1500 Eis und 800 Erz.'], gate: ['Die gehaltene Torwache schickt nach 90 Sekunden Verstärkung.'], both: ['Der gerettete Konvoi bringt dir 1500 Eis und 800 Erz.', 'Die gehaltene Torwache schickt nach 90 Sekunden Verstärkung.'] } },
  a5m1: { save: { convoy: ['Der Konvoi von Haven bringt 1500 Eis und 800 Erz.'], both: ['Der Konvoi von Haven bringt 1500 Eis und 800 Erz.'] },
    voss: { spare: ['Ilya Voss kommt mit ihrer Flotte zu Hilfe.'], kill: ['Ohne Voss schickt die Alliance niemanden.'] },
    node: { lost: ['Ohne K-7 kommen die Schwärme ohne Vorwarnung.'], live: ['K-7 markiert das Angriffsziel 15 Sekunden vor jeder Welle.'], kill: ['Ohne K-7 kommen die Schwärme ohne Vorwarnung.'] } }
};
/* Akte und Bonus: beste gemeinsame Ausbeute eines Sieges, bei Gleichstand die höhere Stufe.
   Altdaten ohne Aufzeichnung bleiben leer. Die Sterne messen weiterhin den Schwierigkeitsgrad. */
function campOptional(id) {
  return CAMP_ORDER.includes(id) ? MISSIONS[id].goals.filter(d => d.side) : [];
}
function campBestText(id) {
  const r = CAMP.sideBest[id], n = campOptional(id).length;
  return n && r && Number.isInteger(r.n) && r.n >= 0 && r.n <= n && [1,2,3].includes(r.lvl)
    ? L('Nebenziele · Bestwert {0}/{1} ({2})', r.n, n, L(LVL_NAME[r.lvl])) : '';
}
function campEffects(id, choices, M) {
  const lines = [], use = CARRY_EFFECT[id] || {};
  for (const k in use) {
    const v = choices[k], effects = use[k][v];
    if (!Array.isArray(effects)) continue;
    for (const message of effects) {
      if (M && id === 'a2m1' && M.t.rf && message === use.save.gate[0]) continue;
      lines.push(L(message));
    }
  }
  if (M && id === 'a5m1' && choices.node === 'live')
    lines.push(L('Rechtzeitig gemeldete Wellen · {0}', M.f.k7Warnings || 0));
  return lines;
}
function campLoad() { try { const d = JSON.parse(localStorage.getItem(CAMP_KEY) || '{}'); if (d && typeof d === 'object') { Object.assign(CAMP, d); CAMP.done = d.done || {}; CAMP.ch = d.ch || {}; CAMP.st = d.st || {}; CAMP.bt = d.bt || {}; CAMP.sideBest = d.sideBest && typeof d.sideBest === 'object' && !Array.isArray(d.sideBest) ? d.sideBest : {}; } } catch (e) { /* kein Fortschritt */ } }
function campSave() { try { localStorage.setItem(CAMP_KEY, JSON.stringify(CAMP)); } catch (e) { /* Speicher gesperrt */ } }
function campUnlocked(id) { if (CAMP.all) return true; const A0 = campAct(id); if (A0 && A0.free) return true; const i = CAMP_ORDER.indexOf(id); return i <= 0 || !!CAMP.done[CAMP_ORDER[i - 1]]; }
function isSortie(id) { const A = id && campAct(id); return !!(A && A.sortie); }
function campNext(id) { if (isSortie(id)) { const i = SORTIES.indexOf(id); return i < SORTIES.length - 1 ? SORTIES[i + 1] : ''; } if (id === 'tut' && !CAMP.done.flight && !CAMP.done.p1) return 'flight'; if (id === 'flight' || id === 'tut') return CAMP.done.p1 ? '' : 'p1'; const i = CAMP_ORDER.indexOf(id); return i >= 0 && i < CAMP_ORDER.length - 1 ? CAMP_ORDER[i + 1] : ''; }
function campAct(id) { return CAMPAIGN.find(a => a.ms.indexOf(id) >= 0); }
function misLabel(id) {
  const A = campAct(id);
  if (!A) return '';
  if (A.id === 'p') return L('Prolog');
  if (A.id === 't') return id === 'tut' || id === 'flight' ? L('Ausbildung') : L('Chronik');
  if (A.id === 'b') return A.ms.length > 1 ? L('Bonus {0}', A.ms.indexOf(id) + 1) : L('Bonus');
  if (A.sortie) return L('Einsatz {0}', A.ms.indexOf(id) + 1);
  if (A.id === 'a5') return L('Finale');
  return A.id.slice(1) + '.' + (A.ms.indexOf(id) + 1);
}
/* »Akt 1: Haven · Mission 2«, beim Prolog, Finale und Bonus nur der Aktname */
function misHead(id) { const A = campAct(id), l = misLabel(id); return L(A.name) + (/^\d/.test(l) ? ' · ' + L('Mission {0}', l) : ''); }
function actColor(A) { const F = FACTIONS[A.f]; return F ? F.team : '#ffb86b'; }

/* ------------------------------------------------------------------ Kampagnenseite */
function campRender() {
  const box = $('campActs');
  box.textContent = '';
  campPointsRender(box);
  const next = !CAMP.done.tut && !Object.keys(CAMP.done).length ? 'tut' : CAMP_ORDER.find(id => !CAMP.done[id] && campUnlocked(id));
  for (const A of CAMPAIGN) {
    if (A.sortie) continue;
    const row = document.createElement('div'), parts = A.name.split(': '), F = FACTIONS[A.f];
    row.className = 'act'; row.style.setProperty('--fc', actColor(A));
    row.innerHTML = '<h3><small>' + esc(L(parts[0])) + ' · ' + esc(F ? F.name : L('Freie Wahl')) + '</small>' + esc(L(parts[1] || parts[0])) + '</h3>';
    const ms = document.createElement('div'); ms.className = 'mis';
    for (const id of A.ms) {
      const def = MISSIONS[id], open = campUnlocked(id), done = CAMP.done[id], b = document.createElement('button');
      b.className = 'mcard' + (done ? ' done' : '') + (!open ? ' lock' : '') + (id === next ? ' next' : '');
      b.innerHTML = '<small>' + esc(misLabel(id)) + (done ? '<span class="stars" title="' + esc(L(LVL_NAME[done])) + '">' + '★'.repeat(done) + '</span>' : '') + '</small><b>' + esc(L(def.name)) + '</b>';
      const best = campBestText(id);
      if (best) b.innerHTML += '<small>◇ ' + esc(best) + '</small>';
      b.addEventListener('click', () => { if (!campUnlocked(id)) { SND.play('err'); toast(L('Erst die vorige Mission abschließen')); return; } SND.play('click'); openBrief(id); });
      ms.appendChild(b);
    }
    row.appendChild(ms);
    box.appendChild(row);
  }
  const ch = [];
  for (const k of ['save', 'voss', 'node', 'end']) if (CAMP.ch[k] && CARRY_TXT[k][CAMP.ch[k]]) ch.push(L(CARRY_TXT[k][CAMP.ch[k]]));
  const cr = $('campChron');
  cr.hidden = !ch.length;
  cr.innerHTML = ch.length ? '<b>' + L('Chronik') + ':</b> ' + ch.map(esc).join(' ') : '';
  setText('campAll', L(CAMP.all ? 'Sperren wieder an' : 'Alle freischalten'));
}
/* ------------------------------------------------------------------ Einsätze (sorties.js): Karten mit Sternen */
function sortRender() {
  const box = $('sortList'); box.textContent = '';
  let sum = 0;
  for (const id of SORTIES) {
    const def = MISSIONS[id], F = FACTIONS[def.f], st = CAMP.st[id] || 0, b = document.createElement('button');
    sum += st;
    b.className = 'scard' + (st >= 3 ? ' full' : ''); b.style.setProperty('--fc', F.team);
    b.innerHTML = '<small>' + esc(F.name) + ' · ' + esc(L('ca. {0} min', def.mins)) + (CAMP.bt[id] ? ' · ' + esc(L('Bestzeit {0}', clock(CAMP.bt[id]))) : '') + '</small><b>' + esc(L(def.name)) + '</b><span>' + esc(L(def.tease)) + '</span><i class="st">' + '★'.repeat(st) + '<u>' + '★'.repeat(3 - st) + '</u></i>';
    b.addEventListener('click', () => { SND.play('click'); openBrief(id); });
    box.appendChild(b);
  }
  setText('sortSum', L('{0} von {1} Sternen', sum, SORTIES.length * 3));
  dailyRender();
}
/* ------------------------------------------------------------------ Tageseinsatz: jeden Tag ein Einsatz mit Erschwernis; Serie in progress.js */
function dayNum() { const t = new Date(); return Math.round(Date.UTC(t.getFullYear(), t.getMonth(), t.getDate()) / 864e5); }
function sortieDaily() { const dn = dayNum(); return { day: progDay(), dn, id: SORTIES[(dn * 5) % SORTIES.length], mut: ['tough', 'lean', 'both'][(dn + Math.floor(dn / 6)) % 3] }; }
function sortieOpenDaily() { const q = sortieDaily(); if (UI.mPage !== 'sort') menuPage('sort'); MISUI.daily = q; openBrief(q.id); MISUI.daily = q; }
function dailyRender() {
  const q = sortieDaily(), d = progLoad(), def = MISSIONS[q.id], done = d.sd.day === q.day, n = progStreak();
  const t = new Date(), left = 24 - t.getHours() - (t.getMinutes() ? 1 : 0);
  const sub = esc(L(def.name)) + ' · ' + esc(L(SORTIE_MUTS[q.mut].name));
  const st = done ? '✓ ' + '★'.repeat(d.sd.stars) + '☆'.repeat(3 - d.sd.stars) : left <= 1 ? L('noch unter 1 Std.') : L('noch {0} Std.', left);
  const ser = n ? (n === 1 ? L('Serie: 1 Tag') : L('Serie: {0} Tage', n)) : '';
  for (const k of ['mDaily', 'sortDaily']) {
    const el = $(k); el.classList.toggle('done', done); el.style.setProperty('--fc', FACTIONS[def.f].team);
    el.innerHTML = '<small>' + esc(L('Tageseinsatz')) + '</small><b>' + sub + '</b><span>' + esc(st) + (ser ? ' · ' + esc(ser) : '') + '</span>';
  }
}
/* ------------------------------------------------------------------ Einsatzbesprechung */
function openBrief(id) {
  const def = MISSIONS[id], A = campAct(id), who = CHARS[def.who] || CHARS.hq;
  MISUI.brief = id;
  const win = $('brief');
  win.style.setProperty('--fc', actColor(A));
  setText('briefAct', misHead(id));
  setText('briefName', L(def.name));
  setText('briefWho', L(who.name) + (who.role ? ' · ' + L(who.role) : ''));
  $('briefText').innerHTML = def.brief.map(p => '<p>' + esc(L(p)) + '</p>').join('');
  const gl = def.goals.filter(d => !d.later);
  $('briefGoals').innerHTML = gl.map(d => '<li' + (d.side ? ' class="side"' : '') + '>' + esc(T(d.t)) + (d.side ? ' <small>(' + L('Nebenziel') + ')</small>' : '') + '</li>').join('') + (def.goals.some(d => d.later) ? '<li class="more">' + L('Weitere Ziele folgen im Einsatz.') + '</li>' : '');
  $('briefHints').innerHTML = (def.hints || []).map(h => '<li>' + esc(L(h)) + '</li>').join('');
  const fx = campEffects(id, CAMP.ch), best = campBestText(id);
  const cb = $('briefCarry'), route=campRoute61(id,CAMP.ch,CAMP.fac);
  cb.hidden = !fx.length && !best && !route && id!=='p1';
  cb.innerHTML = (fx.length ? '<b>' + L('Aus früheren Einsätzen') + '</b><br>' + fx.map(s => esc(s)).join('<br>') : '') +
    (best ? (fx.length ? '<br>' : '') + '<b>◇ ' + esc(best) + '</b>' : '');
  if (route) { const map=document.createElement('div'); map.id='campRoute'; map.innerHTML=route; cb.prepend(map); }
  if (id==='p1') {
    const practice=document.createElement('button'); practice.className='key'; practice.type='button'; practice.textContent='⋀ '+L('Flugschule');
    practice.onclick=()=>openBrief('flight'); cb.appendChild(practice);
  }
  $('briefFacRow').hidden = !def.pick;
  if (def.pick) { if (PLAYABLE.indexOf(CAMP.fac) < 0 || CAMP.fac === 'brood') CAMP.fac = 'alliance'; segInit('briefFac', PLAYABLE.filter(f => f !== 'brood').map(f => [f, FACTIONS[f].name]), () => CAMP.fac, v => { CAMP.fac = v; campSave(); const map=$('campRoute'); if (map) map.innerHTML=campRoute61(id,CAMP.ch,v); }); }
  segInit('briefLvl', [[1, 'Leicht'], [2, 'Normal'], [3, 'Schwer']], () => CAMP.lvl, v => { CAMP.lvl = v; campSave(); });
  $('briefLvl').parentElement.hidden = isSortie(id);
  if (MISUI.daily && MISUI.daily.id === id) { const mu = SORTIE_MUTS[MISUI.daily.mut]; $('briefText').insertAdjacentHTML('afterbegin', '<p class="dailyMut"><b>' + esc(L('Tageseinsatz')) + ' · ' + esc(L(mu.name)) + ':</b> ' + esc(L(mu.desc)) + '</p>'); }   /* Einsätze laufen immer auf Normal, die Wertung sind die Sterne */
  win.hidden = false;
  win.querySelector('.win').scrollTop = 0;
  drawPortrait($('briefPic'), def.who, R.time);
}
function closeBrief() { $('brief').hidden = true; MISUI.brief = ''; MISUI.daily = null; }
function misStart(id, daily) {
  const def = MISSIONS[id];
  CAMP.last = id; campSave();
  beginGame(misOpts(id, isSortie(id) ? 2 : CAMP.lvl, isSortie(id) ? {} : JSON.parse(JSON.stringify(CAMP.ch)), def.pick ? CAMP.fac : undefined, daily), 'mis');
}

/* ------------------------------------------------------------------ im Gefecht */
function misUiStart(g, resumed) {
  const on = !!g.mis;
  MISUI.pointTick=-1; MISUI.points={}; MISUI.cpWarn=false;
  if (on && resumed) {
    const due=campPointDue(g); if (due) MISUI.points[due[0]]=due[1];
  }
  if (on && g.mis.id==='flight') MISUI.fold=false;
  $('misBox').hidden = !on; $('radio').hidden = true; $('misTitle').hidden = true;
  $('hud').classList.toggle('mis', on);
  tutHL('');
  RADIO.q.length = 0; RADIO.cur = null; RADIO.log.length = 0;
  MISUI.gh = ''; MISUI.cam = null; MISUI.ask = ''; UI.askOpen = false; $('ask').hidden = true;
  if (!on) return;
  if (g.mis.id === 'cqb') { misUiHud(); if (!resumed) { const tc = $('misTitle'); cqUiStart(g); tc.hidden = false; tc.style.animation = 'none'; void tc.offsetWidth; tc.style.animation = ''; clearTimeout(MISUI.titleT); MISUI.titleT = setTimeout(() => { tc.hidden = true; }, 4600); } return; }
  const def = MISSIONS[g.mis.id], A = campAct(g.mis.id);
  $('goalsBox').classList.toggle('fold', MISUI.fold);
  misUiHud();
  if (!resumed) {
    const tc = $('misTitle');
    tc.innerHTML = '<small>' + esc(misHead(g.mis.id)) + '</small><b>' + esc(L(def.name)) + '</b><span>' + esc(L(LVL_NAME[g.mis.lvl])) + '</span>';
    tc.style.setProperty('--fc', actColor(A));
    tc.hidden = false; tc.style.animation = 'none'; void tc.offsetWidth; tc.style.animation = '';
    clearTimeout(MISUI.titleT); MISUI.titleT = setTimeout(() => { tc.hidden = true; }, 4600);
  }
  if (g.mis.ask && resumed && UI.kind==='mis') openAsk();
  else if (g.mis.ask) setTimeout(() => { if (UI.g === g) openAsk(); }, 400);
}
function radioPush(text, who, flush) {
  if (flush) { RADIO.q.length = 0; RADIO.cur = null; }
  const s = T(text);
  RADIO.q.push({ text: s, who: who || 'hq' });
  RADIO.log.push({ text: s, who: who || 'hq' });
  if (RADIO.log.length > 30) RADIO.log.shift();
  if (RADIO.q.length > 6) RADIO.q.splice(0, RADIO.q.length - 6);
  if (!RADIO.cur) radioNext();
  else setText('radioMore', '+' + RADIO.q.length);
}
function radioNext() {
  const el = $('radio');
  RADIO.cur = RADIO.q.shift() || null; RADIO.age = 0; RADIO.shown = -1;
  if (!RADIO.cur) { el.hidden = true; return; }
  const ch = CHARS[RADIO.cur.who] || CHARS.hq, F = FACTIONS[ch.f];
  el.style.setProperty('--rc', F ? F.team : RADIO.cur.who === 'foe' ? '#ff5b47' : '#8fe3ff');
  setText('radioName', L(ch.name)); setText('radioRole', ch.role ? L(ch.role) : '');
  setText('radioMore', RADIO.q.length ? '+' + RADIO.q.length : '');
  setText('radioText', '');
  el.hidden = false; el.style.animation = 'none'; void el.offsetWidth; el.style.animation = '';
  drawPortrait($('radioPic'), RADIO.cur.who, R.time);
  SND.play('radio');
}
function radioTap() {
  const r = RADIO.cur;
  if (!r) return;
  if (RADIO.shown < r.text.length) RADIO.age = r.text.length / RADIO_CPS + 0.01;
  else radioNext();
}
/* jedes Bild: Funk weiterschreiben, Porträt bewegen, Kamerafahrt, Besprechungsbild */
function misUiFrame(dt, run) {
  const now = R.time;
  if (MISUI.brief && !$('brief').hidden && now - MISUI.picT > 0.05) { MISUI.picT = now; drawPortrait($('briefPic'), MISSIONS[MISUI.brief].who, now); }
  if (MISUI.ask && !$('ask').hidden && now - MISUI.picT > 0.05) { MISUI.picT = now; const A = UI.g && UI.g.mis && UI.g.mis.ask; if (A) drawPortrait($('askPic'), A.who, now); }
  if ((UI.kind !== 'mis' && UI.kind !== 'cq') || !UI.g) return;
  campPointTick(UI.g);
  const r = RADIO.cur;
  if (r) {
    if (run) RADIO.age += dt;
    const n = Math.min(r.text.length, Math.floor(RADIO.age * RADIO_CPS));
    if (n !== RADIO.shown) { RADIO.shown = n; $('radioText').textContent = r.text.slice(0, n); }
    if (now - (RADIO.picT || 0) > 0.05) { RADIO.picT = now; drawPortrait($('radioPic'), r.who, now); }
    const hold = clamp(2.4 + r.text.length / 28, 3.5, 9) * (RADIO.q.length > 2 ? 0.6 : 1);
    if (RADIO.age > r.text.length / RADIO_CPS + hold) radioNext();
  }
  const C = MISUI.cam;
  if (C) {
    if ((UI.camTravel || 0) !== C.trav) MISUI.cam = null;
    else {
      C.k = Math.min(1, C.k + dt / C.d);
      const e = C.k < 0.5 ? 2 * C.k * C.k : 1 - Math.pow(-2 * C.k + 2, 2) / 2;
      R.cam.z = C.z0 + (C.z1 - C.z0) * e;
      R.center(C.x0 + (C.x1 - C.x0) * e, C.y0 + (C.y1 - C.y0) * e);
      if (C.k >= 1) MISUI.cam = null;
    }
  }
}
function camCenter() { return { x: R.cam.x + R.cssW / R.cam.z / 2, y: R.cam.y + (R.cssH - R.padB * 0.5 + R.padT * 0.5) / R.cam.z / 2 }; }
function misUiCam(e) {
  const c = camCenter();
  MISUI.cam = { x0: c.x, y0: c.y, z0: R.cam.z, x1: e.x, y1: e.y, z1: e.z ? clamp(e.z, 0.45, 1.6) : R.cam.z, d: Math.max(0.6, e.d || 2), k: 0, trav: UI.camTravel || 0 };
}
/* Zielanzeige (aus hudUpdate) */
function misUiHud() {
  const g = UI.g;
  if (!g || !g.mis) return;
  const M = g.mis, gd = misGoalDefs(g), compact = MISSIONS[M.id].quiet;
  let h = '', done = 0, total = 0, lastDone = -1;
  if (M.id === 'a5m1' && M.f.k7Target !== undefined && M.t.wave > g.time) {
    const name = L(gateWaveLabel(g, gateWaveTarget(g, M)));
    const remaining = Math.max(1, Math.ceil(M.t.wave - g.time - 1e-6));
    h = '<li style="color:var(--acc2)"><i>⚠</i><b>' + esc(L('K-7 · {0}', name)) + '</b><span class="v">' + clock(remaining) + '</span></li>';
  }
  if (compact) M.goals.forEach((q, i) => { if (q.st === 2) lastDone = i; });
  for (const q of M.goals) {
    const d = gd.find(x => x.id === q.id);
    if (!d.side) { total++; if (q.st === 2) done++; }
    if (!q.st) continue;
    if (M.id==='flight' && q.st===2) continue;
    if (compact && q.st === 2 && M.goals.indexOf(q) !== lastDone) continue;
    const cls = (q.st === 2 ? 'done' : q.st === 3 ? 'fail' : '') + (d.side ? ' side' : '');
    const ic = q.st === 2 ? '✓' : q.st === 3 ? '✗' : d.side ? '◇' : '◆';
    let v = '';
    if (q.st === 1) { if (d.time) v = clock(Math.max(0, q.n - q.v)); else if (d.min) v = L('{0} · mind. {1}', q.v, q.n); else if (q.n) v = q.v + '/' + q.n; }
    h += '<li class="' + cls + '"><i>' + ic + '</i><span>' + esc(T(d.t)) + '</span>' + (v ? '<span class="v">' + v + '</span>' : '') + '</li>';
  }
  if (M.id === 'tut' && UI.kind !== 'replay' && (misOn(g, 'selhow') || misOn(g, 'mini'))) {
    h += misOn(g, 'selhow') ? '<li><button type="button" class="btn" data-tut="selhow">' : '<li><button type="button" class="btn" data-tut="mini">';
    h += esc(L('Hinweis überspringen')) + '</button></li>';
  }
  if (M.id==='flight' && UI.kind==='mis' && !g.over) {
    const q=M.goals.find(q=>q.st===1);
    if (q) h+='<li><button type="button" class="btn" data-flight="skip">'+esc(L('Hinweis überspringen'))+'</button></li>';
  }
  if (M.id==='a3m1' && UI.kind==='mis' && misOn(g,'wake') && g.ships.some(u=>u.type==='restorer' && !u.dead && !u.derelict && u.owner===g.human))
    h+='<li><button type="button" class="btn" data-assign="wake">'+esc(L('Restorer zuweisen'))+'</button></li>';
  if (h !== MISUI.gh) { MISUI.gh = h; $('goalsList').innerHTML = h; }
  tutHL(M.S && M.S.hl || '');
  setText('goalsN', done + '/' + total);
}
/* Ausbildung: die Taste hervorheben, die der Schritt nennt (cmd:…, item:…, tab:…, el:#id, ab) */
function tutHL(key) {
  const cur = MISUI.hlEl;
  if (MISUI.hlKey === key && (!key || (cur && cur.isConnected))) return;
  if (cur) cur.classList.remove('tutHL');
  MISUI.hlKey = key; MISUI.hlEl = null;
  if (!key) return;
  let el = null;
  if (key.indexOf('el:') === 0) el = document.querySelector(key.slice(3));
  else if (key === 'ab') el = document.querySelector('#abils .key.ab');
  else el = document.querySelector('[data-k="' + key + '"]');
  if (!el && key.indexOf('item:') === 0 && UI.P) { const d = BLDG[UI.P.faction][key.slice(5)]; if (d) el = document.querySelector('[data-k="tab:' + d.tab + '"]'); }
  if (el) { el.classList.add('tutHL'); MISUI.hlEl = el; }
}
function goalFlash() { const b = $('goalsBox'); b.classList.remove('flash'); void b.offsetWidth; b.classList.add('flash'); }
/* Ereignisse der Mission (aus UI.consume) */
function misUiEvent(e) {
  const g = UI.g;
  if (!g || !g.mis) return;
  switch (e.t) {
    case 'radio': radioPush(e.k, e.who, e.flush); break;
    case 'cam': misUiCam(e); break;
    case 'ask': setTimeout(() => { if (UI.g === g && !g.over) openAsk(); }, 700); break;
    case 'chosen': { const k = CARRY_TXT[e.id] && CARRY_TXT[e.id][e.v]; if (k) toast(L(k), 'good', 4000); break; }
    case 'goal': {
      const d = misGoalDefs(g).find(x => x.id === e.id);
      misUiHud(); goalFlash();
      if (!d || g.time < 1 || MISSIONS[g.mis.id].quiet) break;
      if (e.st === 1) { toast(L(d.side ? 'Neues Nebenziel: {0}' : 'Neues Ziel: {0}', T(d.t)), 'warn', 4500); SND.play('ready'); }
      else if (e.st === 2) { toast(L('Ziel erfüllt: {0}', T(d.t)), 'good', 4000); SND.play('upgrade'); }
      else if (e.st === 3) { toast(L('Ziel verfehlt: {0}', T(d.t)), 'bad', 4000); SND.play('err'); }
      break;
    }
    case 'breach': SND.play('warp', e.x, e.y, 1); R.ping(e.x, e.y, '#ff5b47'); UI.alertT = g.time; UI.alertPos = { x: e.x, y: e.y }; buzz(50); break;
    case 'gateDark': SND.play('lowpower', e.x, e.y); R.ping(e.x, e.y, '#9ff0c0'); break;
  }
}

/* Pause: die letzten Funksprüche zum Nachlesen */
function misPauseLog() {
  const on = (UI.kind === 'mis' || UI.kind === 'cq') && RADIO.log.length > 0;
  $('pLog').hidden = !on;
  if (!on) return;
  $('pLogList').innerHTML = RADIO.log.slice(-8).reverse().map(r => { const ch = CHARS[r.who] || CHARS.hq, F = FACTIONS[ch.f]; return '<li><b style="color:' + (F ? F.team : '#8fe3ff') + '">' + esc(L(ch.name)) + '</b>' + esc(r.text) + '</li>'; }).join('');
}

/* ------------------------------------------------------------------ Entscheidung */
function openAsk() {
  const g = UI.g, A = g && g.mis && g.mis.ask;
  if (!A || UI.endShown || (UI.kind !== 'mis' && UI.kind !== 'cq')) return;
  if (MISUI.ask === A.id && !$('ask').hidden) return;
  MISUI.ask = A.id; UI.askOpen = true;
  const who = CHARS[A.who] || CHARS.hq, F = FACTIONS[who.f];
  $('ask').style.setProperty('--fc', F ? F.team : '#ffb86b');
  setText('askWho', L(who.name));
  $('askQ').textContent = T(A.q);
  const box = $('askOpts'); box.textContent = '';
  for (const o of A.o) {
    const b = document.createElement('button');
    b.className = 'dcard';
    b.innerHTML = '<h4>' + esc(T(o[1])) + '</h4><p>' + esc(T(o[2] || '')) + '</p>';
    b.addEventListener('click', () => chooseAsk(A.id, o[0]));
    box.appendChild(b);
  }
  $('ask').hidden = false;
  drawPortrait($('askPic'), A.who, R.time);
  SND.play('alert'); buzz(30);
}
function chooseAsk(id, v) {
  issue({ t: 'choice', id, v });
  $('ask').hidden = true; UI.askOpen = false; MISUI.ask = '';
  SND.play('order');
}

/* ------------------------------------------------------------------ Nachbesprechung */
function campRecord(M) {
  CAMP.done[M.id] = Math.max(CAMP.done[M.id] || 0, M.lvl);
  MISUI.best = false;
  if (isSortie(M.id)) {
    CAMP.st[M.id] = Math.max(CAMP.st[M.id] || 0, sortieStars(UI.g));
    const t = Math.round(UI.g.time), old = CAMP.bt[M.id]; if (!old || t < old) { CAMP.bt[M.id] = t; MISUI.best = !!old; }
  }
  const optional = campOptional(M.id);
  if (optional.length && M.res === 1) {
    const n = optional.filter(d => M.goals.some(q => q.id === d.id && q.st === 2)).length;
    const old = CAMP.sideBest[M.id];
    if (!campBestText(M.id) || n > old.n || (n === old.n && M.lvl > old.lvl)) CAMP.sideBest[M.id] = { n, lvl: M.lvl };
  }
  for (const k in M.ch) CAMP.ch[k] = M.ch[k];
  CAMP.last = M.id;
  campSave();
}
function misShowEnd() {
  if (UI.g.mis.id === 'cqb') return cqShowEnd();
  const g = UI.g, P = UI.P, M = g.mis, def = MISSIONS[M.id], won = M.res === 1;
  if (UI.endShown) return;
  UI.endShown = true; UI.endAt = performance.now();
  $('ask').hidden = true; UI.askOpen = false;
  const incomplete=M.id==='flight' && Object.keys(M.f.skipped||{}).length>0;
  if (won && M.id!=='flight') rateWin();
  if (won && !incomplete) campRecord(M);
  $('endTitle').textContent = incomplete ? L('Übung beendet') : L(won ? 'Mission erfüllt' : 'Mission gescheitert'); $('endTitle').className = won ? 'good' : 'bad';
  const so = isSortie(M.id), stars = so ? sortieStars(g) : 0;
  $('endText').textContent = misLabel(M.id) + ' · ' + L(def.name) + ' · ' + (so ? (won ? '★'.repeat(stars) + '☆'.repeat(3 - stars) : L('kein Stern')) : L(LVL_NAME[M.lvl])) + ' · ' + L('Spielzeit {0}', clock(g.time)) + (won && MISUI.best ? ' · ' + L('Neue Bestzeit!') : '') + (!won && M.why ? ' · ' + T(M.why) : '');
  const gd = misGoalDefs(g);
  $('endGoals').innerHTML = M.goals.map(q => { const d = gd.find(x => x.id === q.id); if (!q.st && d.later && !won) return ''; if ((M.id === 'tut'||M.id==='flight') && M.f.skipped && M.f.skipped[q.id]) return '<li><b>–</b>' + esc(T(d.t)) + ' · ' + esc(L('Hinweis übersprungen')) + '</li>'; const ok = q.st === 2; return '<li class="' + (ok ? 'ok' : 'no') + '"><b>' + (ok ? '✓' : '✗') + '</b>' + esc(T(d.t)) + (d.side ? ' <small>(' + L('Nebenziel') + ')</small>' : '') + '</li>'; }).join('');
  const chs = Object.keys(M.ch).map(k => CARRY_TXT[k] && CARRY_TXT[k][M.ch[k]]).filter(x => x);
  const effects = campEffects(M.id, M.carry || {}, M), best = campBestText(M.id);
  const recap = [];
  if (chs.length) recap.push(esc(chs.map(s => L(s)).join(' ')));
  if (effects.length) recap.push('<b>' + esc(L('Aus früheren Einsätzen')) + '</b><br>' + effects.map(s => esc(s)).join('<br>'));
  if (best) recap.push('<b>◇ ' + esc(best) + '</b>');
  $('endChoice').hidden = !recap.length; $('endChoice').innerHTML = recap.join('<br>');
  const outro = won ? (typeof def.outro === 'function' ? def.outro(g) : def.outro) : (def.hints && def.hints.length ? L('Tipp') + ': ' + L(def.hints[(g.tick >> 4) % def.hints.length]) : '');
  $('endOutro').hidden = !outro; $('endOutro').textContent = outro ? T(outro) : '';
  $('endOutro').classList.toggle('tip', !won);
  $('endMis').hidden = false;
  const st = $('endStats'); st.innerHTML = '<span></span><b>' + L('Abschüsse') + '</b><b>' + L('Verluste') + '</b>' + g.players.filter(p => !p.neutral && (p.id === g.human || !p.nob || p.stats.kills)).map(p => '<span style="color:' + pcolor(p) + '">' + esc(pname(p.id)) + '</span><span>' + p.stats.kills + ' / ' + p.stats.razed + '</span><span>' + p.stats.lost + ' / ' + p.stats.bLost + '</span>').join('');
  const nx = won ? campNext(M.id) : '';
  $('eNext').hidden = !nx; if (nx) setText('eNext', L('Weiter: {0}', L(MISSIONS[nx].name)));
  setText('eAgain', L('Noch einmal')); setText('eMenu', so ? L('Einsätze') : L('Kampagne'));
  setTimeout(() => { $('end').hidden = false; MUS.sting(won ? 'win' : 'lose'); SND.play(won ? 'win' : 'lose'); clearSave(); VOX.say(won ? 'win' : 'lose', won ? 'Sieg! Das Feld gehört uns' : 'Niederlage. Unsere Flotte ist geschlagen', { prio: 5, wait: 1.2 }); }, won ? 1600 : 1800);
  /* Fassung 39: Siegkarte – Einsatz mit Sternen, Tageseinsatz mit Serie */
  if (M.id !== 'tut' && M.id !== 'flight') { const sd = so && g.opts.sdaily; cardSet(won, { title: L(won ? 'Mission erfüllt' : 'Mission gescheitert'), sub: (sd ? L('Tageseinsatz') + ' · ' : '') + L(def.name), stars: so ? stars : undefined, streak: sd ? -1 : 0 }); } else cardSet(false);
}
function toCampaign(openId) {
  const so = isSortie(openId || (UI.g && UI.g.mis ? UI.g.mis.id : ''));
  toMenu();
  menuPage(so ? 'sort' : 'camp');
  if (openId) openBrief(openId);
}

/* ------------------------------------------------------------------ Verdrahtung */
function initCampaign() {
  campLoad();
  if ([1, 2, 3].indexOf(CAMP.lvl) < 0) CAMP.lvl = 2;
  $('mCamp').addEventListener('click', () => { SND.init(); SND.play('click'); menuPage('camp'); });
  $('campBack').addEventListener('click', () => { SND.play('click'); menuPage('home'); });
  $('mSort').addEventListener('click', () => { SND.init(); SND.play('click'); menuPage('sort'); });
  $('sortBack').addEventListener('click', () => { SND.play('click'); menuPage('home'); });
  $('campAll').addEventListener('click', () => { CAMP.all = !CAMP.all; campSave(); SND.play('click'); campRender(); });
  $('briefBack').addEventListener('click', () => { SND.play('click'); closeBrief(); });
  $('briefGo').addEventListener('click', () => { const id = MISUI.brief, dq = MISUI.daily; if (!id) return; SND.init(); closeBrief(); launch(() => misStart(id, dq)); });
  for (const k of ['mDaily', 'sortDaily']) $(k).addEventListener('click', () => { SND.init(); SND.play('click'); sortieOpenDaily(); });
  $('radio').addEventListener('click', e => { e.stopPropagation(); radioTap(); });
  $('goalsBox').addEventListener('click', e => { e.stopPropagation();
    const flight=e.target.closest('[data-flight]');
    if (flight && UI.kind==='mis') { const q=UI.g.mis.goals.find(o=>o.st===1); if (q) issue({t:'flightSkip',id:q.id}); return; }
    if (e.target.closest('[data-assign]') && UI.kind==='mis') {
      const cmds=campWakeOrders(UI.g);
      for (const c of cmds) issue(c);
      if (cmds.length) R.ping(cmds[0].x,cmds[0].y,'#ffd674');
      return;
    }
    const skip = e.target.closest('[data-tut]');
    if (skip) { if (UI.kind !== 'replay') issue({ t: 'tutAction', id: skip.dataset.tut, skip: true }); return; }
    MISUI.fold = !MISUI.fold; $('goalsBox').classList.toggle('fold', MISUI.fold); SND.play('click'); });
  $('eNext').addEventListener('click', () => { if (UI.kind === 'cq') { cqLeave(UI.cqR); return; } const nx = UI.g && UI.g.mis ? campNext(UI.g.mis.id) : ''; toCampaign(nx); });
}

/* Die Schlaglichter zeigen nur bekannte Entscheidungen und freundliche Startpunkte. */
function campRoute61(id, ch, fac) {
  const at=CAMP_ORDER.indexOf(id);
  if (at<0) return '';
  const legs=[['a1m2','save',L('Haven')],['a3m2','voss','Voss'],['a4m2','node','K-7'],['a5m1','end',L('Finale')]]
    .filter(([mission,k])=>CAMP_ORDER.indexOf(mission)<at && CARRY_TXT[k][ch[k]]);
  if (!legs.length && id!=='a5m1') return '';
  const badges=legs.map(([mission,k,name])=>{
    const v=ch[k], good=!['lost','kill'].includes(v), col=good?'#9be5cb':'#ffb488';
    return '<div style="flex:1 1 124px;padding:.42em .6em;border-top:2px solid '+col+';background:#101f31;border-radius:4px"><strong style="color:'+col+'">◇ '+esc(name)+'</strong><br>'+esc(L(CARRY_TXT[k][v]))+'</div>';
  });
  let svg='';
  if (id==='a5m1') {
    const def=MISSIONS[id], sides=def.sides(fac,ch), mp=def.map;
    const points=sides.map((s,i)=>({s,i,x:20+mp.starts[i].x/mp.w*420,y:8+mp.starts[i].y/mp.h*110})).filter(q=>!q.i || q.s.team===0);
    svg='<svg aria-hidden="true" viewBox="0 0 460 148" style="display:block;width:100%;max-height:150px;background:#081628;border-radius:8px;margin:.45em 0">'+
      '<path stroke="#20324a" fill="none" d="M0 37H460M0 74H460M0 111H460M115 0V148M230 0V148M345 0V148"/>'+
      '<circle cx="230" cy="27" r="13" fill="none" stroke="#9cdedf" stroke-width="3"/><circle cx="230" cy="27" r="8" fill="#429091"/>'+
      points.map(({x,y})=>`<path stroke="#86c0e0" opacity=".65" stroke-dasharray="4 5" d="M${x} ${y} L230 42"/>`).join('')+
      points.map(({s,x,y})=>`<g transform="translate(${x} ${y})" fill="${s.color || FACTIONS[s.f].team}"><path d="M0 -9L8 7L0 3L-8 7Z"/><text y="23" text-anchor="middle" font-family="sans-serif" font-weight="600" font-size="13">`+esc(s.name || FACTIONS[s.f].name)+'</text></g>').join('')+'</svg>';
  }
  return '<div style="display:flex;flex-wrap:wrap;gap:.45em;margin:.45em 0;font-size:.95em">'+badges.join('')+'</div>'+svg;
}
function campPointTick(g) {
  if (UI.kind!=='mis' || UI.attract || UI.endShown || g.over || !g.mis) return;
  if (MISUI.pointTick===g.tick) return;
  MISUI.pointTick=g.tick;
  const due=campPointDue(g);
  if (!due || MISUI.points[due[0]]===due[1]) return;
  MISUI.points[due[0]]=due[1];
  const c=R.s2w(R.cssW/2,R.cssH/2);
  if (!campPointWrite(g,due[0],[c.x,c.y,R.cam.z]) && !MISUI.cpWarn) {
    MISUI.cpWarn=true; toast(L('Kontrollpunkt konnte nicht gespeichert werden.'),'warn');
  }
}
function campPointsRender(box) {
  const ms=document.createElement('div');ms.className='mis';
  for (const kind of ['ask','wave']) {
    const d=campPointRead(kind);
    if (!d || !campUnlocked(d.game.mis.id)) continue;
    const b=document.createElement('button'), m=d.game.mis;
    b.className='mcard'; b.type='button';
    b.innerHTML='<small>'+esc(L(kind==='ask'?'Entscheidung':'Vor der Welle'))+' · '+esc(L(LVL_NAME[m.lvl]))+'</small><b>↻ '+esc(L(MISSIONS[m.id].name))+' · '+clock(d.game.time)+'</b>';
    b.onclick=()=>{
      let g;
      try { g=loadGame(d.game); } catch(e) {}
      if (!g || g.over || g.human<0 || !g.players[g.human].alive) { toast(L('Kontrollpunkt nicht verfügbar.'),'warn'); return; }
      SND.init(); launch(()=>beginGame(d.game.opts,'mis',{g,ui:d.ui}));
    };
    ms.appendChild(b);
  }
  if (!ms.children.length) return;
  const row=document.createElement('div');row.className='act';row.id='campPoints';
  row.innerHTML='<h3><small>'+esc(L('Fortsetzen'))+'</small>'+esc(L('Kontrollpunkte'))+'</h3>';
  row.appendChild(ms);box.appendChild(row);
}
/* Direkte, bewusste Zuweisung. Jede Einheit erhält den nächsten noch freien
   der bekannten Startmarker. Keine Generierung neuer Feindpositionen. */
function campWakeOrders(g) {
  const M=g.mis;
  if (!M || M.id!=='a3m1' || !misOn(g,'wake')) return [];
  const free=M.tag.dorm.map(id=>g.byId.get(id)).filter(u=>u && !u.dead && u.derelict && !(M.f.awakened||[]).includes(u.id));
  const cmds=[];
  for (const u of g.ships) {
    if (!free.length) break;
    if (u.type!=='restorer' || u.dead || u.derelict || u.owner!==g.human) continue;
    const d=v=>hyp(u.x-v.x,u.y-v.y);
    free.sort((a,b)=>d(a)-d(b)||a.id-b.id);
    const target=free.shift();
    cmds.push({t:'move',u:[u.id],x:target.x,y:target.y});
  }
  return cmds;
}
