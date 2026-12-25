/* ===== combat.js ===== */
'use strict';
/* =====================================================================
   BEWEGUNG, WAFFEN, SCHADEN – Schiffe mit Trägheit und Drehrate, Schussfelder, Strahlen, Geschosse, Railguns,
   Torpedos, Punktverteidigung, Schilde gegen Hülle, Panzerung, Schildverbund, Träger mit Jägern.
   ===================================================================== */
const LEASH = 520;                           // wie weit ein wachendes Schiff seinem Ziel folgt
const SEP_ITER = 1;

/* ------------------------------------------------------------------ Hilfen */
function maxRange(def) { let r = 0; for (const w of def.wpn) if (w.kind !== 'pd') r = Math.max(r, w.range); return r; }
/* Eine Reichweite für Zielwahl, Bewegung, tatsächlichen Abschuss und die Anzeige.
   Bei der Haven ist der Jägerradius die Hauptwaffe, bei Legionären die Bordwaffe. */
function rangeScale(g, u) { return u.k === 1 && u.jamT > g.time ? u.jamR : 1; }
function effectiveRange(g, u, weapon) {
  return (weapon ? weapon.range : u.def.role === 'carrier' ? u.def.keep : maxRange(u.def)) * rangeScale(g, u);
}
function closeWeapon(def) {
  const w = def.wpn[0];
  return w && (w.bite || w.id === 'ramBow') ? w : null;
}
function keepRange(def) {
  const melee = closeWeapon(def);
  if (melee) return Math.min(def.keep || Infinity, melee.range * 0.79);
  return (def.role === 'carrier' ? def.keep : maxRange(def)) * 0.935;
}
function minRange(def) { let r = 0; for (const w of def.wpn) if (w.minR) r = Math.max(r, w.minR); return r; }
const CRIP_SUBS = ['drive', 'wpn', 'shield'], CRIP_AT = 0.06, CRIP_HULL = 0.33, CRIP_T = 75, CRIP_CHANCE = 0.1, LIMP_SPEED = 0.45;
function armed(u) { for (const w of u.def.wpn) if (w.kind !== 'pd') return true; return false; }
function tdist(s, t) { return hyp(t.x - s.x, t.y - s.y) - (t.k === 2 ? t.def.r * 0.8 : t.def.r * 0.5); }
/* Wert eines Ziels bei der Zielwahl: Kampfschiffe vor Frachtern, nahe vor fernen */
function tgtScore(s, t, d) {
  let sc = d;
  if (t.k === 1) { if (!t.def.wpn.length) sc += 160; if (t.def.role === 'fighter') sc += 90; if (t.derelict) sc += 500; }
  else { sc += t.done && lvOf(t).wpn.length ? 0 : 120; if (!t.done) sc += 200; }
  return sc;
}
/* Nächstes feindliches Ziel im Umkreis r (sichtbar), nur Schiffe und Stationen */
function acquire(g, s, r, fn) {
  const pi = s.owner;
  let best = null, bs = 1e9;
  nearShips(g, s.x, s.y, r + 40, u => {
    if (!foes(g, pi, u.owner) || !canSee(g, pi, u) || u.crip) return false;   /* Fassung 23: manövrierunfähige Schiffe nicht von selbst beschießen */
    const d = tdist(s, u);
    if (d > r) return false;
    if (fn && !fn(u)) return false;
    const sc = tgtScore(s, u, d);
    if (sc < bs) { bs = sc; best = u; }
    return false;
  });
  for (const b of g.bldgs) {
    if (b.dead || !foes(g, pi, b.owner)) continue;
    const d = tdist(s, b);
    if (d > r || !canSee(g, pi, b)) continue;
    if (fn && !fn(b)) continue;
    const sc = tgtScore(s, b, d);
    if (sc < bs) { bs = sc; best = b; }
  }
  return best;
}
function lostTgt(g, s, t) { if (t && t.k === 6) return t.dead; return !t || t.dead || t.k === 3 || !canSee(g, s.owner, t); }   /* Fassung 22: Felsen bleiben Ziel */

/* ------------------------------------------------------------------ Bewegung */
/* Weg zum Ziel folgen: liefert den nächsten Zwischenpunkt (oder null, wenn kein Weg) */
/* Gerade Strecke frei von Stationen und Vorkommen (außer dem Ziel selbst, skip)? Felsen prüft das Raster. */
function clearLine(g, u, tx, ty, skip) {
  const x0 = u.x, y0 = u.y, mid = hyp(tx - x0, ty - y0) / 2 + 80, mx = (x0 + tx) / 2, my = (y0 + ty) / 2;
  for (const b of g.bldgs) { if (b.dead || b.id === skip || hyp(b.x - mx, b.y - my) > mid + b.def.r) continue; if (segCircle(x0, y0, tx, ty, b.x, b.y, b.def.r + 4 + u.def.r * 0.6)) return false; }
  for (const n of g.nodes) { if (n.id === skip || hyp(n.x - mx, n.y - my) > mid + n.r) continue; if (segCircle(x0, y0, tx, ty, n.x, n.y, n.r + u.def.r * 0.7)) return false; }
  for (const n of g.sites) { if (n.id === skip || hyp(n.x - mx, n.y - my) > mid + n.r) continue; if (segCircle(x0, y0, tx, ty, n.x, n.y, n.r + u.def.r * 0.7)) return false; }
  return true;
}
function nextWp(g, u, tx, ty, skip) {
  const m = g.map;
  /* Endanflug: nahe am Ziel direkt hin, auch wenn die Zielzelle im Raster gesperrt ist (Rand eines Vorkommens oder einer
     Station) – sonst steuert das Schiff die nächste freie Zelle an und kommt nie nah genug heran. Die Gerade muss aber
     an allen anderen Stationen und Vorkommen vorbeiführen, sonst verkeilt sich das Schiff zwischen ihnen. */
  const tm = g.wallL.length ? g.tm[u.owner] : -1;   // Fassung 22: feindliche Schildwälle sperren
  if (hyp(u.x - tx, u.y - ty) < 150 && navLosWorld(m, u.cls, u.x, u.y, tx, ty, true, tm) && clearLine(g, u, tx, ty, skip)) { if (!u.path || u.path.tx !== tx || u.path.ty !== ty || u.path.pts.length !== 1) u.path = { pts: [{ x: tx, y: ty }], tx, ty }; u.pi = 0; return u.path.pts[0]; }
  if (!u.path || hyp(u.path.tx - tx, u.path.ty - ty) > 40) {
    const pts = findPath(m, u.cls, u.x, u.y, tx, ty, tm);
    if (pts) pts[pts.length - 1] = { x: tx, y: ty };
    u.path = { pts: pts || [{ x: tx, y: ty }], tx, ty }; u.pi = 0;
  }
  const pts = u.path.pts;
  while (u.pi < pts.length - 1 && hyp(pts[u.pi].x - u.x, pts[u.pi].y - u.y) < 26 + u.def.r) u.pi++;
  return pts[u.pi];
}
function cruiseLimit(g,u) {
  const def = u.def, tf = g.players[u.owner].tfx;
  let top = def.speed * tf.speed * (u.cls === 0 && inField(g.map, u.x, u.y) ? 0.5 : 1) * (0.3 + 0.7 * u.sub.drive) * (u.abT.grush > 0 || u.abT.lunge > 0 ? 2 : 1) * (u.sprint > 0 ? 1.6 : 1) * (u.frenzy > 0 ? 1.4 : 1) * (u.crus > 0 ? 1.3 : 1) * (u.pull ? 0.5 : 1) * (u.rfS || 1) * fcMul(g, u, 'speed') * (u.cov ? COVER_SLOW : 1);   /* Fassung 22: Trümmerfeld bremst */
  if (u.jamT > g.time) top *= u.jamK;   // Fassung 22: Störsender
  if (u.limp) top *= LIMP_SPEED;   // Fassung 23: gekapertes Wrack schleppt sich zur Werft
  return top;
}
// Alle drei Ticks die tatsächlichen Reserven der Flotte neu bewerten, vor dem wechselnden Schiffs-Update.
// Die temporäre Tabelle geht nicht in Spielstände ein. Alle dauerhaften Felder liegen im jeweiligen Befehl.
function wingCourse(g,u,o,dt) {
  // Auf freier Strecke einen Punkt vor dem eigenen Platz anfliegen. Bei versetzter
  // Aufstellung wird die Reihe während des Flugs geschlossen. Vor Hindernissen
  // bekommt die reguläre Wegsuche wieder Vorrang vor den einzelnen Plätzen.
  if (!o.wing || !(o.left>140) || !o.course && o.course!==0) return false;
  const fx=dcos(o.course), fy=dsin(o.course), lead=clamp(o.sp*1.35,68,124);
  const x=o.x-fx*(o.left-lead), y=o.y-fy*(o.left-lead);
  if (x<18 || y<18 || x>=g.map.w-18 || y>=g.map.h-18) return false;
  if (u.path && u.path.pts.length>1 && u.pi<u.path.pts.length-1) return false;
  if (!navLosWorld(g.map,u.cls,u.x,u.y,x,y,false,g.wallL.length?g.tm[u.owner]:-1) || !clearLine(g,u,x,y)) return false;
  u.path=null;
  steer(g,u,x,y,dt,false,o.sp);
  return true;
}
/* Automatische Jagd auf dem Angriffsmarsch bleibt in einem Korridor um
   den ursprünglichen Kurs. Direkte Spielerbefehle sind davon unabhängig.
   Nach dem Abbruch darf auch ein anderer Flügelmann das Ziel nicht sofort
   erneut als gemeinsamen Marschbefehl übernehmen. Schießen bleibt erlaubt. */
function marchContact61(g, u, o, t) {
  return o.avoid !== t.id || g.tick >= o.avoidUntil;
}
function joinContact61(u, o, t) {
  u.o = { t: 'attack', tid: t.id, back: o, ax: u.x, ay: u.y };
  u.tgt = t.id; u.path = null;
}
function leaveContact61(g, u, o, t) {
  if (!o.back || t.k !== 1 || o.ax === undefined || tdist(u, t) <= effectiveRange(g, u)) return false;
  const dx = o.back.x - o.ax, dy = o.back.y - o.ay;
  const w = clamp(((u.x - o.ax) * dx + (u.y - o.ay) * dy) / Math.max(1,dx*dx + dy*dy), 0, 1);
  const leash = t.hull < t.hullMax * 0.4 ? LEASH * 0.68 : LEASH;
  if (hyp(u.x - o.ax - w*dx, u.y - o.ay - w*dy) < leash) return false;
  u.o = o.back; u.o.avoid = t.id; u.o.avoidUntil = g.tick + 360;
  u.path = null; u.tgt = 0;
  return true;
}
function wingStep(g) {
  let wings;
  for (const u of g.ships) {
    if (u.dead || u.derelict || u.crip || u.cocoon || !u.o) continue;
    const o = u.o.back || u.o;
    if (!o.wing || u.retreat) continue;
    if (!wings) wings = new Map();
    const key = u.owner + ':' + o.wing;
    let a = wings.get(key);
    if (!a) { a = { list: [], top: 1e9, tail: -1e9, contact: null }; wings.set(key, a); }
    a.top = Math.min(a.top, cruiseLimit(g,u));
    if (o.t === 'escort') continue;
    if (u.o.back || u.artStop && o.t === 'amove') {
      const t = g.byId.get(u.o.back ? u.o.tid : u.artStop);
      if (t && !t.dead && !t.crip && !t.derelict && foes(g,u.owner,t.owner) && canSee(g,u.owner,t) && (!a.contact || t.id < a.contact.id)) a.contact = t;
      continue;
    }
    const lag = (o.x-u.x)*dcos(o.course) + (o.y-u.y)*dsin(o.course);
    a.list.push(u); o.left = lag; a.tail = Math.max(a.tail, lag);
  }
  if (!wings) return;
  for (const a of wings.values()) for (const u of a.list) {
    const o = u.o, ahead = a.tail-o.left;
    // Kurze Wege und enge Passagen dürfen einen Verband nicht dauerhaft festhalten.
    const slow = Math.max(0.1, a.top);
    o.sp = Math.max(0.1, slow - Math.max(0,ahead-4)*0.82);
    if (ahead>75 && (!o.lagSince || g.tick-o.lagSince>210)) o.lagSince=g.tick;
    if (ahead<=75) o.lagSince=0;
    if (o.lagSince && g.tick-o.lagSince>120) o.sp = Math.max(o.sp,slow*0.52);
    if (!a.contact || o.t!=='amove' || u.stance===2 || !armed(u)) continue;
    // Zielinformation aus dem Verband, keine Informationen aus dem Kriegsnebel.
    if (hyp(a.contact.x-u.x,a.contact.y-u.y)>Math.max(950, u.def.sensor+350)) continue;
    if (marchContact61(g, u, o, a.contact)) joinContact61(u, o, a.contact);
  }
}
/* Steuern: zum Punkt drehen und Schub geben. arrive: am Ziel bremsen. Rückgabe: Abstand zum Punkt */
function steer(g, u, px, py, dt, arrive, spCap) {
  const def = u.def, tf = g.players[u.owner].tfx, dx = px - u.x, dy = py - u.y, d = hyp(dx, dy);
  const want0 = d > 1 ? datan2(dy, dx) : u.ang, want = want0 + avoidOff(g, u, want0, d);   /* Fassung 37: Ausweichen */
  turnSmooth(u, want, def.turn * tf.turn * (1 - Math.min(0.5, u.v / Math.max(1, def.speed) * 0.45)), dt);
  const diff = Math.abs(angDiff(want, u.ang));
  let top = cruiseLimit(g, u);
  if (spCap) top = Math.min(top, spCap);
  let goal = diff < 1.1 ? top * (1 - diff * 0.45) : top * 0.25;
  if (arrive) goal = Math.min(goal, Math.sqrt(2 * def.accel * Math.max(0, d - 2)) + 4);
  /* Fassung 36: schwere Schiffe kommen langsam in Fahrt (Schub wächst mit der Fahrt bis 40 % der Höchstfahrt) */
  const hv = HEAVY[def.cls] && !def.swarm && def.role !== 'fighter' ? HEAVY[def.cls] : 1, acc = hv < 1 ? def.accel * (hv + (1 - hv) * Math.min(1, u.v / Math.max(1, top * 0.4))) : def.accel;
  if (u.v < goal) u.v = Math.min(goal, u.v + acc * dt); else u.v = Math.max(goal, u.v - def.accel * 1.6 * dt);
  return d;
}
/* Fassung 36: Trägheit beim Drehen. Mittlere und große Schiffe bauen die Drehrate auf und wieder ab (Winkelbeschleunigung
   je Klasse); der Regler bremst rechtzeitig, sodass der Kurs nicht überschießt. Kleine Schiffe, Jäger und Schwärme drehen wie
   bisher sofort. u.av = Drehrate (rad/s). */
const TURN_IA = { m: 3.2, l: 1.6 }, HEAVY = { m: 0.7, l: 0.45 };
function turnSmooth(u, want, rate, dt) {
  const def = u.def, k = def.role === 'fighter' || def.swarm ? 0 : TURN_IA[def.cls] || 0;
  if (!k) { u.ang = turnTo(u.ang, want, rate * dt); u.av = 0; return; }
  const d = angDiff(want, u.ang), ia = Math.max(0.5, def.turn * k), av = u.av || 0;
  const h = ia * dt, tgt = (d >= 0 ? 1 : -1) * Math.min(rate, h > 0 ? h * (Math.sqrt(0.25 + 2 * Math.abs(d) / (h * dt)) - 0.5) : rate);   /* größte Drehrate, aus der in ganzen Schritten noch genau gebremst werden kann */
  const nv = av + clamp(tgt - av, -ia * dt, ia * dt), st = nv * dt;
  if ((st >= 0) === (d >= 0) && Math.abs(st) >= Math.abs(d)) { u.ang = want; u.av = dt > 0 ? d / dt : 0; return; }
  u.ang += st; u.av = nv;
}
/* Fassung 37: vorausschauendes Ausweichen. Liegt ein anderes, nicht viel kleineres Schiff vor dem Bug im Fahrweg (und
   fährt es nicht ohnehin gleich schnell in dieselbe Richtung), lenkt das Schiff sanft zur freien Seite – je näher und
   mittiger, desto stärker (höchstens 0,7 rad). Alle 3 Runden geprüft, dazwischen weich nachgeführt. Jäger und
   Schwärme weichen nicht aus; kurz vor dem Ziel auch nicht (sonst kreisen sie um belegte Plätze). */
function avoidOff(g, u, want, d) {
  const def = u.def;
  if (def.role === 'fighter' || def.swarm || d < def.r * 2 + 30 || u.v < 6) { u.avT = 0; u.avo = (u.avo || 0) * 0.7; if (Math.abs(u.avo) < 1e-3) u.avo = 0; return u.avo; }
  if ((g.tick + u.id) % 3 === 0) {
    const look = Math.min(d, def.r * 2.5 + u.v * 0.9), fx = dcos(want), fy = dsin(want); let best = 0, bd = 1e9;
    nearShips(g, u.x + fx * look * 0.5, u.y + fy * look * 0.5, look * 0.5 + def.r + 30, v => {
      if (v === u || v.def.role === 'fighter' || v.def.swarm || v.def.r < def.r * 0.45) return false;
      const rx = v.x - u.x, ry = v.y - u.y, ahead = rx * fx + ry * fy; if (ahead <= 0 || ahead > look) return false;
      const side = -rx * fy + ry * fx, clear = (def.r + v.def.r) * 1.05; if (Math.abs(side) >= clear) return false;
      if (v.v > u.v * 0.85 && Math.cos(v.ang - want) > 0.7) return false;
      if (ahead < bd) { bd = ahead; best = (side >= 0 ? -1 : 1) * (1 - Math.abs(side) / clear * 0.6) * (1 - ahead / look * 0.7); }
      return false;
    });
    u.avT = clamp(best * 0.8, -0.7, 0.7);
  }
  u.avo = (u.avo || 0) + ((u.avT || 0) - (u.avo || 0)) * 0.3;
  return u.avo;
}
function brake(u, dt) { u.v = Math.max(0, u.v - u.def.accel * 1.8 * dt); }
function face(u, want, dt) { turnSmooth(u, want, u.def.turn, dt); }
/* Zum Punkt fliegen (mit Wegsuche). Liefert true, wenn angekommen */
function goTo(g, u, tx, ty, dt, tol, spCap, skip) {
  const wp = nextWp(g, u, tx, ty, skip), last = u.pi >= u.path.pts.length - 1;
  const d = steer(g, u, wp.x, wp.y, dt, last, spCap);
  if (last && d <= tol) { brake(u, dt); return true; }
  return false;
}
/* Direkt (ohne Wegsuche) auf ein bewegliches Ziel zu; Felsen blocken → Weg suchen (alle 0,8 s neu) */
function chase(g, u, t, dt, keep) {
  const d = tdist(u, t);
  const want = d - keep;
  if (want <= 0) return true;
  u.pt -= dt;
  const direct = navLosWorld(g.map, u.cls, u.x, u.y, t.x, t.y, false, g.wallL.length ? g.tm[u.owner] : -1);
  if (direct) { u.path = null; const r = hyp(t.x - u.x, t.y - u.y), k = want / Math.max(1, r); steer(g, u, u.x + (t.x - u.x) * k, u.y + (t.y - u.y) * k, dt, true); return false; }
  if (u.pt <= 0 || !u.path) { u.path = null; u.pt = 0.8; }
  goTo(g, u, t.x, t.y, dt, keep, 0);
  return false;
}
function navLosWorld(map, cls, x0, y0, x1, y1, soft, tm) { return navLos(map, cls, clamp((x0 / NAV) | 0, 0, map.gw - 1), clamp((y0 / NAV) | 0, 0, map.gh - 1), clamp((x1 / NAV) | 0, 0, map.gw - 1), clamp((y1 / NAV) | 0, 0, map.gh - 1), soft, tm === undefined ? -1 : tm); }
/* Seitliche Hauptbatterie oder Bugwaffe ausrichten. Kreuzer mit schwächeren
   Seitentürmen richten die stärkere Langstreckenwaffe auf das gewählte Ziel. */
