/* ===== main.js ===== */
'use strict';
/* =====================================================================
   ABLAUF – Spielstart, Hauptschleife mit festem Takt, Pause, Hintergrundgefecht im Menü, Vollbild
   ===================================================================== */
let _last = 0, _acc = 0, _hudT = 0, _miniT = 0, _fAcc = 0, _fN = 0;
const AUTOSAVE_MS = 60000;
function layout() {
  UI.rect = null;
  const vh = window.innerHeight;
  if (!$('hud').hidden) { const b = $('bottom').getBoundingClientRect(); R.padB = Math.min(vh * 0.4, b.height + 6); R.padT = $('top').getBoundingClientRect().height; }
  else { R.padB = 0; R.padT = 0; }
  R.resize();
}
function keepAwake() { try { if (navigator.wakeLock && navigator.wakeLock.request) navigator.wakeLock.request('screen').catch(() => {}); } catch (e) { /* nicht erlaubt */ } }
function resetUi() {
  closeMenu61();document.getElementById('wreck61')?.remove();
  UI.salv61=UI.salvCooldown61=UI.selS=0;UI.focus61=UI.mine61=UI.orient=null;
  hpReset(); UI.sel.clear(); UI.selB = 0; UI.mode = 'normal'; UI.place = null; UI.box = null; UI.boxMode = false; UI.paused = false; UI.endShown = false; UI.hasSel = false; UI.mark = null; UI.alertT = -99; UI.alertPos = null; UI.saveAt = performance.now(); UI.askSell = 0; UI.subAim = ''; UI.superTgt = null; UI.slow = false; UI.docPick = null; UI.selS = 0; UI.etechMode = false;
  $('doctrine').hidden = true; $('eMenu').hidden = false; $('ask').hidden = true; $('misBox').hidden = true; $('misTitle').hidden = true; UI.askOpen = false; $('mpWait').hidden = true; $('mpLost').hidden = true; $('eAgain').hidden = false; $('pRestart').hidden = false;
  $('mpRoster').hidden = true; $('mpSig').hidden = true; $('mpSigBox').hidden = true; /* Mehrspieler-Leiste (net.js mpHudRender) */
  $('end').hidden = true; $('pause').hidden = true; $('help').hidden = true; $('settings').hidden = true; $('toasts').textContent = ''; $('info').hidden = true; $('tip').hidden = true;
  $('bRange').classList.toggle('on', UI.showRange);
  inputReset();
}
/* saved: { g, ui } aus einem Spielstand, sonst entsteht eine neue Partie */
/* seat: eigener Sitz im Mehrspieler (sonst der menschliche Spieler der Partie) */
function beginGame(opts, kind, saved, seat) {
  UI.hintQ = []; UI.hintCur = ''; { const hc = document.getElementById('hintCard'); if (hc) hc.hidden = true; }
  const g = saved ? saved.g : createGame(opts), me = seat !== undefined && seat >= 0 ? seat : g.human;
  resetUi();
  UI.g = g; UI.me = me; UI.P = g.players[me]; UI.attract = false; UI.kind = kind; UI.opts = opts; UI.speed = kind === 'mp' ? 1 : SET.speed; UI.tab = 'eco';
  if (kind === 'mp') { mpGameStart(g); $('pRestart').hidden = true; }
  $('menu').hidden = true;
  R.setGame(g, me);
  appOrient(true);
  $('hud').hidden = false;
  hudSel(); layout();
  R.cam.z = clamp(Math.min(R.cssW, R.cssH) / 380, 0.85, 1.3);
  const hq = anyBldg(g, me) || g.ships.find(u => !u.dead && u.owner === me && !u.convoy);   /* ohne Basis (Einsätze): beim eigenen Verband beginnen */
  if (hq) R.center(hq.x, hq.y);
  _acc = 0;
  if (saved) {
    const s = saved.ui || {};
    if (Array.isArray(s.cam) && s.cam.length === 3 && s.cam.every(Number.isFinite)) { R.cam.z = s.cam[2]; R.center(s.cam[0], s.cam[1]); }
    toast(L('Gefecht fortgesetzt, Spielzeit {0}', clock(g.time)), 'good');
  } else {
    clearSave();
    try { introStart(); } catch (e) { /* Zierde */ }   /* Fassung 43: Einflug über der Heimatwelt */
    if (kind === 'mp') toast(L('Mehrspieler: Befehle wirken auf allen Geräten zugleich, mit einem Hauch Verzögerung.'), 'good', 5000);
    /* Fassung 41: Charakter der gegnerischen KI nennen */
    const pz = g.players.filter(q => q.ai && q.ai.pers && !q.neutral && g.tm[q.id] !== g.tm[me]);
    if (kind === 'skirmish' && pz.length) setTimeout(() => { if (UI.g === g) toast(pz.map(q => pname(q.id) + ': ' + L(AI_PERS[q.ai.pers].name)).join(' · '), '', 5000); }, 2500);
    else if (!opts.sandbox && !opts.mode && !opts.mis) toast(L('Baue Werft und Reaktor. Frachter sammeln schon Eis und Erz.'), '', 5000);
    if (!opts.mis) setTimeout(() => { if (UI.g === g && !g.over) toast(L('Lange auf eine Taste drücken zeigt die Erklärung'), '', 4000); }, 6000);
  }
  /* Fassung 45: erst nach drei Sekunden prüfen – beim Start meldet das Fenster auf manchen Geräten noch das Hochformat */
  setTimeout(() => { if (innerHeight > innerWidth * 1.1 && UI.g && !UI.attract) toast(L('Im Querformat siehst du mehr vom Kessel')); }, 3000);
  SND.init();
  MUS.start(UI.P.faction, true);
  keepAwake();
  misUiStart(g, !!saved);
  hudUpdate(); hudGroups();
}
function startWaves() {
  const players = [{ faction: MENU.faction, human: true, team: 0 }];
  if (MENU.mode === 'quarantine') { const others = PLAYABLE.filter(f => f !== MENU.faction); for (let i = 0; i < MENU.allies; i++) players.push({ faction: others[i % others.length], ai: MENU.allyLvl, team: 0 }); }
  beginGame({ map: 'quarantine', seed: 1 + ((Math.random() * 1e6) | 0), players, mode: MENU.mode, pace: MENU.pace || 'tactical' }, 'waves');
  toast(L(MENU.mode === 'quarantine' ? 'Quarantine Line: Baue auf, bevor die erste Welle durch die Risse kommt. Das Siegel in der Mitte darf nicht fallen.' : 'Rift Survival: Baue auf, bevor die erste Welle kommt. Wie lange hältst du durch?'), 'good', 6000);
}
function startSkirmish() {
  if (MENU.mode === 'survival' || MENU.mode === 'quarantine') return startWaves();
  slotsFix();
  const list = slotPlayers(), np = list.length, map = mapFor(MENU.map, np);
  /* Zufallsfraktionen ziehen (bevorzugt solche, die noch niemand hat); Teams: 0 = für sich allein (eigene Teamnummer) */
  const players = list.map((q, i) => {
    let f = q.faction;
    if (f === 'random') { const used = list.map(x => x.faction), free = PLAYABLE.filter(x => used.indexOf(x) < 0); f = (free.length ? free : PLAYABLE)[(Math.random() * (free.length ? free : PLAYABLE).length) | 0]; q.faction = f; }
    return { faction: f, human: !!q.human, ai: q.ai || 0, team: q.team ? q.team : 10 + i, color: q.color || null };
  });
  /* Startplätze: dein Platz frei wählbar (MENU.myStart, −1 = Zufall), die KI belegt die übrigen der Reihe nach */
  const order = startOrder(np);
  players.forEach((q, i) => { q.start = order[i]; });
  const res = MENU.res === 'low' ? { ice: 700, ore: 300 } : MENU.res === 'rich' ? { ice: 2500, ore: 1400 } : undefined;
  /* KARTENEDITOR: eigene Karte – das Layout reist in opts mit (Spielstand) */
  /* Fassung 22: Zufallskarte (mseed) und wandernde Gefahren reisen in opts mit (Spielstand, Wiederholung) */
  beginGame({ map, size: MENU.size || 'normal', seed: 1 + ((Math.random() * 1e6) | 0), players, res, pace: MENU.pace || 'tactical', custom: edLayoutOf(map), mseed: map === 'random' ? randSeedMenu() : undefined, hazards: hazOn(map, MENU.haz) }, 'skirmish');
}
/* Übungsplatz: Testkarte, alles freigeschaltet, reiche Mittel, Zielscheiben des Gegners ohne eigene KI */
function startSandbox() {
  const others = PLAYABLE.filter(f => f !== MENU.faction);
  slotsFix();
  const sf = MENU.slots[0].f, players = [{ faction: MENU.faction, human: true }, { faction: sf !== 'random' && sf !== 'off' && sf !== MENU.faction ? sf : others[(Math.random() * others.length) | 0], ai: 0 }];
  beginGame({ map: 'test', seed: 1 + ((Math.random() * 1e6) | 0), players, res: { ice: 30000, ore: 20000 }, sandbox: true, pace: MENU.pace || 'tactical' }, 'sandbox');
  toast(L('Übungsplatz: alles erforscht, Werft III, Zielscheiben in der Mitte. Doktrin über die Kommandobasis.'), 'good', 6000);
}
function continueGame(slot) {
  const d = slot ? readSlot(slot) : readSave();
  let g = null;
  try { g = d && d.game ? loadGame(d.game) : null; } catch (e) { g = null; }
  if (!g || g.human < 0 || !g.players[g.human].alive) { if (slot) clearSlot(slot); else clearSave(); $('loadWin').hidden = true; menuRender(); const n = $('mNote'); n.textContent = L('Der Spielstand passt nicht mehr zu dieser Fassung und wurde entfernt.'); n.hidden = false; return; }
  beginGame(d.game.opts, d.ui && (d.ui.kind === 'sandbox' || d.ui.kind === 'waves' || d.ui.kind === 'mis' || d.ui.kind === 'cq') ? d.ui.kind : 'skirmish', { g, ui: d.ui });
}
function startAttract() {
  const g = createGame({ map: MAP_ORDER[(Math.random() * MAP_ORDER.length) | 0], seed: 1 + ((Math.random() * 1e6) | 0), players: [{ faction: PLAYABLE[(Math.random() * 4) | 0], ai: 2 }, { faction: PLAYABLE[(Math.random() * 4) | 0], ai: 2 }] });
  resetUi();
  UI.g = g; UI.me = -1; UI.P = null; UI.attract = true; UI.kind = 'attract';
  R.setGame(g, -1);
  $('hud').hidden = true;
  layout();
  R.cam.z = clamp(Math.min(R.cssW, R.cssH) / 600, 0.5, 1);
  const s = g.players[0].start;
  R.center(s.x, s.y);
  _acc = 0;
  MUS.start('menu');
}
function launch(fn) {
  const el = $('loading'); if (!el.hidden) return; el.hidden = false; loadBar(0);
  setTimeout(() => {
    let wait = false;
    try {
      fn();
      /* Fassung 24: Ladebildschirm – Modelle und Shader der Partie vorab vorbereiten, dann erst starten (nicht im Mehrspieler) */
      if (R.mode3d && typeof RA3D !== 'undefined' && RA3D.preload && UI.g && UI.kind !== 'mp' && !window.__RA_TEST) {
        wait = true; UI.loading = true;
        /* Fassung 25: im Stil des Startbilds – die Fraktionen der Partie fliegen vorbei */
        let fly = false; try { fly = !!(window.__bootShow && window.__bootShow([...new Set(UI.g.players.filter(p => p.faction && !p.threat).map(p => p.faction))], L('Flotten werden vorbereitet …')) !== false); } catch (e) { fly = false; }
        if (fly) el.hidden = true;
        // Ein GPU-Ausfall darf den Ladebildschirm nicht dauerhaft sperren.
        // preload rechnet regulär bis zu 12 s für Modelle und 6 s für Shader.
        let done = false;
        const finish = () => {
          if (done) return;
          done = true; clearTimeout(timer); R.endPreload = null;
          UI.loading = false; _acc = 0; _last = 0; el.hidden = true;
          if (fly && window.__bootHide) window.__bootHide();
        };
        const fail = err => { if (!done) { finish(); R.fallback3d(err); } };
        const timer = setTimeout(() => fail('gpu_preload_timeout'), 26000);
        R.endPreload = finish;
        const prog = k => { if (done) return; loadBar(k); if (fly && window.__bootSet) window.__bootSet(k); };
        Promise.resolve().then(() => RA3D.preload(prog)).then(finish, fail);
      }
    } finally { if (!wait) el.hidden = true; }
  }, 50);
}
function loadBar(k) { const b = $('loadBar'); if (b) b.style.width = Math.round(Math.max(0, Math.min(1, k)) * 100) + '%'; const t = $('loadPct'); if (t) t.textContent = Math.round(k * 100) + ' %'; }
function toMenu() {
  closeMenu61();document.getElementById('wreck61')?.remove();
  $('menu').hidden = false; UI.mPage = 'home';
  appOrient(false);
  menuRender();
  startAttract();
}
/* Fassung 37: Zwischenbilder. Die Simulation rechnet 30 Runden je Sekunde, der Bildschirm zeigt 60 oder mehr Bilder.
   Vor jeder Runde merken wir Lage und Kurs aller Schiffe und Geschosse; gezeichnet wird mit dem Restanteil (_acc / STEP)
   zwischen vorletzter und letzter Runde. Dazu werden die Lagen nur für die Dauer des Zeichnens vertauscht und danach
   zurückgesetzt – Spielwerte, Speicherstände und Mehrspieler bleiben unberührt. Sprünge (Tor, Blinzeln, neue Schiffe)
   und Runden ohne Merker werden nicht überblendet. */
