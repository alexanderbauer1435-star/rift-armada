/* ===== ai.js ===== */
'use strict';
/* =====================================================================
   KI – Wirtschaft aufbauen, ausbreiten, Flotte sammeln, angreifen, verteidigen. Drei Stufen (AI_LEVELS).
   Die KI benutzt dieselben Befehle wie der Spieler (cmdBuild, cmdTrain, cmdMove …) und sieht nur, was ihre Sensoren
   sehen; nur die Startplätze der Gegner kennt sie wie jeder Spieler aus der Kartenübersicht.
   ===================================================================== */
/* Fassung 41: Persönlichkeit (AI_PERS in data.js), ohne Angabe ausgewogen */
function aiPers(A) { return AI_PERS[A.pers] || AI_PERS.balanced; }
function aiInit(level) { return { lvl: level, cfg: AI_LEVELS[level] || AI_LEVELS[2], next: 2 + level, atk: null, atkT: 0, tur: 0, lastB: -99, exp: 0, retreat: 0 }; }
/* Freien Platz für eine Station um einen Ankerpunkt suchen (Ringe nach außen, deterministisch über g.rng) */
function aiSpot(g, pi, role, ax, ay, r0, r1) {
  for (let r = r0; r <= r1; r += 46) {
    const n = Math.max(6, Math.round(r / 30)), a0 = g.rng() * TAU;
    for (let i = 0; i < n; i++) { const a = a0 + i * TAU / n, x = ax + dcos(a) * r, y = ay + dsin(a) * r; if (!canPlace(g, pi, role, x, y)) return { x, y }; }
  }
  return null;
}
function aiBuild(g, pi, role, ax, ay, r0, r1) {
  const p = g.players[pi], def = bdef(g, pi, role);
  if (!def || !canPay(p, bcost(p, def)) || buildReq(g, pi, role)) return false;
  const builders = g.ships.filter(u => !u.dead && !u.derelict && !u.crip && !u.limp && u.owner === pi && u.def.build && !(u.o.rescue && g.time < u.o.rescue) && (u.o.t === 'idle' || u.o.t === 'move'));
  if (!builders.length) return false;
  const s = aiSpot(g, pi, role, ax, ay, r0, r1);
  if (!s) return false;
  const why = cmdBuild(g, pi, [builders[0].id], role, s.x, s.y);
  if (!why) p.ai.lastB = g.time;
  return !why;
}
function aiTrain(g, pi, id) {
  const yards = g.bldgs.filter(b => !b.dead && b.owner === pi && b.role === 'yard' && b.done && !yardOffline(g, b, SHIPS[id]) && b.lv >= SHIPS[id].yard).sort((a, b) => a.q.length - b.q.length);
  if (!yards.length) return false;
  return !cmdTrain(g, pi, yards[0].id, id);
}
/* Die KI prüft Aufträge nur in ihren Denkpausen. Ein verstrichener Termin bleibt fällig,
   auch wenn die Denkpause mehrere Simulationsschritte übersprungen hat. */
function aiDue(A, key, tick, interval) {
  if (tick < (A[key] || 0)) return false;
  A[key] = tick + interval;
  return true;
}
/* Nur unveränderliche Kopien der letzten Sichtung. Bei erneuter Aufklärung verschwindet
   eine leere Position sofort. Außer Sicht erfahren wir weder Abriss noch Ausbau. */
function aiObserve(g, pi) {
  const A = g.players[pi].ai;
  const intel = (A.intel || []).filter(b => g.players[b.owner].alive && g.tick - b.at < 5400 && !visAt(g, pi, b.x, b.y));
  for (const b of g.bldgs) {
    if (b.dead || !foes(g, pi, b.owner) || g.players[b.owner].neutral || !canSee(g, pi, b)) continue;
    intel.push({ id: b.id, x: b.x, y: b.y, role: b.role, owner: b.owner, lv: b.lv, hp: b.hull + (b.shield || 0), at: g.tick });
  }
  A.intel = intel;
  return intel;
}
function aiFfaK(g, pi) {
  const p = g.players[pi], teams = new Set(), cnt = g.players.map(() => 0);
  for (const q of g.players) if (q.alive && !q.neutral && !q.threat && !q.pirate && q.team !== p.team) teams.add(q.team);
  if (teams.size < 2) return null;
  for (const b of p.ai.intel || []) cnt[b.owner]++;
  const mx = Math.max(1, ...cnt);
  return cnt.map(n => n ? 0.55 + 0.9 * n / mx : 1);
}
/* Suchflug zuerst zum öffentlichen Startpunkt. Ist er aufgeklärt, folgen die
   benachbarten Sektoren, danach auch ältere Sichtungen und bereits besuchte Orte.
   Die Suchliste hängt weder von verborgenen Gebäuden noch von der Navigation ab. */
function aiSweep(g, pi, x, y) {
  const p = g.players[pi], A = p.ai, s = aiEnemyStart(g, pi);
  if (!s) return null;
  const at = (x, y) => p.explored[clamp((y / VIS) | 0, 0, g.vh - 1) * g.vw + clamp((x / VIS) | 0, 0, g.vw - 1)];
  if (!at(s.x, s.y) && !A.sweep) A.sweep = { x: s.x, y: s.y, until: g.tick + 3600 };
  const last = A.sweep;
  if (last && last.until > g.tick && !visAt(g, pi, last.x, last.y) && hyp(x - last.x, y - last.y) > 160)
    return { x: last.x, y: last.y };
  const nx = Math.ceil(g.map.w / 480), ny = Math.ceil(g.map.h / 480), visited = A.sweepAt || (A.sweepAt = {});
  let best = null, score = Infinity;
  for (let i = 0; i < nx * ny; i++) {
    const tx = ((i % nx) + 0.5) * g.map.w / nx, ty = (Math.floor(i / nx) + 0.5) * g.map.h / ny;
    if (visAt(g, pi, tx, ty)) continue;
    const d = hyp(tx - x, ty - y) + 0.35 * hyp(tx - s.x, ty - s.y)
      + (at(tx, ty) ? 550 : 0) + (visited[i] ? Math.max(0, 16000 - (g.tick - visited[i])) : 0);
    if (d < score) { best = { x: tx, y: ty, i }; score = d; }
  }
  if (!best) return { x: s.x, y: s.y };
  visited[best.i] = g.tick;
  A.sweep = { x: best.x, y: best.y, until: g.tick + 1800 };
  return { x: best.x, y: best.y };
}
function aiEnemyStart(g, pi) {
  const p = g.players[pi], K = aiFfaK(g, pi);
  let best = null, bd = 1e9;
  for (const q of g.players) { if (!q.alive || q.neutral || q.threat || q.team === p.team) continue; const d = hyp(q.start.x - p.start.x, q.start.y - p.start.y) * (K ? K[q.id] : 1); if (d < bd) { bd = d; best = q.start; } }
  return best;
}
/* Nächstes bekanntes feindliches Ziel: sichtbare Station, sonst der Startplatz des nächsten Gegners */
function aiTarget(g, pi, x, y) {
  let best = null, bd = 1e9;
  /* Teamspiel: Ziele, die ein Verbündeter gerade angreift, sind deutlich attraktiver (gemeinsamer Angriff) */
  const p = g.players[pi], K = aiFfaK(g, pi), focus = new Set(); for (const q of g.players) if (q !== p && q.alive && !q.neutral && q.team === p.team && q.ai && q.ai.atk && q.ai.atk.tid) focus.add(q.ai.atk.tid);
  for (const b of p.ai.intel || []) {
    const q = g.players[b.owner], far = hyp(b.x - q.start.x, b.y - q.start.y) > 1300;
    let d = hyp(b.x - x, b.y - y) + (b.role === 'base' && !far ? 300 : 0)
      + (TUR_ROLES[b.role] ? 200 : 0) - (focus.has(b.id) ? 900 : 0)
      - (far && ['refinery', 'base', 'relay'].includes(b.role) ? 350 : 0)
      + (g.tick - b.at) / 5;
    if (p.ai.atk?.route?.dry && b.at === g.tick && ['refinery','relay','reactor'].includes(b.role) &&
        !(p.ai.intel || []).some(t => TUR_ROLES[t.role] && hyp(t.x-b.x,t.y-b.y) < 400)) d -= 500;
    if (K && d > 0) d *= K[b.owner];
    if (d < bd) { bd = d; best = { x: b.x, y: b.y, id: b.id }; }
  }
  if (best) { p.ai.sweep = null; return best; }
  return aiSweep(g, pi, x, y);
}
/* 61: Der Angriff wird vom Verband statt vom ersten Scout aus geplant.
   Zwei erfolglose Planungsintervalle lösen einen Flankenversuch aus.
   Der Kern hält die Front. Nur schnelle Schiffe schauen um die Deckung.
   Bei der Gefahrenbewertung zählen eigene Sichtungen und Kartenränder. */