function aimMain(u, want, dt) {
  const d = u.def;
  let flank = false;
  if (d.side) {
    const longest = maxRange(d);
    for (const w of d.wpn) if (w.mount && w.range === longest) { flank = true; break; }
  }
  if (flank) {
    face(u, angDiff(want, u.ang) >= 0 ? want - Math.PI / 2 : want + Math.PI / 2, dt);
  } else face(u, want, dt);
}
/* Langsamer Gegenschub bei zu kurzem Abstand, ohne die Waffen vom Ziel abzudrehen.
   Die Schubrichtung ist vom Ziel weg. Gelände, Stationen und Kartenrand bleiben fest. */
function backOff(g, u, t, dt, need) {
  const dx = u.x - t.x, dy = u.y - t.y, d = Math.max(1, hyp(dx, dy));
  const top = cruiseLimit(g, u);
  const step = Math.min(need, top * dt * 0.58);
  const x = clamp(u.x + dx * step / d, 8, g.map.w - 8), y = clamp(u.y + dy * step / d, 8, g.map.h - 8);
  if (navLosWorld(g.map, u.cls, u.x, u.y, x, y, false, g.wallL.length ? g.tm[u.owner] : -1)) {
    if (u.def.art && hyp(x - u.x, y - u.y) > ART_STILL * dt) u.artReverse = g.tick;
    u.x = x; u.y = y;
  }
}
/* Weitreichende Waffen brauchen einen zweiten Sichtgeber, um die eigene
   Sichtgrenze zu verlassen. Abfrage nur im Grenzband, höchstens zweimal pro s. */
function rangeSpotted(g, u, t) {
  if (u.spotId === t.id && g.tick < u.spotUntil) return u.hasSpot;
  const team = g.tm[u.owner];
  let spot = false;
  for (const r of g.reveals) if (g.tm[r.owner] === team && g.time <= r.until && hyp(t.x - r.x, t.y - r.y) < r.r - 28) { spot = true; break; }
  if (!spot) nearShips(g, t.x, t.y, 1000, v => {
    if (v === u || g.tm[v.owner] !== team || v.derelict) return false;
    const reach = v.ion || t.k === 1 && (t.ion || t.abT.cloak > 0) ? ION_SEE : v.def.sensor * g.players[v.owner].tfx.sensor * (v.rfV || 1) * (0.4 + 0.6 * v.sub.sensor);
    if (hyp(t.x - v.x, t.y - v.y) < reach - 45) { spot = true; return true; }
    return false;
  });
  u.spotId = t.id; u.spotUntil = g.tick + 15; u.hasSpot = spot;
  return spot;
}
function engage(g, u, t, dt) {
  const def = u.def, melee = closeWeapon(def), d = tdist(u, t);
  const want = datan2(t.y - u.y, t.x - u.x);
  let range = effectiveRange(g, u);
  /* Kleine Angreifer gegen Belagerungsschiffe nutzen den toten Winkel.
     Die Needle setzt dort auch ihre Kanone ein. Keine Annäherung bei Halten. */
  if (def.cls === 's' && t.k === 1 && t.def.art && !melee) range = Math.min(range, minRange(t.def) * 0.82);
  const keep = melee ? keepRange(def) * rangeScale(g, u) : range * 0.935;
  if (melee) {
    if (d > keep + 6) { chase(g, u, t, dt, keep); return; }
  } else {
    /* Eine entfernte Sichtquelle erlaubt volle Reichweite. Einzelschiffe mit
       kürzeren Sensoren verlieren ihr Ziel beim Zurücksetzen sonst abwechselnd. */
    const sensor = u.ion || t.k === 1 && (t.ion || t.abT.cloak > 0) ? ION_SEE : def.sensor * g.players[u.owner].tfx.sensor * (u.rfV || 1) * (0.4 + 0.6 * u.sub.sensor);
    const ownEdge = Math.max(60, sensor - (t.k === 2 ? t.def.r * 0.8 : t.def.r * 0.5) - 30);
    if (d > range * 0.97) { chase(g, u, t, dt, keep); return; }
    const minKeep = range * 0.905;
    if (d < minKeep && d >= ownEdge && u.v < 1 && !rangeSpotted(g, u, t)) { aimMain(u, want, dt); brake(u, dt); return; }
    if (d < minKeep && u.v < 1) backOff(g, u, t, dt, minKeep - d);
  }
  brake(u, dt);
  aimMain(u, want, dt);
}

/* ------------------------------------------------------------------ Schiffe je Runde */
/* Haltung »Vorsichtig«: kämpft wie »Offensiv«, fliegt unter 30 % Hülle zur nächsten Werft, wartet dort auf die
   Reparatur (95 %) und kehrt dann an den Ort zurück, an dem es den Rückzug angetreten hat. Ein neuer Befehl bricht ab. */
const RETREAT_AT = 0.3, RETURN_AT = 0.95;
function cautious(g, u) {
  if (!armed(u) || u.derelict) return;
  if (u.retreat) {
    if (!u.o.ret) { u.retreat = 0; return; }
    const y = g.byId.get(u.ryd);
    if (u.o.t === 'idle' || (u.o.t === 'move' && y && !y.dead && hyp(u.x - y.x, u.y - y.y) < y.def.r + u.def.r + 55)) { u.o = { t: 'hold', ret: 1 }; u.hold = true; u.path = null; }
    if (u.hull >= u.hullMax * RETURN_AT) { u.retreat = 0; u.hold = false; const e = u.rO ? g.byId.get(u.rO.tid) : null; u.o = u.rO && (u.rO.wing || u.rO.team || e && !e.dead && e.owner === u.owner) ? u.rO : { t: 'amove', x: u.rx, y: u.ry }; u.rO = null; u.path = null; }
    return;
  }
  if (u.hull >= u.hullMax * RETREAT_AT) return;
  let best = null, bd = 1e9;
  for (const b of g.bldgs) if (!b.dead && b.done && b.owner === u.owner && (b.role === 'yard' || b.role === 'dock')) { const d = hyp(b.x - u.x, b.y - u.y); if (d < bd) { bd = d; best = b; } }   // Fassung 22: auch zum Reparaturdock
  if (!best) return;
  u.retreat = 1; u.ryd = best.id; u.rx = u.x; u.ry = u.y; u.tgt = 0; u.hold = false;
  u.rO = u.o.t === 'escort' ? Object.assign({}, u.o, { eid:0 }) : (u.o.back||u.o).wing ? Object.assign({},u.o.back||u.o) : null;   /* Fassung 22: nach der Reparatur wieder begleiten */
  const a = datan2(u.y - best.y, u.x - best.x) + ((u.id % 5) - 2) * 0.35, rr = best.def.r + u.def.r + 30;
  u.o = { t: 'move', x: best.x + dcos(a) * rr, y: best.y + dsin(a) * rr, ret: 1 }; u.path = null;
  ev(g, 'retreat', { x: u.x, y: u.y, owner: u.owner, id: u.id });
}
/* Fassung 22: Begleiten. Platz im lockeren Ring um das begleitete Schiff (ESC_R0–ESC_R1 vom Mittelpunkt), Feinde
   im Umkreis ESC_GUARD um es werden angegriffen – die, die es beschießen, zuerst –, aber nicht weiter als ESC_LEASH
   von ihm weg verfolgt. Endet, wenn das begleitete Schiff fällt (dann wartet das Schiff an Ort und Stelle). */