const IP = { g: null, s: new Map(), p: new WeakMap(), n: 0 }, IPS = [], IPP = [];
function ipMark(g) {
  if (IP.g !== g) { IP.g = g; IP.s.clear(); IP.p = new WeakMap(); }
  const tk = g.tick;
  for (const u of g.ships) { let a = IP.s.get(u.id); if (!a) IP.s.set(u.id, a = [0, 0, 0, 0]); a[0] = u.x; a[1] = u.y; a[2] = u.ang; a[3] = tk; }
  for (const q of g.proj) { let a = IP.p.get(q); if (!a) IP.p.set(q, a = [0, 0, 0]); a[0] = q.x; a[1] = q.y; a[2] = tk; }
  if (++IP.n % 300 === 0) for (const id of IP.s.keys()) { const u = g.byId.get(id); if (!u || u.dead) IP.s.delete(id); }
}
function ipApply(g, al) {
  if (IP.g !== g || !(al < 0.999)) return;
  const tk = g.tick - 1;
  for (const u of g.ships) {
    const a = IP.s.get(u.id); if (!a || a[3] !== tk) continue;
    const dx = u.x - a[0], dy = u.y - a[1]; if (dx * dx + dy * dy > 6400) continue;
    IPS.push(u, u.x, u.y, u.ang); u.x = a[0] + dx * al; u.y = a[1] + dy * al; u.ang = a[2] + angDiff(u.ang, a[2]) * al;
  }
  for (const q of g.proj) {
    const a = IP.p.get(q); if (!a || a[2] !== tk) continue;
    const dx = q.x - a[0], dy = q.y - a[1]; if (dx * dx + dy * dy > 6400) continue;
    IPP.push(q, q.x, q.y); q.x = a[0] + dx * al; q.y = a[1] + dy * al;
  }
}
function ipRestore() {
  for (let i = 0; i < IPS.length; i += 4) { const u = IPS[i]; u.x = IPS[i + 1]; u.y = IPS[i + 2]; u.ang = IPS[i + 3]; }
  for (let i = 0; i < IPP.length; i += 3) { const q = IPP[i]; q.x = IPP[i + 1]; q.y = IPP[i + 2]; }
  IPS.length = 0; IPP.length = 0;
}
/* Mehrspieler: Runden rechnen, sobald die Befehle beider Geräte da sind. Wer zurückliegt, holt mit Extrarunden auf. */
function mpFrame(g, dt) {
  _acc += dt;
  const t0 = performance.now();
  let n = 0, starved = false;
  while (n < 8 && !g.over) {
    if (_acc < STEP && (mpBehind(g) < 2 || performance.now() - t0 > 8)) break;
    if (!mpReady(g)) { starved = true; if (_acc > STEP) _acc = STEP; break; }
    ipMark(g); mpStep(g); n++;
    _acc = Math.max(0, _acc - STEP);
    if (UI.g !== g) break;
    if (g.ev.length) { UI.consume(g.ev); R.consume(g.ev); g.ev.length = 0; }
  }
  if (_acc > STEP * 3) _acc = STEP * 3;
  mpStallTick(starved, dt);
}
const PERF = { acc: 0, n: 0, slow: 0, done: false };
/* Leistungswächter: läuft 3D im Gefecht dauerhaft unter etwa 22 Bildern je Sekunde, einmalig auf 2D umschalten */
function perfWatch(dt) {
  if (PERF.done || !UI.g || UI.attract || UI.paused || !R.mode3d || SET.gfxUser || dt > 0.5 || document.hidden) return;
  PERF.acc += dt; PERF.n++;
  if (PERF.acc < 8) return;
  const avg = PERF.acc / PERF.n; PERF.acc = 0; PERF.n = 0;
  PERF.slow = avg > 1 / 40 ? PERF.slow + 1 : 0;
  if (PERF.slow >= 2) { PERF.done = true; perfHint(Math.round(1 / avg)); }
}
/* Fassung 23: unter 40 Bildern je Sekunde in 3D einen Wechsel auf 2D anbieten (nicht selbst umstellen) */
function perfHint(fps) {
  const el = document.createElement('div'); el.id = 'perfHint'; el.className = 'win';
  el.innerHTML = '<div>' + esc(L('3D läuft hier mit nur {0} Bildern je Sekunde. 2D ist auf diesem Gerät flüssiger.', fps)) + '</div><div class="row"><button class="key" id="phYes">' + esc(L('Auf 2D wechseln')) + '</button><button class="key" id="phNo">' + esc(L('3D behalten')) + '</button></div>';
  document.body.appendChild(el);
  const close = () => { el.remove(); SET.gfxUser = true; savePrefs(); };
  el.querySelector('#phYes').addEventListener('click', () => { SET.gfx = '2d'; applySet(); close(); toast(L('Auf 2D umgestellt (Einstellungen → Grafik).'), 'good', 3500); });
  el.querySelector('#phNo').addEventListener('click', close);
  setTimeout(() => { if (el.isConnected) el.remove(); }, 20000);
}
/* Fassung 24: Bildratenanzeige (Einstellung »Bildrate anzeigen«) und Rückfall von Ultra auf Hoch bei Dauereinbruch */
let _fpsT = 0, _fpsN = 0, _ultraLow = 0, _gpu = null, _gpuWarn = false;
/* Fassung 35: Leistungsanzeige (Einstellung »Bildrate anzeigen« → »Leistung«). Je Sekunde gemittelt: Rechenzeit der
   Simulation und des Zeichnens (nur der Anteil des Prozessors; was die Grafikkarte danach braucht, ist hier nicht messbar),
   dazu der längste Bildabstand (Ruckler), Schiffe und Auflösung. Die Werte laufen immer mit und stehen im Fehlerbericht. */