function aiAdvance61(g, pi, alive) {
  const p = g.players[pi], A = p.ai, atk = A.atk;
  const x = alive.reduce((v,u) => v+u.x,0)/alive.length;
  const y = alive.reduce((v,u) => v+u.y,0)/alive.length;
  const tg = aiTarget(g, pi, x, y);
  if (!tg) { A.atk = null; return; }
  const last = atk.route, dist = hyp(tg.x-x, tg.y-y), kills = p.stats.kills + p.stats.razed;
  const mark = (A.intel || []).find(b => b.id === tg.id);
  const same = last && last.x === tg.x && last.y === tg.y &&
    dist >= last.dist - 110 && kills === last.kills &&
    !(mark && mark.at === g.tick && mark.hp < last.hp - 10);
  atk.t0 = g.time;
  atk.tid = tg.id || 0;
  atk.route = { x:tg.x, y:tg.y, dist, kills, hp: mark ? mark.hp : 0, dry:same ? last.dry+1 : 0 };
  let scouts = [];
  if (A.lvl >= 2 && atk.route.dry >= 2) {
    atk.route.dry = 0;
    const pool = alive.filter(u => u.def.cls === 's' && !u.def.art && !u.def.heal &&
      u.o.t !== 'escort' && !u.retreat && u.hull > u.hullMax * 0.6 && !u.hold);
    pool.sort((a,b) => b.def.speed - a.def.speed || a.id-b.id);
    scouts = pool.slice(0, Math.min(3, Math.floor(alive.length / 3)));
    if (scouts.length) {
      const toward = datan2(tg.y-y, tg.x-x);
      const base = clamp(dist - 220, 0, 620);
      let flank = null;
      for (const sign of [-1,1]) {
        const tx = x + dcos(toward)*base - dsin(toward)*sign*530;
        const ty = y + dsin(toward)*base + dcos(toward)*sign*530;
        if (tx < 80 || ty < 80 || tx > g.map.w-80 || ty > g.map.h-80) continue;
        const pt = (ty/NAV|0) * g.map.gw + (tx/NAV|0);
        if (g.map.nav[scouts[0].cls][pt] & 1) continue;
        let risk = sign === atk.side ? 160 : 0;
        for (const b of A.intel || []) if (TUR_ROLES[b.role] || b.role === 'base')
          risk += Math.max(0, 660 - hyp(b.x-tx, b.y-ty));
        for (const e of g.ships) if (!e.dead && !e.derelict && foes(g,pi,e.owner) && armed(e) && canSee(g,pi,e))
          risk += Math.max(0, 500 - hyp(e.x-tx, e.y-ty));
        if (!flank || risk < flank.risk) flank = {sign, tx, ty, risk};
      }
      if (flank) {
        atk.side = flank.sign; atk.probes = (atk.probes || 0)+1;
        cmdMove(g, scouts, flank.tx, flank.ty, false, 'wedge');
      } else scouts = [];
    }
    // Ohne verfügbare Aufklärer den Suchsektor beim nächsten Planungsintervall wechseln.
    if (!scouts.length) A.sweep = null;
  }
  const ready = alive.filter(u => !scouts.includes(u) && (u.o.t === 'idle' || (u.o.t === 'move' && !u.o.am)));
  if (ready.length) cmdMove(g, ready, tg.x, tg.y, true, 'roles');
}
const AI_DOLE = { ice: 8, ore: 4 };
/* Schalter für Messläufe (tools/balance/matrix.js, Umgebung AIOPT='{"caut":0}') */
var AI_OPT = { caut: 1, fit: 1, focus: 1, raid: 1 };
/* Fenster für den ersten Angriff je Stärke (Sekunden): Leicht spät, Schwer früher – innerhalb des Fensters zufällig */
const AI_FIRST = { 1: [420, 600], 2: [300, 480], 3: [240, 360] };   /* Fassung 24: früher Druck (vorher 9–15 / 7–13 / 5–10 min) */
function aiThink(g, pi) {
  const p = g.players[pi], A = p.ai, cfg = A.cfg, f = p.faction, t = g.time;
  /* Brood: alles ist Biomasse (Eis); Erz-Schwellen gelten dann für Eis */
  const ore = p.F.bio ? p.ice : p.ore;
  const mine = g.bldgs.filter(b => !b.dead && b.owner === pi), base = mine.find(b => b.role === 'base');
  /* Notgroschen: hat die KI seit 45 s nichts verdient und ist fast pleite, bekommt sie ein kleines Grundeinkommen
     (etwa ein Frachter in 40 s) – genug, um Frachter und eine Raffinerie neu zu bauen, nicht genug für eine Flotte */
  if (A.earnT === undefined || p.stats.earned > A.earned) { A.earned = p.stats.earned; A.earnT = t; }
  const broke = t - A.earnT > 45 && (p.ice < 400 || (!p.F.bio && p.ore < 250)) && mine.some(b => b.done);
  if (broke) { const dtA = Math.min(5, t - (A.doleT || t)); p.ice += AI_DOLE.ice * dtA; if (!p.F.bio) p.ore += AI_DOLE.ore * dtA; A.dole = (A.dole || 0) + dtA; }
  /* Erz-Notgroschen: viel Eis, aber seit 60 s kein Erz mehr (alle Erzfelder leer) – sonst steht die Flotte still */
  if (!p.F.bio) { if (A.oreT === undefined || p.ore > (A.oreLast || 0) + 1) A.oreT = t; A.oreLast = p.ore; if (!broke && t - A.oreT > 60 && p.ore < 200 && mine.some(b => b.done)) { p.ore += AI_DOLE.ore * Math.min(5, t - (A.doleT || t)); } }
  A.doleT = t;
  /* Schiffe mit Sonderauftrag (u.task, etwa Wache an einer Kolonie) führt die KI nicht */
  const ships = g.ships.filter(u => !u.dead && !u.derelict && !u.crip && !u.limp && u.owner === pi && u.def.role !== 'fighter' && !u.task && !u.gar);
  const builders = ships.filter(u => u.def.build), tankers = ships.filter(u => u.def.cargo), fleet = ships.filter(u => armed(u) && !u.retreat && !u.rfq);
  /* Gefecht (Mittel, Schwer): angeschlagene Schiffe ab Fregatte ziehen sich zur Werft zurück und kommen repariert wieder */
  /* (nicht die Legion: ihre Helden fallen als ruhende Wracks und werden vom Restorer geweckt – Rückzug kostete sie Partien) */
  if (A.lvl >= 2 && AI_OPT.caut && f !== 'legion') for (const u of fleet) if (u.stance === 0 && (u.def.cls !== 's' || u.def.cp >= 2)) u.stance = 3;
  /* Aufklärung: welche Größenklassen hat der Gegner? (gleitendes Mittel über die gesichteten Schiffe) */
  aiObserve(g, pi);
  aiScout(g, pi);
  /* Hat die letzte Basis den Besitzer gewechselt oder ist sie gefallen?
     Diese Prüfung muss vor dem Abbruch bei leerer Stationsliste laufen. */
  if (!base && !p.nob && !buildReq(g, pi, 'base')) {
    if (!builders.length) {
      if (!mine.some(b => b.role === 'yard' && b.q.some(it => SHIPS[it.id].build))) aiTrain(g, pi, BUILDER[f]);
      return;
    }
    const u = builders.find(u => u.o.t !== 'build') || builders[0];
    if (canPay(p, bcost(p, bdef(g, pi, 'base')))) {
      const spot = aiSpot(g, pi, 'base', u.x, u.y, 100, 640) || aiSpot(g, pi, 'base', p.start.x, p.start.y, 0, 900);
      if (spot && !cmdBuild(g, pi, [u.id], 'base', spot.x, spot.y)) A.lastB = t;
      return;
    }
    if (!mine.length && !g.sites.some(s => s.kind === 'refplat' && s.owner === pi)) {
      let dest = null, dist = Infinity;
      for (const st of g.sites) if (!st.done && st.kind === 'refplat' && (st.owner < 0 || foes(g, pi, st.owner))) {
        const d = hyp(st.x - u.x, st.y - u.y);
        if (d < dist) { dest = st; dist = d; }
      }
      if (dest && dist > dest.r + 60 && (u.o.t !== 'move' || u.o.x !== dest.x || u.o.y !== dest.y)) cmdMove(g, [u], dest.x, dest.y, false);
    }
  }
  const anchor = base || mine[0];
  if (!anchor) return;
  const yards = mine.filter(b => b.role === 'yard' && b.done && !b.off), refs = mine.filter(b => b.role === 'refinery'), reactors = mine.filter(b => b.role === 'reactor');
  const lab = mine.find(b => b.role === 'lab'), relays = mine.filter(b => b.role === 'relay'), turrets = mine.filter(b => b.role === 'turret' || b.role === 'flak' || b.role === 'spore');
  const building = mine.filter(b => !b.done), toward = aiEnemyStart(g, pi) || { x: g.map.w / 2, y: g.map.h / 2 };
  const dirA = datan2(toward.y - anchor.y, toward.x - anchor.x);
  /* Bauschiff weg: ersetzen, sonst Baustellen weiterbauen */
  if (!builders.length) { if (yards.length) aiTrain(g, pi, BUILDER[f]); }
  else {
    const idle = builders.filter(u => u.o.t === 'idle');
    for (const b of building) if (idle.length && !builders.some(u => u.o.t === 'build' && u.o.bid === b.id)) { cmdResume(g, pi, [idle[0].id], b.id); idle.shift(); }
    /* Legion: ruhende Heldenschiffe wieder erwecken */
    if (f === 'legion' && idle.length && yards.length && !building.length) aiRescue(g, pi, idle);
    /* zweites Bauschiff auf Schwer */
    if (cfg.exp >= 3 && builders.length < 2 && t > 240 && yards.length && p.ice > 800) aiTrain(g, pi, BUILDER[f]);
  }
  /* ---- Wirtschaft (höchstens eine Station je Denkpause) ---- */
  let built = false;
  const rich = p.ice > 500 && ore > 250;
  /* ausgehungert: an keiner eigenen Raffinerie liegt noch ein ergiebiges Vorkommen – dann hat die Ausbreitung Vorrang
     (sonst gibt eine Fraktion, die alles in Schiffe steckt, nie genug für eine neue Raffinerie aus) */
  const refsNow = mine.filter(b => b.role === 'refinery' && b.done);
  let left = 0; for (const n of g.nodes) if (n.amount > 0 && refsNow.some(r => hyp(n.x - r.x, n.y - r.y) < 560)) left += n.amount;
  const starving = t > 150 && left < 6000;
  if (!mine.some(b => b.role === 'yard')) built = aiBuild(g, pi, 'yard', anchor.x + dcos(dirA) * 60, anchor.y + dsin(dirA) * 60, 150, 320);
  if (!built && p.eUse + 8 >= p.eGen && !building.some(b => b.role === 'reactor')) built = aiBuild(g, pi, 'reactor', anchor.x, anchor.y, 130, 360);
  if (!built && p.cpUse + p.queued + 4 >= p.cpMax && !building.some(b => b.role === 'relay') && relays.length < 4) built = aiBuild(g, pi, 'relay', anchor.x, anchor.y, 140, 380);
  /* Ausbreitung: neue Raffinerie an einem Vorkommen ohne eigene Raffinerie in der Nähe */
  if (!built && t > 60 && !building.some(b => b.role === 'refinery')) {
    const want = refs.length < 1 + Math.min(cfg.exp, 1 + Math.floor(t / 240));
    if ((want || starving) && (rich || (starving && p.ice > 150))) {
      let bestN = null, bd = 1e9;
      for (const n of g.nodes) {
        if (n.amount < n.max * 0.3) continue;
        if (refs.some(r => hyp(r.x - n.x, r.y - n.y) < 520)) continue;
        if (g.bldgs.some(b => !b.dead && b.owner !== pi && canSee(g, pi, b) && hyp(b.x - n.x, b.y - n.y) < 480)) continue;
        const hasOre = !p.F.bio && refs.some(r => g.nodes.some(q => q.kind === 'ore' && q.amount > 0 && hyp(q.x - r.x, q.y - r.y) < 520));
        const d = hyp(n.x - anchor.x, n.y - anchor.y) + (!p.F.bio && n.kind === 'ore' ? (hasOre ? 150 : -400) : 0);
        if (d < bd) { bd = d; bestN = n; }
      }
      if (bestN) {
        const a = datan2(anchor.y - bestN.y, anchor.x - bestN.x), d = bestN.r + 140;
        built = aiBuild(g, pi, 'refinery', bestN.x + dcos(a) * d, bestN.y + dsin(a) * d, 0, 160);
        /* zu weit von der Basis: erst ein Relais als Brücke */
        const whyP = canPlace(g, pi, 'refinery', bestN.x + dcos(a) * d, bestN.y + dsin(a) * d);
        /* weit weg: lieber eine Außenbasis direkt am Vorkommen (sobald bezahlbar), sonst Relais als Brücke */
        if (!built && (whyP === 'Zu weit von der Basis' || whyP === 'Außerhalb des Netzes') && !building.some(b => b.role === 'base') && canPay(p, bcost(p, bdef(g, pi, 'base')))) {
          const a3 = datan2(anchor.y - bestN.y, anchor.x - bestN.x); built = aiBuild(g, pi, 'base', bestN.x + dcos(a3) * (bestN.r + 230), bestN.y + dsin(a3) * (bestN.r + 230), 0, 200);
        }
        if (!built && (whyP === 'Zu weit von der Basis' || whyP === 'Außerhalb des Netzes') && mine.filter(b => b.role === 'relay').length < 8 && !building.some(b => b.role === 'relay')) {
          let nearest = null, nd = 1e9;
          for (const b of mine) { if (!b.done) continue; const q = hyp(b.x - bestN.x, b.y - bestN.y); if (q < nd) { nd = q; nearest = b; } }
          if (nearest) { const a2 = datan2(bestN.y - nearest.y, bestN.x - nearest.x), rd = f === 'nexus' ? 330 : 380; built = aiBuild(g, pi, 'relay', nearest.x + dcos(a2) * rd, nearest.y + dsin(a2) * rd, 0, 120); }
        }
      }
    }
  }
  if (!built && !lab && yards.length && t > 120 && rich && !building.some(b => b.role === 'lab')) built = aiBuild(g, pi, 'lab', anchor.x - dcos(dirA) * 80, anchor.y - dsin(dirA) * 80, 150, 340);
  /* Verteidigung: Türme vor der Basis und an Raffinerien */
  if (!built && t > 90 && turrets.length < Math.max(0, cfg.def * 2 + Math.min(4, Math.floor(t / 300)) + aiPers(A).tur) && rich && !building.some(b => b.role === 'turret' || b.role === 'flak' || b.role === 'spore')) {
    const role = f === 'mars' && turrets.length % 3 === 2 ? 'flak' : f === 'brood' && turrets.length % 3 === 2 ? 'spore' : 'turret';
    const at = turrets.length % 2 === 0 || refs.length < 2 ? anchor : refs[turrets.length % refs.length];
    built = aiBuild(g, pi, role, at.x + dcos(dirA) * 120, at.y + dsin(dirA) * 120, 80, 260);
  }
  /* zweite Werft auf Mittel und Schwer */
  if (!built && cfg.exp >= 2 && yards.length === 1 && !mine.some(b => b.role === 'yard' && b.off) && t > 300 && p.ice > 900 && ore > 500 && !building.some(b => b.role === 'yard')) built = aiBuild(g, pi, 'yard', anchor.x, anchor.y, 180, 380);
  /* Ausbau: Labor, Werft, Basis, Raffinerien */
  if (!built && p.ice > 700 && ore > 450) {
    /* Reihenfolge: Labor II, Basis II (Doktrin), Werft II, Labor III, Werft III, Basis III, Raffinerien, Türme */
    const up = (lab && lab.done && lab.lv < 2 && lab) || (base && base.done && base.lv < 2 && t > 270 && base) || (yards[0] && yards[0].lv < 2 && lab && lab.lv >= 1 && yards[0]) || (lab && lab.done && lab.lv < 3 && t > 480 && lab) || (yards[0] && yards[0].lv < 3 && lab && lab.lv >= 2 && yards[0]) || (base && base.done && base.lv < 3 && t > 660 && base) || refs.find(r => r.done && r.lv < 2 && t > 200) || (cfg.def >= 2 && turrets.find(r => r.done && r.lv < 3 && t > 360)) || null;
    if (up && !up.upg) cmdUpgrade(g, pi, up.id, up.role === 'turret' && up.lv === 1 && up.def.sp ? aiTurretSpec(g, pi, up) : undefined);
  }
  /* Fassung 22 (Mittel, Schwer): Frühwarnstation, Reparaturdock, Schildwälle an Engstellen vor der Basis */
  if (!built && A.lvl >= 2 && rich) built = aiDefense22(g, pi, mine, anchor, dirA, building, turrets);
  /* Forschung: Wirtschaft zuerst, dann Kampf; immer die günstigste verfügbare */
  if (lab && lab.done && !p.research && p.ice > 450 && ore > 250) {
    const t = TECH[f].find(q => !p.tech[q.id] && q.lv <= lab.lv && canPay(p, q.cost));
    if (t) cmdResearch(g, pi, t.id);
  }
  /* Doktrin: Schwer kontert die Gegnerfraktion (rec), sonst zufällig */
  if (p.docAsk && !p.doctrine) {
    const foe = g.players.find(q => q.alive && !q.neutral && q.team !== p.team), list = DOCTRINES[f];
    let pick = cfg.exp >= 3 && foe ? list.find(d => d.rec === foe.faction) : null;
    if (!pick) pick = list[(g.rng() * list.length) | 0];
    cmdDoctrine(g, pi, pick.id);
  }
  /* Superwaffe (Mittel und Schwer) sobald Basis III und Labor II stehen */
  const sup = mine.find(b => b.role === 'super');
  if (!built && cfg.exp >= 2 && !sup && !buildReq(g, pi, 'super') && p.ice > 1200 && ore > 700) built = aiBuild(g, pi, 'super', anchor.x - dcos(dirA) * 120, anchor.y - dsin(dirA) * 120, 120, 360);
  for (const gun of mine) if (gun.role === 'super' && gun.done && !gun.off && gun.charge >= 1) aiSuper(g, pi, gun, fleet);
  /* ---- Frachter ---- */
  const nodesNear = refs.filter(r => r.done).reduce((n, r) => n + g.nodes.filter(q => q.amount > 0 && hyp(q.x - r.x, q.y - r.y) < 520).length, 0);
  /* Ein normaler Bauauftrag ist kein Frachter. Nexus-Sammler liefern im Netz
     ohne Rückflug und wechseln nur selten selbst das Vorkommen. */
  const activeRefs = refsNow.filter(r => !r.off).length;
  const netSpare = f === 'nexus' && A.lvl >= 2 && t > 75 && nodesNear >= 2 && t - p.hurtT > 20 ? 1 : 0;
  const wantT = Math.min(cfg.tankers * Math.max(1, activeRefs) + netSpare, 2 + nodesNear * 2);
  if (tankers.length < wantT && yards.length && p.ice >= SHIPS[TANKER[f]].cost.ice &&
      !yards.some(b => b.q.some(q => SHIPS[q.id].cargo))) aiTrain(g, pi, TANKER[f]);
  if (f === 'nexus' && aiDue(A, 'nextHarvestCheck', g.tick, 450)) aiNetHarvest(g, pi, tankers);
  /* Brood: Grazer fressen Wracks in der Nähe */
  if (f === 'brood') for (const u of tankers) if (u.o.t === 'idle' || (u.o.t === 'harvest' && u.cargo < 10)) { let best = null, bd = 900; for (const w of g.ships) { if (w.dead || !canSee(g, pi, w) || !w.derelict || w.def.hero && w.owner === pi) continue; const d = hyp(w.x - u.x, w.y - u.y); if (d < bd && !g.ships.some(e => !e.dead && foes(g, pi, e.owner) && canSee(g, pi, e) && e.def.wpn.length && hyp(e.x - w.x, e.y - w.y) < 400)) { bd = d; best = w; } } if (best) { execCmd(g, { t: 'eat', p: pi, u: [u.id], id: best.id }); } }
  /* Frachter ohne Arbeit: zum nächsten Vorkommen */
  for (const u of tankers) if (u.o.t === 'idle') { const n = pickNode(g, pi, u.x, u.y, 1600) || nearestNode(g, u.x, u.y, null, 2000); if (n) { cmdHarvest(g, [u], n); u.o.auto = 1; } }
  /* ---- Bergung: ein Frachter zerlegt ein lohnendes Wrack in der Nähe, wenn dort kein Feind ist ---- */
  if (anchor && aiDue(A, 'nextSalvage', g.tick, 150) && !tankers.some(u => u.o.t === 'salvage')) {
    const w = g.wrecks.find(q => visAt(g, pi, q.x, q.y) && q.sal >= 120 && hyp(q.x - anchor.x, q.y - anchor.y) < 1500 && !g.ships.some(e => !e.dead && foes(g, pi, e.owner) && canSee(g, pi, e) && e.def.wpn.length && hyp(e.x - q.x, e.y - q.y) < 600));
    const tk = w && tankers.find(u => u.o.t === 'harvest' && u.cargo < 10 && !u.def.net);
    if (tk) execCmd(g, { t: 'salvage', p: pi, u: [tk.id], w: w.id });
  }
  /* ---- Flotte bauen ---- (ausgehungert: erst sparen, bis die neue Raffinerie steht) */
  if (yards.length && (tankers.length >= Math.min(2, wantT) || t > 200) && !(starving && p.ice < 700 && !building.some(b => b.role === 'refinery'))) {
    const labL = labLevel(g, pi), yardL = Math.max(...yards.map(b => b.lv));
    const pool = Object.values(SHIPS).filter(d => d.f === f && (d.role === 'war' || d.role === 'carrier')).filter(d => !d.hidden && d.tier - 1 <= labL && d.yard <= yardL && !d.flag && (!d.doc || d.doc === p.doctrine) && d.wpn.length && d.id !== 'larva' && !d.art && !d.mines && !d.heal && !d.troop);
    const flag = Object.values(SHIPS).find(d => d.f === f && d.flag);
    if (flag && t > 420 && ore > flag.cost.ore + 300 && !trainReq(g, pi, flag.id)) aiTrain(g, pi, flag.id);
    const cheap = pool.filter(d => d.cls === 's'), mid = pool.filter(d => d.cls === 'm'), big = pool.filter(d => d.cls === 'l');
    /* gewichtete Wahl: Unterstützer seltener (aiW) */
    const wpick = list => { const w = list.map(d => d.aiW * aiFit(A, d)); let tot = 0; for (const x of w) tot += x; let r = g.rng() * tot; for (let i = 0; i < list.length; i++) { r -= w[i]; if (r <= 0) return list[i]; } return list[list.length - 1]; };
    /* Gegenzusammenstellung: viele große Gegner → mehr Torpedoträger und größere Schiffe; Schwärme → mehr Kleine mit Strahlen */
    const PZ = aiPers(A), sh = A.seen || { s: 0.4, m: 0.4, l: 0.2 }, bigK = clamp((A.lvl >= 2 ? 0.22 + 0.15 * Math.max(0, sh.l - 0.25) : 0.22) + PZ.big, 0.04, 0.6), midK = clamp(0.55 + PZ.mid, 0.2, 0.8);
    const n = fleet.length, pick = () => {
      const r = g.rng();
      if (big.length && r < bigK && ore > 800) return wpick(big);
      if (mid.length && r < midK && ore > 450) return wpick(mid);
      /* ab einer kleinen Flotte für größere Schiffe sparen statt nur Kleinzeug zu bauen */
      if ((mid.length && n >= (PZ.mid > 0.1 ? 3 : 6) && r < midK) || (big.length && n >= (PZ.big > 0.1 ? 6 : 10) && r < bigK)) return null;
      /* Korvetten früh, später mehr Fregatten */
      const frig = cheap.filter(d => d.cp >= 2), corv = cheap.filter(d => d.cp < 2);
      if (frig.length && (n > 3 || g.rng() < 0.5)) return wpick(frig);
      return corv.length ? wpick(corv) : cheap[0];
    };
    /* Nexus braucht ein Labor, damit die ersten Splitter verschmelzen können.
       Das Ansparen endet bei Beschuss oder wenn ein Labor nicht zulässig ist. */
    const saveLab = f === 'nexus' && !lab && builders.length && t > 120 && n >= 5 &&
      t - p.hurtT > 20 && !buildReq(g, pi, 'lab') && p.ice < 550;
    if (!saveLab) for (const y of yards) if (y.q.length < (cfg.exp >= 2 ? 2 : 1) && p.cpUse + p.queued < p.cpMax - 1) {
      const d = pick();
      if (d && canPay(p, shipCost(p, d))) cmdTrain(g, pi, y.id, d.id);
    }
    /* Belagerung (Mittel, Schwer): sieht die KI viele feindliche Türme, baut sie Artillerie (höchstens 2, später 3) */
    const artD = Object.values(SHIPS).find(d => d.f === f && d.art);
    if (artD && A.lvl >= 2 && yardL >= artD.yard && t > 360 && aiDue(A, 'nextSiegeCheck', g.tick, 90)) {
      const towers = A.intel.filter(b => TUR_ROLES[b.role]).length;
      const have = ships.filter(u => u.def.art).length + yards.reduce((n, y) => n + y.q.filter(q => SHIPS[q.id].art).length, 0);
      if (towers >= 3 && have < (t > 1200 ? 4 : t > 900 ? 3 : 2) && canPay(p, shipCost(p, artD)) && p.cpUse + p.queued + artD.cp <= p.cpMax) aiTrain(g, pi, artD.id);
    }
    for (const y of yards) if (!y.rally) cmdRally(g, pi, y.id, anchor.x + dcos(dirA) * 300, anchor.y + dsin(dirA) * 300);
  }
  /* Fassung 22: Mittel und Schwer rüsten große Schiffe an der Werft nach, wenn genug Rohstoffe da sind */
  if (A.lvl >= 2 && t > 300) aiRefit(g, pi, ships);
  /* Eine Verschmelzung entfernt drei Schiffe aus der Simulation. Der laufende
     Angriff darf anschließend weder tote IDs noch veraltete Kommandopunkte zählen. */
  if (f === 'nexus' && t > 120 && t - p.hurtT > 20 && aiMergeReady(g, pi, fleet)) {
    fleet.length = 0;
    for (const u of g.ships) if (u.owner === pi && !u.dead && !u.derelict && !u.crip && !u.limp && !u.task && !u.gar &&
      !u.retreat && !u.rfq && u.def.role !== 'fighter' && armed(u)) fleet.push(u);
  }
  /* Fassung 22: Minenleger, Reparaturschiffe, Truppentransporter */
  aiSupport(g, pi, ships, fleet, yards, anchor, dirA);
  /* ---- Flotte führen ---- */
  const cpF = fleet.reduce((s, u) => s + u.def.cp, 0);
  const hurt = t - p.hurtT < 20;
  /* Wellen: Belohnung wählen, Flotte zum Siegel oder zur eigenen Basis, nie angreifen */
  if (g.wave) {
    aiReward(g, p);
    const tg = waveTarget(g);
    if (g.wave.phase === 'wave') { if (t - A.defT > 10 || !A.defT) { A.defT = t; const idle = fleet.filter(u => u.o.t === 'idle' || (u.o.t === 'move' && !u.o.am)); if (idle.length) cmdMove(g, idle, tg.x + dcos(dirA) * 160, tg.y + dsin(dirA) * 160, true, 'wedge'); } }
    else if (hurt && fleet.length) { if (t - A.defT > 8 || !A.defT) { A.defT = t; cmdMove(g, fleet, p.hurtX, p.hurtY, true, 'wedge'); } }
    else { const rp = { x: tg.x + dcos(dirA) * 240, y: tg.y + dsin(dirA) * 240 }; const idle = fleet.filter(u => u.o.t === 'idle' && hyp(u.x - rp.x, u.y - rp.y) > 260); if (idle.length) cmdMove(g, idle, rp.x, rp.y, false, 'wedge'); }
    return;
  }
  /* Signal eines Verbündeten: »Hilfe« → zwei Drittel der freien Flotte kommen; »Angriff« → gemeinsamer Angriff dort, sobald
     wenigstens die halbe Angriffsstärke bereitsteht; »Sammeln« → freie Schiffe zum Treffpunkt */
  const pg = A.ping; if (pg && t - pg.t > 40) A.ping = null;
  if (A.ping && !hurt && fleet.length) {
    const free = fleet.filter(u => u.o.t === 'idle' || (u.o.t === 'move' && !u.o.am));
    if (pg.k === 'help' && free.length && !pg.done) { pg.done = 1; cmdMove(g, free.slice(0, Math.ceil(free.length * 2 / 3)), pg.x, pg.y, true, 'wedge'); }
    else if (pg.k === 'go' && free.length && !pg.done) { pg.done = 1; cmdMove(g, free, pg.x, pg.y, false, 'wedge'); }
    else if (pg.k === 'atk' && !A.atk && !pg.done && cpF >= cfg.army * 0.5) { pg.done = 1; cmdMove(g, fleet, pg.x, pg.y, true, 'roles'); A.atk = { ids: fleet.map(u => u.id), cp: cpF, t0: t, tid: 0 }; ev(g, 'aiattack', { owner: pi }); }
  }
  /* Artillerie beschießt uns: schnelle Schiffe jagen die Stellung (Mündungsfeuer macht sie sichtbar) */
  if (p.artT && t - p.artT < 8 && fleet.length && t - (A.artHuntT || -99) > 10) {
    A.artHuntT = t; let tg = null, bd = 1e9;
    for (const e of g.ships) { if (e.dead || !e.def.art || !foes(g, pi, e.owner) || !canSee(g, pi, e)) continue; const d = hyp(e.x - p.artX, e.y - p.artY); if (d < bd) { bd = d; tg = e; } }
    const hunters = fleet.filter(u => !u.def.art && (u.o.t === 'idle' || (u.o.t === 'move' && !u.o.am)) && !(A.atk && A.atk.ids.indexOf(u.id) >= 0)).sort((a, b) => b.def.speed - a.def.speed).slice(0, 4);
    if (hunters.length) { if (tg) execCmd(g, { t: 'attack', p: pi, u: hunters.map(u => u.id), e: tg.id }); else cmdMove(g, hunters, p.artX, p.artY, true, 'wedge'); }
  }
  if (!hurt && fleet.length && !g.wave) aiTerrain(g, pi, fleet, anchor, toward);   /* Fassung 22: Pfropfen sprengen, Stationen nehmen */
  if (hurt && fleet.length) {
    /* Verteidigung: alle, die nicht gerade weit weg angreifen */
    const def = fleet.filter(u => !A.atk || hyp(u.x - p.hurtX, u.y - p.hurtY) < 1500 || u.o.t === 'idle');
    if (def.length && (t - A.defT > 8 || !A.defT)) { A.defT = t; cmdMove(g, def, p.hurtX, p.hurtY, true, 'wedge'); }
  } else if (!A.atk && fleet.length >= 3 && (() => { for (const q of g.players) if (q !== p && q.alive && !q.neutral && q.team === p.team && t - q.hurtT < 15 && hyp(q.hurtX - anchor.x, q.hurtY - anchor.y) < 2600) { A.help = { hurtX: q.hurtX, hurtY: q.hurtY }; return true; } return false; })()) {
    /* Verbündeter wird angegriffen: zwei Drittel der freien Flotte helfen, der Rest bleibt zu Hause */
    const q = A.help, free = fleet.filter(u => u.o.t === 'idle' || (u.o.t === 'move' && !u.o.am));
    if (free.length && (t - (A.helpT || -99) > 10)) { A.helpT = t; cmdMove(g, free.slice(0, Math.ceil(free.length * 2 / 3)), q.hurtX, q.hurtY, true, 'wedge'); }
  } else if (A.atk) {
    /* laufender Angriff: Ziel prüfen, Rückzug bei schweren Verlusten, nachrücken */
    const alive = fleet.filter(u => A.atk.ids.indexOf(u.id) >= 0), cp = alive.reduce((s, u) => s + u.def.cp, 0);
    if (!alive.length || cp < A.atk.cp * 0.35) { if (alive.length) cmdMove(g, alive, anchor.x + dcos(dirA) * 260, anchor.y + dsin(dirA) * 260, false, 'wedge'); A.atk = null; A.atkT = t; }
    else {
      if (A.lvl >= 2 && AI_OPT.focus) aiFocus(g, pi, alive);
      aiSiege(g, pi, alive);
      if (A.lvl >= 2 && aiDue(A, 'nextScreen', g.tick, 180)) aiScreen(g, pi, alive);
      if (t - A.atk.t0 > 14) aiAdvance61(g, pi, alive);
    }
  } else {
    /* Eine aufgeklärte, verlassene Basis rechtfertigt einen kleinen Suchtrupp. */
    const weakFoe = t > 300 && g.players.some(q => q.alive && !q.neutral && !q.threat && q.team !== p.team &&
      visAt(g, pi, q.start.x, q.start.y) && !A.intel.some(b => b.owner === q.id && (b.role === 'base' || b.role === 'yard')));
    /* Persönlichkeit je KI (einmal gewürfelt, deterministisch): erster Angriff früher oder später, Flottengröße, Pause
       zwischen Angriffen. So greift im selben Spiel die eine KI früh an, die andere baut erst in Ruhe auf. */
    if (A.first === undefined) { const w = AI_FIRST[A.lvl] || AI_FIRST[2], PZ = aiPers(A); A.first = (w[0] + g.rng() * (w[1] - w[0])) * PZ.first; A.armyK = (1.2 + g.rng() * 0.6) * PZ.army; A.gapK = (0.6 + g.rng() * 1.2) * PZ.gap; }
    if (A.gap === undefined) A.gap = 40;
    const late = t > 1800 ? 0.45 : t > 1200 ? 0.6 : (aiFfaK(g, pi) && t > 840 ? 0.75 : 1);   /* Fassung 22: spät im Spiel entschlossener angreifen (gegen Pattsituationen); Alle gegen alle schon ab 14 Minuten etwas */
    const ready = t > A.first && t - A.atkT > A.gap * late && (cpF >= Math.min((cfg.army * A.armyK + Math.min(16, Math.floor(t / 150) * 2) * aiPers(A).army) * late, p.cpMax * 0.6) ||   /* Fassung 22: nie mehr verlangen, als die Kommandopunkte erlauben (sonst Patt) */ (weakFoe && cpF >= 4));
    if (ready) {
      const tg = aiTarget(g, pi, anchor.x, anchor.y);
      if (tg) { cmdMove(g, fleet, tg.x, tg.y, true, 'roles'); A.atk = { ids: fleet.map(u => u.id), cp: cpF, t0: t, tid: tg.id || 0 }; A.gap = (40 + g.rng() * 140) * A.gapK; if (t > 1800) A.gap = Math.min(A.gap, 70);   /* Fassung 22: nach 30 Minuten pausenlos angreifen, Türme wachsen nur bis +4 (Messung ffadiag: Endspiele zu zweit gruben sich ein) */ ev(g, 'aiattack', { owner: pi }); }
    } else {
      /* sammeln vor der Basis; Verwundete zur Werft */
      const rp = { x: anchor.x + dcos(dirA) * 300, y: anchor.y + dsin(dirA) * 300 };
      if (A.lvl >= 1 && AI_OPT.raid) aiRaid(g, pi, fleet, anchor, rp);   /* Fassung 24: auch Leicht stört früh (mit zwei Schiffen) */
      const idle = fleet.filter(u => u.o.t === 'idle' && hyp(u.x - rp.x, u.y - rp.y) > 220 && !(A.raid && A.raid.ids.indexOf(u.id) >= 0));
      if (idle.length) cmdMove(g, idle, rp.x, rp.y, false, 'wedge');
      const hurtS = fleet.filter(u => u.hull < u.hullMax * 0.5 && u.o.t === 'idle' && yards.length);
      if (hurtS.length) { const y = yards[0]; cmdMove(g, hurtS, y.x + dcos(dirA) * (y.def.r + 40), y.y + dsin(dirA) * (y.def.r + 40), false, 'line'); }
    }
  }
}