const ESC_R0 = 150, ESC_R1 = 250, ESC_GUARD = 450, ESC_LEASH = 650;
function escortSlot(u, t, o) {
  const rr = clamp(t.def.r + u.def.r + 110, ESC_R0, ESC_R1), n = Math.max(1, o.n || 1), k = o.k || 0;
  /* Schiffe: Plätze vorn-seitlich zuerst (±0,7 rad), dann weiter nach hinten; Stationen: gleichmäßig im Kreis */
  const a = t.k === 1 ? t.ang + (k % 2 ? -1 : 1) * (0.7 + (k >> 1) * 1.1) : k * TAU / Math.max(3, n);
  return { x: t.x + dcos(a) * rr, y: t.y + dsin(a) * rr };
}
// Der Gegner bestimmt die gefährliche Seite. Ohne Sicht bleibt die letzte bekannte Deckung bestehen.
function medicStep(g, u, o, dt) {
  let t = g.byId.get(o.tid);
  const valid = v => v && !v.dead && !v.derelict && !v.crip && v.owner===u.owner;
  if (o.team && (!valid(t) || t.retreat || (g.tick+u.id)%18===0)) {
    let pick=null, best=Infinity;
    for (const id of o.team) {
      const v=g.byId.get(id);
      if (!valid(v) || v.retreat || v.cocoon) continue;
      const d=hyp(v.x-u.x,v.y-u.y);
      // Keine Jagd nach einem einzelnen fliehenden Schiff auf der Gegenseite.
      if (valid(t) && v!==t && hyp(v.x-t.x,v.y-t.y)>u.def.heal.r*1.35) continue;
      const score = d*0.38 + v.hull/Math.max(1,v.hullMax)*110 + (shipRole(v)==='back'?60:0) - (v===t ? 45 : 0);
      if (score<best) { best=score; pick=v; }
    }
    if (pick && pick!==t) { o.tid=pick.id; t=pick; u.path=null; }
  }
  if (!valid(t)) { setIdle(u); return; }
  const visible = e => e && !e.dead && !e.derelict && !e.crip && foes(g,u.owner,e.owner) && canSee(g,u.owner,e);
  let e = g.byId.get(t.tgt || (t.o && t.o.tid));
  if (!visible(e)) e = g.byId.get(o.eid);
  if (!visible(e) || hyp(e.x-t.x,e.y-t.y)>1050) e=null;
  if ((g.tick+u.id)%9===0 || o.rearA===undefined) {
    let best=e?hyp(e.x-t.x,e.y-t.y)*0.8:700;
    nearShips(g,t.x,t.y,700,v=>{
      if (v.def.role==='fighter' || !visible(v) || !armed(v)) return false;
      const d=hyp(v.x-t.x,v.y-t.y)*(v.tgt===t.id?0.76:1);
      if (d<best) { best=d; e=v; }
      return false;
    });
  }
  o.eid=e?e.id:0;
  let dir=e?datan2(e.y-t.y,e.x-t.x):t.k===1?t.ang:(o.rearA===undefined?datan2(t.y-u.y,t.x-u.x):o.rearA);
  if (!e && t.o && (t.o.t==='move'||t.o.t==='amove')) dir=datan2(t.o.y-t.y,t.o.x-t.x);
  o.rearA = o.rearA===undefined?dir:turnTo(o.rearA,dir,dt*2.7);
  const fx=dcos(o.rearA), fy=dsin(o.rearA), k=slotK(o.k||0,Math.max(1,o.n||1));
  const size=Math.min(u.def.heal.r*0.59,155), side=clamp(k*60,-size,size);
  // Ein kleiner Vorhalt gleicht den Anlauf des Reparaturschiffs aus.
  const gap = Math.max(100, size - (t.v||0)*0.26);
  const x=clamp(t.x-fx*gap-fy*side,22,g.map.w-22), y=clamp(t.y-fy*gap+fx*side,22,g.map.h-22);
  o.x=x; o.y=y; u.tgt=0;
  const d=hyp(x-u.x,y-u.y);
  if (d<24 && !(t.v>7)) { brake(u,dt); face(u,o.rearA,dt); return; }
  if (d<340 && navLosWorld(g.map,u.cls,u.x,u.y,x,y,false,g.wallL.length?g.tm[u.owner]:-1) && clearLine(g,u,x,y)) {
    u.path=null;
    if (d<42 && t.v>7) steer(g,u,x+dcos(t.ang)*55,y+dsin(t.ang)*55,dt,false,t.v);
    else steer(g,u,x,y,dt,true);
  } else goTo(g,u,x,y,dt,18);
}
function escortStep(g, u, o, dt, warship) {
  if (u.def.heal) { medicStep(g,u,o,dt); return; }
  const t = g.byId.get(o.tid);
  if (!t || t.dead || t.owner !== u.owner || (t.k === 1 && t.derelict)) { setIdle(u); return; }
  o.x = t.x; o.y = t.y;
  if (warship && u.stance !== 2) {
    let e = o.eid ? g.byId.get(o.eid) : null;
    if (e && (e.dead || !foes(g, u.owner, e.owner) || !canSee(g, u.owner, e) || hyp(e.x - t.x, e.y - t.y) > ESC_GUARD + 120 || hyp(u.x - t.x, u.y - t.y) > ESC_LEASH)) { e = null; o.eid = 0; u.tgt = 0; }
    if (!e && (g.tick + u.id) % 5 === 0) {
      let bs = 1e9;
      nearShips(g, t.x, t.y, ESC_GUARD + 40, f => {
        if (f.dead || f.derelict || f.def.role === 'fighter' || !foes(g, u.owner, f.owner) || !canSee(g, u.owner, f)) return false;
        const d = hyp(f.x - t.x, f.y - t.y); if (d > ESC_GUARD) return false;
        const sc = d - (f.tgt === t.id ? 250 : 0) + hyp(f.x - u.x, f.y - u.y) * 0.3;
        if (sc < bs) { bs = sc; e = f; } return false;
      });
      if (e) o.eid = e.id;
    }
    if (e) { u.tgt = e.id; engage(g, u, e, dt); return; }
  }
  const s = escortSlot(u, t, o), d = hyp(s.x - u.x, s.y - u.y);
  if (d < 30) { if (t.k === 1 && t.v > 5) steer(g, u, s.x + dcos(t.ang) * 60, s.y + dsin(t.ang) * 60, dt, false, t.v); else { brake(u, dt); face(u, t.k === 1 ? t.ang : datan2(u.y - t.y, u.x - t.x), dt); } return; }
  /* nah und frei: direkt (mit dem Tempo des Begleiteten), sonst über die Wegsuche */
  if (d < 400 && navLosWorld(g.map, u.cls, u.x, u.y, s.x, s.y)) { u.path = null; steer(g, u, s.x, s.y, dt, true, d < 120 && t.k === 1 && t.v > 5 ? t.v * 1.25 + 10 : 0); return; }
  goTo(g, u, s.x, s.y, dt, 30);
}
/* Bergung: Frachter zerlegen Wracks zerstörter Schiffe; Ertrag Erz (die Brood: Biomasse) */
/* Fassung 22: nächste Raffinerie mit freiem Andockplatz (außer ex) im Umkreis maxD */
function freeRefinery(g, pi, x, y, ex, maxD) {
  let best = null, bd = maxD;
  for (const b of g.bldgs) { if (b === ex || b.dead || !b.done || b.role !== 'refinery' || g.tm[b.owner] !== g.tm[pi] || b.docks >= lvOf(b).docks) continue; const d = hyp(b.x - x, b.y - y); if (d < bd) { bd = d; best = b; } }
  return best;
}
function wreckById(g, id) { for (const w of g.wrecks) if (w.id === id) return w; return null; }
function nearWreck(g, x, y, r) { let best = null, bd = r; for (const w of g.wrecks) { if (!(w.sal > 0)) continue; const d = hyp(w.x - x, w.y - y); if (d < bd) { bd = d; best = w; } } return best; }
function updateShip(g, u, dt) {
  CUR_G = g;
  const def = u.def, p = g.players[u.owner], m = g.map; let o = u.o;
  /* Aschenebel: Schild aus, Hülle brennt */
  if (inAsh(m, u.x, u.y)) { u.shield = 0; u.sT = 0; u.hull -= u.hullMax * ASH_DMG * dt; if (u.hull <= 0) { kill(g, u, null, -1); return; } }
  else if (u.ion) { u.shield = 0; u.sT = 0; }
  else if (u.shieldMax && u.shield < u.shieldMax) { u.sT += dt; if (u.sT > p.tfx.sdelay) u.shield = Math.min(u.shieldMax, u.shield + def.sreg * p.tfx.sreg * g.pace.regen * (1 + 0.1 * u.rank) * fcMul(g, u, 'sreg') * dt); }
  if (u.beams) { let any = false; for (let i = 0; i < u.beams.length; i++) { const b = u.beams[i]; if (b) { b.t -= dt; if (b.t <= 0) u.beams[i] = null; else any = true; } } if (!any) u.beams = null; }
  if (u.hangar) updateHangar(g, u, dt);
  if (def.role === 'fighter') { fighterStep(g, u, dt); return; }
  if (u.boarding > 0) boardTick(g, u, dt);
  if (u.derelict) { derelictStep(g, u, dt); return; }
  if (u.crip) { cripStep(g, u, dt); return; }
  shipUpkeep(g, u, dt);
  if (u.cocoon) { brake(u, dt); u.lx = u.x; u.ly = u.y; return; }
  if ((g.tick + u.id) % 15 === 0 && (def.ab || def.abs || def.ab2)) abilityAuto(g, u);
  if (def.heal && (g.tick + u.id) % 6 === 0) healTick(g, u, dt * 6);   /* Fassung 22: Reparaturschiff */
  if (u.stance === 3 || u.autoRet) cautious(g, u);   /* Fassung 22: Rückzug bei Schaden auch als Schalter je Schiff */
  o = u.o; // cautious kann den laufenden Befehl ersetzen
  const warship = armed(u);
  switch (o.t) {
    case 'salvage': {
      const w = wreckById(g, o.wid);
      if (!w || !(w.sal > 0) || !def.cargo) { if (u.cargo > 0) { u.o = { t: 'return', nid: 0, auto: 1, sw: 1 }; u.path = null; } else setIdle(u); break; }
      const d = hyp(w.x - u.x, w.y - u.y);
      if (d > def.r + 70) { const a = datan2(u.y - w.y, u.x - w.x) + ((u.id % 5) - 2) * 0.35; goTo(g, u, w.x + dcos(a) * (def.r + 30), w.y + dsin(a) * (def.r + 30), dt, 20); break; }
      brake(u, dt); face(u, datan2(w.y - u.y, w.x - u.x), dt);
      const cap = def.cargo * p.tfx.cargo, take = Math.min(cap * dt / 4, w.sal, cap - u.cargo);
      u.cargo += take; w.sal -= take; u.ckind = p.faction === 'brood' ? 'ice' : 'ore';
      w.until = Math.max(w.until, g.time + 20);
      if ((g.tick + u.id) % 12 === 0) ev(g, 'salvage', { x: w.x, y: w.y, owner: u.owner });
      if (w.sal <= 0.5) { w.sal = 0; w.until = Math.min(w.until, g.time + 3); }
      if (u.cargo >= cap - 0.01 || w.sal <= 0) { u.o = { t: 'return', nid: 0, auto: 1, sw: 1 }; u.path = null; }
      break;
    }
    case 'eat': {
      /* Grazer frisst ein Wrack: Hülle wird zu Biomasse */
      const t = g.byId.get(o.tid);
      if (!t || t.dead || !t.derelict || !def.eat) { setIdle(u); break; }
      o.x = t.x; o.y = t.y;
      const d = hyp(t.x - u.x, t.y - u.y) - t.def.r - def.r;
      if (d > 26) { const a = datan2(u.y - t.y, u.x - t.x) + ((u.id % 5) - 2) * 0.3, rr = t.def.r + def.r + 8; goTo(g, u, t.x + dcos(a) * rr, t.y + dsin(a) * rr, dt, 10, 0, t.id); break; }
      brake(u, dt); face(u, datan2(t.y - u.y, t.x - u.x), dt);
      const cap = def.cargo * p.tfx.cargo, take = Math.min(cap - u.cargo, 70 * dt, t.hull * 0.5);
      u.cargo += take; u.ckind = 'ice'; t.hull -= take * 2;
      if ((g.tick + u.id) % 10 === 0) ev(g, 'eat', { x: t.x, y: t.y, owner: u.owner, r: t.def.r });
      if (t.hull <= 1) { kill(g, t, null, -1); }
      if (u.cargo >= cap - 0.01 || t.dead) { u.o = { t: 'return', nid: 0, auto: 1 }; u.path = null; }
      break;
    }
    case 'idle': case 'hold': {
      if (warship && u.stance !== 2) {
        /* wachen: Feinde in Sensorreichweite angreifen, dem Ziel aber nicht beliebig weit folgen */
        const t = acquire(g, u, o.t === 'hold' ? effectiveRange(g, u) : def.sensor * p.tfx.sensor * (u.rfV || 1) * (0.4 + 0.6 * u.sub.sensor));
        if (t) { if (o.t === 'hold') { u.tgt = t.id; aimMain(u, datan2(t.y - u.y, t.x - u.x), dt); } else { u.o = { t: 'attack', tid: t.id, guard: 1 }; u.tgt = t.id; break; } }
        else u.tgt = 0;
      }
      if (o.t === 'idle' && hyp(u.hx - u.x, u.hy - u.y) > 60) { goTo(g, u, u.hx, u.hy, dt, 14, 0); break; }
      brake(u, dt);
      if (o.fa !== undefined && !u.tgt && u.v < 8) face(u, o.fa, dt);   /* Fassung 40: angekommen in der befohlenen Blickrichtung */
      if (!warship && !p.nob && o.t === 'idle' && u.def.cargo && g.tick % 30 === 0) { const n = pickNode(g, u.owner, u.x, u.y, 1200) || nearestNode(g, u.x, u.y, null, 1800); if (n) u.o = { t: 'harvest', nid: n.id, auto: 1 }; }
      break;
    }
    case 'explore': {
      /* Erkunden: nächste unerkundete Stelle anfliegen, angekommen oder schon erkundet → nächste; nicht anhalten zum
         Kämpfen (Aufklärer sollen sehen, nicht sterben). Bei unter 45 % Hülle zurück zur Basis und warten. Bekannte feindliche Geschütze und Wächter-Stätten werden umflogen. */
      if (u.hull < u.hullMax * 0.45) { const b = g.bldgs.find(x => !x.dead && x.owner === u.owner && x.role === 'base') || g.bldgs.find(x => !x.dead && x.owner === u.owner); if (b) { u.o = { t: 'move', x: b.x + (u.id % 7 - 3) * 30, y: b.y + b.def.r + 60 }; u.path = null; } else setIdle(u); break; }
      if (o.x === undefined || (g.tick + u.id) % 15 === 0 && exploredAt(g, u.owner, o.x, o.y)) { const q = exploreTarget(g, u); if (!q) { setIdle(u); break; } o.x = q.x; o.y = q.y; u.path = null; }
      if (goTo(g, u, o.x, o.y, dt, 40)) { o.x = undefined; }
      break;
    }
    /* Fassung 22: Feuer auf Stelle – in Reichweite fahren, stehen bleiben, die Stelle beschießen bis zum nächsten Befehl */
    case 'artpos': { if (!def.art) { setIdle(u); break; } artMove(g, u, { x: o.x, y: o.y, k: 0, def: { r: 0 } }, dt); break; }
    case 'move': case 'amove': {
      /* Artillerie im Angriffsmarsch: hält an, sobald eine bekannte Station in Reichweite liegt, und beschießt sie */
      if (o.t === 'amove' && def.art) {
        if ((g.tick + u.id) % 5 === 0) { const w = def.wpn[0]; let best = null, bd = 1e9; for (const b of g.bldgs) { if (b.dead || !foes(g, u.owner, b.owner) || g.players[b.owner].neutral) continue; const d = tdist(u, b); if (d > effectiveRange(g, u, w) * 0.95 || d < w.minR || d >= bd || !artKnown(g, u.owner, b)) continue; bd = d; best = b; } u.artStop = best ? best.id : 0; }
        if (u.artStop) { const b = g.byId.get(u.artStop); if (b && !b.dead && foes(g, u.owner, b.owner) && tdist(u, b) <= effectiveRange(g, u)) { brake(u, dt); face(u, datan2(b.y - u.y, b.x - u.x), dt); break; } u.artStop = 0; }
      }
      if (o.t === 'amove' && warship && !def.art && u.stance !== 2 && (g.tick + u.id) % 5 === 0) {
        const limit = def.sensor * p.tfx.sensor * (u.rfV || 1) * (0.4 + 0.6 * u.sub.sensor);
        const t = acquire(g, u, limit, o.avoidUntil > g.tick ? e => marchContact61(g, u, o, e) : null);
        if (t) { joinContact61(u, o, t); break; }
      }
      if (o.gate && o.after && hyp(u.x-o.x,u.y-o.y)<27) {
        const gate=g.byId.get(o.gate);
        if (gate && gateOpen(g,gate,u.owner)) { brake(u,dt); break; }
        setIdle(u); break;
      }
      if (wingCourse(g,u,o,dt)) break;
      if (goTo(g, u, o.x, o.y, dt, 12 + def.r * 0.3, o.sp)) { const fa = o.fa; setIdle(u); if (fa !== undefined) u.o.fa = fa; }
      break;
    }
    case 'attack': {
      const t = g.byId.get(o.tid);
      /* Artillerie: eine bekannte Station bleibt Ziel, auch wenn sie gerade nicht in Sicht ist */
      if (t && t.k !== 6 && !foes(g, u.owner, t.owner)) { if (o.back) { u.o = o.back; u.path = null; u.tgt = 0; } else setIdle(u); break; }
      if (def.art && t && !t.dead && (t.k === 2 ? artKnown(g, u.owner, t) : t.k === 6 || t.k === 1 && canSee(g, u.owner, t))) { u.tgt = 0; o.x = t.x; o.y = t.y; artMove(g, u, t, dt); break; }
      if (lostTgt(g, u, t) || (t && t.k === 1 && t.crip && (o.guard || o.back || u.fm === 1))) {
        if (o.back) { u.o = o.back; u.path = null; u.tgt = 0; }
        else if (o.guard) { setIdle(u); }
        else if (t && t.dead || !t && def.art) setIdle(u);   /* Fassung 27: Artillerie fuhr nach dem Abschuss einer Station an deren Platz – mitten in die übrigen Türme */
        else { u.o = { t: 'move', x: o.x, y: o.y }; u.path = null; }
        break;
      }
      if (leaveContact61(g, u, o, t)) break;
      u.tgt = t.id; o.x = t.x; o.y = t.y;
      if (o.guard && hyp(u.hx - u.x, u.hy - u.y) > LEASH) {
        u.o = { t: 'move', x: u.hx, y: u.hy }; u.tgt = 0; u.path = null; break;
      }
      if (!warship) { setIdle(u); break; }
      engage(g, u, t, dt);
      break;
    }
    case 'harvest': {
      let n = g.byId.get(o.nid);
      if (!n || n.amount <= 0) { if (u.mine) { const q = g.byId.get(u.mine); if (q) q.miners--; u.mine = 0; } n = pickNode(g, u.owner, u.x, u.y, 1400) || nearestNode(g, u.x, u.y, null, 1800); if (!n) { setIdle(u); break; } o.nid = n.id; o.auto = 1; u.path = null; }
      const d = hyp(n.x - u.x, n.y - u.y) - n.r - def.r;
      if (d > 24) {
        /* zum Rand des Vorkommens, versetzt je Frachter, damit sie sich nicht stapeln */
        const a = datan2(u.y - n.y, u.x - n.x) + ((u.id % 5) - 2) * 0.25, rr = n.r + def.r + 6;
        goTo(g, u, n.x + dcos(a) * rr, n.y + dsin(a) * rr, dt, 10, 0, n.id);
        if (u.mine) { const q = g.byId.get(u.mine); if (q) q.miners--; u.mine = 0; }
        break;
      }
      brake(u, dt); face(u, datan2(n.y - u.y, n.x - u.x), dt);
      if (!u.mine) { u.mine = n.id; n.miners++; }
      const cap = def.cargo * p.tfx.cargo, take = Math.min(cap * dt / (CARGO_TIME * (def.mineT || 1)), n.amount, cap - u.cargo);
      u.cargo += take; n.amount -= take; u.ckind = n.kind;
      if (u.cargo >= cap - 0.01 || n.amount <= 0) {
        /* Nexus-Harvester im Netz: sofort liefern und weiterarbeiten */
        if (def.net && netCovered(g, u.owner, u.x, u.y, true)) { netDeliver(g, u); if (n.amount <= 0) { u.o = { t: 'idle' }; n.miners--; u.mine = 0; } break; }
        u.o = { t: 'return', nid: n.id, auto: o.auto }; u.path = null; n.miners--; u.mine = 0;
      }
      break;
    }
    case 'return': {
      if (def.net) { if (netCovered(g, u.owner, u.x, u.y, true)) { netDeliver(g, u); let n = g.byId.get(o.nid); if (!n || n.amount <= 0) n = pickNode(g, u.owner, u.x, u.y, 1400) || nearestNode(g, u.x, u.y, null, 1800); u.o = n ? { t: 'harvest', nid: n.id, auto: o.auto } : { t: 'idle' }; u.path = null; break; } const nb = nearestNetNode(g, u.owner, u.x, u.y); if (!nb) { brake(u, dt); break; } goTo(g, u, nb.x, nb.y, dt, 40, 0, nb.id); break; }
      /* Fassung 22: wer vor einer vollen Raffinerie wartet, weicht zu einer freien in der Nähe aus (o.ref) */
      let ref = o.ref ? g.byId.get(o.ref) : null;
      if (!ref || ref.dead || !ref.done) { ref = nearestRefinery(g, u.owner, u.x, u.y); o.ref = 0; }
      if (!ref) { brake(u, dt); if (g.tick % 60 === 0 && u.cargo <= 0) setIdle(u); break; }
      const d = hyp(ref.x - u.x, ref.y - u.y) - ref.def.r - def.r;
      /* Anflug an den Rand, je Frachter ein anderer Winkel; einmal angedockt zählt die Entladezeit weiter, auch wenn
         Nachbarn das Schiff ein paar Pixel wegschieben */
      if (!u.dk && d > 22) { const a = datan2(u.y - ref.y, u.x - ref.x) + ((u.id % 5) - 2) * 0.3, rr = ref.def.r + def.r + 8; goTo(g, u, ref.x + dcos(a) * rr, ref.y + dsin(a) * rr, dt, 12, 0, ref.id); u.wait = 0; break; }
      brake(u, dt);
      /* Andockplätze: so viele Frachter zugleich wie die Stufe erlaubt */
      if (!u.dk) { if (ref.docks < lvOf(ref).docks) { ref.docks++; u.dk = ref.id; u.wait = 0; } else { u.wait += dt; if (u.wait > 2) { const alt = freeRefinery(g, u.owner, u.x, u.y, ref, 1100); if (alt) o.ref = alt.id; u.wait = 0; } break; } }
      if (d > 60) { ref.docks = Math.max(0, ref.docks - 1); u.dk = 0; u.wait = 0; break; }
      u.wait += dt;
      if (u.wait >= 1.4) {
        const bonus = lvOf(ref).bonus || 1, amt = Math.round(u.cargo * bonus * (p.ai ? p.ai.cfg.inc : 1));
        earn(p, u.ckind, amt); p.haulR += amt / 45;
        u.cargo = 0; ref.docks--; u.dk = 0;
        ev(g, 'deliver', { owner: u.owner, x: ref.x, y: ref.y, kind: u.ckind, amt, sal: u.o.sw ? 1 : 0 });
        /* Bergung: weiter am nächsten Wrack, solange eines in der Nähe liegt */
        if (o.sw) { const w = nearWreck(g, ref.x, ref.y, 1400); if (w) { u.o = { t: 'salvage', wid: w.id }; u.path = null; break; } }
        let n = g.byId.get(o.nid);
        /* selbst gewählte Frachter wählen nach jeder Lieferung neu nach Bedarf, befohlene bleiben bei ihrem Vorkommen */
        /* Fassung 20: auch befohlene wechseln, wenn ihr Vorkommen bis auf einen nachwachsenden Rest leer ist */
        if (o.auto || !n || n.amount <= 0 || n.amount < Math.min(120, n.max * 0.05)) n = pickNode(g, u.owner, ref.x, ref.y, 900) || nearestNode(g, u.x, u.y, null, 1800);
        u.o = n ? { t: 'harvest', nid: n.id, auto: o.auto } : { t: 'idle' };
        u.path = null;
      }
      break;
    }
    case 'escort': escortStep(g, u, o, dt, warship); break;   /* Fassung 22 */
    case 'board': {
      const t = g.byId.get(o.tid);
      if (!canBoard(g, u, t)) {
        if (t && !t.dead && foes(g, u.owner, t.owner) && !canSee(g, u.owner, t) && Number.isFinite(o.x) && Number.isFinite(o.y)) {
          u.o = { t: 'move', x: o.x, y: o.y }; u.path = null; u.tgt = 0;
        } else setIdle(u);
        break;
      }
      o.x = t.x; o.y = t.y;
      if (tdist(u, t) > ABIL.board.r) { chase(g, u, t, dt, ABIL.board.r - 10); break; }
      brake(u, dt);
      boardTransfer(g, u, t);
      u.o = { t: 'attack', tid: t.id, x: t.x, y: t.y, guard: 1 }; u.tgt = t.id;
      break;
    }
    case 'build': {
      const b = g.byId.get(o.bid);
      if (!b || b.dead || b.done) { setIdle(u); break; }
      const d = hyp(b.x - u.x, b.y - u.y) - b.def.r - def.r;
      if (d > 40) { const a = datan2(u.y - b.y, u.x - b.x), rr = b.def.r + def.r + 24; goTo(g, u, b.x + dcos(a) * rr, b.y + dsin(a) * rr, dt, 12, 0, b.id); }
      else { brake(u, dt); face(u, datan2(b.y - u.y, b.x - u.x), dt); }
      break;
    }
  }
  if (u.dk && o.t !== 'return') { const ref = g.byId.get(u.dk); if (ref) ref.docks = Math.max(0, ref.docks - 1); u.dk = 0; }
  /* Position fortschreiben; festgefahren: Weg neu suchen */
  /* Fortschritt seit der letzten Runde einschließlich Abstoßung: wer mit Schub nicht vorankommt, ist verkeilt */
  const prog = hyp(u.x - u.lx, u.y - u.ly);
  u.lx = u.x; u.ly = u.y;
  if (u.v > 0.01) {
    const nx = u.x + dcos(u.ang) * u.v * dt, ny = u.y + dsin(u.ang) * u.v * dt;
    u.x = clamp(nx, 8, m.w - 8); u.y = clamp(ny, 8, m.h - 8);
    if (u.v > 15 && prog < u.v * dt * 0.2) { u.stuck += dt; if (u.stuck > 1.2) { u.path = null; u.stuck = 0; u.ang += def.cls === 'l' ? 0.2 : def.cls === 'm' ? 0.35 : 0.6; u.av = 0; u.pt = 0; } /* Fassung 36: schwere Schiffe ruckeln weniger */ } else u.stuck = 0;
  }
  if (def.wpn.length && u.stance !== 2 && u.dis <= 0 && u.truce <= 0 && !u.limp) fireAll(g, u, dt);
}
/* Träger: Jäger nachbauen und verwalten */
function hangarMax(g, u) { return u.def.hangar + (u.def.hero ? g.players[u.owner].tfx.drones : 0); }
function updateHangar(g, u, dt) {
  const h = u.hangar;
  h.ids = h.ids.filter(id => { const f = g.byId.get(id); return f && !f.dead; });
  h.n = h.ids.length;
  const want = hangarMax(g, u);
  if (u.def.drone === 'cherub') {   /* Begleitdrohnen der Legion: wie bisher, nur mit Startbild */
    if (h.n < want) { h.t += dt; if (h.t >= 14) { h.t = 0; const a = u.ang + Math.PI, x = u.x + dcos(a) * (u.def.r + 8), y = u.y + dsin(a) * (u.def.r + 8); const f = addShip(g, 'cherub', u.owner, x, y, u.ang); f.par = u.id; f.slot = h.ids.length; h.ids.push(f.id); ev(g, 'launch', { id: f.id, par: u.id, x, y, ang: u.ang, owner: u.owner }); } }
    return;
  }
  /* Fassung 37: Jäger warten im Hangar (h.dock) und starten einzeln am Heck, sobald der Träger im Kampf ist; neu
     gebaute kommen in den Hangar oder starten sofort. Nach dem Nachladen (h.rdy) erst wieder startklar. */
  const dock = h.dock || 0, hot = carrierHot(g, u);
  if (h.n + dock < want) { h.t += dt; if (h.t >= 6) { h.t = 0; if (hot) launchFighter(g, u, h); else h.dock = dock + 1; } }
  if (hot && (h.dock || 0) > 0 && g.time >= (h.rdy || 0) && g.time >= (h.lt || 0)) { h.dock--; h.lt = g.time + 0.35; launchFighter(g, u, h); }
}
/* Fassung 37: Hangar am Heck, Kampflage des Trägers (sichtbarer Feind in Jägerreichweite; alle 15 Runden geprüft,
   hält 5 s nach), Start und Landung. Ohne Gegner kehren Jäger nach 3 s heim, nach 45 s Einsatz zum Nachladen (3 s). */