const PM = { sim: 0, draw: 0, max: 0, n: 0, last: null, low: null };
window.__raPerf = () => PM;
// Die letzte Stichprobe gilt nur für die laufende Partie und Grafikstufe.
const hist61={times:new Float32Array(240),next:0,n:0,last:0,tag:''};
function record61(t){
  const h=hist61,g=UI.g;
  if(SET.fps!=='perf'||!g||UI.loading||UI.cqOpen||UI.attract||UI.paused||UI.apause||UI.askOpen||UI.photo||g.over||document.hidden){h.last=h.n=h.next=0;h.game=null;return}
  const tag=SET.gfx+SET.qual+R.detail+'/'+SET.pwr+'/'+R.qScale;
  if(h.tag!==tag||h.game!==g){h.n=h.next=h.last=0;h.tag=tag;h.game=g}
  if(h.last&&t>h.last&&t-h.last<5000){
    h.times[h.next]=t-h.last;h.next=(h.next+1)%240;h.n=Math.min(240,h.n+1);
  }
  h.last=t;
}
function perfTick(fps) {
  const g = UI.g, n = Math.max(1, PM.n), o = { fps, sim: PM.sim / n, draw: PM.draw / n, max: PM.max, ships: g ? g.ships.length : 0, res: '' };
  try { if (R.mode3d && RA3D.quality) { const k = RA3D.quality().scale; o.res = Math.round(R.cssW * k) + '×' + Math.round(R.cssH * k); } else o.res = Math.round(R.cssW * (R.dpr || 1)) + '×' + Math.round(R.cssH * (R.dpr || 1)); } catch (e) { /* nichts */ }
  /* Fassung 45: wie in RTS zusätzlich Dreiecke, Zeichenaufrufe, Detailstufen, Bauwerke, Geschosse und Speicher – zum Eingrenzen von Rucklern */
  try { if (R.mode3d && RA3D.stats) { const st = RA3D.stats(); o.tris = st.tris; o.calls = st.calls; if (st.lod) o.lod = st.lod.join('/'); } } catch (e) { /* nichts */ }
  if (g) { o.bldgs = g.bldgs ? g.bldgs.length : 0; o.shots = g.proj ? g.proj.length : 0; }
  if (performance.memory) o.mem = Math.round(performance.memory.usedJSHeapSize / 1048576);
  if(hist61.n>1){
    const a=hist61.times.slice(0,hist61.n).sort();
    for(const q of [50,95,99])o['p'+q]=a[Math.ceil(q*a.length/100)-1];
    o.samples=a.length;
  }
  PM.sim = PM.draw = PM.max = PM.n = 0; PM.last = o;
  const live = g && !g.over && !UI.paused && !UI.attract && !document.hidden;
  if (live && g.time > 20 && (!PM.low || PM.low.g !== g || fps < PM.low.fps)) { PM.low = Object.assign({ g, at: Math.floor(g.time) }, o); }
  return o;
}
function perfLine(o) { return L('Sim') + ' ' + o.sim.toFixed(1) + ' ms · ' + L('Zeichnen') + ' ' + o.draw.toFixed(1) + ' ms · ' + L('längstes Bild') + ' ' + Math.round(o.max) + ' ms · ' + o.ships + ' ' + L('Schiffe') + (o.res ? ' · ' + o.res : '')
  + (o.samples?'\nP50 / P95 / P99   '+[o.p50,o.p95,o.p99].map(k=>k.toFixed(1)).join(' / ')+' ms':'')
  /* bewusst sprachneutral (Messwerte zum Weitergeben) */
  + (o.tris !== undefined ? '\n' + Math.round(o.tris / 1000) + 'k tris · ' + o.calls + ' calls' + (o.lod ? ' · LOD ' + o.lod : '') + (o.bldgs !== undefined ? ' · ' + o.bldgs + ' bldg · ' + o.shots + ' shots' : '') + (o.mem ? ' · ' + o.mem + ' MB' : '') + ' · v' + (window.RA_APPV || window.RA_VERSION || 'dev') : ''); }