/* Fassung 22: Zweig für einen Turm, der auf Stufe II ausgebaut wird – nach dem, was die KI vom Gegner gesehen hat:
   viele Kleine → Flak, viele Große → Schwergeschütz; stehen schon zwei Kampftürme in der Nähe und noch kein Störsender,
   kommt ein Störsender dazu (er bremst Angreifer im Feuer der anderen) */
function aiTurretSpec(g, pi, b) {
  const A = g.players[pi].ai, sh = A.seen || { s: 0.4, m: 0.4, l: 0.2 };
  let armed = 0, jam = 0;
  for (const o of g.bldgs) if (!o.dead && o.owner === pi && o !== b && o.role === 'turret' && hyp(o.x - b.x, o.y - b.y) < 500) { if (o.spec === 'jam') jam++; else armed++; }
  if (armed >= 2 && !jam) return 'jam';
  if (sh.l > 0.3 && sh.l >= sh.s * 0.8) return 'heavy';
  if (sh.s > 0.45) return 'flak';
  return (b.id % 2) ? 'heavy' : 'flak';
}
function aiDefense22(g, pi, mine, anchor, dirA, building, turrets) {
  const p = g.players[pi], A = p.ai, t = g.time;
  if (building.some(b => b.role === 'radar' || b.role === 'dock' || b.role === 'wall')) return false;
  /* Frühwarnstation: eine, vor der Basis Richtung Gegner */
  if (t > 240 && !mine.some(b => b.role === 'radar')) { if (aiBuild(g, pi, 'radar', anchor.x + dcos(dirA) * 240, anchor.y + dsin(dirA) * 240, 40, 300)) return true; }
  /* Reparaturdock: eines, sobald eine Werft steht und die Flotte wächst */
  if (t > 420 && !mine.some(b => b.role === 'dock') && mine.some(b => b.role === 'yard' && b.done)) { if (aiBuild(g, pi, 'dock', anchor.x + dcos(dirA) * 200, anchor.y + dsin(dirA) * 200, 80, 320)) return true; }
  /* Schildwälle: bis zu cfg.def Stück, je einer an einem fertigen Turm; quer zur Angriffsrichtung, bevorzugt zur Seite, an
     der Felsen oder Feldränder liegen (so schließt der Wall mit dem Turm eine Engstelle) */
  const walls = mine.filter(b => b.role === 'wall');
  if (true ||   /* Fassung 22: die KI baut keine Schildwälle (Werkzeug des Spielers; mit Wällen gruben sich KIs zu Patt-Partien ein) */ t < 360 || walls.length >= A.cfg.def - 1 || (g.tick + pi * 17) % 4) return false;
  const anc = turrets.filter(b => b.done && WALL_ANCHOR[b.role] && hyp(b.x - anchor.x, b.y - anchor.y) < 900 && !walls.some(w => w.link === b.id));
  if (!anc.length) return false;
  const builders = g.ships.filter(u => !u.dead && !u.derelict && !u.crip && !u.limp && u.owner === pi && u.def.build && !(u.o.rescue && g.time < u.o.rescue) && (u.o.t === 'idle' || u.o.t === 'move'));
  if (!builders.length || !canPay(p, bcost(p, bdef(g, pi, 'wall'))) || buildReq(g, pi, 'wall')) return false;
  const m = g.map, nav = m.nav[1], pa = dirA + Math.PI / 2;
  let best = null, bs = -1;
  for (const T of anc) for (const sg of [1, -1]) for (const L of [300, 250, 200]) {
    const x = T.x + dcos(pa) * sg * L, y = T.y + dsin(pa) * sg * L;
    if (canPlace(g, pi, 'wall', x, y) || !wallAnchor(g, pi, x, y, T.id)) continue;
    /* Engstelle: hinter dem Emitter (weiter auf derselben Linie) gesperrte Zellen */
    let sc = 0; for (let k = 1; k <= 6; k++) { const qx = x + dcos(pa) * sg * k * 32, qy = y + dsin(pa) * sg * k * 32, cx = (qx / NAV) | 0, cy = (qy / NAV) | 0; if (cx < 0 || cy < 0 || cx >= m.gw || cy >= m.gh || (nav[cy * m.gw + cx] & (1 | 2 | 4))) { sc += 7 - k; } }
    sc += L / 100;
    if (sc > bs) { bs = sc; best = { x, y, to: T.id }; }
    break;
  }
  if (!best) return false;
  const why = cmdBuild(g, pi, [builders[0].id], 'wall', best.x, best.y, best.to);
  if (!why) A.lastB = t;
  return !why;
}
/* Aufklärung: Anteil kleiner, mittlerer, großer Gegnerschiffe in Sicht, langsam gleitend (merkt sich, was es gesehen hat) */
function aiScout(g, pi) {
  const A = g.players[pi].ai; if (!aiDue(A, 'nextScout', g.tick, 30)) return;
  const c = { s: 0, m: 0, l: 0 }; let n = 0;
  for (const u of g.ships) { if (u.dead || u.derelict || !foes(g, pi, u.owner) || g.players[u.owner].neutral || !armed(u) || u.def.role === 'fighter' || !canSee(g, pi, u)) continue; const k = u.def.cls === 'l' ? 'l' : u.def.cls === 'm' ? 'm' : 's'; c[k] += u.def.cp; n += u.def.cp; }
  if (!n) return; const s = A.seen || (A.seen = { s: 0.4, m: 0.4, l: 0.2 }), k = Math.min(0.5, n / 40);
  for (const q of ['s', 'm', 'l']) s[q] += (c[q] / n - s[q]) * k;
}
/* Wie gut passt ein Schiffstyp gegen die gesehene Zusammenstellung? (Konterfaktoren der Waffen, ×0,5 … ×2) */
function aiFit(A, d) {
  if (!A.seen || A.lvl < 2 || !AI_OPT.fit) return 1;
  let sum = 0, wsum = 0;
  for (const w of d.wpn) { if (w.kind === 'pd') continue; const C = COUNTER[w.acid ? 'acid' : w.bite ? 'bite' : w.kind]; if (!C) continue; const v = A.seen.s * C.s + A.seen.m * C.m + A.seen.l * C.l, dm = (w.dmg || 1) / (w.reload || 1); sum += v * dm; wsum += dm; }
  if (!wsum) return 1; const f = sum / wsum;
  return clamp(Math.pow(f, A.lvl >= 3 ? 4 : 2.5), 0.5, 2);
}
/* Zielauswahl im Gefecht: Torpedo- und Railgunschiffe nehmen gemeinsam die Waffen des stärksten großen Gegners ins Visier
   (Untersystem »Waffen«); ist es entwaffnet, geht es mit voller Wucht auf die Hülle */