const DOCK_HOT = 5, SORTIE = 45, REARM = 3;
function hangarBay(u) { const a = u.ang + Math.PI, d = u.type==='haven' ? 36 : u.def.r * 0.55; return [u.x + dcos(a) * d, u.y + dsin(a) * d]; }
function sortieRange(g, par) {
  return par.def.drone === 'cherub' ? Math.max(420 * rangeScale(g, par), effectiveRange(g, par)) : effectiveRange(g, par);
}
function sortieTarget(g, par) {
  if (par.retreat || par.stance === 2 || par.derelict || par.crip || par.truce > 0) return null;
  const r = sortieRange(g, par), t = par.tgt && g.byId.get(par.tgt);
  if (t && !lostTgt(g, par, t) && (t.k === 6 || foes(g, par.owner, t.owner)) && !t.crip && tdist(par, t) <= r) return t;
  return acquire(g, par, r);
}
function carrierHot(g, u) {
  if (u.retreat || u.stance === 2 || u.truce > 0) { u.hotT = -99; u.sortieTgt = 0; return false; }
  if ((g.tick + u.id) % 15 === 0) {
    const t = sortieTarget(g, u);
    u.sortieTgt = t ? t.id : 0;
    if (t) u.hotT = g.time;
  }
  const t = u.sortieTgt && g.byId.get(u.sortieTgt);
  return !!(t && !lostTgt(g, u, t) && (t.k === 6 || foes(g, u.owner, t.owner)) && tdist(u, t) <= sortieRange(g, u));
}
function isHot(g, u) { return g.time - (u.hotT === undefined ? -99 : u.hotT) < DOCK_HOT; }
function launchFighter(g, u, h) {
  const b = hangarBay(u), side = h.side = -(h.side || 1), deck = u.type==='haven';
  const a = deck ? u.ang+side*0.145 : u.ang + Math.PI + side * 0.55;
  if (deck) {
    const x = dcos(u.ang), y = dsin(u.ang);
    b[0] = clamp(u.x+x*21-y*side*10,8,g.map.w-8);
    b[1] = clamp(u.y+y*21+x*side*10,8,g.map.h-8);
  }
  const f = addShip(g, 'fighter', u.owner, b[0], b[1], a); f.par = u.id; f.slot = h.ids.length; f.v = f.def.speed * (deck?0.59:0.75); f.sortie = 0; h.ids.push(f.id); h.n = h.ids.length;
  ev(g, 'launch', { id: f.id, par: u.id, x: b[0], y: b[1], ang: a, owner: u.owner });
}
function landFighter(g, u, par) {
  const h = par.hangar, b = hangarBay(par);
  ev(g, 'land', { id: u.id, par: par.id, x: u.x, y: u.y, ang: u.ang, v: u.v, bx: b[0], by: b[1], owner: u.owner, type: u.type });
  h.ids = h.ids.filter(i => i !== u.id); h.n = h.ids.length; h.dock = (h.dock || 0) + 1;
  if (u.ret === 2) h.rdy = Math.max(h.rdy || 0, g.time + REARM);
  removeShip(g, u);
}
function fighterStep(g, u, dt) {
  const par = g.byId.get(u.par), def = u.def, m = g.map;
  if (!par || par.dead) { u.hull -= u.hullMax * dt / 12; if (u.hull <= 0) { kill(g, u, null, -1); return; } }
  let t = u.tgt ? g.byId.get(u.tgt) : null;
  if (lostTgt(g, u, t) || (t.k !== 6 && !foes(g, u.owner, t.owner)) || t.crip || (par && (par.retreat || par.stance === 2 || tdist(par, t) > sortieRange(g, par) + 22))) { t = null; u.tgt = 0; }
  /* Fassung 37: Heimflug und Landung (nur Jäger mit Hangar, nicht die Begleitdrohnen) */
  if (par && !par.dead && par.hangar && def.id !== 'cherub') {
    u.sortie = (u.sortie || 0) + dt;
    if (!u.ret) { u.idleT = t ? 0 : (u.idleT || 0) + dt; if ((u.idleT > 3 && !isHot(g, par)) || u.sortie > SORTIE) { u.ret = u.sortie > SORTIE ? 2 : 1; u.tgt = 0; t = null; } }
    else if (u.ret === 1 && isHot(g, par)) { u.ret = 0; u.idleT = 0; }
    if (u.ret) {
      const b = hangarBay(par), d = hyp(b[0] - u.x, b[1] - u.y);
      if (d < par.def.r * 0.6 + 8 + par.v * 0.08) { landFighter(g, u, par); return; }   /* Trennkraft hält Jäger am Rumpfrand – dort ist das Hangartor */
      steer(g, u, b[0], b[1], dt, d < 140, d < 90 ? par.v + 30 + d * 0.8 : 0);
      if (u.v > 0.01) { u.x = clamp(u.x + dcos(u.ang) * u.v * dt, 8, m.w - 8); u.y = clamp(u.y + dsin(u.ang) * u.v * dt, 8, m.h - 8); }
      return;
    }
  }
  if (!t && (g.tick + u.id) % 6 === 0) {
    t = par && !par.dead ? sortieTarget(g, par) : acquire(g, u, 260);
    if (t) u.tgt = t.id;
  }
  if (t) {
    /* Angriffslauf: auf das Ziel zu, knapp vorbei, wieder herum */
    const d = hyp(t.x - u.x, t.y - u.y);
    if (!u.pass && d < 60) u.pass = 0.9;
    if (u.pass > 0) { u.pass -= dt; const a = datan2(u.y - t.y, u.x - t.x) + 1.2; steer(g, u, t.x + dcos(a) * 150, t.y + dsin(a) * 150, dt, false); }
    else steer(g, u, t.x, t.y, dt, false);
  } else if (par) {
    const a = par.ang + Math.PI + ((u.slot || 0) - 2.5) * 0.5, px = par.x + dcos(a) * (par.def.r + 36), py = par.y + dsin(a) * (par.def.r + 36);
    const d = hyp(px - u.x, py - u.y);
    if (d > 18) steer(g, u, px, py, dt, true, par.v > 2 ? 0 : def.speed); else { u.ang = turnTo(u.ang, par.ang, def.turn * dt); brake(u, dt); }
  } else brake(u, dt);
  if (u.v > 0.01) { u.x = clamp(u.x + dcos(u.ang) * u.v * dt, 8, m.w - 8); u.y = clamp(u.y + dsin(u.ang) * u.v * dt, 8, m.h - 8); }
  fireAll(g, u, dt);
}

/* ------------------------------------------------------------------ Auseinanderschieben
   Überlappende Schiffe stoßen einander ab; Stationen und Felsen schieben Schiffe hinaus. */
/* Fassung 37: Überlappung je Runde nur zu 55 % auflösen – weicher, ohne Zappeln in dichten Pulks (Ausweichen hält Abstand) */
const SEP_K = 0.55;
function separate(g) {
  const cells = g.cells, used = g.cellsUsed, gw = g.gw2, gh = g.gh2;
  const pairs = (a, b) => {
    for (let i = 0; i < a.length; i++) {
      const u = a[i];
      for (let j = (a === b ? i + 1 : 0); j < b.length; j++) {
        const v = b[j], dx = v.x - u.x, dy = v.y - u.y, rr = (u.def.r + v.def.r) * 0.9, d2 = dx * dx + dy * dy;
        /* Jäger überfliegen den Rumpf. Angriffsläufe dürfen ein feststehendes
           Großschiff nicht allein durch die Trennkraft um Hunderte Pixel schieben. */
        if (d2 >= rr * rr || d2 === 0 || (u.def.role === 'fighter') !== (v.def.role === 'fighter')) continue;
        const d = Math.sqrt(d2), push = (rr - d) * 0.5 * SEP_K, nx = dx / d, ny = dy / d, wu = v.def.r / (u.def.r + v.def.r), wv = 1 - wu;
        u.x -= nx * push * wu * 2; u.y -= ny * push * wu * 2; v.x += nx * push * wv * 2; v.y += ny * push * wv * 2;
      }
    }
  };
  for (let k = 0; k < used.length; k++) {
    const c = used[k], cx = c % gw, cy = (c / gw) | 0, a = cells[c];
    pairs(a, a);
    if (cx + 1 < gw) { const b = cells[c + 1]; if (b.length) pairs(a, b); }
    if (cy + 1 < gh) { const b = cells[c + gw]; if (b.length) pairs(a, b); if (cx + 1 < gw) { const d = cells[c + gw + 1]; if (d.length) pairs(a, d); } if (cx > 0) { const d = cells[c + gw - 1]; if (d.length) pairs(a, d); } }
  }
  /* Stationen und Felsen */
  for (const b of g.bldgs) {
    if (b.dead) continue;
    const rr = b.def.r + 6;
    nearShips(g, b.x, b.y, rr + 30, u => { const dx = u.x - b.x, dy = u.y - b.y, d = hyp(dx, dy), need = rr + u.def.r * 0.6; if (d < need && d > 0) { u.x += dx / d * (need - d); u.y += dy / d * (need - d); } return false; });
  }
  /* Fassung 22: stehende Schildwälle schieben feindliche Schiffe auf die Seite zurück, von der sie kamen */
  for (const b of g.wallL) {
    if (b.dead || !b.up) continue;
    const mx = (b.wx1 + b.wx2) / 2, my = (b.wy1 + b.wy2) / 2, half = hyp(b.wx2 - b.wx1, b.wy2 - b.wy1) / 2, sx = b.wx2 - b.wx1, sy = b.wy2 - b.wy1, l2 = sx * sx + sy * sy || 1;
    nearShips(g, mx, my, half + 50, u => {
      if (!foes(g, b.owner, u.owner)) return false;
      const k = clamp(((u.x - b.wx1) * sx + (u.y - b.wy1) * sy) / l2, 0, 1), px = b.wx1 + sx * k, py = b.wy1 + sy * k, need = u.def.r * 0.7 + 6;
      const dx = u.x - px, dy = u.y - py, d = hyp(dx, dy);
      if (d >= need) return false;
      /* Seite: wo das Schiff in der letzten Runde war (Kreuzprodukt), sonst wo es jetzt steht */
      const ox = u.lx !== undefined ? u.lx : u.x, oy = u.ly !== undefined ? u.ly : u.y, side = (sx * (oy - b.wy1) - sy * (ox - b.wx1)) >= 0 ? 1 : -1, nl = Math.sqrt(l2);
      const nx = -sy / nl * side, ny = sx / nl * side;
      u.x = px + nx * need; u.y = py + ny * need; u.v *= 0.6;
      return false;
    });
  }
  if (g.tick % 2 === 0) {
    const rocks = g.map.rocks, nodes = g.nodes;
    for (const u of g.ships) {
      if (u.dead || u.def.role === 'fighter') continue;
      const cx = (u.x / NAV) | 0, cy = (u.y / NAV) | 0;
      if (cx < 0 || cy < 0 || cx >= g.map.gw || cy >= g.map.gh) continue;
      const v = g.map.nav[0][cy * g.map.gw + cx];
      if (v & 1) for (const o of rocks) { if (o.gone) continue; const dx = u.x - o.x, dy = u.y - o.y, d = hyp(dx, dy), need = o.r + u.def.r * 0.7; if (d < need && d > 0) { u.x += dx / d * (need - d); u.y += dy / d * (need - d); } }
      if (v & 8) { for (const o of nodes) { const dx = u.x - o.x, dy = u.y - o.y, d = hyp(dx, dy), need = o.r + u.def.r * 0.7; if (d < need && d > 0) { u.x += dx / d * (need - d); u.y += dy / d * (need - d); } } for (const o of g.sites) { const dx = u.x - o.x, dy = u.y - o.y, d = hyp(dx, dy), need = o.r + u.def.r * 0.7; if (d < need && d > 0) { u.x += dx / d * (need - d); u.y += dy / d * (need - d); } } }
    }
  }
}

/* ------------------------------------------------------------------ Waffen */
function inArc(s, w, t) {
  if (w.arc >= Math.PI) return true;
  const want = datan2(t.y - s.y, t.x - s.x), mount = s.k === 2 ? 0 : s.ang + w.mount;
  return Math.abs(angDiff(want, mount)) <= w.arc + (t.k === 2 ? 0.15 : 0.05);
}
/* Fassung 22: Rangboni – je Rang +10 % Schaden, Hülle und Schild (wie bisher), dazu −15 % Streuung (Geschosse, Granaten,
   Zielnachführung gegen kleinere Schiffe), −5 % Nachladezeit und außer Gefecht (10 s ohne Treffer, 5 s ohne Schuss)
   5 % der Hülle je Minute Selbstreparatur. Für Auswahlkarte und Hinweis: rankBonus(rank). */
const RANK_DMG = 0.1, RANK_ACC = 0.15, RANK_RELOAD = 0.05, RANK_REGEN = 0.05;
function rankBonus(r) { return { dmg: Math.round(RANK_DMG * r * 100), acc: Math.round(RANK_ACC * r * 100), reload: Math.round(RANK_RELOAD * r * 100), regen: Math.round(RANK_REGEN * r * 100) }; }
function rankAcc(s) { return s.k === 1 && s.rank ? 1 - RANK_ACC * s.rank : 1; }
function rankRel(s) { return s.k === 1 && s.rank ? 1 - RANK_RELOAD * s.rank : 1; }
/* Fassung 22: Flottenbefehl (u.fc, Restzeit u.fcT) und Flaggschiff-Aura (u.fa bis u.faT) – Faktor für eine Wirkung */
function fcMul(g, u, key) {
  let m = 1;
  if (u.fcT > 0) { const c = FCMD[u.fc]; if (c && c.cmd[key]) m *= c.cmd[key]; }
  if (u.faT > g.time) { const a = FCMD[u.fa]; if (a && a.aura[key]) m *= a.aura[key]; }
  return m;
}
/* Fassung 22: Schadensfaktor eines Schiffs aus Nachrüstung, Flottenbefehl und Aura */
function shipMul22(g, s, w) { return (s.rfD || 1) * fcMul(g, s, 'dmg') * (w.kind === 'beam' ? fcMul(g, s, 'beam') : w.kind === 'kin' || w.kind === 'rail' ? fcMul(g, s, 'kin') : 1); }
function dmgMul(s) { return s.k === 1 ? (1 + 0.1 * s.rank) * (s.crus > 0 ? 1.25 : 1) * (s.blessT > FX_TIME(s) ? 1.12 : 1) : 1; }
function FX_TIME(s) { return CUR_G ? CUR_G.time : 0; }
let CUR_G = null;
function techMul(g, s, w) { const tf = g.players[s.owner].tfx; return w.kind === 'beam' ? tf.beam : w.kind === 'kin' ? tf.kin * (w.acid ? tf.acid : 1) : w.kind === 'rail' ? tf.kin * tf.rail : w.kind === 'torp' ? tf.torp : 1; }
/* Eine sofort mögliche automatische Übernahme nicht durch Begleitfeuer vereiteln.
   Manuell angeordneter Fokusbeschuss hat Vorrang. Keine Reservierung für unsichtbare,
   entfernte Ziele oder einen Binder, der noch nicht erneut übernehmen kann. */