function fpsMeter(t) {
  _fpsN++; if (!_fpsT) { _fpsT = t; return; }
  const span = t - _fpsT; if (span < 1000) return;
  const fps = Math.round(_fpsN * 1000 / span); _fpsT = t; _fpsN = 0;
  const pm = perfTick(fps);
  const box = document.getElementById('fpsBox');
  if (box && box.hidden === !!SET.fps) box.hidden = !SET.fps;
  if (box && SET.fps) {
    let q = SET.qual === 'ultra' ? 'Ultra' : SET.qual === 'low' ? L('Sparsam') : L('Hoch');
    if (R.mode3d && typeof RA3D !== 'undefined' && RA3D.quality) { try { const k = RA3D.quality(); q += ' · 3D ×' + k.scale.toFixed(2) + (k.bloom ? ' · Bloom' : ''); } catch (e) { /* nichts */ } } else q += ' · 2D';
    if (!_gpu && R.mode3d && RA3D.gpu) _gpu = RA3D.gpu();
    const gn = _gpu && _gpu.name ? _gpu.name.replace(/^ANGLE \(|\)$/g, '').replace(/Direct3D11.*|vs_\d.*|\(0x[0-9A-F]+\)/gi, '').slice(0, 60) : '';
    box.textContent = fps + ' FPS · ' + q + (gn ? ' · ' + gn : '') + (SET.fps === 'perf' ? '\n' + perfLine(pm) : ''); box.className = fps < 25 ? 'bad' : fps < 40 ? 'slow' : '';
  }
  /* Ohne Hardwarebeschleunigung (Software-Rasterung) einmal deutlich darauf hinweisen */
  if (!_gpuWarn && R.mode3d && RA3D.gpu && UI.g && !UI.attract) { _gpuWarn = true; const gi = _gpu || RA3D.gpu(); if (gi && gi.soft) toast(L('Der Browser rechnet die 3D-Grafik ohne Grafikkarte. Bitte in den Browser-Einstellungen die Hardwarebeschleunigung einschalten – oder 2D wählen.'), 'bad', 9000); }
  /* Ultra: fünf Sekunden in Folge unter 40 Bildern im laufenden Spiel → zurück auf Hoch (Ultra soll nur flüssig laufen) */
  const live = UI.g && !UI.g.over && !UI.paused && !UI.attract && SET.pwr !== 'save';
  if (SET.qual === 'ultra' && live && !window.__RA_TEST && !SET.hold) { _ultraLow = fps < 40 ? _ultraLow + 1 : 0; if (_ultraLow >= 5) { _ultraLow = 0; SET.qual = 'auto'; applySet(); savePrefs(); toast(L('Ultra ist für dieses Gerät zu viel – Qualität auf Hoch gestellt. Wer Ultra trotzdem will: Einstellungen → Qualität bei niedriger Bildrate → Halten.'), '', 6000); } } else _ultraLow = 0;
}
function frame(t) {
  requestAnimationFrame(frame);
  /* Stromsparen: höchstens etwa 30 Bilder je Sekunde */
  if (SET.pwr === 'save' && t - _last < 31) return;
  let dt = (t - _last) / 1000;
  if (_last && t - _last > PM.max && t - _last < 5000) PM.max = t - _last;
  _last = t;
  record61(t); perfWatch(dt); fpsMeter(t);
  if (!(dt > 0)) dt = 0.016;
  if (dt > 0.1) dt = 0.1;
  if (UI.cqOpen) { cqFrame(dt); MUS.tick(); return; }
  if (UI.loading) return;   /* Fassung 24: Ladebildschirm */
  const g = UI.g;
  if (!g) return;
  /* Fassung 22: aktive Pause (UI.apause, play.js) hält nur die Simulation an – Kamera und Bedienung bleiben */
  const mp = UI.kind === 'mp' && NET.live, live = !UI.paused && !UI.askOpen, run = live && !UI.apause && !(UI.photo && !mp);   /* Fassung 40: Fotomodus hält an (außer im Mehrspieler) */
  const pm0 = performance.now();
  if (run && mp) mpFrame(g, dt);
  else if (run) {
    const speed = UI.attract ? (g.time < 200 ? 6 : 1.5) : (UI.speed || 1) * (UI.slow ? 0.15 : 1) * (UI.slowmo || 1) * (UI.cineK || 1);   /* Fassung 22: Zeitlupe (play.js); Fassung 40: Kinomoment */
    _acc += dt * speed;
    let n = 0;
    const maxN = UI.attract ? 8 : 4;
    while (_acc >= STEP && n < maxN) {
      ipMark(g); stepGame(g); n++; _acc -= STEP;
      if (g.ev.length) { if (!UI.attract) UI.consume(g.ev); R.consume(g.ev); g.ev.length = 0; }
    }
    if (_acc > STEP * 2) _acc = 0;
  }
  if (live) {
    if (UI.attract) {
      if (g.over || g.time > 1500) { startAttract(); return; }
      const cam = R.cam, vw = R.cssW / cam.z, vh = R.cssH / cam.z;
      let tx, ty;
      if (R.lastAct && R.time - R.lastAct.t < 7) { tx = R.lastAct.x; ty = R.lastAct.y; }
      else { const p = g.players[Math.floor(R.time / 12) % g.players.length].start; tx = p.x; ty = p.y; }
      const k = Math.min(1, dt * 0.5);
      cam.x += (tx - vw / 2 - cam.x) * k; cam.y += (ty - vh / 2 - cam.y) * k;
      R.clampCam();
    } else {
      pinchApply();
      const ks = UI.keys, sp = 620 * dt / R.cam.z;
      let mx = 0, my = 0;
      if (ks.KeyA || ks.ArrowLeft) mx -= 1; if (ks.KeyD || ks.ArrowRight) mx += 1;
      if (ks.KeyW || ks.ArrowUp) my -= 1; if (ks.KeyS || ks.ArrowDown) my += 1;
      if (mx || my) { R.cam.x += mx * sp; R.cam.y += my * sp; R.clampCam(); UI.glide = null; }
      /* Fassung 37: Ausgleiten nach dem Wischen (Reibung ~4/s) und weicher Mausrad-Zoom (Rest je Bild zu einem Teil) */
      if (UI.glide) { const gl = UI.glide, f = Math.exp(-dt * 4.2); R.cam.x += gl.vx * dt; R.cam.y += gl.vy * dt; gl.vx *= f; gl.vy *= f; R.clampCam(); if (Math.hypot(gl.vx, gl.vy) * R.cam.z < 14) UI.glide = null; }
      if (UI.zq) { const q = UI.zq, st = Math.abs(q.rem) < 0.004 ? q.rem : q.rem * Math.min(1, dt * 14); R.zoomAt(q.x, q.y, Math.exp(st)); q.rem -= st; if (q.rem === 0 || Math.abs(q.rem) < 1e-4) UI.zq = null; }
    }
  }
  const pm1 = performance.now();
  if (!UI.attract) { cineFrame(); clipFrame(); }   /* Fassung 40: Kinomoment führt die Kamera; Fassung 41: Highlights folgen dem Geschehen */
  ipApply(g, Math.max(0, Math.min(1, _acc / STEP)));
  try { R.frame(run ? dt : 0.0001, run ? dt : 0); }
  catch (err) {
    if (!R.mode3d) throw err;
    R.fallback3d(err);
    R.frame(0.0001, 0);
  } finally { ipRestore(); }
  if (UI.snapCb) { const cb = UI.snapCb; UI.snapCb = null; try { cb(); } catch (e) { /* Aufnahme misslungen */ } }   /* Fassung 40: Foto direkt nach dem Zeichnen */
  if (CLIP.busy && (CLIP.mode === 'play' || CLIP.mode === 'warm')) clipDraw();   /* Fassung 41: Videobild direkt nach dem Zeichnen */
  PM.sim += pm1 - pm0; PM.draw += performance.now() - pm1; PM.n++;
  misUiFrame(dt, run && !UI.attract);
  MUS.tick();
  if (!UI.attract) {
    if (t - _miniT > 150) { _miniT = t; R.drawMini(); }
    if (t - _hudT > 130) { _hudT = t; hudUpdate(); }
    if (run && t - UI.saveAt > AUTOSAVE_MS) { UI.saveAt = t; saveNow(); }
    /* Bildzeiten: läuft das Spiel zu langsam, Zierrat sparen, dann die Auflösung senken (nur 2D; der 3D-Renderer regelt selbst) */
    if (run) { _fAcc += dt; _fN++; }
    if (_fN >= 90 || (_fN >= 12 && _fAcc > 1.5)) {
      const avg = _fAcc / _fN; _fAcc = 0; _fN = 0;
      if (!window.__RA_TEST && !SET.hold && SET.qual === 'auto' && !R.mode3d && avg > 0.026) { if (R.detail > 1) { R.detail = 1; fxTier56(1); } else if (R.qScale > 0.55) { R.qScale = Math.max(0.5, R.qScale - 0.17); R.resize(); } }
    }
  }
}
(function boot() {
  R.init($('view'), $('mini'), $('view3d'));
  R.cv3.addEventListener('webglcontextlost', e => {
    e.preventDefault(); R.lost3d = true;
    if (R.mode3d) R.fallback3d(e.type);
  });
  R.cv3.addEventListener('webglcontextrestored', () => { R.lost3d = false; });
  loadPrefs();
  setLang(SET.lang);
  initInput();
  initHudStatic();
  initSettings();
  initMp();
  initCampaign();
  initConquest();
  appInit(); fbInit(); rateInit(); hpInit(); rpInit(); progInit(); cardInit(); remInit(); cxInit(); phInit(); clipInit(); pgsInit();
  plInit();       /* Fassung 22: Spielhilfen (play.js) */
  initEditor();   /* KARTENEDITOR (editor.js): eigene Karten eintragen, Knopf im Hauptmenü */
  applySet();
  $('mSkirm').addEventListener('click', () => { SND.init(); SND.play('click'); if (MENU.mode !== 'skirmish') { MENU.mode = 'skirmish'; } menuPage('setup'); });
  $('mWaves').addEventListener('click', () => { SND.init(); SND.play('click'); if (MENU.mode === 'skirmish') MENU.mode = 'quarantine'; menuPage('setup'); });
  $('mBack').addEventListener('click', () => { SND.play('click'); menuPage('home'); });
  $('mStart').addEventListener('click', () => { SND.init(); launch(startSkirmish); });
  $('mCont').addEventListener('click', () => { SND.init(); launch(() => continueGame()); });
  $('mLoad').addEventListener('click', () => { SND.init(); SND.play('click'); openLoad(); });
  $('loadClose').addEventListener('click', () => { $('loadWin').hidden = true; SND.play('click'); });
  for (const n of [1, 2, 3]) $('pSave' + n).addEventListener('click', () => { const ok = saveSlot(n); toast(ok ? L('Gespeichert in Platz {0}.', n) : L('Hier kann nicht gespeichert werden.'), ok ? 'good' : 'warn', 2500); SND.play(ok ? 'click' : 'err'); pauseSlots(); });
  $('mSandbox').addEventListener('click', () => { SND.init(); launch(startSandbox); });
  $('pRestart').addEventListener('click', () => launch(() => beginGame(UI.opts, UI.kind)));
  $('pQuit').addEventListener('click', () => { if (UI.kind === 'mp' && NET.live) mpLeave(); if (UI.kind === 'mis') { toCampaign(); return; } if (UI.kind === 'cq') { cqRetreat(); return; } toMenu(); });
  $('eAgain').addEventListener('click', () => { if (UI.kind === 'mp') { mpToLobby(); return; } launch(() => beginGame(UI.opts, UI.kind)); });
  $('eMenu').addEventListener('click', () => { if (UI.kind === 'mp' && NET.open) mpLeave(); if (UI.kind === 'mis') { toCampaign(); return; } toMenu(); });
  /* Fassung 45: in der Android-App kein Web-Vollbild – die App läuft ohnehin randlos, die Taste tat dort nichts */
  const fsOk = !!(document.fullscreenEnabled && document.documentElement.requestFullscreen) && !(typeof appNative === 'function' && appNative());
  const enterFs = quiet => {
    try {
      const pr = document.documentElement.requestFullscreen({ navigationUI: 'hide' });
      if (pr && pr.then) pr.then(() => { if (screen.orientation && screen.orientation.lock) screen.orientation.lock('landscape').catch(() => {}); }).catch(() => { if (!quiet) toast(L('Vollbild ist hier nicht verfügbar'), 'warn'); });
    } catch (e) { /* nicht verfügbar */ }
  };
  const toggleFs = () => { if (document.fullscreenElement) { UI.fsOff = true; try { document.exitFullscreen().catch(() => {}); } catch (e) { /* egal */ } } else { UI.fsOff = false; UI.fsPause = false; enterFs(false); } };
  for (const id of ['mFull', 'pFull']) { $(id).hidden = !fsOk; $(id).addEventListener('click', e => { e.stopPropagation(); toggleFs(); }); }
  let fsWas = false;
  document.addEventListener('click', e => {
    if (e.pointerType ? e.pointerType === 'mouse' : UI.mouse) return;
    if (e.target && e.target.closest && e.target.closest('#mStart,#mCont,#eAgain,#pRestart')) UI.fsPause = false;
    if (fsOk && !UI.fsOff && !UI.fsPause && !document.fullscreenElement) enterFs(true);
  }, true);
  if (fsOk) document.addEventListener('fullscreenchange', () => { const on = !!document.fullscreenElement; if (fsWas && !on && !UI.fsOff) UI.fsPause = true; fsWas = on; setTimeout(layout, 120); });
  window.addEventListener('resize', layout); window.addEventListener('resize', () => requestAnimationFrame(abilsPlace));
  window.addEventListener('orientationchange', () => setTimeout(layout, 250));
  if (window.ResizeObserver) new ResizeObserver(() => { if (!$('hud').hidden) layout(); }).observe($('bottom'));
  document.addEventListener('visibilitychange', () => { if (document.hidden) { if (UI.g && !UI.attract && !UI.endShown && UI.kind !== 'mp') { setPaused(true); try { saveNow(); } catch (e) { /* Speichern optional */ } } SND.sleep(); } else { SND.wake(); if (UI.g && !UI.attract) keepAwake(); } });
  window.addEventListener('pagehide', () => { if (!UI.paused) saveNow(); });
  document.addEventListener('gesturestart', e => e.preventDefault());
  window.RA = { I18N, setLang, langRefresh, L, T, UI, R, MENU, SET, NET, MPL, MPU, CAMP, RADIO, CQS, cqOpen, cqLoad, cqSave, cqClose, cqLeave, mpPack, mpUnpack, mpOpen, beginGame, startSkirmish, saveNow, clearSave, continueGame, issue, toMenu, misStart, openBrief, campRender, menuPage, step(n) { const g = UI.g; for (let i = 0; i < n && !g.over; i++) { stepGame(g); if (g.ev.length) { if (!UI.attract) UI.consume(g.ev); R.consume(g.ev); g.ev.length = 0; } } } };
  menuRender();
  startAttract();
  requestAnimationFrame(frame);
  /* Fassung 25: Startbild darf gehen, sobald das erste Bild des Menüs steht */
  requestAnimationFrame(() => requestAnimationFrame(() => { try { if (window.__bootDone) window.__bootDone(); } catch (e) { /* egal */ } }));
})();