function aiFocus(g, pi, alive) {
  const A = g.players[pi].ai; if (g.time - (A.focT || 0) < 6) return; A.focT = g.time;
  if (!alive.length) return;
  const c = { x: alive.reduce((n,u)=>n+u.x,0)/alive.length, y: alive.reduce((n,u)=>n+u.y,0)/alive.length };
  let big = null, bs = 0;
  for (const e of g.ships) { if (e.dead || e.derelict || !foes(g, pi, e.owner) || e.def.cls !== 'l' || !armed(e) || !canSee(g, pi, e) || hyp(e.x - c.x, e.y - c.y) > 1100) continue; const sc = e.def.cp * e.sub.wpn * (e.hull / e.hullMax); if (sc > bs) { bs = sc; big = e; } }
  if (!big) return;
  const sub = big.sub.wpn > 0.35 ? 'wpn' : undefined;
  const heavy = alive.filter(u => (u.o.t === 'amove' || u.o.t === 'idle' || (u.o.t === 'attack' && (u.o.tid !== big.id || u.o.sub !== sub))) && u.def.wpn.some(w => w.kind === 'torp' || w.kind === 'rail') && hyp(u.x - big.x, u.y - big.y) < 1000).slice(0, 4);
  // Bei verlorenem Sichtkontakt oder Lockmanöver den bisherigen Kurs fortsetzen.
  for (const u of heavy) {
    const back = u.o.back || u.o;
    if (back.t !== 'amove' || !marchContact61(g,u,back,big)) continue;
    joinContact61(u,back,big); u.o.sub = sub;
  }
}
/* Überfall: zwischen den großen Angriffen jagen zwei, drei schnelle kleine Schiffe eine abgelegene Raffinerie oder
   Außenbasis des Gegners (oder Frachter dort) und ziehen sich bei Gegenwehr zurück */