function reservedForBinding(g, s, t) {
  if (t.k !== 1 || t.hull > t.hullMax * 0.65 || g.players[s.owner].faction !== 'nexus') return false;
  if (s.o && s.o.t === 'attack' && s.o.tid === t.id && !s.o.guard && !s.o.back) return false;
  let found = false;
  nearShips(g, t.x, t.y, ABIL.bind.r + 40, u => {
    if (u.owner === s.owner && u.def.ab === 'bind' && !u.derelict && !u.crip && !u.limp && !u.cocoon &&
        (u.auto || g.players[u.owner].ai) && !(u.abcd.bind > 0) && bindable(g, u, t)) { found = true; return true; }
    return false;
  });
  return found;
}
function fireAll(g, s, dt) {
  /* getarnt: nur auf ausdrücklichen Angriffsbefehl feuern (das hebt die Tarnung auf) */
  if (s.k === 1 && s.abT.cloak > 0 && !(s.o.t === 'attack' && !s.o.guard)) return;
  const wpns = s.k === 2 ? lvOf(s).wpn : s.def.wpn, p = g.players[s.owner], slow = (s.k === 2 && p.lowPower ? 1.35 : 1) * (s.k === 2 && p.base2 ? 0.5 : 1);
  for (let i = 0; i < wpns.length; i++) {
    const w = wpns[i];
    s.wcd[i] -= dt;
    if (s.wcd[i] > 0) continue;
    const sub = s.k === 1 ? 1 + 2 * (1 - s.sub.wpn) : 1;
    if (w.kind === 'pd') { if (firePd(g, s, w, i)) s.wcd[i] = w.reload * slow * p.tfx.pdReload * sub * (s.k === 1 && s.abT.flak > 0 ? 0.34 : 1) * rankRel(s); continue; }
    if (w.art) {
      if (s.artReverse === g.tick) continue;  // Gegenschub zählt ebenfalls als Fahrt.
      /* Feuer auf Stelle hat Vorrang */
      if (s.k === 1 && s.o.t === 'artpos') { if (s.v > ART_STILL) continue; const d = hyp(s.o.x - s.x, s.o.y - s.y); if (d > effectiveRange(g, s, w) || d < w.minR * 0.9) continue; s.wcd[i] = w.reload * sub * rankRel(s); fireArt(g, s, w, { x: s.o.x, y: s.o.y, id: 0, owner: -1, k: 0, def: { r: 0 } }); continue; }
      const t = artTarget(g, s, w); if (!t || reservedForBinding(g, s, t)) continue; s.wcd[i] = w.reload * sub * rankRel(s); fireArt(g, s, w, t); continue;
    }
    const bs = s.k === 1 && s.abT.broadside > 0, rng = effectiveRange(g, s, w);   // Fassung 22: Störsender
    let t = s.tgt ? g.byId.get(s.tgt) : null;
    if (t && t.k === 1 && t.crip && !(s.k === 1 && s.o.t === 'attack' && s.o.tid === t.id && !s.o.guard && !s.o.back && s.fm !== 1)) { t = null; s.tgt = 0; }
    if (t && (t.dead || t.k === 3 || !(foes(g, s.owner, t.owner) || t.k === 6) || tdist(s, t) > rng || !(bs || inArc(s, w, t)) || !canSee(g, s.owner, t))) t = null;
    if (!t) {
      if ((g.tick + s.id + i) % 3) continue;
      t = acquire(g, s, rng, e => (bs || inArc(s, w, e)) && (!w.minR || tdist(s, e) >= w.minR * 0.9));
      if (!t) continue;
      if (s.k === 2) s.tgt = t.id;
    }
    if ((w.minR && tdist(s, t) < w.minR * 0.9) || reservedForBinding(g, s, t)) continue;
    s.wcd[i] = bs ? 0.15 : w.reload * slow * sub * (w.kind === 'rail' ? p.tfx.railReload : 1) * (w.kind === 'kin' && s.k === 1 && s.abT.flak > 0 ? 0.75 : 1) * (s.k === 1 && s.frenzy > 0 ? 0.7 : 1) * (bs ? 1 : rankRel(s));
    fireWeapon(g, s, i, w, t);
  }
}
/* Belagerungsartillerie: nur im Stand, nur auf zuvor gesichtete Stationen, zwischen Mindestabstand und Reichweite. Befohlenes Ziel zuerst. */
const ART_STILL = 14;
function artKnown(g, pi, b) {
  if (canSee(g, pi, b)) return true;
  const p = g.players[pi];
  if (p.ai) return artKnownAi(g, pi, b);
  return !!(p.spotted && p.spotted[b.id] && p.spotted[b.id].owner === b.owner);
}
function artTarget(g, s, w) {
  if (s.k !== 1 || s.v > ART_STILL) return null;
  const rng = effectiveRange(g, s, w);
  const ok = b => b && !b.dead && b.k === 2 && foes(g, s.owner, b.owner) && !g.players[b.owner].neutral && (() => { const d = tdist(s, b); return d <= rng && d >= w.minR * 0.9; })() && artKnown(g, s.owner, b);
  const o = s.o && s.o.t === 'attack' ? g.byId.get(s.o.tid) : null;
  if (ok(o)) return o;
  if (o && o.k === 6 && !o.dead) { const d = tdist(s, o); if (d <= rng && d >= w.minR * 0.9) return o; }   /* Fassung 22: befohlener Fels */
  if (o && o.k === 1 && !o.dead && canSee(g, s.owner, o) && foes(g, s.owner, o.owner)) { const d = tdist(s, o); if (d <= rng && d >= w.minR * 0.9) return o; }
  const cur = s.artT ? g.byId.get(s.artT) : null; if (ok(cur)) return cur;
  let best = null, bs = 1e9;
  for (const b of g.bldgs) { if (!ok(b)) continue; const sc = tdist(s, b) - (b.role === 'turret' || b.role === 'flak' || b.role === 'spore' ? 400 : 0); if (sc < bs) { bs = sc; best = b; } }
  /* keine Station in Reichweite: sichtbare Schiffe (ohne Vorhalt – die Granate fliegt Sekunden, wer fährt, weicht aus) */
  if (!best) { const okS = u => !u.dead && !u.derelict && !u.crip && u.def.role !== 'fighter' && foes(g, s.owner, u.owner) && canSee(g, s.owner, u) && (() => { const d = tdist(s, u); return d <= rng && d >= w.minR * 0.9; })();
    nearShips(g, s.x, s.y, rng + 40, u => { if (!okS(u)) return false; const sc = tdist(s, u) + u.v * 6 - (u.def.cls === 'l' ? 300 : u.def.cls === 'm' ? 150 : 0); if (sc < bs) { bs = sc; best = u; } return false; }); }
  s.artT = best ? best.id : 0; return best;
}
/* Anfahrt: bis knapp innerhalb der Reichweite heran (zu nah: zurück), dann stehen bleiben und feuern */
function artMove(g, u, t, dt) {
  const w = u.def.wpn[0], d = tdist(u, t), r = effectiveRange(g, u, w);
  const want = r * 0.935, a = datan2(t.y - u.y, t.x - u.x);
  if (d > r * 0.97) { chase(g, u, t, dt, want); return; }
  if (d < r * 0.905 && u.v < 1 && (t.k !== 1 || d < w.minR * 1.05 || rangeSpotted(g, u, t))) {
    backOff(g, u, t, dt, r * 0.905 - d);
  }
  brake(u, dt); face(u, a, dt);
}
function fireArt(g, s, w, t) {
  if (s.abT.cloak > 0) { s.abT.cloak = 0; ev(g, 'decloak', { x: s.x, y: s.y, owner: s.owner, id: s.id }); }
  s.fireT = g.time; if (s.k === 1) s.aimId = t.id;   /* Fassung 37: Ziel für die Geschütztürme im Bild */
  const sp = (22 + tdist(s, t) * 0.03) * rankAcc(s), a0 = g.rng() * TAU, r0 = g.rng() * sp, tx = t.x + dcos(a0) * r0, ty = t.y + dsin(a0) * r0;
  const a = datan2(ty - s.y, tx - s.x), d = hyp(tx - s.x, ty - s.y);
  g.proj.push({ kind: 'art', x: s.x, y: s.y, ang: a, sp: w.speed, dmg: w.dmg * dmgMul(s) * (s.k === 1 ? shipMul22(g, s, w) : 1), owner: s.owner, sid: s.id, tid: t.id, tx, ty, d0: d, left: d, splash: w.splash, life: d / w.speed + 1, col: w.col, r: 5 });
  ev(g, 'shot', { x: s.x, y: s.y, kind: 'kin', owner: s.owner, snd: w.snd, ang: a, big: true, sid: s.id });
  /* Mündungsfeuer verrät die Stellung: der Beschossene sieht die Artillerie 5 s lang */
  if (t.owner >= 0) {
    if (!(g.reveals.length > 200)) g.reveals.push({ x: s.x, y: s.y, r: 140, owner: t.owner, until: g.time + 5, art: 1 });
    g.players[t.owner].artT = g.time; g.players[t.owner].artX = s.x; g.players[t.owner].artY = s.y;
  }
}
function fireWeapon(g, s, i, w, t) {
  if (s.k === 1 && s.abT.cloak > 0) { s.abT.cloak = 0; ev(g, 'decloak', { x: s.x, y: s.y, owner: s.owner, id: s.id }); }
  if (s.k === 1) { s.fireT = g.time; s.aimId = t.id; }   /* Fassung 37: Ziel für die Geschütztürme im Bild */
  const mul = dmgMul(s) * techMul(g, s, w) * (s.k === 1 && s.abT.overload > 0 && w.kind === 'beam' ? 1.4 : 1) * (s.k === 1 ? shipMul22(g, s, w) : 1);
  if (w.kind === 'beam') {
    if (!s.beams) s.beams = [];
    const was = s.beams[i];
    let m2 = mul;
    /* Verhörstrahl: wächst, solange er auf demselben Ziel bleibt */
    if (w.ramp) { if (s.rampTid === t.id) s.rampT = Math.min(6, s.rampT + 0.12); else { s.rampTid = t.id; s.rampT = 0; } m2 *= 1 + (w.ramp - 1) * (s.rampT / 6); }
    const rec = { tid: t.id, t: 0.16, extra: null };
    /* gebrochener Strahl: weitere Ziele im Schussfeld mit halbem Schaden */
    if (w.split > 1) { const ex = [], r = effectiveRange(g, s, w); nearShips(g, s.x, s.y, r + 30, e => { if (e !== t && foes(g, s.owner, e.owner) && e.def.role !== 'fighter' && canSee(g, s.owner, e) && !e.crip && tdist(s, e) <= r && inArc(s, w, e) && !reservedForBinding(g, s, e)) ex.push(e); return ex.length >= w.split - 1; }); if (ex.length) rec.extra = ex.map(e => e.id); }
    s.beams[i] = rec;
    if (!was) ev(g, 'shot', { x: s.x, y: s.y, kind: 'beam', owner: s.owner, snd: w.snd, ang: datan2(t.y - s.y, t.x - s.x), r: s.def.r * 0.85, sid: s.id });
    /* Fassung 22: ein feindlicher Schildwall auf der Strecke fängt den Strahl ab (der Strahl endet am Feld) */
    const wc = g.wallL.length ? wallCross(g, s.owner, s.x, s.y, t.x, t.y) : null;
    if (rec.extra) for (let j = 0; j < rec.extra.length; j++) {
      const e = g.byId.get(rec.extra[j]);
      if (!e) continue;
      const splitWall = g.wallL.length && wallCross(g, s.owner, s.x, s.y, e.x, e.y);
      if (splitWall) {
        rec.extra[j] = { x: splitWall.x, y: splitWall.y };
        wallHit(g, splitWall.b, w.dmg * m2 * 0.5, 'beam', s.owner, splitWall.x, splitWall.y);
      } else damage(g, e, w.dmg * m2 * 0.5, 'beam', s, s.owner, s.x, s.y, w);
    }
    if (wc) { rec.wx = wc.x; rec.wy = wc.y; wallHit(g, wc.b, w.dmg * m2, 'beam', s.owner, wc.x, wc.y); }
    else damage(g, t, w.dmg * m2, 'beam', s, s.owner, s.x, s.y, w);
    return;
  }
  const sx = s.x, sy = s.y;
  if (w.kind === 'torp') {
    const a = datan2(t.y - sy, t.x - sx);
    g.proj.push({ kind: 'torp', x: sx + dcos(a) * (s.k === 2 ? s.def.r : s.def.r * 0.8), y: sy + dsin(a) * (s.k === 2 ? s.def.r : s.def.r * 0.8), ang: a, sp: w.speed, dmg: w.dmg * mul, owner: s.owner, sid: s.id, tid: t.id, life: w.life, hp: w.hp * g.players[s.owner].tfx.torpHp, turn: w.turn, r: 4 });
    ev(g, 'shot', { x: sx, y: sy, kind: 'torp', owner: s.owner, snd: w.snd, ang: a, r: s.def.r * 0.8, sid: s.id });
    return;
  }
  /* Geschoss oder Railgun: auf die vorausberechnete Position zielen */
  let tx = t.x, ty = t.y;
  if (t.k === 1 && t.v > 0) { const d = hyp(t.x - sx, t.y - sy), tf = d / w.speed; tx += dcos(t.ang) * t.v * tf; ty += dsin(t.ang) * t.v * tf; }
  let a = datan2(ty - sy, tx - sx);
  if (w.spread) a += (g.rng() - 0.5) * 2 * w.spread * rankAcc(s);
  const rail = w.kind === 'rail', r0 = s.k === 2 ? s.def.r * 0.9 : s.def.r * 0.9;
  let pierce = w.pierce || 1, dm = w.dmg * mul;
  if (rail && s.k === 1 && s.abT.pierce > 0) { pierce = 6; dm *= 1.5; s.abT.pierce = 0; ev(g, 'abfx', { x: sx, y: sy, id: 'pierce', owner: s.owner }); }
  /* Brood: Bisse nach dem Sprung doppelt */
  if (w.bite && s.k === 1 && s.abT.lunge > 0) { dm *= 2; s.abT.lunge = 0; }
  const pk = rail ? 'rail' : w.acid ? 'acid' : w.bite ? 'bite' : 'kin';
  g.proj.push({ kind: pk, x: sx + dcos(a) * r0, y: sy + dsin(a) * r0, ang: a, sp: w.speed, dmg: dm, owner: s.owner, sid: s.id, tid: t.id, life: (w.range * 1.3 + 60) / w.speed, pierce, hit: null, r: rail ? 6 : w.acid ? 4 : 3, col: w.col, para: w.para ? 1 : 0, aS: w.antiS || 0, aL: w.antiL || 0 });   /* Fassung 22: Konter der Turmzweige */
  ev(g, 'shot', { x: sx, y: sy, kind: pk, owner: s.owner, snd: w.snd, ang: a, big: w.dmg >= 20, r: r0, sid: s.id });   /* Fassung 38: sid – Mündungsfeuer am Turm */
}
/* Punktverteidigung: nächster feindlicher Torpedo oder Jäger in Reichweite */
function firePd(g, s, w, i) {
  const pi = s.owner, r = effectiveRange(g, s, w), r2 = r * r;
  let best = null, bd = 1e9;
  for (const q of g.proj) { if (q.dead || q.hp <= 0 || q.kind !== 'torp' || !foes(g, pi, q.owner)) continue; const dx = q.x - s.x, dy = q.y - s.y, d = dx * dx + dy * dy; if (d < r2 && d < bd) { bd = d; best = q; } }
  if (best) {
    /* Punktverteidigung trifft schnelle Torpedos nicht immer (sonst wären Torpedoboote gegen Schlachtschiffe chancenlos) */
    if (g.rng() < PD_TORP) best.hp -= 1;
    ev(g, 'pd', { x: s.x, y: s.y, tx: best.x, ty: best.y, owner: pi, kill: best.hp <= 0 });
    if (best.hp <= 0) { best.dead = true; ev(g, 'hit', { x: best.x, y: best.y, kind: 'torpdie' }); }
    return true;
  }
  let f = null;
  nearShips(g, s.x, s.y, r, u => { if ((u.def.role === 'fighter' || u.def.swarm) && foes(g, pi, u.owner) && canSee(g, pi, u)) { const d = hyp(u.x - s.x, u.y - s.y); if (d < bd) { bd = d; f = u; } } return false; });
  if (f) { ev(g, 'pd', { x: s.x, y: s.y, tx: f.x, ty: f.y, owner: pi, kill: f.hull <= w.dmg }); damage(g, f, w.dmg, 'pd', s, pi, s.x, s.y); return true; }
  /* Fassung 22: entdeckte feindliche Minen räumen */
  if (g.mines.length) { let mn = null; for (const m of g.mines) { if (m.hp <= 0 || !foes(g, pi, m.owner)) continue; const d = (m.x - s.x) * (m.x - s.x) + (m.y - s.y) * (m.y - s.y); if (d < r2 && d < bd && mineSeen(g, pi, m)) { bd = d; mn = m; } } if (mn) { mn.hp -= 1; ev(g, 'pd', { x: s.x, y: s.y, tx: mn.x, ty: mn.y, owner: pi, kill: mn.hp <= 0 }); if (mn.hp <= 0) ev(g, 'hit', { x: mn.x, y: mn.y, kind: 'torpdie' }); return true; } }
  return false;
}
/* Fassung 22: Reparaturschiff – bis zu heal.n eigene Schiffe und Stationen im Umkreis (am stärksten beschädigte zuerst,
   nie sich selbst): Hülle heal.rate je Sekunde (höchstens heal.cap), Subsysteme heal.sub; Brood-Amme löst Säure. u.heals
   hält die Ziele für den Reparaturstrahl der Darstellung. */
function healTick(g, u, dt) {
  const H = u.def.heal, R0 = H.r, cand = [];
  if (u.derelict || u.cocoon) { u.heals = null; return; }
  nearShips(g, u.x, u.y, R0 + 30, e => { if (e === u || e.dead || e.derelict || e.owner !== u.owner || e.def.role === 'fighter') return false; if (hyp(e.x - u.x, e.y - u.y) > R0 + e.def.r * 0.5) return false; const sub = e.sub.drive + e.sub.wpn + e.sub.shield + e.sub.sensor + e.sub.life; if (e.hull < e.hullMax - 0.5 || sub < 4.99 || (H.cure && e.acid)) cand.push(e); return false; });
  for (const b of g.bldgs) if (!b.dead && b.done && b.owner === u.owner && b.hull < b.hullMax - 0.5 && hyp(b.x - u.x, b.y - u.y) <= R0 + b.def.r) cand.push(b);
  if (!cand.length) { u.heals = null; return; }
  cand.sort((a, b) => (a.hull / a.hullMax - b.hull / b.hullMax) || (a.id - b.id));
  const k = g.pace.regen * dt, ids = [];
  for (let i = 0; i < cand.length && i < H.n; i++) {
    const e = cand[i];
    e.hull = Math.min(e.hullMax, e.hull + Math.min(e.hullMax * H.rate, H.cap) * k);
    if (e.k === 1) { for (const sb of SUBS) if (e.sub[sb] < 1) e.sub[sb] = Math.min(1, e.sub[sb] + H.sub * dt); if (H.cure && e.acid) { e.acid.t -= dt * 2; if (e.acid.t <= 0) e.acid = null; } }
    ids.push(e.id);
  }
  u.heals = ids;
}

/* ------------------------------------------------------------------ Geschosse */
function updateProj(g, dt) {
  const P = g.proj;
  let w = 0;
  for (let i = 0; i < P.length; i++) {
    const q = P[i];
    if (q.dead) continue;
    q.life -= dt;
    if (q.life <= 0) { if (q.kind === 'torp') ev(g, 'hit', { x: q.x, y: q.y, kind: 'torpdie' }); continue; }
    /* Granate im Bogen: fliegt über alles hinweg und schlägt am Zielpunkt ein (Splitter treffen im Umkreis) */
    if (q.kind === 'art') {
      const st = q.sp * dt; q.left -= st; q.x += dcos(q.ang) * st; q.y += dsin(q.ang) * st;
      if (q.left > 0) { P[w++] = q; continue; }
      q.x = q.tx; q.y = q.ty;
      const src = g.byId.get(q.sid) || null, R0 = q.splash;
      for (const b of g.bldgs) { if (b.dead || !foes(g, q.owner, b.owner)) continue; const dd = hyp(b.x - q.x, b.y - q.y); if (dd > R0 + b.def.r) continue; damage(g, b, q.dmg * (dd < b.def.r ? 1 : 0.5), 'art', src, q.owner, q.x, q.y); }
      nearShips(g, q.x, q.y, R0 + 20, e => { if (!e.dead && foes(g, q.owner, e.owner)) { const dd = hyp(e.x - q.x, e.y - q.y); if (dd < R0 + e.def.r * 0.5) damage(g, e, q.dmg * (dd < e.def.r + 25 ? 1 : 0.5), 'art', src, q.owner, q.x, q.y); } return false; });
      if (g.rocks && g.rocks.length) rocksSplash(g, q.x, q.y, R0, q.dmg, q.owner);   /* Fassung 22 */
      ev(g, 'hit', { x: q.x, y: q.y, kind: 'torp', art: 1 });
      continue;
    }
    if (q.kind === 'torp') {
      const t = g.byId.get(q.tid);
      if (!t || t.dead || t.k !== 6 && (!foes(g, q.owner, t.owner) || !canSee(g, q.owner, t))) {
        ev(g, 'hit', { x: q.x, y: q.y, kind: 'torpdie' }); continue;
      }
      { const want = datan2(t.y - q.y, t.x - q.x); q.ang = turnTo(q.ang, want, q.turn * dt); if (hyp(t.x - q.x, t.y - q.y) < (t.k === 2 ? t.def.r * 0.9 : t.def.r * 0.8) + 6) { damage(g, t, q.dmg, 'torp', g.byId.get(q.sid), q.owner, q.x, q.y); ev(g, 'hit', { x: q.x, y: q.y, kind: 'torp', ang: q.ang, tid: t.id }); continue; } }
      const tx0 = q.x, ty0 = q.y;
      q.x += dcos(q.ang) * q.sp * dt; q.y += dsin(q.ang) * q.sp * dt;
      /* Fassung 22: Torpedo prallt auf einen feindlichen Schildwall */
      const wct = g.wallL.length ? wallCross(g, q.owner, tx0, ty0, q.x, q.y) : null;
      if (wct) { wallHit(g, wct.b, q.dmg, 'torp', q.owner, wct.x, wct.y); ev(g, 'hit', { x: wct.x, y: wct.y, kind: 'torp', ang: q.ang, sh: true }); continue; }
      if (q.x < 0 || q.y < 0 || q.x > g.map.w || q.y > g.map.h) continue;
      P[w++] = q; continue;
    }
    /* Geschoss: Strecke dieser Runde gegen Schiffe und Stationen prüfen */
    const x0 = q.x, y0 = q.y, step = q.sp * dt;
    q.x += dcos(q.ang) * step; q.y += dsin(q.ang) * step;
    let hitAny = false;
    const test = e => {
      if (e.dead || !foes(g, q.owner, e.owner)) return false;
      if (q.hit && q.hit.indexOf(e.id) >= 0) return false;
      const rr = (e.k === 2 ? e.def.r * 0.85 : e.def.r * 0.75) + q.r;
      if (segCircle(x0, y0, q.x, q.y, e.x, e.y, rr)) {
        const landed = damage(g, e, q.dmg, q.kind, g.byId.get(q.sid), q.owner, x0, y0, q.aS || q.aL ? { antiS: q.aS, antiL: q.aL } : undefined);
        if (landed !== false && q.kind === 'acid' && !e.dead) acidOn(g, e, q.dmg * (e.k === 1 && (q.aS || q.aL) ? (e.def.cls === 'l' ? q.aL || 1 : e.def.cls === 's' || e.def.cls === 'f' ? q.aS || 1 : 1) : 1), q.owner, true);
        if (landed !== false && q.para && !e.dead) paraOn(g, e, q.owner);
        if (landed !== false) ev(g, 'hit', { x: e.x + (x0 - e.x) * 0.5, y: e.y + (y0 - e.y) * 0.5, kind: q.kind, ang: q.ang, sh: e.shield > 0, own: q.owner, tid: e.id });   /* Fassung 38: tid für die Trefferwucht im Bild */   /* Fassung 30: own nur für das Trefferbild der Fraktion */
        if (q.kind === 'rail') { (q.hit || (q.hit = [])).push(e.id); q.pierce--; q.dmg *= 0.75; if (q.pierce <= 0) hitAny = true; return hitAny; }
        hitAny = true; return true;
      }
      return false;
    };
    /* Fassung 22: ein feindlicher Schildwall auf der Strecke dieser Runde schluckt das Geschoss (Ziele dahinter bleiben heil) */
    const wcq = g.wallL.length ? wallCross(g, q.owner, x0, y0, q.x, q.y) : null;
    if (wcq) { q.x = wcq.x; q.y = wcq.y; }
    nearShips(g, (x0 + q.x) / 2, (y0 + q.y) / 2, step / 2 + 60, test);
    if (!hitAny && wcq) { wallHit(g, wcq.b, q.dmg, q.kind === 'rail' ? 'rail' : q.kind, q.owner, wcq.x, wcq.y); ev(g, 'hit', { x: wcq.x, y: wcq.y, kind: q.kind, ang: q.ang, sh: true }); continue; }
    if (!hitAny) for (const b of g.bldgs) { if (hyp(b.x - q.x, b.y - q.y) > step + b.def.r + 20) continue; if (test(b)) break; }
    if (hitAny) continue;
    /* Felsen schlucken Geschosse */
    const cx = (q.x / NAV) | 0, cy = (q.y / NAV) | 0;
    /* Felsen schlucken Geschosse (Eismonde und Erzbrocken nicht: Vorkommen sollen keine Deckung sein, sonst leidet die kinetische Fraktion) */
    if (cx >= 0 && cy >= 0 && cx < g.map.gw && cy < g.map.gh && (g.map.nav[0][cy * g.map.gw + cx] & 1)) { for (const o of g.map.rocks) if (!o.gone && hyp(o.x - q.x, o.y - q.y) < o.r * 0.85) { rockStruck(g, o, q); ev(g, 'hit', { x: q.x, y: q.y, kind: 'rock' }); hitAny = true; break; } }   /* Fassung 22: sprengbare Felsen nehmen Schaden */
    if (hitAny) continue;
    if (q.x < 0 || q.y < 0 || q.x > g.map.w || q.y > g.map.h) continue;
    P[w++] = q;
  }
  P.length = w;
}
function segCircle(x0, y0, x1, y1, cx, cy, r) {
  const dx = x1 - x0, dy = y1 - y0, l2 = dx * dx + dy * dy;
  let t = l2 > 0 ? ((cx - x0) * dx + (cy - y0) * dy) / l2 : 0;
  t = clamp(t, 0, 1);
  const px = x0 + dx * t - cx, py = y0 + dy * t - cy;
  return px * px + py * py <= r * r;
}

/* ------------------------------------------------------------------ Schaden
   Reihenfolge: Zusatzschild der Station (Generator) → eigener Schild → Hülle (mit Panzerung). Schildverbund: Ein
   Schildgeber im Umkreis übernehmen einen Anteil, solange ihr Schild steht. */
const LINK_MAX = Math.max(...Object.values(SHIPS).map(d => d.link || 0));
function damage(g, t, amt, kind, src, owner, sx, sy, w, bypass) {
  if (t.dead || amt <= 0) return;
  if (t.k === 6) { rockHit(g, t, amt, kind, owner); return; }   /* Fassung 22: Fels */
  if (t.cov && t.k === 1 && src !== null && !bypass && COVER_KIND[kind]) amt *= COVER_DMG;   /* Fassung 22: Deckung im Trümmerfeld */
  const lv = t.k === 2 ? lvOf(t) : t.def, p = g.players[t.owner];
  t.sT = 0;
  if (t.k === 1) t.hitT = g.time;   /* Fassung 22: außer Gefecht erst 10 s nach dem letzten Treffer */
  if (t.k === 1) { if (t.abT.invuln > 0) { shieldHit(g, t, sx, sy); return false; } if (t.dome > 0) amt *= 0.5; }
  if (t.marked > g.time && owner >= 0 && g.tm[owner] === t.markT) amt *= 1.3;
  /* Kampftempo: Waffenfeuer (src gesetzt) wird skaliert; Flächenwirkungen (src = null) nicht */
  if (src !== null && !bypass && g.pace) amt *= g.pace.dmg;
  /* Konter nach Größenklasse; Flanke und Heck (nur Schiffe, nur gerichtete Treffer) */
  /* nur Waffenfeuer (Schütze oder Geschoss); Flächenwirkungen wie Eruptionen und Säure übergeben src = null */
  const ck = COUNTER[kind]; if (ck && !bypass && src !== null) amt *= t.k === 1 ? (ck[t.def.cls] || 1) : t.k === 2 ? ck.b : 1;
  if (w && w.antiL && t.k === 1 && t.def.cls === 'l' && !bypass) amt *= w.antiL;
  if (w && w.antiS && t.k === 1 && (t.def.cls === 's' || t.def.cls === 'f') && !bypass) amt *= w.antiS;   // Fassung 22: Flak/Schwergeschütz
  if (src && src.k === 1 && t.k === 1 && !bypass && kind !== 'torp') { const tr = TRACK[src.def.cls]; if (tr && tr[t.def.cls]) amt *= tr[t.def.cls] < 1 ? 1 - (1 - tr[t.def.cls]) * rankAcc(src) : tr[t.def.cls]; }
  if (t.k === 1 && !bypass && src !== null && sx !== undefined && t.def.role !== 'fighter' && (sx !== t.x || sy !== t.y)) {
    const rel = Math.abs(angDiff(datan2(sy - t.y, sx - t.x), t.ang));
    if (rel > 2.1) { amt *= FLANK_REAR; if (owner >= 0 && g.time - (t.flankT || -9) > 2.5) { t.flankT = g.time; ev(g, 'flank', { x: t.x, y: t.y, owner, rear: 1 }); } }
    else if (rel > 1.05) amt *= FLANK_SIDE;
  }
  /* Phasenpanzerung (Archiv): jeder fünfte Treffer geht durch das Schiff hindurch */
  if (t.k === 1 && p.tfx.phase) { t.phaseN = (t.phaseN | 0) + 1; if (t.phaseN % 5 === 0) { ev(g, 'phase', { x: t.x, y: t.y, r: t.def.r }); return false; } }
  /* Spiegel: wirft Strahlschaden zurück; Anpassung: je Waffenart bis zu 50 % weniger */
  if (t.k === 1 && t.def.reflect && kind === 'beam' && src && !src.dead && src.k === 1 && src !== t) damage(g, src, amt * t.def.reflect, 'beam', null, t.owner, t.x, t.y);
  if (t.adapt) { t.adapt[kind] = (t.adapt[kind] || 0) + 1; amt *= 1 - Math.min(0.5, t.adapt[kind] * 0.012); }
  /* Lichtlanze: ein Teil geht durch den Schild direkt auf die Hülle */
  if (w && w.sp && !bypass && (t.shield > 0 || (t.k === 2 && t.give > 0))) { damage(g, t, amt * w.sp, kind, src, owner, sx, sy, w, true); amt *= 1 - w.sp; if (t.dead) return; }
  if (t.k === 1 && !bypass && !t.linkSkip && !t.def.link && t.def.role !== 'fighter') {
    let bw = null, bd = 1e9;
    const fx = p.tfx;
    nearShips(g, t.x, t.y, LINK_MAX * fx.link, u => {
      if (!u.def.link || u.owner !== t.owner || u.derelict || u.crip || u.limp || u.dis > 0 || u.shield <= 0 || u.linkSkip) return false;
      const d = hyp(u.x - t.x, u.y - t.y);
      if (d <= u.def.link * fx.link && d < bd) { bd = d; bw = u; }
      return false;
    });
    if (bw) {
      const part = amt * fx.linkShare;
      bw.linkSkip = 1;
      damage(g, bw, part, kind, null, owner, sx, sy);
      bw.linkSkip = 0;
      amt -= part;
      if (g.time >= (bw.linkPulse || 0)) {
        bw.linkPulse = g.time + 0.25;
        ev(g, 'shieldLink', { x: t.x, y: t.y, fx: bw.x, fy: bw.y, owner: t.owner });
      }
    }
  }
  /* Fassung 22: »Formation halten« – ein Teil jedes Treffers geht auf bis zu vier Nachbarn im selben Befehl (ohne erneute Konter) */
  if (t.k === 1 && t.fcT > 0 && t.fc === 'alliance' && !t.linkSkip && !bypass && t.def.role !== 'fighter') {
    const mates = [];
    nearShips(g, t.x, t.y, 260, u => { if (u !== t && !u.dead && !u.derelict && u.owner === t.owner && u.fcT > 0 && u.fc === 'alliance' && u.def.role !== 'fighter') mates.push(u); return mates.length >= 4; });
    if (mates.length) { const sh = FCMD.alliance.cmd.share, part = amt * sh / mates.length; for (const u of mates) { u.linkSkip = 1; damage(g, u, part, kind, null, owner, sx, sy); u.linkSkip = 0; } amt *= 1 - sh; }
  }
  const mS = DMG_VS_SHIELD[kind] || 1, mH = DMG_VS_HULL[kind] || 1;
  /* Fassung 22: »Gleichtakt« – reicht der eigene Schild nicht, springen Nachbarn im selben Befehl mit einem Teil ihres Schilds ein */
  if (t.k === 1 && t.fcT > 0 && t.fc === 'nexus' && !bypass && t.shieldMax) {
    const need = amt * mS - t.shield; let got = 0;
    if (need > 0) nearShips(g, t.x, t.y, 260, u => { if (u !== t && !u.dead && u.owner === t.owner && u.fcT > 0 && u.fc === 'nexus' && u.shield > 0) { const give = Math.min(u.shield * FCMD.nexus.cmd.sshare, need - got); u.shield -= give; got += give; } return got >= need; });
    if (got > 0) t.shield += got;
  }
  if (bypass) { /* direkt auf die Hülle */ }
  else if (t.k === 2 && t.give > 0) { const d = amt * mS; if (d <= t.give) { t.give -= d; shieldHit(g, t, sx, sy); return; } amt -= t.give / mS; t.give = 0; }
  if (!bypass && t.shield > 0) { const d = amt * mS; if (d <= t.shield) { t.shield -= d; shieldHit(g, t, sx, sy); return; } amt -= t.shield / mS; t.shield = 0; ev(g, 'shdown', { x: t.x, y: t.y, r: t.def.r }); }
  const armor = kind === 'acid' || kind === 'bite' ? 0 : ((lv.armor || 0) + (t.k === 1 ? p.tfx.armor + (t.armorPlus || 0) : 0)) * (t.k === 1 && !t.shieldMax ? 0.5 + 0.5 * t.sub.shield : 1);
  let d = (armor ? Math.max(amt * 0.35, amt - armor * 0.5) : amt) * mH;
  if (t.k === 1) d = subDamage(g, t, d, src);
  t.hull -= d;
  /* Kritische Hüllentreffer zählen auch bei einer Reparatur vor dem nächsten Missionsschritt. */
  if (g.mis && d > 0) {
    const M = g.mis;
    if (M.id === 'a4m2' && t.id === M.f.coreId && misOn(g, 'core')) misSet(g, 'core', 3);
    if (((M.id === 'e2' && t.id === M.f.relay) || (M.id === 'bx2' && t.id === M.f.coc)) &&
        t.hull <= t.hullMax * 0.5 && misOn(g, 'hull')) misSet(g, 'hull', 3);
  }
  t.hitT = g.time;
  /* Fassung 22: »Heilige Lanze« – Heldenschiffe fallen einige Sekunden lang nicht unter 1 Hülle */
  if (t.k === 1 && t.fcG > g.time && t.hull < 1) t.hull = 1;
  /* Missionen: Hüllen-Untergrenze (das Schiff wird gestellt, nicht zerstört) */
  if (t.minHull && t.hull < t.minHull) t.hull = t.minHull;
  if (t.k === 2 && p && g.time - p.hurtT > 12 && owner >= 0 && owner !== t.owner && !g.players[owner].pirate) { p.hurtT = g.time; p.hurtX = t.x; p.hurtY = t.y; ev(g, 'attack', { owner: t.owner, x: t.x, y: t.y }); }
  if (t.hull <= 0 && t.k === 1 && !t.crip && !t.derelict && t.crewMax && t.def.role !== 'fighter' && !t.def.hero && !t.minHull && t.def.cls !== 's' && g.rng() < CRIP_CHANCE) { t.hull = t.hullMax * 0.08; cripple(g, t, owner); return; }   /* Fassung 23: manchmal bleibt ein Wrack mit Crew übrig */
  if (t.hull <= 0) { kill(g, t, src, owner); return; }
  if (t.k === 1 && t.crewMax && !t.derelict && !t.crip) { t.crew -= t.crewMax * d / t.hullMax * (t.shieldMax ? 0.45 : 0.25); if (t.crew <= 0) makeDerelict(g, t); }
  else if (t.k === 2 && t.crewMax) t.crew = Math.max(t.crewMax * 0.2, t.crew - t.crewMax * d / t.hullMax * 0.3);
}
function shieldHit(g, t, sx, sy) { if ((g.tick + t.id) % 2 === 0) ev(g, 'shield', { tid: t.id, x: t.x, y: t.y, r: t.k === 2 ? t.def.r * 1.1 : t.def.r * 1.25, ang: datan2(sy - t.y, sx - t.x), owner: t.owner }); }

/* ------------------------------------------------------------------ Subsysteme, Crew, Wracks
   Jedes Schiff hat fünf Subsysteme (0..1). Hüllentreffer schwächen eines davon: das anvisierte (Angriffsbefehl mit
   Subsystem) kräftig, sonst zufällig und leicht. Wirkung: Antrieb → Tempo, Waffen → Nachladen, Schilde → Aufladung
   (Mars: Panzerung), Sensoren → Sichtweite, Lebenserhaltung → Crew schwindet. Ohne Crew treibt das Schiff als Wrack. */
function subDamage(g, t, d, src) {
  /* Gepanzerte Hüllen (ohne Schild) nehmen jeden Treffer auf der Hülle; damit ihre Subsysteme nicht sofort leiden,
     geht dort nur ein kleiner Teil hinein */
  const pts = t.hullMax * SUB_FRAC, arm = t.shieldMax ? 1 : 0.4;
  const aimed = src && src.k === 1 && src.o && src.o.t === 'attack' && src.o.tid === t.id && src.o.sub;
  /* Fassung 23: Feuermodus »Lahmlegen« – Treffer gehen in Antrieb, Waffen und Schilde (jeweils das stärkste), die Hülle
     nimmt nur ein Drittel und fällt dadurch nicht unter 12 %. Sind alle drei unten, treibt das Schiff manövrierunfähig. */
  if (src && src.k === 1 && src.fm === 1 && t.crewMax && t.def.role !== 'fighter' && !t.crip) {
    let id = 'drive'; for (const k of CRIP_SUBS) if (t.sub[k] > t.sub[id]) id = k;
    t.sub[id] = Math.max(0, t.sub[id] - d * SUB_HIT * (t.shieldMax ? 1 : 0.7) / pts);
    if (CRIP_SUBS.every(k => t.sub[k] <= CRIP_AT)) { cripple(g, t, src.owner); return 0; }
    return Math.max(0, Math.min(d * CRIP_HULL, t.hull - t.hullMax * 0.12));
  }
  if (aimed) { t.sub[aimed] = Math.max(0, t.sub[aimed] - d * SUB_HIT * (t.shieldMax ? 1 : 0.7) / pts); return d * 0.6; }
  const id = SUBS[(g.tick + t.id) % 5];
  t.sub[id] = Math.max(0, t.sub[id] - d * 0.2 * arm / pts);
  return d;
}
function nearOwnYard(g, u, r) { for (const b of g.bldgs) if (!b.dead && b.done && b.owner === u.owner && (b.role === 'yard' || b.role === 'base') && hyp(b.x - u.x, b.y - u.y) <= r + b.def.r) return true; return false; }
function shipUpkeep(g, u, dt) {
  /* Abklingzeiten und laufende Wirkungen */
  for (const id in u.abcd) if (u.abcd[id] > 0) u.abcd[id] -= dt;
  for (const id in u.abT) if (u.abT[id] > 0) { u.abT[id] -= dt; if (u.abT[id] <= 0) abilityEnd(g, u, id); else abilityTick(g, u, id, dt); }
  if (u.dis > 0) u.dis -= dt;
  if (u.truce > 0) u.truce -= dt;
  if (u.crus > 0) u.crus -= dt;
  if (u.pull) { u.pull.t -= dt; if (u.pull.t <= 0) u.pull = null; else { const dx = u.pull.x - u.x, dy = u.pull.y - u.y, d = hyp(dx, dy); if (d > 40) { u.x += dx / d * u.pull.sp * dt; u.y += dy / d * u.pull.sp * dt; } if (u.pull.dmg) damage(g, u, u.pull.dmg * dt, 'beam', null, u.pull.owner, u.pull.x, u.pull.y); } }
  if (u.def.bless && (g.tick + u.id) % 15 === 0) nearShips(g, u.x, u.y, u.def.bless, e => { if (e.owner === u.owner && e !== u) e.blessT = g.time + 0.6; return false; });
  if (u.sprint > 0) u.sprint -= dt;
  if (u.frenzy > 0) u.frenzy -= dt;
  if (u.dome > 0) u.dome -= dt;
  /* Fassung 22: Flottenbefehl läuft ab, Flaggschiff-Aura erneuern, Nachrüstung an der Werft */
  if (u.fcT > 0) { u.fcT -= dt; if (u.fcT <= 0) { u.fcT = 0; u.fc = ''; } }
  if (u.def.flag && FCMD[u.def.f] && (g.tick + u.id) % 15 === 0) { const f = u.def.f; nearShips(g, u.x, u.y, FCMD_AURA, e => { if (e.owner === u.owner && !e.derelict && e.def.role !== 'fighter') { e.fa = f; e.faT = g.time + 0.6; } return false; }); }
  if (u.rfq) refitStep(g, u, dt);
  if ((g.tick + u.id) % 10) return;
  const step = dt * 10;
  if (u.fcT > 0 || u.faT > g.time) { const rg = (u.fcT > 0 && FCMD[u.fc] ? FCMD[u.fc].cmd.regen || 0 : 0) + (u.faT > g.time && FCMD[u.fa] ? FCMD[u.fa].aura.regen || 0 : 0); if (rg && u.hull < u.hullMax) u.hull = Math.min(u.hullMax, u.hull + u.hullMax * rg * step); }
  /* Selbstreparatur der Subsysteme, an Werft oder Basis fünfmal so schnell */
  const yard = nearOwnYard(g, u, 160), rate = SUB_REPAIR * (yard ? 5 : 1) * step;
  if (!u.limp || yard) for (const id of SUBS) if (u.sub[id] < 1) u.sub[id] = Math.min(1, u.sub[id] + rate);
  if (u.limp && yard && u.sub.drive >= 0.9 && u.sub.wpn >= 0.9) { u.limp = 0; ev(g, 'repaired', { x: u.x, y: u.y, owner: u.owner, id: u.id, name: u.def.name }); }
  /* Fassung 22: erfahrene Crews flicken die Hülle außer Gefecht selbst (5 % je Minute und Rang) */
  if (u.rank && u.hull < u.hullMax && g.time - (u.hitT === undefined ? -99 : u.hitT) > 10 && g.time - (u.fireT === undefined ? -99 : u.fireT) > 5) u.hull = Math.min(u.hullMax, u.hull + u.hullMax * RANK_REGEN / 60 * u.rank * step);
  /* Lebenserhaltung: unter 50 % schwindet die Crew */
  if (u.sub.life < 0.5 && u.crewMax) { u.crew -= u.crewMax * (0.5 - u.sub.life) * 0.1 * step; if (u.crew <= 0) { makeDerelict(g, u); return; } }
  else if (u.crew < u.crewMax && yard) u.crew = Math.min(u.crewMax, u.crew + u.crewMax * 0.03 * step);
  /* Marines auffüllen an der Werft */
  if (u.def.marines) { const mx = Math.round(u.def.marines * g.players[u.owner].tfx.marines); if (u.marines < mx && yard) u.marines = Math.min(mx, u.marines + 3 * step); }
  /* Bauschiffe besetzen eigene Wracks in der Nähe neu */
  if (u.def.build) nearShips(g, u.x, u.y, 90, w => { if (w.derelict && w.owner === u.owner && w !== u) { recrewShip(g, w, 0); return true; } return false; });
}
function makeDerelict(g, u) {
  if (u.derelict) return;
  u.derelict = true; u.crew = 0; u.shield = 0; u.beams = null; u.tgt = 0; u.o = { t: 'idle' }; u.path = null; u.hx = u.x; u.hy = u.y; u.derT = g.time;
  if (!u.nocp) { g.players[u.owner].shipCount -= u.def.cp; recalcCp(g, u.owner); }
  for (const id in u.abT) u.abT[id] = 0;
  if (u.mine) { const n = g.byId.get(u.mine); if (n) n.miners = Math.max(0, n.miners - 1); u.mine = 0; }
  if (u.dk) { const ref = g.byId.get(u.dk); if (ref) ref.docks = Math.max(0, ref.docks - 1); u.dk = 0; }
  ev(g, 'derelict', { x: u.x, y: u.y, owner: u.owner, name: u.def.name, id: u.id });
}
/* Fassung 23: manövrierunfähig – Antrieb, Waffen und Schilde ausgefallen, die Crew lebt noch. Das Schiff treibt langsam
   und dreht sich, feuert nicht, wird von niemandem mehr von selbst beschossen und kann geentert werden (die Crew wehrt
   sich nur schwach). Nach CRIP_T Sekunden hat die Crew das Nötigste geflickt und das Schiff kommt wieder in Fahrt. */