function aiRaid(g, pi, fleet, anchor, rp) {
  const p = g.players[pi], A = p.ai, t = g.time;
  if (A.raid) {
    const al = fleet.filter(u => A.raid.ids.indexOf(u.id) >= 0);
    const hurt = al.reduce((s, u) => s + u.hull / u.hullMax, 0) < A.raid.ids.length * 0.5;
    if (!al.length || hurt || t - A.raid.t0 > 120) { if (al.length) cmdMove(g, al, rp.x, rp.y, false, 'wedge'); A.raid = null; A.raidT = t; }
    return;
  }
  const PZ = aiPers(A);
  if (t < Math.max(PZ.raid > 1.5 ? 120 : 170, A.first * 0.4) || t - (A.raidT || 0) < (100 + (pi * 37) % 60) / PZ.raid) return;   /* Fassung 41: Plünderer öfter und früher */   /* Fassung 24: Störtrupps ab etwa 3 Minuten */
  let best = null, bd = 1e9;
  const intel = A.intel || [];
  const guarded = (e, radius) => intel.some(o => o.owner === e.owner &&
    (TUR_ROLES[o.role] || (o.role === 'base' && o.lv >= 2)) && hyp(o.x - e.x, o.y - e.y) < radius);
  for (const b of intel) {
    if (!(b.role === 'refinery' || b.role === 'relay' || (b.role === 'base' && b.lv < 2))) continue;
    const q = g.players[b.owner]; if (hyp(b.x - q.start.x, b.y - q.start.y) < 1100 || guarded(b, 450)) continue;
    const d = hyp(b.x - anchor.x, b.y - anchor.y); if (d < bd) { bd = d; best = b; }
  }
  let prey = null;
  if (!best) for (const e of g.ships) {
    if (e.dead || !e.def.cargo || !foes(g, pi, e.owner) || g.players[e.owner].neutral || !canSee(g, pi, e) || guarded(e, 500)) continue;
    const d = hyp(e.x - anchor.x, e.y - anchor.y); if (d < bd) { bd = d; prey = e; }
  }
  /* Ohne Kontakt erkundet der Störtrupp die Flanke des bekannten Startpunkts. */
  if (!best && !prey) {
    const s = aiEnemyStart(g, pi);
    if (!s) { A.raidT = t; return; }
    const flank = -(A.flank || 1);
    const a = datan2(anchor.y - s.y, anchor.x - s.x) + 0.85 * flank;
    best = { id: 0, x: clamp(s.x + dcos(a) * 370, 60, g.map.w - 60), y: clamp(s.y + dsin(a) * 370, 60, g.map.h - 60) };
  }
  const fast = fleet.filter(u => u.def.cls === 's' && u.o.t === 'idle' && armed(u)).sort((a, b) => b.def.speed - a.def.speed).slice(0, (A.lvl >= 2 ? 3 : 2) + PZ.rs);
  if (fast.length < 2) return;
  /* Frachter: Angriffsmarsch in ihre Erntezone (unterwegs wird alles Gegnerische beschossen) */
  if (prey) { cmdMove(g, fast, prey.x, prey.y, true, 'wedge'); A.raid = { ids: fast.map(u => u.id), t0: t, tid: prey.id }; return; }
  if (!best.id) A.flank = -(A.flank || 1);
  cmdMove(g, fast, best.x, best.y, true, 'wedge'); A.raid = { ids: fast.map(u => u.id), t0: t, tid: best.id };
}