function cripple(g, u, by) {
  if (u.crip || u.derelict || u.dead) return;
  u.crip = g.time + CRIP_T; u.cripBy = by; u.shield = 0; u.beams = null; u.tgt = 0; u.o = { t: 'idle' }; u.path = null; u.hx = u.x; u.hy = u.y;
  u.spin = (((u.id * 7919) % 100) / 100 - 0.5) * 0.5; u.v = Math.max(u.v, 14); for (const k of CRIP_SUBS) u.sub[k] = Math.min(u.sub[k], CRIP_AT);
  for (const id in u.abT) u.abT[id] = 0;
  for (const s of g.ships) if (!s.dead && s.k === 1 && s.o && s.o.t === 'attack' && s.o.tid === u.id && (s.fm === 1 || s.o.guard || s.o.back)) { if (s.o.back) { s.o = s.o.back; s.path = null; } else setIdle(s); s.tgt = 0; }
  ev(g, 'crippled', { x: u.x, y: u.y, owner: u.owner, by, name: u.def.name, id: u.id });
}
function cripStep(g, u, dt) {
  u.v = Math.max(6, u.v - 4 * dt); u.ang += u.spin * dt;
  u.x = clamp(u.x + dcos(u.ang) * u.v * dt, 8, g.map.w - 8); u.y = clamp(u.y + dsin(u.ang) * u.v * dt, 8, g.map.h - 8);
  u.lx = u.x; u.ly = u.y; u.shield = 0;
  for (const id in u.abcd) if (u.abcd[id] > 0) u.abcd[id] -= dt;
  if (g.time >= u.crip) { u.crip = 0; for (const k of CRIP_SUBS) u.sub[k] = Math.max(u.sub[k], 0.3); u.o = { t: 'idle' }; u.hx = u.x; u.hy = u.y; ev(g, 'uncrippled', { x: u.x, y: u.y, owner: u.owner, id: u.id }); }
}
/* Fassung 23: ein gekapertes, manövrierunfähiges Schiff schleppt sich zur nächsten eigenen Werft */
function limpHome(g, u) {
  let best = null, bd = 1e9;
  for (const b of g.bldgs) if (!b.dead && b.done && b.owner === u.owner && (b.role === 'yard' || b.role === 'base')) { const d = hyp(b.x - u.x, b.y - u.y); if (d < bd) { bd = d; best = b; } }
  u.limp = 1; u.crip = 0; u.sub.drive = Math.max(u.sub.drive, 0.15); u.sub.wpn = 0; u.sub.shield = 0;
  if (best) { const a = datan2(u.y - best.y, u.x - best.x); u.o = { t: 'move', x: best.x + dcos(a) * (best.def.r + 70), y: best.y + dsin(a) * (best.def.r + 70) }; u.path = null; }
}
function derelictStep(g, u, dt) {
  brake(u, dt);
  /* nach zwei Minuten ohne Besatzung zerfällt das Wrack langsam */
  if (g.time - u.derT > (u.dormant ? 60 : 120)) { u.hull -= u.hullMax * (u.dormant ? 0.02 : 0.01) * dt; if (u.hull <= 0) { kill(g, u, null, -1); return; } }
  if (u.v > 0.01) { u.x = clamp(u.x + dcos(u.ang) * u.v * dt, 8, g.map.w - 8); u.y = clamp(u.y + dsin(u.ang) * u.v * dt, 8, g.map.h - 8); }
  u.lx = u.x; u.ly = u.y;
  if (inAsh(g.map, u.x, u.y)) { u.hull -= u.hullMax * ASH_DMG * dt; if (u.hull <= 0) kill(g, u, null, -1); }
}
/* Ein gemeinsamer Zieltest für Spieler, KI, eingereihte Befehle und den tatsächlichen Kontakt.
   Auch bei 0 verbliebenen Besatzungsmitgliedern braucht das Ziel Mannschaftsplätze. */
function canBoard(g, u, t) {
  return !!(t && !t.dead && !u.dead && !u.derelict && u.marines > 0 && !(u.abcd.board > 0)
    && t.crewMax > 0 && (t.k === 1 || (t.k === 2 && u.def.stationsToo))
    && (foes(g, u.owner, t.owner) || t.derelict) && canSee(g, u.owner, t));
}
/* Unity liefert +10 Prozentpunkte auf 25 bzw. 40 %. Conduits besitzen diese
   Grundqualifikation bereits. Weitere Forschung und Missionsboni kommen danach. */
function bindAt(g, u, mass = false) {
  const p = g.players[u.owner], builtIn = !mass && u.def.bindAt > 0.25;
  const at = (mass ? 0.4 : (u.def.bindAt || 0.25)) + p.tfx.bindAt - (builtIn && p.doctrine === 'unity' ? 0.1 : 0);
  return Math.min(1, Math.round(at * 10000) / 10000);
}
function bindable(g, u, t) {
  return !!(t && !t.dead && (t.k === 1 && t.def.role !== 'fighter' || t.k === 2 && u.def.stationsToo)
    && foes(g, u.owner, t.owner) && canSee(g, u.owner, t) && tdist(u, t) <= ABIL.bind.r
    && t.hull <= t.hullMax * bindAt(g, u) + 1e-8);
}
/* Marines übersetzen: auf Wracks sofortige Übernahme, sonst Kampf gegen die Crew (boardTick in sim.js) */
function boardTransfer(g, u, t) {
  const n = u.marines;
  if (!canBoard(g, u, t)) return false;
  u.marines = 0; u.abcd.board = ABIL.board.cd;
  if (t.boardBy >= 0 && g.tm[t.boardBy] !== g.tm[u.owner]) t.boarding = Math.max(0, t.boarding - n * 0.5);
  else { t.boarding += n; t.boardBy = u.owner; }
  ev(g, 'board', { x: t.x, y: t.y, fx: u.x, fy: u.y, owner: u.owner, n });
  if (t.k === 1 && t.derelict && t.boarding > 0) { t.crew = 0; boardTick(g, t, 0); }
  return true;
}

/* ------------------------------------------------------------------ Spezialfähigkeiten
   abilityUse: Auslösen (true, wenn es gezündet hat). abilityTick: je Runde, solange die Wirkung läuft. abilityEnd: Nachwirkung. */
function nearAllies(g, u, r, fn) { const out = []; nearShips(g, u.x, u.y, r, e => { if (!e.dead && g.tm[e.owner] === g.tm[u.owner] && e.def.role !== 'fighter' && !e.derelict && (fn ? fn(e) : true)) out.push(e); return false; }); return out; }
function nearFoes(g, u, r, fn) { const out = []; nearShips(g, u.x, u.y, r, e => { if (!e.dead && foes(g, u.owner, e.owner) && e.def.role !== 'fighter' && canSee(g, u.owner, e) && (fn ? fn(e) : true)) out.push(e); return false; }); out.sort((a, b) => hyp(a.x - u.x, a.y - u.y) - hyp(b.x - u.x, b.y - u.y)); return out; }
function hurtFrac(e) { return e.hull / e.hullMax; }
function abilityUse(g, u, id, t) {
  const A = ABIL[id], p = g.players[u.owner];
  if (!A || u.abcd[id] > 0 || u.derelict) return false;
  if (id === 'board' && !canBoard(g, u, t) || id === 'bind' && !bindable(g, u, t)) return false;
  let ok = true;
  /* jede andere Fähigkeit hebt die Tarnung auf */
  if (id !== 'cloak' && u.abT.cloak > 0) { u.abT.cloak = 0; ev(g, 'decloak', { x: u.x, y: u.y, owner: u.owner, id: u.id }); }
  switch (id) {
    case 'cloak': u.abT.cloak = A.dur; u.tgt = 0; ev(g, 'cloak', { x: u.x, y: u.y, owner: u.owner, id: u.id }); break;
    case 'pulse': g.reveals.push({ x: u.x, y: u.y, r: A.r, owner: u.owner, until: g.time + A.dur }); break;
    case 'reveal': g.reveals.push({ x: g.map.w / 2, y: g.map.h / 2, r: Math.max(g.map.w, g.map.h), owner: u.owner, until: g.time + A.dur }); break;
    case 'overload': u.abT.overload = A.dur; break;
    case 'surge': { const al = nearAllies(g, u, A.r); for (const e of al) if (e.shieldMax) e.shield = Math.min(e.shieldMax, e.shield + e.shieldMax * 0.25); for (const b of g.bldgs) if (!b.dead && b.owner === u.owner && b.shieldMax && hyp(b.x - u.x, b.y - u.y) <= A.r + b.def.r) b.shield = Math.min(b.shieldMax, b.shield + b.shieldMax * 0.25); break; }
    case 'resupply': { if (!u.hangar) return false; const h = u.hangar; if (h.n + (h.dock || 0) >= u.def.hangar) return false; h.rdy = 0; while (h.ids.length + (h.dock || 0) < u.def.hangar) { const a = u.ang + Math.PI + (h.ids.length - 3) * 0.3; const f = addShip(g, 'fighter', u.owner, u.x + dcos(a) * (u.def.r + 8), u.y + dsin(a) * (u.def.r + 8), u.ang); f.par = u.id; f.slot = h.ids.length; h.ids.push(f.id); } h.n = h.ids.length; break; }
    case 'repair': { let best = null, bf = 0.999; const cand = nearAllies(g, u, A.r, e => e.owner === u.owner); cand.push(u); for (const e of cand) { const f = hurtFrac(e); if (f < bf) { bf = f; best = e; } } for (const b of g.bldgs) if (!b.dead && b.done && b.owner === u.owner && hyp(b.x - u.x, b.y - u.y) <= A.r + b.def.r) { const f = hurtFrac(b); if (f < bf) { bf = f; best = b; } } if (!best) return false; u.abx = best.id; u.abT.repair = A.dur; break; }
    case 'grush': { u.abT.grush = A.dur; if (u.def.flag) for (const e of nearAllies(g, u, 260)) if (e !== u) { e.abT.grush = A.dur; } break; }
    case 'flak': u.abT.flak = A.dur; break;
    case 'pierce': u.abT.pierce = A.dur; break;
    case 'broadside': u.abT.broadside = A.dur; break;
    case 'board': { u.o = { t: 'board', tid: t.id, x: t.x, y: t.y }; u.path = null; u.tgt = t.id; u.hold = false; return true; }
    case 'fieldyard': u.abT.fieldyard = A.dur; break;
    case 'truce': u.abT.truce = A.dur; break;
    case 'mark': { const f = nearFoes(g, u, A.r, e => e.cls >= 1); if (!f.length) return false; f[0].marked = g.time + A.dur; f[0].markT = g.tm[u.owner]; u.abx = f[0].id; break; }
    case 'invuln': u.abT.invuln = A.dur; break;
    case 'lance': { const f = nearFoes(g, u, A.r); let tg = f[0] || null; if (!tg) for (const b of g.bldgs) if (!b.dead && foes(g, u.owner, b.owner) && canSee(g, u.owner, b) && hyp(b.x - u.x, b.y - u.y) <= A.r + b.def.r && (!tg || hyp(b.x - u.x, b.y - u.y) < hyp(tg.x - u.x, tg.y - u.y))) tg = b; if (!tg) return false; damage(g, tg, 700 * p.tfx.beam, 'beam', u, u.owner, u.x, u.y); u.abx = tg.id; ev(g, 'lance', { x: u.x, y: u.y, tx: tg.x, ty: tg.y, owner: u.owner }); break; }
    case 'barrage': { const f = nearFoes(g, u, A.r); let tg = f[0] || null; if (!tg) for (const b of g.bldgs) if (!b.dead && foes(g, u.owner, b.owner) && canSee(g, u.owner, b) && hyp(b.x - u.x, b.y - u.y) <= A.r + b.def.r) { tg = b; break; } if (!tg) return false; for (let i = 0; i < 8; i++) { const a = datan2(tg.y - u.y, tg.x - u.x) + (g.rng() - 0.5) * 0.16; g.proj.push({ kind: 'kin', x: u.x + dcos(a) * u.def.r, y: u.y + dsin(a) * u.def.r, ang: a, sp: 700 + i * 20, dmg: 60 * p.tfx.kin, owner: u.owner, sid: u.id, tid: tg.id, life: (A.r * 1.3 + 60) / 700, pierce: 1, hit: null, r: 5, col: '#ffb070' }); } ev(g, 'shot', { x: u.x, y: u.y, kind: 'kin', owner: u.owner, snd: 'cannon', ang: u.ang, big: true }); break; }
    case 'massboard': { const f = nearFoes(g, u, A.r, e => e.k === 1 && e.crewMax > 0).slice(0, 3); if (!f.length) return false; const n = Math.round(120 * p.tfx.marines / f.length); for (const e of f) { if (e.boardBy >= 0 && g.tm[e.boardBy] !== g.tm[u.owner]) e.boarding = Math.max(0, e.boarding - n * 0.5); else { e.boarding += n; e.boardBy = u.owner; } ev(g, 'board', { x: e.x, y: e.y, fx: u.x, fy: u.y, owner: u.owner, n }); if (e.derelict) { e.crew = 0; boardTick(g, e, 0); } } break; }
    case 'sprint': for (const e of nearAllies(g, u, A.r)) e.sprint = A.dur; u.sprint = A.dur; break;
    case 'dome': for (const e of nearAllies(g, u, A.r)) e.dome = A.dur; u.dome = A.dur; u.abT.dome = A.dur; break;
    /* Runde 3 */
    case 'blink': jumpShip(g, u, A.r); ev(g, 'jump', { x: u.x, y: u.y, owner: u.owner, r: u.def.r }); break;
    case 'fleetjump': { const al = nearAllies(g, u, A.r); for (const e of al) if (e !== u) { jumpShip(g, e, 500, u.ang); ev(g, 'jump', { x: e.x, y: e.y, owner: e.owner, r: e.def.r }); } jumpShip(g, u, 500); ev(g, 'jump', { x: u.x, y: u.y, owner: u.owner, r: u.def.r }); break; }
    case 'revive': { let best = null, bd = 1e9; nearShips(g, u.x, u.y, A.r, e => { if (e.derelict && e.owner === u.owner && e.def.hero) { const d = hyp(e.x - u.x, e.y - u.y); if (d < bd) { bd = d; best = e; } } return false; }); if (!best) return false; recrewShip(g, best, 0.5); break; }
    case 'crusade': for (const e of nearAllies(g, u, A.r)) e.crus = A.dur; u.crus = A.dur; break;
    case 'timejump': { const al = nearAllies(g, u, A.r); al.push(u); for (const e of al) { if (e.snapH > e.hull) e.hull = Math.min(e.hullMax, e.snapH); if (e.snapS > e.shield) e.shield = Math.min(e.shieldMax, e.snapS); ev(g, 'heal', { x: e.x, y: e.y, r: e.def.r, owner: u.owner }); } break; }
    case 'bind': { captureEntity(g, t, t.owner, u.owner); ev(g, 'bound', { x: t.x, y: t.y, owner: u.owner, fx: u.x, fy: u.y }); break; }
    case 'massbind': { const at = bindAt(g, u, true); const f = nearFoes(g, u, A.r, e => e.hull <= e.hullMax * at + 1e-8 && e.k === 1); if (!f.length) return false; for (const e of f) { captureEntity(g, e, e.owner, u.owner); ev(g, 'bound', { x: e.x, y: e.y, owner: u.owner, fx: u.x, fy: u.y }); } break; }
    case 'shardstorm': { const f = nearFoes(g, u, A.r); if (!f.length) return false; for (let i = 0; i < 12; i++) { const tg = f[i % f.length], a = datan2(tg.y - u.y, tg.x - u.x) + (g.rng() - 0.5) * 0.2; g.proj.push({ kind: 'kin', x: u.x + dcos(a) * u.def.r, y: u.y + dsin(a) * u.def.r, ang: a, sp: 680 + i * 15, dmg: 36 * p.tfx.beam, owner: u.owner, sid: u.id, tid: tg.id, life: (A.r * 1.3 + 60) / 680, pierce: 1, hit: null, r: 4, col: '#e6d2ff' }); } ev(g, 'shot', { x: u.x, y: u.y, kind: 'kin', owner: u.owner, snd: 'cannon', ang: u.ang, big: true }); break; }
    case 'gravwell': { const f = nearFoes(g, u, A.r); if (!f.length) return false; for (const e of f) e.pull = { x: u.x, y: u.y, t: A.dur, sp: 60, dmg: 0, owner: u.owner }; u.abT.gravwell = A.dur; break; }
    case 'singularity': { const f = nearFoes(g, u, A.r); if (!f.length) return false; for (const e of f) e.pull = { x: u.x, y: u.y, t: A.dur, sp: 90, dmg: 40, owner: u.owner }; u.abT.singularity = A.dur; break; }
    /* Runde 4: The Brood */
    case 'lunge': u.abT.lunge = A.dur; break;
    case 'carpet': g.spores.push({ x: u.x, y: u.y, r: A.r, owner: u.owner, t: 25, heal: 0.02, hurt: 0.015 }); break;
    case 'devour': { const f = nearFoes(g, u, A.r, e => e.k === 1 && e.def.cls !== 'l' && e.hull / e.hullMax < 0.6 && !e.def.flag); if (!f.length) return false; const e = f[0]; u.hull = Math.min(u.hullMax, u.hull + e.hullMax * 0.4); p.ice += Math.round((e.def.cost.ice + e.def.cost.ore) * 0.3); p.stats.earned += Math.round((e.def.cost.ice + e.def.cost.ore) * 0.3); ev(g, 'devour', { x: e.x, y: e.y, r: e.def.r, owner: u.owner, tx: u.x, ty: u.y }); kill(g, e, u, u.owner); break; }
    case 'callswarm': { const n = u.def.flag ? 3 : 1; for (let i = 0; i < n; i++) { const a = u.ang + Math.PI + (i - 1) * 0.6; const s = addShip(g, 'swarm', u.owner, u.x + dcos(a) * (u.def.r + 16), u.y + dsin(a) * (u.def.r + 16), u.ang); if (u.o.t === 'attack') { s.o = { t: 'attack', tid: u.o.tid, x: u.o.x, y: u.o.y }; s.tgt = u.o.tid; } else if (u.o.t === 'move' || u.o.t === 'amove') s.o = { t: 'amove', x: u.o.x, y: u.o.y }; } break; }
    case 'frenzy': for (const e of nearAllies(g, u, A.r)) e.frenzy = A.dur; u.frenzy = A.dur; break;
    case 'plague': { const f = nearFoes(g, u, A.r, e => e.k === 1); if (!f.length) return false; for (const e of f) { paraOn(g, e, u.owner); ev(g, 'hit', { x: e.x, y: e.y, kind: 'acid', ang: 0 }); } break; }
    case 'molt': u.hull = Math.min(u.hullMax, u.hull + u.hullMax * 0.5); u.acid = null; u.para = null; ev(g, 'heal', { x: u.x, y: u.y, r: u.def.r, owner: u.owner }); break;
    case 'mutSwarm': case 'mutSpit': case 'mutRav': case 'mutLeech': case 'mutMaw': {
      const c = mutationCost(g, u, A);
      if (!c || !canPay(p, c) || p.cpUse + p.queued + c.cp > p.cpMax) return false;
      pay(p, c);
      p.queued += c.cp;
      u.cocoon = { to: A.mut, by: u.owner, paid: { ice: c.ice, ore: c.ore }, t: A.dur * p.tfx.mutT, t0: A.dur * p.tfx.mutT }; u.o = { t: 'idle' }; u.hx = u.x; u.hy = u.y; u.path = null; u.tgt = 0; u.beams = null;
      break;
    }
    /* Fassung 22: Minenfeld an der eigenen Position */
    case 'mines': if (!layMines(g, u)) return false; break;
    /* Fassung 22: Flottenbefehle der Flaggschiffe – eigene Schiffe im Umkreis */
    case 'fcHold': case 'fcBroad': case 'fcLance': case 'fcSync': case 'fcBlood': {
      const f = A.fc, al = nearAllies(g, u, A.r, e => e.owner === u.owner); al.push(u);
      for (const e of al) { e.fc = f; e.fcT = A.dur; if (f === 'legion' && e.def.hero) e.fcG = g.time + FCMD.legion.cmd.guard; }
      u.abT[id] = A.dur;
      break;
    }
    case 'netpulse': { for (const b of g.bldgs) if (!b.dead && b.owner === u.owner && hyp(b.x - u.x, b.y - u.y) <= A.r + b.def.r) { b.hull = Math.min(b.hullMax, b.hull + b.hullMax * 0.25); b.forceNet = g.time + 30; if (b.off && (p.nob || hasBldg(g, u.owner, 'base', true))) b.off = false; ev(g, 'heal', { x: b.x, y: b.y, r: b.def.r, owner: u.owner }); } recalcPower(g, u.owner); recalcCp(g, u.owner); break; }
    default: ok = false;
  }
  if (!ok) return false;
  u.abcd[id] = A.cd * ((id === 'blink' || id === 'fleetjump') ? p.tfx.jumpCd : (id === 'bind' || id === 'massbind') ? p.tfx.bindCd : id === 'devour' ? p.tfx.devourCd : 1);
  ev(g, 'ability', { x: u.x, y: u.y, id, owner: u.owner, r: A.r || 0, uid: u.id, dur: A.dur });
  return true;
}
function abilityTick(g, u, id, dt) {
  switch (id) {
    case 'repair': { const e = g.byId.get(u.abx); if (!e || e.dead || hyp(e.x - u.x, e.y - u.y) > ABIL.repair.r + 80) { u.abT.repair = 0; break; } e.hull = Math.min(e.hullMax, e.hull + e.hullMax * 0.025 * dt); if (e.k === 1) for (const s of SUBS) e.sub[s] = Math.min(1, e.sub[s] + 0.05 * dt); if ((g.tick + u.id) % 12 === 0) ev(g, 'heal', { x: e.x, y: e.y, r: e.def.r, owner: u.owner }); break; }
    case 'fieldyard': { for (const e of nearAllies(g, u, ABIL.fieldyard.r)) { e.hull = Math.min(e.hullMax, e.hull + e.hullMax * 0.03 * dt); for (const s of SUBS) e.sub[s] = Math.min(1, e.sub[s] + 0.06 * dt); if ((g.tick + e.id) % 20 === 0 && e.hull < e.hullMax) ev(g, 'heal', { x: e.x, y: e.y, r: e.def.r, owner: u.owner }); } break; }
    case 'truce': { nearShips(g, u.x, u.y, ABIL.truce.r, e => { if (foes(g, u.owner, e.owner)) e.truce = Math.max(e.truce, 0.2); return false; }); break; }
    case 'grush': break;
  }
}
function abilityEnd(g, u, id) {
  if (id === 'overload') u.dis = 3;
  if (id === 'grush' && !g.players[u.owner].tfx.grushFree && u.crewMax) { u.crew -= u.crewMax * 0.05; if (u.crew <= 0) makeDerelict(g, u); }
}
/* KI und Auto-Einsatz: Fähigkeiten zünden, wenn es sich lohnt. Für menschliche Spieler nur, wenn das Schiff auf Auto steht. */
function abilityAuto(g, u) {
  const p = g.players[u.owner];
  if (!p.ai && !u.auto) return;
  const o = u.o, t = o.t === 'attack' ? g.byId.get(o.tid) : null, near = t && !t.dead ? tdist(u, t) : 1e9, fighting = near < maxRange(u.def) + 40;
  for (const id of shipAbils(g, u)) {
    if (u.abcd[id] > 0 || u.abT[id] > 0) continue;
    /* getarnt: keine anderen Fähigkeiten von selbst auslösen (das würde enttarnen) */
    if (u.abT.cloak > 0 && id !== 'cloak') continue;
    let go = false;
    switch (id) {
      case 'pulse': go = o.t === 'idle' || o.t === 'amove' || fighting; break;
      case 'cloak': go = o.t === 'explore' || ((o.t === 'attack' || o.t === 'board') && near > maxRange(u.def) + 160 && near < 1600) || (hurtFrac(u) < 0.4 && nearFoes(g, u, 500).length > 0); break;
      case 'reveal': go = g.time > 240; break;
      case 'overload': case 'pierce': case 'lance': case 'barrage': case 'mark': go = fighting; break;
      case 'broadside': go = fighting && near < 300; break;
      case 'surge': go = u.shield < u.shieldMax * 0.4 || nearAllies(g, u, ABIL.surge.r, e => e.shieldMax && e.shield < e.shieldMax * 0.3).length > 0; break;
      case 'resupply': go = !!u.hangar && u.hangar.n + (u.hangar.dock || 0) <= u.def.hangar / 2; break;
      case 'repair': go = hurtFrac(u) < 0.6 || nearAllies(g, u, ABIL.repair.r, e => hurtFrac(e) < 0.5).length > 0; break;
      case 'grush': go = o.t === 'attack' && near > 300 && near < 900 && (u.crew > u.crewMax * 0.6 || g.players[u.owner].tfx.grushFree); break;
      case 'sprint': go = (o.t === 'attack' || o.t === 'amove') && near > 350; break;
      case 'flak': go = fighting || g.proj.some(q => q.kind === 'torp' && foes(g, u.owner, q.owner) && hyp(q.x - u.x, q.y - u.y) < 260); break;
      case 'fieldyard': go = nearAllies(g, u, ABIL.fieldyard.r, e => hurtFrac(e) < 0.65).length > 0; break;
      case 'truce': go = hurtFrac(u) < 0.4 && nearFoes(g, u, ABIL.truce.r).length > 0; break;
      case 'invuln': go = hurtFrac(u) < 0.35 && nearFoes(g, u, 400).length > 0; break;
      case 'massboard': go = nearFoes(g, u, ABIL.massboard.r).length >= 2; break;
      case 'dome': go = fighting || nearFoes(g, u, 300).length > 0; break;
      case 'board': { if (!u.marines || (o.t !== 'attack' && o.t !== 'idle')) break; const f = nearFoes(g, u, 220, e => canBoard(g, u, e) && (e.derelict || e.crip || e.crew < u.marines * 1.6)); if (f.length) abilityUse(g, u, 'board', f[0]); break; }
      case 'blink': go = o.t === 'attack' && near > 360 && near < 700; break;
      case 'fleetjump': go = (o.t === 'attack' || o.t === 'amove') && near > 500 && near < 1200 && nearAllies(g, u, ABIL.fleetjump.r).length >= 3; break;
      case 'revive': { let any = false; nearShips(g, u.x, u.y, ABIL.revive.r, e => { if (e.derelict && e.owner === u.owner && e.def.hero) any = true; return any; }); go = any; break; }
      case 'crusade': go = fighting && nearAllies(g, u, ABIL.crusade.r).length >= 2; break;
      case 'timejump': go = hurtFrac(u) < 0.5 || nearAllies(g, u, ABIL.timejump.r, e => hurtFrac(e) < 0.4).length >= 2; break;
      case 'bind': { const f = nearFoes(g, u, ABIL.bind.r + 40, e => bindable(g, u, e)); if (f.length) abilityUse(g, u, 'bind', f[0]); break; }
      case 'massbind': go = nearFoes(g, u, ABIL.massbind.r, e => e.hull <= e.hullMax * bindAt(g, u, true) + 1e-8).length >= 2; break;
      case 'shardstorm': case 'gravwell': go = fighting; break;
      case 'singularity': go = nearFoes(g, u, ABIL.singularity.r).length >= 3; break;
      case 'lunge': go = o.t === 'attack' && near > 200 && near < 700; break;
      case 'carpet': go = fighting && nearAllies(g, u, 200).length >= 2; break;
      case 'devour': go = nearFoes(g, u, ABIL.devour.r, e => e.k === 1 && e.def.cls !== 'l' && e.hull / e.hullMax < 0.6 && !e.def.flag).length > 0; break;
      case 'callswarm': go = fighting || (o.t === 'idle' && u.def.flag && nearFoes(g, u, 500).length > 0) || (!u.def.flag && o.t !== 'idle'); break;
      case 'frenzy': go = fighting && nearAllies(g, u, ABIL.frenzy.r).length >= 3; break;
      case 'plague': go = nearFoes(g, u, ABIL.plague.r).length >= 2; break;
      case 'molt': go = hurtFrac(u) < 0.35; break;
      case 'mutSwarm': case 'mutSpit': case 'mutRav': case 'mutLeech': case 'mutMaw': break;
      /* Fassung 22: Minen, wenn Feinde nahen und hier noch kein eigenes Feld liegt */
      case 'mines': go = (o.t === 'idle' || o.t === 'hold' || o.t === 'attack') && nearFoes(g, u, 500).length > 0; break;
      case 'fcHold': case 'fcBroad': case 'fcLance': case 'fcSync': case 'fcBlood': go = (fighting || nearFoes(g, u, maxRange(u.def) + 250).length > 0) && nearAllies(g, u, ABIL[id].r, e => e.owner === u.owner && armed(e)).length >= 5; break;
      case 'netpulse': go = g.bldgs.some(b => !b.dead && b.owner === u.owner && (b.off || b.hull < b.hullMax * 0.5) && hyp(b.x - u.x, b.y - u.y) <= ABIL.netpulse.r); break;
    }
    if (go) abilityUse(g, u, id, t);
  }
}

/* ------------------------------------------------------------------ Runde 3: Sprünge, Erwecken, Netzlieferung */
function jumpShip(g, u, dist, ang) {
  const a = ang === undefined ? u.ang : ang, m = g.map;
  let x = clamp(u.x + dcos(a) * dist, EDGE + 20, m.w - EDGE - 20), y = clamp(u.y + dsin(a) * dist, EDGE + 20, m.h - EDGE - 20);
  const c = nearestFree(m, u.cls, (x / NAV) | 0, (y / NAV) | 0);
  if (c >= 0) { x = (c % m.gw) * NAV + NAV / 2; y = ((c / m.gw) | 0) * NAV + NAV / 2; }
  ev(g, 'jump', { x: u.x, y: u.y, owner: u.owner, r: u.def.r, from: 1 });
  u.x = x; u.y = y; u.path = null; u.hx = x; u.hy = y; u.lx = x; u.ly = y;
  if (u.o.t === 'move' || u.o.t === 'amove') u.path = null;
}
function recrewShip(g, w, hullFrac) {
  w.derelict = false; w.dormant = 0; w.crew = Math.max(w.crew, w.crewMax * 0.3); w.sub.life = Math.max(w.sub.life, 0.6);
  if (hullFrac) w.hull = Math.max(w.hull, w.hullMax * hullFrac);
  if (!w.nocp) { g.players[w.owner].shipCount += w.def.cp; recalcCp(g, w.owner); }
  setIdle(w);
  ev(g, 'recrew', { x: w.x, y: w.y, owner: w.owner, hero: w.hero, name: w.def.name });
}
function netDeliver(g, u) {
  const p = g.players[u.owner];
  let bonus = 1;
  for (const b of g.bldgs) if (!b.dead && b.owner === u.owner && b.role === 'refinery' && b.done && !b.off) bonus = Math.max(bonus, lvOf(b).bonus || 1);
  const amt = Math.round(u.cargo * bonus * (p.ai ? p.ai.cfg.inc : 1));
  earn(p, u.ckind, amt); p.haulR += amt / 45;
  ev(g, 'deliver', { owner: u.owner, x: u.x, y: u.y, kind: u.ckind, amt, net: 1 });
  u.cargo = 0;
}
function nearestNetNode(g, pi, x, y) {
  let best = null, bd = 1e9;
  for (const b of g.bldgs) { if (b.dead || b.owner !== pi || !b.done || b.off) continue; const d = hyp(b.x - x, b.y - y); if (d < bd) { bd = d; best = b; } }
  for (const u of g.ships) { if (u.dead || u.owner !== pi || !u.def.node || u.derelict) continue; const d = hyp(u.x - x, u.y - y); if (d < bd) { bd = d; best = u; } }
  return best;
}

/* ------------------------------------------------------------------ Erkunden
   Ziel = unerkundete Sichtzelle mit der kleinsten Bewertung: Entfernung, Abzug in Flugrichtung (weniger Zickzack),
   Aufschlag nahe den Zielen anderer eigener Erkunder (sie verteilen sich), Aschenebel und Rand gemieden. Alles erkundet:
   eine zufällige weit entfernte Stelle (Patrouille). Deterministisch (g.rng), damit es im Mehrspieler gleich läuft. */
function exploredAt(g, pi, x, y) { const p = g.players[pi], cx = clamp((x / VIS) | 0, 0, g.vw - 1), cy = clamp((y / VIS) | 0, 0, g.vh - 1); return !!p.explored[cy * g.vw + cx]; }
function exploreTarget(g, u) {
  const p = g.players[u.owner], ex = p.explored, vw = g.vw, vh = g.vh, m = g.map, hx = dcos(u.ang), hy = dsin(u.ang);
  const others = []; for (const s of g.ships) if (s !== u && !s.dead && s.owner === u.owner && s.o.t === 'explore' && s.o.x !== undefined) others.push(s.o);
  /* Gefahren meiden: bekannte feindliche Geschützstationen (auf erkundetem Grund) und große Stätten mit Wächtern */
  const danger = [];
  for (const b of g.bldgs) if (!b.dead && foes(g, u.owner, b.owner) && canSee(g, u.owner, b)) { const w = lvOf(b).wpn; if (w.length) danger.push([b.x, b.y, b.def.r + Math.max(...w.map(q => q.range)) + 220]); }
  for (const st of g.sites) if (st.kind !== 'ruin') danger.push([st.x, st.y, st.r + 380]);
  let best = null, bs = 1e18;
  for (let cy = 0; cy < vh; cy += 2) for (let cx = 0; cx < vw; cx += 2) {
    if (ex[cy * vw + cx]) continue;
    const x = (cx + 0.5) * VIS, y = (cy + 0.5) * VIS;
    if (inAsh(m, x, y)) continue;
    let bad = false; for (const d of danger) if (hyp(d[0] - x, d[1] - y) < d[2]) { bad = true; break; } if (bad) continue;
    const dx = x - u.x, dy = y - u.y, d = Math.sqrt(dx * dx + dy * dy);
    let sc = d - (dx * hx + dy * hy) * 0.35;
    for (const o of others) { const e = hyp(o.x - x, o.y - y); if (e < 700) sc += (700 - e) * 1.5; }
    if (sc < bs) { bs = sc; best = { x, y }; }
  }
  if (best) return best;
  for (let k = 0; k < 8; k++) { const x = EDGE + 150 + g.rng() * (m.w - 2 * EDGE - 300), y = EDGE + 150 + g.rng() * (m.h - 2 * EDGE - 300); if (hyp(x - u.x, y - u.y) > 900 && !inAsh(m, x, y)) return { x, y }; }
  return null;
}