/* Fassung 22: Unterstützer. Bau: ein Reparaturschiff je zehn Kampfschiffe; Minenleger (Mittel, Schwer) einer, später
   zwei; Truppentransporter (Mittel, Schwer) erst, wenn angeschlagene Großschiffe des Gegners gesichtet wurden, höchstens
   einer. Führung: Reparaturschiffe folgen dem Schwerpunkt der Flotte, Minenleger verminen abwechselnd die Zugänge der
   Raffinerien und die Front vor der Basis, Transporter entern angeschlagene mittlere und große Schiffe in der Nähe. */
function aiSupport(g, pi, ships, fleet, yards, anchor, dirA) {
  const p = g.players[pi], A = p.ai, f = p.faction, t = g.time;
  const rp = { x: anchor.x + dcos(dirA) * 260, y: anchor.y + dsin(dirA) * 260 };
  const defs = Object.values(SHIPS).filter(d => d.f === f && !d.hidden), dHeal = defs.find(d => d.heal), dMine = defs.find(d => d.mines), dTroop = defs.find(d => d.troop);
  const heals = ships.filter(u => u.def.heal), layers = ships.filter(u => u.def.mines), troops = ships.filter(u => u.def.troop);
  /* Beute: sichtbare, angeschlagene mittlere/große Feindschiffe mit Crew */
  let prey = null, pd = 1e9;
  if (troops.length || aiDue(A, 'nextBoardCheck', g.tick, 120)) for (const e of g.ships) { if (e.dead || e.derelict || !foes(g, pi, e.owner) || g.players[e.owner].neutral || (e.def.cls !== 'l' && e.def.cls !== 'm') || !e.crewMax || (e.hull > e.hullMax * 0.5 && !e.crip) || e.def.flag || !canSee(g, pi, e)) continue; const d = hyp(e.x - anchor.x, e.y - anchor.y) - (e.def.cls === 'l' ? 600 : 0) - (e.crip ? 900 : 0); if (d < pd) { pd = d; prey = e; } }
  if (prey) A.preyT = t;
  if (yards.length && t - (A.supT || 0) > 8) {
    A.supT = t;
    const yardL = Math.max(...yards.map(b => b.lv)), queued = id => yards.reduce((n, y) => n + y.q.filter(q => q.id === id).length, 0);
    const can = d => d && yardL >= d.yard && !trainReq(g, pi, d.id) && canPay(p, shipCost(p, d)) && p.cpUse + p.queued + d.cp <= p.cpMax;
    if (can(dHeal) && heals.length + queued(dHeal.id) < Math.floor((fleet.length + 4) / 10)) aiTrain(g, pi, dHeal.id);   /* Fassung 24: erstes schon ab 6 Kampfschiffen (Partien laufen schneller) */
    else if (A.lvl >= 2 && t > 240 && can(dMine) && p.ice > 900 && layers.length + queued(dMine.id) < (A.lvl >= 3 && t > 900 ? 2 : 1)) aiTrain(g, pi, dMine.id);
    else if (A.lvl >= 2 && t > 480 && can(dTroop) && p.ice > 1300 && A.preyT && t - A.preyT < 120 && troops.length + queued(dTroop.id) < 1) aiTrain(g, pi, dTroop.id);
  }
  /* Derselbe Eskortauftrag wie bei einem Spieler. Die taktische Deckungsseite bestimmt
     medicStep aus dem lokalen Sichtkontakt. Der KI-Planer ordnet nur die Eskorte zu. */
  if (heals.length && (A.healT === undefined || t - A.healT >= 4)) {
    A.healT = t;
    const support = heals.filter(u => fleetMember(u) && !u.retreat && !u.rfq && !u.limp && !u.hold &&
      !u.task && !u.gar && !u.o.ret && !(u.o.rescue > t) &&
      (u.o.t === 'idle' || u.o.t === 'move' || (u.o.t === 'escort' && u.o.team))).sort((a,b) => a.id - b.id);
    const line = fleet.filter(u => fleetMember(u) && !u.def.heal && !u.retreat && !u.rfq &&
      !u.limp && !u.cocoon && !u.task && !u.gar && !u.o.ret);
    const attack = A.atk ? line.filter(u => A.atk.ids.includes(u.id)) : [];
    const home = attack.length ? [] : line.filter(u => hyp(u.x - rp.x, u.y - rp.y) < 900);
    const group = attack.length ? attack : home.length ? home : line;
    if (support.length && group.length) {
      /* Die Leitstelle bleibt gleich, solange sie zum Verband gehört. So bleiben bei
         Nachschub, einem Zielwechsel oder einer Kurve auch Winkel und Weg erhalten. */
      group.sort((a,b) => Number(shipRole(a) === 'back') - Number(shipRole(b) === 'back') || b.def.r - a.def.r || a.id - b.id);
      const team = group.map(u => u.id);
      support.forEach((u, k) => {
        if (u.o.t !== 'escort' || !team.includes(u.o.tid)) cmdEscort(g, [u], group[k % group.length]);
        const o = u.o;
        if (!o.team || o.team.length !== team.length || o.team.some((id, i) => id !== team[i])) o.team = team;
        o.k = k; o.n = support.length;
      });
    } else if (support.length) {
      /* Ohne einsatzfähige Front nicht am verlorenen Ziel warten. */
      const x = anchor.x + dcos(dirA) * 110, y = anchor.y + dsin(dirA) * 110;
      for (const u of support) {
        if (u.o.t === 'escort') setIdle(u);
        if (u.o.t === 'idle' && hyp(u.x - x, u.y - y) > 160) cmdMove(g, [u], x, y, false);
      }
    }
  }
  /* Minenleger (Mittel, Schwer): ein Auftrag zugleich */
  if (A.lvl >= 2 && layers.length) {
    const job = A.mj, u = job ? g.byId.get(job.id) : null;
    if (job && (!u || u.dead || u.derelict || u.owner !== pi || t - job.t0 > 70)) { A.mj = null; A.mjT = t; }
    else if (job) {
      if (hyp(u.x - job.x, u.y - job.y) < 70) { execCmd(g, { t: 'ab', p: pi, u: [u.id], id: 'mines' }); A.mj = null; A.mjT = t; cmdMove(g, [u], rp.x - dcos(dirA) * 120, rp.y - dsin(dirA) * 120, false); }
      else if (u.o.t === 'idle') cmdMove(g, [u], job.x, job.y, false);
    } else if (t - (A.mjT || -999) > 75) {
      const lay = layers.find(q => !(q.abcd.mines > 0) && (q.o.t === 'idle' || q.o.t === 'move'));
      const spots = [];
      for (const b of g.bldgs) if (!b.dead && b.done && b.owner === pi && b.role === 'refinery') spots.push({ x: b.x + dcos(dirA) * (b.def.r + 170), y: b.y + dsin(dirA) * (b.def.r + 170) });
      spots.push({ x: anchor.x + dcos(dirA) * 520, y: anchor.y + dsin(dirA) * 520 });
      if (lay) for (let k = 0; k < spots.length; k++) {
        const s0 = spots[((A.mjN || 0) + k) % spots.length]; let n = 0;
        for (const m of g.mines) if (m.owner === pi && hyp(m.x - s0.x, m.y - s0.y) < 160) n++;
        if (n >= MINE.n || inAsh(g.map, s0.x, s0.y)) continue;
        A.mjN = (A.mjN || 0) + k + 1; A.mj = { id: lay.id, x: s0.x, y: s0.y, t0: t }; cmdMove(g, [lay], s0.x, s0.y, false); break;
      }
      if (!A.mj) A.mjT = t;
    }
  }
  /* Truppentransporter: angeschlagene mittlere und große Schiffe in Reichweite entern, sonst am Sammelpunkt warten */
  for (const u of troops) {
    if (u.o.t === 'board') continue;
    let best = null, bd = 1600;
    if (u.marines >= u.def.marines * 0.6) for (const e of g.ships) { if (e.dead || e.derelict || !foes(g, pi, e.owner) || g.players[e.owner].neutral || (e.def.cls !== 'l' && e.def.cls !== 'm') || !e.crewMax || e.def.flag || (!e.crip && (e.hull > e.hullMax * 0.5 || e.crew > u.marines * 1.6)) || !canSee(g, pi, e)) continue; const d = hyp(e.x - u.x, e.y - u.y) - (e.crip ? 800 : 0); if (d < bd) { bd = d; best = e; } }
    if (best) execCmd(g, { t: 'board', p: pi, u: [u.id], e: best.id });
    else if (u.o.t === 'idle' && hyp(u.x - rp.x, u.y - rp.y) > 300) cmdMove(g, [u], rp.x - dcos(dirA) * 100, rp.y - dsin(dirA) * 100, false);
  }
}
function artKnownAi(g, pi, b) {
  return canSee(g, pi, b) || !!(g.players[pi].ai.intel || []).some(v => v.id === b.id && v.owner === b.owner);
}
/* Belagerung im Angriff: die Artillerie der Angriffsflotte nimmt das nächste bekannte Geschütz in Zielnähe unter Beschuss */
function aiSiege(g, pi, alive) {
  const A = g.players[pi].ai; if (g.time - (A.siegeT || 0) < 5) return; A.siegeT = g.time;
  const arts = alive.filter(u => u.def.art); if (!arts.length) return;
  /* Fassung 22: je Artillerie zwei Begleiter aus der Angriffsflotte (die nächsten freien Kampfschiffe), solange genug da sind */
  let free = alive.filter(u => !u.def.art && armed(u) && u.o.t !== 'escort' && !u.retreat);
  for (const a of arts) {
    if (free.length < 4) break;
    const have = alive.filter(u => u.o.t === 'escort' && u.o.tid === a.id).length; if (have >= 2) continue;
    const pick = free.slice().sort((p, q) => hyp(p.x - a.x, p.y - a.y) - hyp(q.x - a.x, q.y - a.y) || p.id - q.id).slice(0, 2 - have);
    cmdEscort(g, pick, a, have); free = free.filter(u => pick.indexOf(u) < 0);
  }
  const c = alive.find(u => !u.def.art) || arts[0];
  let best = null, bd = 1e9;
  for (const b of g.bldgs) { if (b.dead || !foes(g, pi, b.owner) || g.players[b.owner].neutral || !canSee(g, pi, b)) continue; const d = hyp(b.x - c.x, b.y - c.y) - (b.role === 'turret' || b.role === 'flak' || b.role === 'spore' ? 500 : 0); if (d < bd) { bd = d; best = b; } }
  if (!best) return;
  const idle = arts.filter(u => !(u.o.t === 'attack' && u.o.tid === best.id)); if (idle.length) execCmd(g, { t: 'attack', p: pi, u: idle.map(u => u.id), e: best.id });
}
/* Superwaffe einsetzen: Exodus-Tor versetzt die gesammelte Flotte vor ein bekanntes Ziel; Massetreiber trifft die
   dichteste bekannte feindliche Stelle (Stationen bevorzugt) */
function aiSuper(g, pi, sup, fleet) {
  const p = g.players[pi], A = p.ai, lv = lvOf(sup);
  if (sup.def.f === 'alliance') {
    const near = fleet.filter(u => hyp(u.x - sup.x, u.y - sup.y) <= lv.sr && u.def.cp >= 1);
    const cp = near.reduce((s, u) => s + u.def.cp, 0);
    if (cp < A.cfg.army) { if (!A.gather || g.time - A.gather > 60) { A.gather = g.time; const idle = fleet.filter(u => u.o.t === 'idle'); if (idle.length) cmdMove(g, idle, sup.x, sup.y, false, 'block'); } return; }
    const tg = aiTarget(g, pi, sup.x, sup.y);
    if (!tg) return;
    const a = datan2(p.start.y - tg.y, p.start.x - tg.x);
    if (!cmdSuper(g, pi, tg.x + dcos(a) * 420, tg.y + dsin(a) * 420, sup.id)) { A.atk = { ids: near.map(u => u.id), cp, t0: g.time - 20 }; ev(g, 'aiattack', { owner: pi }); }
  } else if (sup.def.f === 'nexus') {
    const targets = g.ships.filter(u => !u.dead && !u.derelict && u.def.cls === 's' && u.def.role !== 'fighter' && foes(g, pi, u.owner) && canSee(g, pi, u));
    let best = null, max = 0;
    for (const u of targets) {
      let value = 0;
      for (const t of targets) if (hyp(t.x - u.x, t.y - u.y) <= lv.sr) value += t.def.cp;
      if (value > max) { best = u; max = value; }
    }
    if (best) cmdSuper(g, pi, best.x, best.y, sup.id);
  } else {
    let best = null, bs = 0;
    for (const b of A.intel || []) {
      if (g.tick - b.at > 450) continue;
      let sc = 0;
      for (const o of A.intel) if (o.owner === b.owner && g.tick - o.at <= 450 && hyp(o.x - b.x, o.y - b.y) <= lv.sr)
        sc += o.role === 'base' ? 3 : o.role === 'yard' ? 2 : 1;
      if (sc > bs) { bs = sc; best = b; }
    }
    if (best) cmdSuper(g, pi, best.x, best.y, sup.id);
  }
}
/* Fassung 22: Nachrüsten – ein großes Kampfschiff nahe der Werft, kein Feind in der Nähe, Rücklage bleibt; höchstens eines je Denkpause */
function aiRefit(g, pi, ships) {
  const p = g.players[pi], bio = !!p.F.bio;
  if (bio ? p.ice < 2600 : p.ice < 1800 || p.ore < 900) return;
  for (const u of ships) {
    if (u.def.cls !== 'l' || u.def.role !== 'war' || u.rfq || (u.rf && u.rf.length >= REFIT_MAX) || u.o.t === 'attack') continue;
    if (nearFoes(g, u, 700).length) continue;
    for (const id of ['wpn', 'armor', 'drive', 'sensor']) {
      if (refitReq(g, u, id)) continue;
      const c = refitCost(p, u, id);
      if (p.ice - c.ice < (bio ? 1600 : 1000) || (!bio && p.ore - c.ore < 500)) continue;
      if (!execCmd(g, { t: 'refit', p: pi, u: [u.id], id })) return;
    }
  }
}

/* Fassung 52: eine Eskorte bleibt beim wichtigen Schiff, der Rest setzt
   den Angriff fort. Nur auf aktuelle Sichtkontakte reagieren. */
function aiScreen(g, pi, fleet) {
  const f = g.players[pi].faction;
  if ((f !== 'alliance' && f !== 'mars') || fleet.length < 5) return;
  const core = fleet.find(u => f === 'alliance' ? u.def.role === 'carrier' : u.type === 'spear');
  if (!core || fleet.some(u => u.o.t === 'escort' && u.o.tid === core.id)) return;
  const threat = g.ships.some(e => !e.dead && !e.derelict && foes(g, pi, e.owner) &&
    canSee(g, pi, e) && hyp(e.x - core.x, e.y - core.y) < 720 &&
    (f === 'mars' ? e.def.hangar || e.def.role === 'fighter' || e.def.wpn.some(w => w.kind === 'torp') : armed(e)));
  if (!threat) return;
  const candidates = fleet.filter(u => (u.o.t === 'idle' || u.o.t === 'amove') && u.hull > u.hullMax * 0.6 &&
    (f === 'mars' ? u.type === 'hedgehog' : u.def.cls === 's' && armed(u)) &&
    hyp(u.x - core.x, u.y - core.y) < 520);
  const dist = u => hyp(u.x - core.x, u.y - core.y);
  candidates.sort((a,b) => dist(a) - dist(b) || a.id-b.id);
  if (candidates.length) cmdEscort(g, [candidates[0]], core);
}
/* Legion: Der erste Held in der Liste kann mitten im Feuer liegen. Wähle
   ein erreichbares Wrack nach Flugzeit, Restlebenszeit und Wert aus. */
function aiRescue(g, pi, idle) {
  const A = g.players[pi].ai;
  if (g.ships.some(u => !u.dead && u.owner === pi && u.o.rescue > g.time)) return;
  let best = null, score = Infinity;
  for (const w of g.ships) {
    if (w.dead || w.owner !== pi || !w.derelict || !w.def.hero) continue;
    if ((A.intel || []).some(b => TUR_ROLES[b.role] && hyp(b.x-w.x,b.y-w.y) < 540)) continue;
    if (g.ships.some(e => !e.dead && !e.derelict && foes(g,pi,e.owner) && canSee(g,pi,e) &&
      armed(e) && hyp(e.x-w.x,e.y-w.y) < 500)) continue;
    const burn = w.dormant ? 60 : 120;
    const left = Math.max(0, burn - (g.time - w.derT)) + (w.hull / w.hullMax) * (w.dormant ? 50 : 100);
    for (const u of idle) {
      const eta = hyp(u.x-w.x,u.y-w.y) / Math.max(1,u.def.speed);
      if (eta + 2 >= left || eta > 30) continue;
      const cost = eta - Math.min(6,w.def.cp) * 2;
      if (cost < score) { score = cost; best = { u, w, eta }; }
    }
  }
  if (best) {
    cmdMove(g, [best.u], best.w.x + 30, best.w.y, false);
    best.u.o.rescue = g.time + Math.min(18, best.eta + 5);
  }
}
/* Automatische Harvester geben vorhandene Ladung vor dem Wechsel ab. Ein Sammler
   bleibt je Rohstoff. Aktive Abbauplätze werden sauber freigegeben. */
function aiNetHarvest(g, pi, tankers) {
  const p = g.players[pi], need = p.ore * 2.2 < p.ice ? 'ore' : 'ice';
  const excess = tankers.filter(u => u.o.t === 'harvest' && u.o.auto && g.byId.get(u.o.nid)?.kind !== need);
  if (excess.length < 2 || (need === 'ice' ? p.ice >= p.ore : p.ore * 3 >= p.ice)) return;
  for (const u of excess) {
    if (!u.mine || !netCovered(g, pi, u.x, u.y, true)) continue;
    const target = pickNode(g, pi, u.x, u.y, 1200);
    if (!target || target.kind !== need) continue;
    const prev = g.byId.get(u.mine);
    if (prev) prev.miners = Math.max(0, prev.miners - 1);
    u.mine = 0;
    if (u.cargo > 0) { u.o = {t:'return', nid:target.id, auto:1}; u.path = null; }
    else { cmdHarvest(g,[u],target); u.o.auto = 1; }
    return;
  }
}
/* Nur freie, kampfbereite Kristallschiffe am selben Ort bündeln. Ein
   fehlendes Labor darf die Verteidigung nicht in Sammelschleifen halten. */
function aiMergeReady(g, pi, fleet) {
  const A = g.players[pi].ai;
  for (const type of ['shard','prism','monolith']) {
    const next = SHIPS[SHIPS[type].merge];
    /* Der Colossus ist nur durch Verschmelzung verfügbar. cmdMerge prüft
       die Freischaltung, trainReq würde ihn immer ausschließen. */
    if (!next || (next.doc && g.players[pi].doctrine !== next.doc) ||
        labLevel(g, pi) < next.tier - 1 ||
        !g.bldgs.some(b => b.owner === pi && !b.dead && b.done && !b.off && b.role === 'yard' && b.lv >= next.yard)) continue;
    const free = fleet.filter(u => u.type === type && (u.o.t === 'idle' || u.o.t === 'move') &&
      !A.atk?.ids?.includes(u.id) && !A.raid?.ids?.includes(u.id) && g.time - u.hitT > 8 && g.time - u.fireT > 8);
    if (free.length < 3) continue;
    for (const a of free) {
      const group = [a,...free.filter(u => u !== a && hyp(u.x-a.x,u.y-a.y) <= ABIL.merge.r * 2.2).slice(0,2)];
      if (group.length === 3 && !cmdMerge(g,pi,group.map(u=>u.id))) return true;
    }
  }
  return false;
}
